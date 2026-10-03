const db = require('../config/db');

// Lista produtos, aplicando filtros dinamicamente conforme o que foi enviado na URL
async function listarProdutos(filtros) {
    let sql = `
        SELECT p.id, p.codigo, p.nome, p.valor_venda, p.quantidade_estoque, p.ativo, p.imagem_url,
               GROUP_CONCAT(c.nome SEPARATOR ', ') AS categorias
        FROM produtos p
        LEFT JOIN produto_categoria pc ON pc.produto_id = p.id
        LEFT JOIN categorias c ON c.id = pc.categoria_id
        WHERE 1=1
    `;
    const parametros = [];

    // Filtro por categoria (nome da categoria)
    if (filtros.categoria) {
        sql += ` AND p.id IN (
            SELECT pc2.produto_id FROM produto_categoria pc2
            JOIN categorias c2 ON c2.id = pc2.categoria_id
            WHERE c2.nome = ?
        )`;
        parametros.push(filtros.categoria);
    }

    // Filtro por faixa de preço
    if (filtros.precoMin) {
        sql += ` AND p.valor_venda >= ?`;
        parametros.push(filtros.precoMin);
    }
    if (filtros.precoMax) {
        sql += ` AND p.valor_venda <= ?`;
        parametros.push(filtros.precoMax);
    }

    // Filtro por status de estoque (mesmas faixas usadas nos badges do admin)
    if (filtros.estoque === 'zerado') {
        sql += ` AND p.quantidade_estoque = 0`;
    } else if (filtros.estoque === 'baixo') {
        sql += ` AND p.quantidade_estoque > 0 AND p.quantidade_estoque <= 5`;
    } else if (filtros.estoque === 'ok') {
        sql += ` AND p.quantidade_estoque > 5`;
    }

    // Busca por nome (parcial, case-insensitive)
    if (filtros.nome) {
        sql += ` AND p.nome LIKE ?`;
        parametros.push(`%${filtros.nome}%`);
    }

    // Por padrão, só mostra produtos ativos (a não ser que o admin peça explicitamente os inativos)
    if (filtros.status === 'inativo') {
        sql += ` AND p.ativo = FALSE`;
    } else if (filtros.status !== 'todos') {
        sql += ` AND p.ativo = TRUE`;
    }

    sql += ` GROUP BY p.id ORDER BY p.nome`;

    const [linhas] = await db.query(sql, parametros);
    return linhas;
}

// Busca um produto específico, com todos os detalhes + lista de categorias.
// Lista as colunas de propósito: valor_custo é dado interno e não pode sair na rota pública.
async function buscarProdutoPorId(produtoId) {
    const [produtos] = await db.query(
        `SELECT id, codigo, nome, descricao, marca, codigo_barras, valor_venda,
                quantidade_estoque, ativo, imagem_url
         FROM produtos WHERE id = ?`,
        [produtoId]
    );

    if (produtos.length === 0) {
        return null;
    }

    const produto = produtos[0];

    const [categorias] = await db.query(`
        SELECT c.id, c.nome
        FROM categorias c
        JOIN produto_categoria pc ON pc.categoria_id = c.id
        WHERE pc.produto_id = ?
    `, [produtoId]);

    return { ...produto, categorias };
}

module.exports = {
    listarProdutos,
    buscarProdutoPorId,
};