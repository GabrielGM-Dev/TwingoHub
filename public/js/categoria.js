// Página de categoria da loja (/categoria): filtro por categoria e por faixa de preço.
// As categorias vêm de GET /api/categorias e os produtos de GET /api/produtos?categorias=1,2&precoMin=..&precoMax=..
// A barra de busca do topo também cai aqui: /categoria?busca=vela (o termo se soma aos filtros da lateral).
// Os filtros ficam na URL (ex.: /categoria?categorias=1,3&preco=50-150&busca=vela), então dá para recarregar ou compartilhar o link.
// Links antigos/de menu também funcionam por nome: /categoria?nome=Motor
// Funções reaproveitadas do loja.js: renderizarCards, escaparHtml.

let categoriasDisponiveis = [];
let termoBusca = '';

// Chamada pelo loja.js quando o usuário busca pela barra do topo estando nesta página.
// Busca nova pelo topo procura na loja inteira (desmarca categoria/preço); depois dá para refinar pela lateral.
window.buscarNaPagina = function (termo) {
    termoBusca = String(termo || '').trim();
    if (termoBusca) desmarcarFiltrosLaterais();
    aoMudarFiltro();
};

function desmarcarFiltrosLaterais() {
    document.querySelectorAll('input[name="categoria"]').forEach((caixa) => { caixa.checked = false; });
    document.querySelector('input[name="faixa-preco"][value=""]').checked = true;
}

document.addEventListener('DOMContentLoaded', async function () {
    await carregarCategorias();
    aplicarFiltrosDaUrl();

    // Filtra na hora em que o usuário marca/desmarca alguma opção
    document.getElementById('lista-categorias').addEventListener('change', aoMudarFiltro);
    document.querySelectorAll('input[name="faixa-preco"]').forEach(function (radio) {
        radio.addEventListener('change', aoMudarFiltro);
    });
    document.getElementById('btn-limpar-filtro').addEventListener('click', limparFiltros);
    // O "x" da etiqueta remove só a busca e mantém categoria/preço
    document.getElementById('btn-remover-busca').addEventListener('click', function () {
        termoBusca = '';
        aoMudarFiltro();
    });

    // Botão voltar/avançar do navegador: refaz o filtro com o que está na URL
    window.addEventListener('popstate', function () {
        aplicarFiltrosDaUrl();
    });
});

async function carregarCategorias() {
    const lista = document.getElementById('lista-categorias');

    try {
        const resposta = await fetch('/api/categorias');
        if (!resposta.ok) throw new Error('Erro ' + resposta.status);
        categoriasDisponiveis = await resposta.json();
    } catch (erro) {
        console.error(erro);
        lista.innerHTML = '<li class="filtro-carregando">Não foi possível carregar as categorias.</li>';
        return;
    }

    if (categoriasDisponiveis.length === 0) {
        lista.innerHTML = '<li class="filtro-carregando">Nenhuma categoria cadastrada.</li>';
        return;
    }

    lista.innerHTML = categoriasDisponiveis.map(function (categoria) {
        return `
            <li>
                <label>
                    <input type="checkbox" name="categoria" value="${categoria.id}">
                    ${escaparHtml(categoria.nome)}
                    <span class="filtro-contagem">(${Number(categoria.total_produtos) || 0})</span>
                </label>
            </li>
        `;
    }).join('');
}

// Lê a URL, marca os campos correspondentes e carrega os produtos
function aplicarFiltrosDaUrl() {
    const url = new URLSearchParams(window.location.search);
    const selecionados = new Set();

    // ?categorias=1,3
    (url.get('categorias') || '').split(',').forEach(function (id) {
        if (id.trim()) selecionados.add(String(Number(id)));
    });

    // ?nome=Motor (links do menu) — compara sem diferenciar maiúsculas/acentos
    url.getAll('nome').forEach(function (nome) {
        const encontrada = categoriasDisponiveis.find((c) => normalizar(c.nome) === normalizar(nome));
        if (encontrada) selecionados.add(String(encontrada.id));
    });

    document.querySelectorAll('input[name="categoria"]').forEach(function (caixa) {
        caixa.checked = selecionados.has(caixa.value);
    });

    termoBusca = (url.get('busca') || '').trim();

    const preco = url.get('preco') || '';
    const radio = document.querySelector(`input[name="faixa-preco"][value="${CSS.escape(preco)}"]`)
        || document.querySelector('input[name="faixa-preco"][value=""]');
    radio.checked = true;

    carregarProdutos();
}

function aoMudarFiltro() {
    atualizarUrl();
    carregarProdutos();
}

function limparFiltros() {
    desmarcarFiltrosLaterais();
    termoBusca = '';
    aoMudarFiltro();
}

function idsSelecionados() {
    return Array.from(document.querySelectorAll('input[name="categoria"]:checked')).map((caixa) => caixa.value);
}

function faixaSelecionada() {
    const faixa = document.querySelector('input[name="faixa-preco"]:checked');
    return faixa ? faixa.value : '';
}

// Guarda os filtros na URL sem recarregar a página
function atualizarUrl() {
    const url = new URLSearchParams();
    const ids = idsSelecionados();
    if (ids.length > 0) url.set('categorias', ids.join(','));
    if (faixaSelecionada()) url.set('preco', faixaSelecionada());
    if (termoBusca) url.set('busca', termoBusca);

    const novaUrl = window.location.pathname + (url.toString() ? '?' + url.toString() : '');
    history.pushState(null, '', novaUrl);
}

// Evita que uma resposta antiga (de um clique anterior) sobrescreva a mais recente
let requisicaoAtual = 0;

async function carregarProdutos() {
    const grid = document.getElementById('grid-produtos');
    const semProdutos = document.getElementById('sem-produtos');
    const contador = document.getElementById('contador-produtos');

    const ids = idsSelecionados();
    atualizarTitulo(ids);

    const parametros = new URLSearchParams();
    if (ids.length > 0) parametros.set('categorias', ids.join(','));
    if (termoBusca) parametros.set('busca', termoBusca);

    const faixa = faixaSelecionada();
    if (faixa) {
        // Faixas sem sobreposição: o mínimo entra e o máximo fica de fora (ex.: "50-150" = R$ 50,00 até R$ 149,99).
        // Assim uma peça de exatamente R$ 50,00 aparece só em "R$ 50,00 a R$ 149,99", e não em duas faixas.
        // A API usa precoMax inclusivo (o admin também usa), por isso a loja manda o máximo menos 1 centavo.
        const [min, max] = faixa.split('-');
        if (min) parametros.set('precoMin', min);
        if (max) parametros.set('precoMax', (Number(max) - 0.01).toFixed(2));
    }

    const numero = ++requisicaoAtual;

    try {
        const resposta = await fetch('/api/produtos?' + parametros.toString());
        if (!resposta.ok) throw new Error('Erro ' + resposta.status);

        const produtos = await resposta.json();
        if (numero !== requisicaoAtual) return;

        contador.textContent = produtos.length === 1 ? '1 produto' : produtos.length + ' produtos';

        if (produtos.length === 0) {
            grid.innerHTML = '';
            semProdutos.textContent = termoBusca
                ? `Nenhum produto encontrado para "${termoBusca}" com esses filtros.`
                : 'Nenhum produto encontrado com esses filtros.';
            semProdutos.style.display = 'block';
            return;
        }

        semProdutos.style.display = 'none';
        renderizarCards(grid, produtos);
    } catch (erro) {
        if (numero !== requisicaoAtual) return;
        console.error(erro);
        grid.innerHTML = '';
        contador.textContent = '';
        semProdutos.textContent = 'Não foi possível carregar os produtos.';
        semProdutos.style.display = 'block';
    }
}

function atualizarTitulo(ids) {
    const nomes = categoriasDisponiveis
        .filter((categoria) => ids.includes(String(categoria.id)))
        .map((categoria) => categoria.nome);

    const titulo = termoBusca
        ? `Resultados para "${termoBusca}"`
        : (nomes.length === 0 ? 'Todos os produtos' : nomes.join(', '));
    document.getElementById('titulo-categoria').textContent = titulo;
    document.title = titulo + ' | TwingoHub';

    // Etiqueta com o termo buscado (o "x" remove só a busca e mantém os outros filtros)
    const etiqueta = document.getElementById('etiqueta-busca');
    etiqueta.style.display = termoBusca ? 'inline-flex' : 'none';
    document.getElementById('texto-busca').textContent = termoBusca;

    // Mantém a barra do topo sincronizada (ex.: depois de voltar/avançar no navegador)
    document.querySelectorAll('.busca-input').forEach((campo) => { campo.value = termoBusca; });
}

function normalizar(texto) {
    return String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
}
