document.addEventListener('DOMContentLoaded', function () {
    carregarProdutos();
});

async function carregarProdutos() {
    const parametros = new URLSearchParams();
    parametros.set('categoria', 'Motor');

    const faixaSelecionada = document.querySelector('input[name="faixa-preco"]:checked').value;
    if (faixaSelecionada) {
        const [min, max] = faixaSelecionada.split('-');
        if (min) parametros.set('precoMin', min);
        if (max) parametros.set('precoMax', max);
    }

    const resposta = await fetch('/api/produtos?' + parametros.toString());
    const produtos = await resposta.json();

    renderizarProdutos(produtos);
}

function renderizarProdutos(produtos) {
    const grid = document.getElementById('grid-produtos');
    const semProdutos = document.getElementById('sem-produtos');

    grid.innerHTML = '';

    if (produtos.length === 0) {
        semProdutos.style.display = 'block';
        return;
    }
    semProdutos.style.display = 'none';

    produtos.forEach(function (produto) {
        const card = document.createElement('div');
        card.className = 'produto-card';

        const precoFormatado = Number(produto.valor_venda).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

        card.innerHTML = `
            <a href="/produto-detalhes?id=${produto.id}" class="produto-link">
                <img src="${produto.imagem_url}" alt="${produto.nome}">
                <h3>${produto.nome}</h3>
                <p class="produto-categoria">${produto.categorias || ''}</p>
                <p class="produto-preco">${precoFormatado}</p>
            </a>
            <button class="btn-comprar" ${produto.quantidade_estoque === 0 ? 'disabled' : ''}>
                ${produto.quantidade_estoque === 0 ? 'Sem estoque' : 'Adicionar'}
            </button>
        `;
        
        // dentro de renderizarProdutos, no botão:
        card.querySelector('.btn-comprar').addEventListener('click', function () {
            adicionarAoCarrinhoLocal(produto, 1);
            alert('Adicionado ao carrinho!');
        });

        grid.appendChild(card);
    });
}



function aplicarFiltros() {
    carregarProdutos();
}