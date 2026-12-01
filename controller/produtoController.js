const produtoModel = require('../model/produtoModel');

function paraLista(valor) {
    if (valor === undefined || valor === null || valor === '') return [];
    const itens = Array.isArray(valor) ? valor : [valor];
    return itens
        .flatMap((item) => String(item).split(','))
        .map((item) => item.trim())
        .filter(Boolean);
}

function paraIds(valor) {
    const ids = paraLista(valor).map(Number).filter((n) => Number.isInteger(n) && n > 0);
    return [...new Set(ids)];
}

async function listarProdutos(req, res) {
    try {
        const filtros = {
            categoriaIds: paraIds(req.query.categorias),
            categoriaNomes: [...new Set(paraLista(req.query.categoria))],
            precoMin: req.query.precoMin,
            precoMax: req.query.precoMax,
            estoque: req.query.estoque,
            nome: req.query.nome,
            buscaTermos: String(Array.isArray(req.query.busca) ? req.query.busca.join(' ') : (req.query.busca || ''))
                .split(/\s+/)
                .map((termo) => termo.slice(0, 50))
                .filter(Boolean)
                .slice(0, 8),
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

async function listarCategorias(req, res) {
    try {
        const categorias = await produtoModel.listarCategorias();
        res.json(categorias);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao listar categorias' });
    }
}

module.exports = {
    listarCategorias,
    listarProdutos,
    buscarProdutoPorId,
};