const db = require('../config/db');
const { PEDIDO } = require('./statusPedido');

// Nomes das tabelas e colunas de categoria
const CATEGORIA = { tabela: 'categorias', id: 'id', nome: 'nome' };
const VINCULO = { tabela: 'produto_categoria', produto: 'produto_id', categoria: 'categoria_id' };

async function listarCategorias() {
    const [linhas] = await db.query(
        `SELECT ${CATEGORIA.id} AS id, ${CATEGORIA.nome} AS nome
         FROM ${CATEGORIA.tabela}
         ORDER BY ${CATEGORIA.id}`
    );
    return linhas;
}

async function categoriasPorIds(ids) {
    const [linhas] = await db.query(
        `SELECT ${CATEGORIA.id} AS id, ${CATEGORIA.nome} AS nome
         FROM ${CATEGORIA.tabela}
         WHERE ${CATEGORIA.id} IN (?)
         ORDER BY ${CATEGORIA.id}`,
        [ids]
    );
    return linhas;
}

async function totaisPorMesECategoria({ inicioData, fimExclusivo, categoriaIds }) {
    const [linhas] = await db.query(
        `SELECT DATE_FORMAT(p.criado_em, '%Y-%m') AS mes,
                vc.${VINCULO.categoria} AS categoria_id,
                SUM(i.quantidade * i.preco_unitario) AS total
         FROM pedidos p
         JOIN itens_pedido i ON i.pedido_id = p.id
         JOIN ${VINCULO.tabela} vc ON vc.${VINCULO.produto} = i.produto_id
         WHERE p.status = ?
           AND p.criado_em >= ? AND p.criado_em < ?
           AND vc.${VINCULO.categoria} IN (?)
         GROUP BY mes, vc.${VINCULO.categoria}`,
        [PEDIDO.ENTREGUE, inicioData, fimExclusivo, categoriaIds]
    );
    return linhas;
}

module.exports = { listarCategorias, categoriasPorIds, totaisPorMesECategoria };