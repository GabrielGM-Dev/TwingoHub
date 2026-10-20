function adicionarAoCarrinhoLocal(produto, quantidade) {
    const carrinho = obterCarrinhoLocal();

    const existente = carrinho.find(item => item.produtoId === produto.id);
    if (existente) {
        existente.quantidade += quantidade;
    } else {
        carrinho.push({
            produtoId: produto.id,
            nomeProduto: produto.nome,
            precoUnitario: produto.valor_venda,
            quantidade,
        });
    }

    localStorage.setItem('carrinho_twingohub', JSON.stringify(carrinho));
}

function obterCarrinhoLocal() {
    const dados = localStorage.getItem('carrinho_twingohub');
    return dados ? JSON.parse(dados) : [];
}

function limparCarrinhoLocal() {
    localStorage.removeItem('carrinho_twingohub');
}