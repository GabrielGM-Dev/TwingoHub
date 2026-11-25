// Funções compartilhadas pelas páginas da loja (home, categoria, detalhes do produto e carrinho).

// Ainda não existe login de verdade (o login.js é um mock), então o cliente é definido assim:
//   1) ?cliente=2 na URL (e fica salvo no navegador), 2) o que já estava salvo, 3) este cliente de teste.
// Troque o valor abaixo pelo id de um cliente que exista na sua tabela clientes.
const CLIENTE_TESTE_ID = 1;
const IMAGEM_PADRAO = '/images/kitCorreia.png';

function obterClienteId() {
    const daUrl = new URLSearchParams(window.location.search).get('cliente');
    try {
        if (daUrl) {
            localStorage.setItem('clienteId', daUrl);
            return Number(daUrl);
        }
        const salvo = localStorage.getItem('clienteId');
        if (salvo) return Number(salvo);
    } catch (erro) {
        // localStorage indisponível: usa o cliente de teste
    }
    return CLIENTE_TESTE_ID;
}

function formatarMoeda(valor) {
    return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// Evita que texto vindo do banco (nome de produto etc.) quebre o HTML
function escaparHtml(texto) {
    return String(texto ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Lê o JSON da resposta; se vier algo que não é JSON (ex.: página de erro 404), devolve objeto vazio
async function lerJson(resposta) {
    try {
        return await resposta.json();
    } catch (erro) {
        return {};
    }
}

// Mensagem rápida no canto da tela (tipo: 'sucesso' ou 'erro')
function mostrarAviso(texto, tipo) {
    const aviso = document.createElement('div');
    aviso.className = 'aviso-loja aviso-' + (tipo || 'sucesso');
    aviso.textContent = texto;
    document.body.appendChild(aviso);
    setTimeout(() => aviso.remove(), 4000);
}

// RF0031: adiciona um produto ao carrinho do cliente (POST /api/carrinho/:clienteId/itens)
async function adicionarAoCarrinho(produtoId, quantidade) {
    try {
        const resposta = await fetch('/api/carrinho/' + obterClienteId() + '/itens', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ produtoId: Number(produtoId), quantidade: Number(quantidade || 1) }),
        });
        const resultado = await lerJson(resposta);

        if (!resposta.ok) {
            mostrarAviso(resultado.erro || 'Não foi possível adicionar ao carrinho (erro ' + resposta.status + ').', 'erro');
            return false;
        }

        mostrarAviso('Produto adicionado ao carrinho.', 'sucesso');
        return true;
    } catch (erro) {
        console.error(erro);
        mostrarAviso('Não foi possível falar com o servidor.', 'erro');
        return false;
    }
}

// Desenha os cards de produto (usado na home e na página de categoria)
function renderizarCards(container, produtos) {
    container.innerHTML = '';

    produtos.forEach(function (produto) {
        const semEstoque = produto.quantidade_estoque <= 0;
        const card = document.createElement('div');
        card.className = 'produto-card';

        card.innerHTML = `
            <a href="/produto-detalhes?id=${produto.id}" class="produto-link">
                <img src="${escaparHtml(produto.imagem_url || IMAGEM_PADRAO)}" alt="${escaparHtml(produto.nome)}"
                     onerror="this.onerror=null;this.src='${IMAGEM_PADRAO}'">
                <h3>${escaparHtml(produto.nome)}</h3>
                <p class="produto-categoria">${escaparHtml(produto.categorias || '')}</p>
                <p class="produto-preco">${formatarMoeda(produto.valor_venda)}</p>
            </a>
            <button class="btn-comprar" ${semEstoque ? 'disabled' : ''}>${semEstoque ? 'Indisponível' : 'Adicionar'}</button>
        `;

        card.querySelector('.btn-comprar').addEventListener('click', () => adicionarAoCarrinho(produto.id, 1));
        container.appendChild(card);
    });
}

// Menu "Categorias" do topo: troca os links fixos pelas categorias que existem no banco.
// Se a API falhar, os links escritos no HTML continuam valendo.
async function preencherMenuCategorias() {
    const menus = document.querySelectorAll('.dropdown-conteudo');
    if (menus.length === 0) return;

    try {
        const resposta = await fetch('/api/categorias');
        if (!resposta.ok) return;
        const categorias = await resposta.json();
        if (!Array.isArray(categorias) || categorias.length === 0) return;

        const links = categorias.map((categoria) =>
            `<a href="/categoria?categorias=${encodeURIComponent(categoria.id)}">${escaparHtml(categoria.nome)}</a>`
        ).join('') + '<a href="/categoria">Ver todas</a>';

        menus.forEach((menu) => { menu.innerHTML = links; });
    } catch (erro) {
        console.error(erro);
    }
}

document.addEventListener('DOMContentLoaded', preencherMenuCategorias);

// Barra de busca do topo ("Buscar peças..."): Enter ou clique na lupa abre /categoria?busca=termo.
// Na própria página de categoria, quem cuida da busca é o categoria.js (sem recarregar a página),
// que registra a função window.buscarNaPagina.
function iniciarBuscaTopo() {
    document.querySelectorAll('.busca').forEach(function (caixa) {
        const campo = caixa.querySelector('.busca-input');
        const botao = caixa.querySelector('.busca-btn');
        if (!campo) return;

        campo.setAttribute('aria-label', 'Buscar peças');
        if (botao) botao.setAttribute('aria-label', 'Buscar');

        // Mostra o termo atual na barra quando a página foi aberta por uma busca
        const termoDaUrl = new URLSearchParams(window.location.search).get('busca');
        if (termoDaUrl) campo.value = termoDaUrl;

        function buscar() {
            const termo = campo.value.trim();

            if (typeof window.buscarNaPagina === 'function') {
                window.buscarNaPagina(termo);
                return;
            }
            if (!termo) {
                campo.focus();
                return;
            }
            window.location.href = '/categoria?busca=' + encodeURIComponent(termo);
        }

        campo.addEventListener('keydown', function (evento) {
            if (evento.key === 'Enter') {
                evento.preventDefault();
                buscar();
            }
        });
        if (botao) botao.addEventListener('click', buscar);
    });
}

document.addEventListener('DOMContentLoaded', iniciarBuscaTopo);
