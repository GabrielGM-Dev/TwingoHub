let idClienteAtual = null;
let carrinho = [];
let perfilCliente = null;
let cuponsAplicados = []; // { codigo, tipo: 'promocional' | 'troca', valor }
let freteAtual = 0;

document.addEventListener('DOMContentLoaded', async function () {
    const parametros = new URLSearchParams(window.location.search);
    idClienteAtual = parametros.get('id') || 1;

    carrinho = obterCarrinhoLocal();

    if (carrinho.length === 0) {
        alert('Seu carrinho está vazio.');
        window.location.href = '/carrinho';
        return;
    }

    // Cupons que o cliente já aplicou na tela do carrinho (cuponsLocal.js)
    cuponsAplicados = obterCuponsLocal(idClienteAtual);
    renderizarCuponsAplicados();

    // O subtotal aparece já de início, antes de qualquer chamada ao servidor
    renderizarResumo();

    try {
        await recarregarPerfil();

        // RF0034: se o cliente trocar o endereço, o frete é recalculado
        document.getElementById('select-endereco-entrega').addEventListener('change', atualizarFrete);
        await atualizarFrete();
    } catch (erro) {
        console.error(erro);
        document.getElementById('erro-pagamento').textContent = erro.message;
    }
});

async function recarregarPerfil(selecionarEnderecoId) {
    const resposta = await fetch('/api/perfil/' + idClienteAtual);

    if (!resposta.ok) {
        throw new Error('Cliente não encontrado (id ' + idClienteAtual + '). Abra a tela com /pagamento?id=NUMERO_DE_UM_CLIENTE_EXISTENTE');
    }

    perfilCliente = await resposta.json();

    renderizarEnderecos(perfilCliente.enderecos, selecionarEnderecoId);
    renderizarCartoes(perfilCliente.cartoes);
}

// ---------- Endereços ----------

function renderizarEnderecos(enderecos, selecionarId) {
    const select = document.getElementById('select-endereco-entrega');
    const valorAnterior = selecionarId || select.value;
    select.innerHTML = '';

    enderecos.forEach(function (endereco) {
        const opcao = document.createElement('option');
        opcao.value = endereco.id;
        opcao.textContent = `${endereco.apelido} — ${endereco.logradouro}, ${endereco.numero} (${endereco.cidade}/${endereco.estado})`;
        select.appendChild(opcao);
    });

    if (valorAnterior) select.value = valorAnterior;
}

// RF0035: cadastra um endereço novo durante a compra, já incorporado ao perfil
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

    // RN0023
    const camposObrigatorios = ['apelido', 'logradouro', 'numero', 'bairro', 'cep', 'cidade', 'estado'];
    if (camposObrigatorios.some(campo => !dados[campo])) {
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

    const resultado = await resposta.json();

    // Recarrega a lista já selecionando o endereço recém-criado e recalcula o frete
    await recarregarPerfil(String(resultado.id));
    await atualizarFrete();

    ['apelido', 'logradouro', 'numero', 'bairro', 'cep', 'cidade', 'estado'].forEach(function (campo) {
        document.getElementById('novo-end-' + campo).value = '';
    });
}

// ---------- Frete (RF0034) ----------

async function atualizarFrete() {
    const erroEl = document.getElementById('erro-pagamento');
    const enderecoEntregaId = document.getElementById('select-endereco-entrega').value;

    if (!enderecoEntregaId) {
        freteAtual = 0;
        renderizarResumo();
        return;
    }

    try {
        const resposta = await fetch('/api/frete/calcular', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                itens: carrinho.map(item => ({ produtoId: item.produtoId, quantidade: item.quantidade, precoUnitario: item.precoUnitario })),
                enderecoEntregaId: Number(enderecoEntregaId),
            }),
        });

        if (!resposta.ok) {
            throw new Error('Falha ao calcular o frete (HTTP ' + resposta.status + '). Confira a rota /api/frete/calcular no servidor.');
        }

        const dados = await resposta.json();
        freteAtual = Number(dados.frete) || 0;
        erroEl.textContent = '';
    } catch (erro) {
        console.error(erro);
        freteAtual = 0;
        erroEl.textContent = erro.message;
    }

    renderizarResumo();
}

// ---------- Cartões ----------

function renderizarCartoes(cartoes) {
    const container = document.getElementById('lista-cartoes-pagamento');

    // Guarda o que o usuário já marcou/digitou, pra não perder ao recarregar a lista
    const estadoAnterior = {};
    document.querySelectorAll('.checkbox-cartao').forEach(function (checkbox) {
        const campoValor = document.querySelector(`.valor-cartao[data-cartao-id="${checkbox.value}"]`);
        estadoAnterior[checkbox.value] = { marcado: checkbox.checked, valor: campoValor.value };
    });

    container.innerHTML = '';

    cartoes.forEach(function (cartao) {
        const anterior = estadoAnterior[cartao.id];

        const linha = document.createElement('label');
        linha.className = 'cartao-opcao';
        linha.innerHTML = `
            <input type="checkbox" class="checkbox-cartao" value="${cartao.id}" data-final4="${cartao.numero_final4}" ${anterior && anterior.marcado ? 'checked' : ''}>
            <div class="cartao-opcao-info">
                <span class="cartao-bandeira-nome">${cartao.bandeira} •••• ${cartao.numero_final4}</span>
            </div>
            <div class="campo-valor-cartao">
                <label>Valor</label>
                <input type="number" class="valor-cartao" data-cartao-id="${cartao.id}" min="0" step="0.01" value="${anterior ? anterior.valor : 0}">
            </div>
        `;
        container.appendChild(linha);
    });
}

async function adicionarNovoCartao() {
    const numeroCartao = document.getElementById('novo-cartao-numero').value;
    const nomeImpresso = document.getElementById('novo-cartao-nome').value;
    const bandeira = document.getElementById('novo-cartao-bandeira').value;

    if (!numeroCartao || !nomeImpresso || !bandeira) {
        alert('Preencha todos os campos do novo cartão.');
        return;
    }

    const resposta = await fetch('/api/perfil/' + idClienteAtual + '/cartao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ numeroCartao, nomeImpresso, bandeira, preferencial: false }),
    });

    if (!resposta.ok) {
        const erro = await resposta.json();
        alert(erro.erro);
        return;
    }

    await recarregarPerfil();

    document.getElementById('novo-cartao-numero').value = '';
    document.getElementById('novo-cartao-nome').value = '';
    document.getElementById('novo-cartao-bandeira').value = '';
    document.getElementById('novo-cartao-cvv').value = '';
}

// ---------- Cupons ----------

async function aplicarCupom() {
    const erroEl = document.getElementById('erro-cupom');
    const input = document.getElementById('input-cupom');
    erroEl.textContent = '';

    const codigo = input.value.trim().toUpperCase();

    if (!codigo) {
        erroEl.textContent = 'Digite o código do cupom.';
        return;
    }

    if (cuponsAplicados.some(c => c.codigo === codigo)) {
        erroEl.textContent = 'Este cupom já foi aplicado.';
        return;
    }

    let dados;
    try {
        const resposta = await fetch('/api/cupons/' + encodeURIComponent(codigo) + '?clienteId=' + idClienteAtual);

        const tipoConteudo = resposta.headers.get('content-type') || '';
        if (!tipoConteudo.includes('application/json')) {
            erroEl.textContent = 'Rota de cupons não encontrada no servidor (HTTP ' + resposta.status + '). Confira o registro de cupomRoutes no app.js.';
            return;
        }

        dados = await resposta.json();

        if (!resposta.ok) {
            erroEl.textContent = dados.erro;
            return;
        }
    } catch (erro) {
        console.error(erro);
        erroEl.textContent = 'Erro ao consultar o cupom: ' + erro.message;
        return;
    }

    // RN0033: apenas um cupom promocional por compra
    if (dados.tipo === 'promocional' && cuponsAplicados.some(c => c.tipo === 'promocional')) {
        erroEl.textContent = 'Apenas um cupom promocional pode ser usado por compra.';
        return;
    }

    // RN0036: não permite cupom desnecessário (os já aplicados já cobrem a compra)
    const { valorCompra, somaCupons } = calcularTotais();
    if (somaCupons >= valorCompra) {
        erroEl.textContent = 'Os cupons já aplicados cobrem o valor da compra. Não é necessário adicionar outro.';
        return;
    }

    cuponsAplicados.push({ codigo: dados.codigo, tipo: dados.tipo, valor: Number(dados.valor) });
    salvarCuponsLocal(idClienteAtual, cuponsAplicados);

    input.value = '';
    renderizarCuponsAplicados();
    renderizarResumo();
}

function removerCupom(codigo) {
    cuponsAplicados = cuponsAplicados.filter(c => c.codigo !== codigo);
    salvarCuponsLocal(idClienteAtual, cuponsAplicados);

    renderizarCuponsAplicados();
    renderizarResumo();
}

function renderizarCuponsAplicados() {
    const container = document.getElementById('cupons-aplicados');
    container.innerHTML = '';

    cuponsAplicados.forEach(function (cupom) {
        const tag = document.createElement('span');
        tag.className = 'tag-cupom-aplicado';
        tag.innerHTML = `
            <i class="fa-solid fa-tag"></i> ${cupom.codigo} — ${formatarMoeda(cupom.valor)}
            <button type="button" class="remover-cupom-aplicado" title="Remover" onclick="removerCupom('${cupom.codigo}')">×</button>
        `;
        container.appendChild(tag);
    });
}

// ---------- Resumo ----------

function calcularSubtotal() {
    return carrinho.reduce((soma, item) => soma + (item.precoUnitario * item.quantidade), 0);
}

function calcularTotais() {
    const subtotal = calcularSubtotal();
    const valorCompra = Number((subtotal + freteAtual).toFixed(2));
    const somaCupons = cuponsAplicados.reduce((soma, c) => soma + c.valor, 0);

    // RN0035: usa sempre o valor máximo dos cupons, limitado ao valor da compra
    const desconto = Number(Math.min(somaCupons, valorCompra).toFixed(2));
    const excedente = Number(Math.max(somaCupons - valorCompra, 0).toFixed(2));
    const restante = Number((valorCompra - desconto).toFixed(2));

    return { subtotal, valorCompra, somaCupons, desconto, excedente, restante };
}

function renderizarResumo() {
    const { subtotal, desconto, excedente, restante } = calcularTotais();

    document.getElementById('resumo-subtotal').textContent = formatarMoeda(subtotal);
    document.getElementById('resumo-frete').textContent = formatarMoeda(freteAtual);
    document.getElementById('resumo-desconto').textContent = '— ' + formatarMoeda(desconto);
    document.getElementById('resumo-total').textContent = formatarMoeda(restante);

    const excedenteEl = document.getElementById('resumo-excedente');
    if (excedente > 0) {
        excedenteEl.style.display = 'block';
        excedenteEl.innerHTML = `<i class="fa-solid fa-gift"></i> Os cupons superam o valor da compra: será gerado um cupom de troca de ${formatarMoeda(excedente)} com a diferença.`;
    } else {
        excedenteEl.style.display = 'none';
    }
}

function formatarMoeda(valor) {
    return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// ---------- Finalizar compra ----------

async function finalizarCompra() {
    const erroEl = document.getElementById('erro-pagamento');
    erroEl.textContent = '';

    const enderecoEntregaId = document.getElementById('select-endereco-entrega').value;

    if (!enderecoEntregaId) {
        erroEl.textContent = 'Selecione um endereço de entrega.';
        return;
    }

    const pagamentos = [];

    document.querySelectorAll('.checkbox-cartao:checked').forEach(function (checkbox) {
        const valor = parseFloat(document.querySelector(`.valor-cartao[data-cartao-id="${checkbox.value}"]`).value) || 0;

        pagamentos.push({
            tipo: 'cartao',
            cartaoId: Number(checkbox.value),
            numeroFinal4: checkbox.dataset.final4,
            valor,
        });
    });

    cuponsAplicados.forEach(function (cupom) {
        pagamentos.push({
            tipo: cupom.tipo === 'troca' ? 'cupom_troca' : 'cupom_promocional',
            codigoCupom: cupom.codigo,
            valor: cupom.valor,
        });
    });

    if (pagamentos.length === 0) {
        erroEl.textContent = 'Selecione ao menos um cartão ou cupom para pagamento.';
        return;
    }

    // Os cartões precisam cobrir exatamente o que sobrou depois dos cupons
    const { restante } = calcularTotais();
    const somaCartoes = pagamentos.filter(p => p.tipo === 'cartao').reduce((soma, p) => soma + p.valor, 0);

    if (Math.abs(somaCartoes - restante) > 0.01) {
        erroEl.textContent = `O valor informado nos cartões (${formatarMoeda(somaCartoes)}) precisa ser igual ao restante a pagar (${formatarMoeda(restante)}).`;
        return;
    }

    // Subtotal, frete e total NÃO são enviados: o servidor recalcula tudo
    const dadosPedido = {
        clienteId: Number(idClienteAtual),
        enderecoEntregaId: Number(enderecoEntregaId),
        itens: carrinho.map(item => ({
            produtoId: item.produtoId,
            nomeProduto: item.nomeProduto,
            quantidade: item.quantidade,
            precoUnitario: item.precoUnitario,
        })),
        pagamentos,
    };

    const resposta = await fetch('/api/pedidos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dadosPedido),
    });

    const resultado = await resposta.json();

    if (resposta.ok) {
        limparCarrinhoLocal();
        limparCuponsLocal(idClienteAtual);

        let url = '/confirmacao?pedidoId=' + resultado.pedidoId;
        if (resultado.cupomTrocaGerado) {
            url += '&novoCupom=' + resultado.cupomTrocaGerado.codigo + '&novoCupomValor=' + resultado.cupomTrocaGerado.valor;
        }

        window.location.href = url;
    } else {
        erroEl.textContent = resultado.erro;
    }
}