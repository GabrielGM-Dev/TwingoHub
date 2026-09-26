const produtoModel = require('../model/produtoModel');

async function listarProdutos(req, res) {
    try {
        const filtros = {
            categoria: req.query.categoria,
            precoMin: req.query.precoMin,
            precoMax: req.query.precoMax,
            estoque: req.query.estoque,
            nome: req.query.nome,
            status: req.query.status,
        };

        const produtos = await produtoModel.listarProdutos(filtros);
        res.json(produtos);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao listar produtos' });
    }
}

async function buscarProdutoPorId(req, res) {
    try {
        const produto = await produtoModel.buscarProdutoPorId(req.params.id);

        if (!produto) {
            return res.status(404).json({ erro: 'Produto não encontrado' });
        }

        res.json(produto);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao buscar produto' });
    }
}

module.exports = {
    listarProdutos,
    buscarProdutoPorId,
};