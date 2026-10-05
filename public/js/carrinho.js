// Carrinho: tudo vem de GET /api/carrinho/:clienteId (itens, prazo, subtotal, frete e total)
let temporizador = null;
let carrinhoTemItens = false;

// Cupons aplicados neste carrinho: [{ codigo, tipo: 'promocional' | 'troca', valor }]
// Ficam no localStorage (cuponsLocal.js) para a tela de pagamento receber os mesmos cupons.
let cuponsAplicados = [];
let valorCompraAtual = 0; // subtotal + frete (quando já há endereço selecionado)

document.addEventListener('DOMContentLoaded', async function () {
    cuponsAplicados = obterCuponsLocal(obterClienteId());

    document.getElementById('btn-calcular-frete').addEventListener('click', carregarCarrinho);
    document.getElementById('endereco-frete').addEventListener('change', carregarCarrinho);

    document.getElementById('btn-aplicar-cupom').addEventListener('click', aplicarCupom);
    document.getElementById('input-cupom').addEventListener('keydown', function (evento) {
        if (evento.key === 'Enter') aplicarCupom();
    });

    // Leva o MESMO cliente do carrinho para a tela de pagamento
    // (sem isso o pagamento abre com o cliente 1 por padrão: endereços, cartões e cupons de outro cliente)
    document.getElementById('btn-finalizar').href = '/pagamento?id=' + obterClienteId();

    document.getElementById('btn-finalizar').addEventListener('click', function (evento) {
        if (!carrinhoTemItens) {
            evento.preventDefault();
            mostrarAviso('Seu carrinho está vazio.', 'erro');
        }
    });

    await carregarEnderecos();
    await carregarCarrinho();
});

// RF0035: endereços de entrega do cliente (já existentes em /api/perfil/:id)
async function carregarEnderecos() {
    const select = document.getElementById('endereco-frete');

    try {
        const resposta = await fetch('/api/perfil/' + obterClienteId());
        if (!resposta.ok) throw new Error('Erro ' + resposta.status);

        const perfil = await resposta.json();

        if (!perfil.enderecos || perfil.enderecos.length === 0) {
            select.innerHTML = '<option value="">Nenhum endereço de entrega cadastrado</option>';
            return;
        }

        select.innerHTML = perfil.enderecos
            .map(e => `<option value="${e.id}">${escaparHtml(e.apelido)} — ${escaparHtml(e.cidade)}/${escaparHtml(e.estado)}</option>`)
            .join('');
    } catch (erro) {
        console.error(erro);
        select.innerHTML = '<option value="">Não foi possível carregar os endereços</option>';
    }
}

async function carregarCarrinho() {
    const enderecoId = document.getElementById('endereco-frete').value;
    const url = '/api/carrinho/' + obterClienteId() + (enderecoId ? '?enderecoId=' + enderecoId : '');

    try {
        const resposta = await fetch(url);
        const dados = await lerJson(resposta);

        if (!resposta.ok) {
            mostrarErroCarrinho('Não foi possível carregar o carrinho (erro ' + resposta.status + '). ' + (dados.erro || ''));
            return;
        }

        renderizarCarrinho(dados);
    } catch (erro) {
        console.error(erro);
        mostrarErroCarrinho('Não foi possível falar com o servidor.');
    }
}

function mostrarErroCarrinho(texto) {
    pararTemporizador();
    carrinhoTemItens = false;
    document.getElementById('avisos-carrinho').innerHTML = '';
    document.getElementById('aviso-prazo').style.display = 'none';
    document.getElementById('lista-itens').innerHTML = '<p class="mensagem-vazia"></p>';
    document.querySelector('#lista-itens p').textContent = texto;
}

function criarBanner(texto, classeExtra) {
    const banner = document.createElement('div');
    banner.className = 'banner-carrinho ' + (classeExtra || '');
    banner.textContent = texto;
    return banner;
}

function renderizarCarrinho(dados) {
    const avisos = document.getElementById('avisos-carrinho');
    const lista = document.getElementById('lista-itens');

    avisos.innerHTML = '';
    lista.innerHTML = '';
    carrinhoTemItens = dados.itens.length > 0;

    // RNF0042 / RN0032: itens removidos ou com quantidade ajustada
    dados.removidos.forEach(function (item) {
        const texto = item.motivo === 'EXPIROU'
            ? `O prazo de reserva terminou e "${item.nome}" foi removido do carrinho. Adicione novamente para comprar.`
            : `"${item.nome}" ficou indisponível e foi removido do carrinho.`;
        avisos.appendChild(criarBanner(texto, 'banner-erro'));
    });

    dados.ajustados.forEach(function (item) {
        avisos.appendChild(criarBanner(
            `A quantidade de "${item.nome}" foi ajustada de ${item.quantidadeAnterior} para ${item.quantidadeNova} por causa do estoque.`));
    });

    if (!carrinhoTemItens) {
        lista.innerHTML = '<p class="mensagem-vazia">Seu carrinho está vazio. <a href="/home">Continuar comprando</a></p>';
    }

    dados.itens.forEach(function (item) {
        const linha = document.createElement('div');
        linha.className = 'item-carrinho';

        linha.innerHTML = `
            <img src="${escaparHtml(item.imagemUrl || IMAGEM_PADRAO)}" alt="${escaparHtml(item.nome)}"
                 onerror="this.onerror=null;this.src='${IMAGEM_PADRAO}'">
            <div class="item-info">
                <h3>${escaparHtml(item.nome)}</h3>
                <p class="item-categoria">${escaparHtml(item.categorias || '')}</p>
            </div>
            <div class="item-quantidade">
                <label>Qtd.</label>
                <input type="number" value="${item.quantidade}" min="1" max="${item.estoqueMaximo}">
            </div>
            <div class="item-preco">${formatarMoeda(item.totalItem)}</div>
            <button type="button" class="item-remover" title="Remover item"><i class="fa-solid fa-trash"></i></button>
        `;

        const campo = linha.querySelector('input');
        campo.addEventListener('change', () => alterarQuantidade(item.produtoId, campo.value));
        linha.querySelector('.item-remover').addEventListener('click', () => removerItem(item.produtoId));

        lista.appendChild(linha);
    });

    // Resumo do pedido
    document.getElementById('resumo-subtotal').textContent = formatarMoeda(dados.subtotal);
    document.getElementById('resumo-frete').textContent = dados.frete
        ? formatarMoeda(dados.frete.valor) + ' (' + dados.frete.regiao + ')'
        : 'Selecione um endereço';
    document.getElementById('btn-finalizar').classList.toggle('desabilitado', !carrinhoTemItens);

    valorCompraAtual = dados.total ?? dados.subtotal;

    // Carrinho vazio (esvaziado, expirado ou já comprado): os cupons aplicados deixam de valer
    if (!carrinhoTemItens && cuponsAplicados.length > 0) {
        cuponsAplicados = [];
        limparCuponsLocal(obterClienteId());
    }

    renderizarCuponsAplicados();
    renderizarTotais();

    espelharParaCheckout(dados.itens);

    iniciarTemporizador(carrinhoTemItens ? dados.segundosRestantes : 0);
}

// ---------- Cupons (RF0037 / RN0033 / RN0035 / RN0036) ----------

async function aplicarCupom() {
    const erroEl = document.getElementById('erro-cupom');
    const input = document.getElementById('input-cupom');
    erroEl.textContent = '';

    const codigo = input.value.trim().toUpperCase();

    if (!codigo) {
        erroEl.textContent = 'Digite o código do cupom.';
        return;
    }

    if (!carrinhoTemItens) {
        erroEl.textContent = 'Adicione itens ao carrinho antes de aplicar um cupom.';
        return;
    }

    if (cuponsAplicados.some(c => c.codigo === codigo)) {
        erroEl.textContent = 'Este cupom já foi aplicado.';
        return;
    }

    let dados;
    try {
        const resposta = await fetch('/api/cupons/' + encodeURIComponent(codigo) + '?clienteId=' + obterClienteId());
        dados = await lerJson(resposta);

        if (!resposta.ok) {
            erroEl.textContent = dados.erro || 'Cupom inválido (erro ' + resposta.status + ').';
            return;
        }
    } catch (erro) {
        console.error(erro);
        erroEl.textContent = 'Não foi possível consultar o cupom: ' + erro.message;
        return;
    }

    // RN0033: apenas um cupom promocional por compra
    if (dados.tipo === 'promocional' && cuponsAplicados.some(c => c.tipo === 'promocional')) {
        erroEl.textContent = 'Apenas um cupom promocional pode ser usado por compra.';
        return;
    }

    // RN0036: não permite cupom desnecessário (os já aplicados já cobrem a compra)
    const somaAtual = cuponsAplicados.reduce((soma, c) => soma + c.valor, 0);
    if (somaAtual >= valorCompraAtual) {
        erroEl.textContent = 'Os cupons já aplicados cobrem o valor da compra. Não é necessário adicionar outro.';
        return;
    }

    cuponsAplicados.push({ codigo: dados.codigo, tipo: dados.tipo, valor: Number(dados.valor) });
    salvarCuponsLocal(obterClienteId(), cuponsAplicados);

    input.value = '';
    renderizarCuponsAplicados();
    renderizarTotais();
}

function removerCupom(codigo) {
    cuponsAplicados = cuponsAplicados.filter(c => c.codigo !== codigo);
    salvarCuponsLocal(obterClienteId(), cuponsAplicados);

    renderizarCuponsAplicados();
    renderizarTotais();
}

function renderizarCuponsAplicados() {
    const container = document.getElementById('cupons-aplicados');
    container.innerHTML = '';

    cuponsAplicados.forEach(function (cupom) {
        const tag = document.createElement('span');
        tag.className = 'tag-cupom-aplicado';
        tag.appendChild(document.createTextNode(`${cupom.codigo} — ${formatarMoeda(cupom.valor)} `));

        const botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'remover-cupom-aplicado';
        botao.title = 'Remover cupom';
        botao.textContent = '×';
        botao.addEventListener('click', () => removerCupom(cupom.codigo));

        tag.appendChild(botao);
        container.appendChild(tag);
    });
}

// Desconto, total e aviso de cupom de troca (RN0035 / RN0036)
function renderizarTotais() {
    const somaCupons = cuponsAplicados.reduce((soma, c) => soma + c.valor, 0);

    // RN0035: usa sempre o valor máximo dos cupons, limitado ao valor da compra
    const desconto = Math.round(Math.min(somaCupons, valorCompraAtual) * 100) / 100;
    const excedente = Math.round(Math.max(somaCupons - valorCompraAtual, 0) * 100) / 100;
    const total = Math.round((valorCompraAtual - desconto) * 100) / 100;

    document.getElementById('resumo-desconto').textContent = '— ' + formatarMoeda(desconto);
    document.getElementById('resumo-total').textContent = formatarMoeda(total);

    // RN0036: se os cupons superam a compra, a diferença vira um cupom de troca
    const aviso = document.getElementById('resumo-excedente');
    if (excedente > 0) {
        aviso.style.display = 'block';
        aviso.textContent = `Os cupons superam o valor da compra: um cupom de troca de ${formatarMoeda(excedente)} será gerado com a diferença.`;
    } else {
        aviso.style.display = 'none';
    }
}

// PONTE com o checkout: o pagamento.js lê o carrinho de localStorage['carrinho_twingohub'] (ver carrinhoLocal.js).
// Aqui gravamos nesse mesmo formato o carrinho REAL (do banco), para o checkout enxergar os mesmos itens.
// Quando o pagamento passar a ler GET /api/carrinho/:clienteId direto, esta função pode ser apagada.
function espelharParaCheckout(itens) {
    try {
        const formatoLocal = itens.map(item => ({
            produtoId: item.produtoId,
            nomeProduto: item.nome,
            precoUnitario: item.precoUnitario,
            quantidade: item.quantidade,
        }));
        localStorage.setItem('carrinho_twingohub', JSON.stringify(formatoLocal));
    } catch (erro) {
        // localStorage indisponível: o checkout apenas não vai enxergar o carrinho
    }
}

// RN0044: contagem regressiva do prazo; destaca quando faltam 5 minutos ou menos
function iniciarTemporizador(segundos) {
    pararTemporizador();

    const aviso = document.getElementById('aviso-prazo');

    if (segundos <= 0) {
        aviso.style.display = 'none';
        return;
    }

    let restante = segundos;

    function atualizar() {
        const minutos = String(Math.floor(restante / 60)).padStart(2, '0');
        const seg = String(restante % 60).padStart(2, '0');

        aviso.style.display = 'flex';
        aviso.innerHTML = '<i class="fa-regular fa-clock"></i> ';
        aviso.appendChild(document.createTextNode(
            `Itens reservados por mais ${minutos}:${seg}. Finalize a compra antes que voltem ao estoque geral.`));
        aviso.classList.toggle('prazo-urgente', restante <= 300);

        if (restante <= 0) {
            pararTemporizador();
            carregarCarrinho(); // o servidor remove os itens vencidos e devolve o aviso
            return;
        }
        restante--;
    }

    atualizar();
    temporizador = setInterval(atualizar, 1000);
}

function pararTemporizador() {
    if (temporizador) {
        clearInterval(temporizador);
        temporizador = null;
    }
}

// RF0032: altera a quantidade (PUT)
async function alterarQuantidade(produtoId, quantidade) {
    const resposta = await fetch('/api/carrinho/' + obterClienteId() + '/itens/' + produtoId, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantidade: Number(quantidade) }),
    });

    if (!resposta.ok) {
        const dados = await lerJson(resposta);
        mostrarAviso(dados.erro || 'Não foi possível alterar a quantidade.', 'erro');
    }

    carregarCarrinho(); // recarrega sempre, para voltar ao valor válido em caso de erro
}

// RF0031: remove o item (DELETE)
async function removerItem(produtoId) {
    const resposta = await fetch('/api/carrinho/' + obterClienteId() + '/itens/' + produtoId, { method: 'DELETE' });

    if (!resposta.ok) {
        const dados = await lerJson(resposta);
        mostrarAviso(dados.erro || 'Não foi possível remover o item.', 'erro');
    }

    carregarCarrinho();
}