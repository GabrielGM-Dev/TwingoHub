let idClienteAtual = null;
let carrinho = [];
let perfilCliente = null;

document.addEventListener('DOMContentLoaded', async function () {
    const parametros = new URLSearchParams(window.location.search);
    idClienteAtual = parametros.get('id') || 1; // 1 = cliente de teste padrão (Maria Oliveira)

    carrinho = obterCarrinhoLocal();

    if (carrinho.length === 0) {
        alert('Seu carrinho está vazio.');
        window.location.href = '/carrinho';
        return;
    }

    const resposta = await fetch('/api/perfil/' + idClienteAtual);
    perfilCliente = await resposta.json();

    renderizarEnderecos(perfilCliente.enderecos);
    renderizarCartoes(perfilCliente.cartoes);
    renderizarResumo();
});

async function adicionarNovoCartao() {
    const numeroCartao = document.getElementById('novo-cartao-numero').value;
    const nomeImpresso = document.getElementById('novo-cartao-nome').value;
    const bandeira = document.getElementById('novo-cartao-bandeira').value;

    if (!numeroCartao || !nomeImpresso || !bandeira) {
        alert('Preencha todos os campos do novo cartão.');
        return;
    }

    await fetch('/api/perfil/' + idClienteAtual + '/cartao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ numeroCartao, nomeImpresso, bandeira, preferencial: false }),
    });

    // Recarrega a lista de cartões, pra já aparecer o novo e poder ser selecionado
    const resposta = await fetch('/api/perfil/' + idClienteAtual);
    perfilCliente = await resposta.json();
    renderizarCartoes(perfilCliente.cartoes);

    // Limpa o formulário de novo cartão
    document.getElementById('novo-cartao-numero').value = '';
    document.getElementById('novo-cartao-nome').value = '';
    document.getElementById('novo-cartao-bandeira').value = '';
    document.getElementById('novo-cartao-cvv').value = '';
}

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
     const erroEl = document.getElementById('erro-pagamento');
    erroEl.textContent = '';
    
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
        clienteId: idClienteAtual,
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
        erroEl.textContent = resultado.erro;
    }

    // RF0035: cadastra um endereço novo durante a compra e já incorpora ao perfil do cliente
    async function adicionarNovoEnderecoCheckout() {
        const dados = {
            apelido: document.getElementById('novo-end-apelido').value,
            tipoResidencia: document.getElementById('novo-end-tipo-residencia').value,
            tipoLogradouro: document.getElementById('novo-end-tipo-logradouro').value,
            logradouro: document.getElementById('novo-end-logradouro').value,
            numero: document.getElementById('novo-end-numero').value,
            bairro: document.getElementById('novo-end-bairro').value,
            cep: document.getElementById('novo-end-cep').value,
            cidade: document.getElementById('novo-end-cidade').value,
            estado: document.getElementById('novo-end-estado').value,
            pais: document.getElementById('novo-end-pais').value,
            observacoes: '',
        };

        // RN0023: confere os campos obrigatórios antes de mandar pro servidor
        const camposObrigatorios = ['apelido', 'logradouro', 'numero', 'bairro', 'cep', 'cidade', 'estado'];
        const faltando = camposObrigatorios.find(campo => !dados[campo]);
        if (faltando) {
            alert('Preencha todos os campos obrigatórios do novo endereço.');
            return;
        }

        const resposta = await fetch('/api/perfil/' + idClienteAtual + '/endereco', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dados),
        });

        if (!resposta.ok) {
            alert('Erro ao cadastrar o novo endereço.');
            return;
        }

        // Recarrega a lista de endereços (agora já incorporada ao perfil) e seleciona o recém-criado
        const perfilAtualizado = await (await fetch('/api/perfil/' + idClienteAtual)).json();
        perfilCliente = perfilAtualizado;
        renderizarEnderecos(perfilCliente.enderecos);

        const novoEndereco = perfilCliente.enderecos[perfilCliente.enderecos.length - 1];
        document.getElementById('select-endereco-entrega').value = novoEndereco.id;

        // Limpa o formulário
        document.getElementById('novo-end-apelido').value = '';
        document.getElementById('novo-end-logradouro').value = '';
        document.getElementById('novo-end-numero').value = '';
        document.getElementById('novo-end-bairro').value = '';
        document.getElementById('novo-end-cep').value = '';
        document.getElementById('novo-end-cidade').value = '';
        document.getElementById('novo-end-estado').value = '';
    }

    if (resposta.ok) {
    limparCarrinhoLocal();

    let url = '/confirmacao?pedidoId=' + resultado.pedidoId;
    if (resultado.cupomTrocaGerado) {
        url += '&novoCupom=' + resultado.cupomTrocaGerado.codigo + '&novoCupomValor=' + resultado.cupomTrocaGerado.valor;
    }

        window.location.href = url;
    } else {
        erroEl.textContent = resultado.erro;
    }

}