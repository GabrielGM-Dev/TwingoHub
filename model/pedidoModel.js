const db = require('../config/db');

async function criarPedido(dados) {
    const conexao = await db.getConnection();

    try {
        await conexao.beginTransaction();

        // RF0038: todo pedido nasce com EM_PROCESSAMENTO — sem validação de pagamento nesta fase
        const [resultadoPedido] = await conexao.query(
            `INSERT INTO pedidos (cliente_id, endereco_entrega_id, status, subtotal, frete, desconto, total)
            VALUES (?, ?, 'EM_PROCESSAMENTO', ?, ?, ?, ?)`,
            [dados.clienteId, dados.enderecoEntregaId, dados.subtotal, dados.frete, dados.desconto, dados.total]
        );

        const pedidoId = resultadoPedido.insertId;

        for (const item of dados.itens) {
            await conexao.query(
                `INSERT INTO itens_pedido (pedido_id, produto_id, nome_produto, quantidade, preco_unitario)
                VALUES (?, ?, ?, ?, ?)`,
                [pedidoId, item.produtoId, item.nomeProduto, item.quantidade, item.precoUnitario]
            );
            // Baixa de estoque (RF0053) fica fora do escopo desta entrega — não implementada aqui de propósito
        }

        for (const pagamento of dados.pagamentos) {
            await conexao.query(
                `INSERT INTO pagamentos (pedido_id, tipo, cartao_id, codigo_cupom, valor)
                VALUES (?, ?, ?, ?, ?)`,
                [pedidoId, pagamento.tipo, pagamento.cartaoId || null, pagamento.codigoCupom || null, pagamento.valor]
            );
        }

        await conexao.commit();
        return { pedidoId, status: 'EM_PROCESSAMENTO' };

    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }
}

async function buscarPedidosPorCliente(clienteId) {
    const [pedidos] = await db.query(
        `SELECT id, status, motivo_status, subtotal, frete, desconto, total, criado_em
        FROM pedidos WHERE cliente_id = ? ORDER BY criado_em DESC`,
        [clienteId]
    );

    for (const pedido of pedidos) {
        const [itens] = await db.query(
            'SELECT id, produto_id, nome_produto, quantidade, preco_unitario FROM itens_pedido WHERE pedido_id = ?',
            [pedido.id]
        );

        // Cada item traz as suas solicitações de troca (uma por unidade escolhida)
        const [trocas] = await db.query(
            'SELECT id, item_pedido_id, status, quantidade FROM trocas WHERE pedido_id = ? AND item_pedido_id IS NOT NULL ORDER BY id',
            [pedido.id]
        );

        for (const item of itens) {
            item.trocas = trocas.filter((troca) => troca.item_pedido_id === item.id);
        }

        pedido.itens = itens;
    }

    return pedidos;
}

async function buscarPedidoPorId(pedidoId) {
    const [pedidos] = await db.query('SELECT * FROM pedidos WHERE id = ?', [pedidoId]);
    if (pedidos.length === 0) return null;

    const pedido = pedidos[0];

    const [itens] = await db.query('SELECT * FROM itens_pedido WHERE pedido_id = ?', [pedidoId]);

    // Pagamentos, já trazendo os dados do cartão quando aplicável (bandeira + final4)
    const [pagamentos] = await db.query(`
        SELECT p.*, c.bandeira, c.numero_final4
        FROM pagamentos p
        LEFT JOIN cartoes c ON c.id = p.cartao_id
        WHERE p.pedido_id = ?
    `, [pedidoId]);

    // Endereço de entrega completo
    const [enderecos] = await db.query('SELECT * FROM enderecos_entrega WHERE id = ?', [pedido.endereco_entrega_id]);
    const endereco = enderecos.length > 0 ? enderecos[0] : null;

    return { ...pedido, itens, pagamentos, endereco };
}

module.exports = { criarPedido, buscarPedidosPorCliente, buscarPedidoPorId };