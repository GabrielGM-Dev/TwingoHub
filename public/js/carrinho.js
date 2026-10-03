// Carrinho: tudo vem de GET /api/carrinho/:clienteId (itens, prazo, subtotal, frete e total)
let temporizador = null;
let carrinhoTemItens = false;

document.addEventListener('DOMContentLoaded', async function () {
    document.getElementById('btn-calcular-frete').addEventListener('click', carregarCarrinho);
    document.getElementById('endereco-frete').addEventListener('change', carregarCarrinho);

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
    document.getElementById('resumo-total').textContent = formatarMoeda(dados.total ?? dados.subtotal);
    document.getElementById('btn-finalizar').classList.toggle('desabilitado', !carrinhoTemItens);

    espelharParaCheckout(dados.itens);

    iniciarTemporizador(carrinhoTemItens ? dados.segundosRestantes : 0);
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
