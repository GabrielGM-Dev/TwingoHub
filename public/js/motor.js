// Listagem da categoria Motor: dados vêm de GET /api/produtos e o "Adicionar" usa o carrinho REAL
// (adicionarAoCarrinho, do loja.js, que chama POST /api/carrinho/:clienteId/itens).
// Funções reaproveitadas do loja.js: adicionarAoCarrinho, formatarMoeda, escaparHtml, IMAGEM_PADRAO.

document.addEventListener('DOMContentLoaded', function () {
    document.getElementById('btn-aplicar-filtro').addEventListener('click', carregarProdutos);
    carregarProdutos();
});

async function carregarProdutos() {
    const grid = document.getElementById('grid-produtos');
    const semProdutos = document.getElementById('sem-produtos');

    const parametros = new URLSearchParams();
    parametros.set('categoria', 'Motor');

    const faixa = document.querySelector('input[name="faixa-preco"]:checked');
    if (faixa && faixa.value) {
        const [min, max] = faixa.value.split('-');
        if (min) parametros.set('precoMin', min);
        if (max) parametros.set('precoMax', max);
    }

    try {
        const resposta = await fetch('/api/produtos?' + parametros.toString());
        if (!resposta.ok) throw new Error('Erro ' + resposta.status);

        const produtos = await resposta.json();
        renderizarProdutos(produtos);
    } catch (erro) {
        console.error(erro);
        grid.innerHTML = '';
        semProdutos.textContent = 'Não foi possível carregar os produtos.';
        semProdutos.style.display = 'block';
    }
}

function renderizarProdutos(produtos) {
    const grid = document.getElementById('grid-produtos');
    const semProdutos = document.getElementById('sem-produtos');

    grid.innerHTML = '';

    if (produtos.length === 0) {
        semProdutos.textContent = 'Nenhum produto encontrado com esses filtros.';
        semProdutos.style.display = 'block';
        return;
    }
    semProdutos.style.display = 'none';

    produtos.forEach(function (produto) {
        const semEstoque = Number(produto.quantidade_estoque) <= 0;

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
            <button type="button" class="btn-comprar" ${semEstoque ? 'disabled' : ''}>
                ${semEstoque ? 'Sem estoque' : 'Adicionar'}
            </button>
        `;

        const botao = card.querySelector('.btn-comprar');

        botao.addEventListener('click', async function () {
            // Trava o botão durante a requisição para um clique duplo não adicionar duas unidades
            botao.disabled = true;
            await adicionarAoCarrinho(produto.id, 1);
            botao.disabled = false;
        });

        grid.appendChild(card);
    });
}