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

    // Filtro por categoria: aceita ids (categoriaIds) e/ou nomes (categoriaNomes).
    // Com mais de uma categoria marcada, traz o produto que estiver em QUALQUER uma delas.
    const temIds = Array.isArray(filtros.categoriaIds) && filtros.categoriaIds.length > 0;
    const temNomes = Array.isArray(filtros.categoriaNomes) && filtros.categoriaNomes.length > 0;
    if (temIds || temNomes) {
        const condicoes = [];
        if (temIds) {
            condicoes.push(`pc2.categoria_id IN (${filtros.categoriaIds.map(() => '?').join(', ')})`);
            parametros.push(...filtros.categoriaIds);
        }
        if (temNomes) {
            condicoes.push(`c2.nome IN (${filtros.categoriaNomes.map(() => '?').join(', ')})`);
            parametros.push(...filtros.categoriaNomes);
        }
        sql += ` AND p.id IN (
            SELECT pc2.produto_id FROM produto_categoria pc2
            JOIN categorias c2 ON c2.id = pc2.categoria_id
            WHERE ${condicoes.join(' OR ')}
        )`;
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

    // Busca da loja (barra do topo): cada palavra digitada precisa aparecer no nome, na marca ou no código.
    // Ex.: "vela ngk" acha "Vela de ignição" da marca NGK. Maiúsculas/acentos seguem o collation do banco.
    if (Array.isArray(filtros.buscaTermos) && filtros.buscaTermos.length > 0) {
        filtros.buscaTermos.forEach((termo) => {
            // Escapa % e _ para o usuário não conseguir usar curingas do LIKE
            const padrao = `%${termo.replace(/[\\%_]/g, '\\$&')}%`;
            sql += ` AND (p.nome LIKE ? OR p.marca LIKE ? OR p.codigo LIKE ?)`;
            parametros.push(padrao, padrao, padrao);
        });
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

// Lista as categorias com a quantidade de produtos ATIVOS em cada uma (usado no filtro da loja)
async function listarCategorias() {
    const [linhas] = await db.query(`
        SELECT c.id, c.nome, COUNT(DISTINCT p.id) AS total_produtos
        FROM categorias c
        LEFT JOIN produto_categoria pc ON pc.categoria_id = c.id
        LEFT JOIN produtos p ON p.id = pc.produto_id AND p.ativo = TRUE
        GROUP BY c.id, c.nome
        ORDER BY c.nome
    `);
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
    listarCategorias,
};