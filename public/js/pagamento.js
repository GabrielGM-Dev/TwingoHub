const ID_CLIENTE_TESTE = 1; // mesma lógica de teste usada no Perfil

let carrinho = [];
let perfilCliente = null;

document.addEventListener('DOMContentLoaded', async function () {
    carrinho = obterCarrinhoLocal();

    if (carrinho.length === 0) {
        alert('Seu carrinho está vazio.');
        window.location.href = '/carrinho';
        return;
    }

    const resposta = await fetch('/api/perfil/' + ID_CLIENTE_TESTE);
    perfilCliente = await resposta.json();

    renderizarEnderecos(perfilCliente.enderecos);
    renderizarCartoes(perfilCliente.cartoes);
    renderizarResumo();
});

function renderizarEnderecos(enderecos) {
    const select = document.getElementById('select-endereco-entrega');
    select.innerHTML = '';

    enderecos.forEach(function (endereco) {
        const opcao = document.createElement('option');
        opcao.value = endereco.id;
        opcao.textContent = `${endereco.apelido} — ${endereco.logradouro}, ${endereco.numero}`;
        select.appendChild(opcao);
    });
}

function renderizarCartoes(cartoes) {
    const container = document.getElementById('lista-cartoes-pagamento');
    container.innerHTML = '';

    cartoes.forEach(function (cartao) {
        const linha = document.createElement('label');
        linha.className = 'cartao-opcao';
        linha.innerHTML = `
            <input type="checkbox" class="checkbox-cartao" value="${cartao.id}" data-final4="${cartao.numero_final4}">
            <div class="cartao-opcao-info">
                <span class="cartao-bandeira-nome">${cartao.bandeira} •••• ${cartao.numero_final4}</span>
            </div>
            <div class="campo-valor-cartao">
                <label>Valor</label>
                <input type="number" class="valor-cartao" data-cartao-id="${cartao.id}" min="10" step="0.01" value="0">
            </div>
        `;
        container.appendChild(linha);
    });
}

function calcularSubtotal() {
    return carrinho.reduce((soma, item) => soma + (item.precoUnitario * item.quantidade), 0);
}

function renderizarResumo() {
    const subtotal = calcularSubtotal();
    const frete = 24.90; // fixo por enquanto, cálculo de frete real fica para outra etapa
    const total = subtotal + frete;

    document.getElementById('resumo-subtotal').textContent = formatarMoeda(subtotal);
    document.getElementById('resumo-frete').textContent = formatarMoeda(frete);
    document.getElementById('resumo-total').textContent = formatarMoeda(total);
}

function formatarMoeda(valor) {
    return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

async function finalizarCompra() {
    const enderecoEntregaId = document.getElementById('select-endereco-entrega').value;

    const pagamentos = [];
    document.querySelectorAll('.checkbox-cartao:checked').forEach(function (checkbox) {
        const cartaoId = checkbox.value;
        const valor = parseFloat(document.querySelector(`.valor-cartao[data-cartao-id="${cartaoId}"]`).value);

        pagamentos.push({
            tipo: 'cartao',
            cartaoId,
            numeroFinal4: checkbox.dataset.final4,
            valor,
        });
    });

    if (pagamentos.length === 0) {
        alert('Selecione ao menos um cartão para pagamento.');
        return;
    }

    const subtotal = calcularSubtotal();
    const frete = 24.90;
    const total = subtotal + frete;

    const dadosPedido = {
        clienteId: ID_CLIENTE_TESTE,
        enderecoEntregaId,
        itens: carrinho.map(item => ({
            produtoId: item.produtoId,
            nomeProduto: item.nomeProduto,
            quantidade: item.quantidade,
            precoUnitario: item.precoUnitario,
        })),
        pagamentos,
        subtotal,
        frete,
        desconto: 0,
        total,
    };

    const resposta = await fetch('/api/pedidos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dadosPedido),
    });

    const resultado = await resposta.json();

    if (resposta.ok) {
        limparCarrinhoLocal();
        window.location.href = '/confirmacao?pedidoId=' + resultado.pedidoId;
    } else {
        alert(resultado.erro);
    }
}