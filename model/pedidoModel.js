const db = require('../config/db');
const { autorizarPagamentoCartao } = require('./gatewayFake');

// Cria um pedido completo: itens + pagamentos, tudo em uma transação (igual fizemos no cadastro de cliente)
async function criarPedido(dados) {
    const conexao = await db.getConnection();

    try {
        await conexao.beginTransaction();

        // RN0038: status inicial de todo pedido é EM_PROCESSAMENTO
        const [resultadoPedido] = await conexao.query(
            `INSERT INTO pedidos (cliente_id, endereco_entrega_id, status, subtotal, frete, desconto, total)
            VALUES (?, ?, 'EM_PROCESSAMENTO', ?, ?, ?, ?)`,
            [dados.clienteId, dados.enderecoEntregaId, dados.subtotal, dados.frete, dados.desconto, dados.total]
        );

        const pedidoId = resultadoPedido.insertId;

        // Insere cada item do pedido (snapshot do produto no momento da compra)
        for (const item of dados.itens) {
            await conexao.query(
                `INSERT INTO itens_pedido (pedido_id, produto_id, nome_produto, quantidade, preco_unitario)
                VALUES (?, ?, ?, ?, ?)`,
                [pedidoId, item.produtoId, item.nomeProduto, item.quantidade, item.precoUnitario]
            );

            // RF0053: dá baixa no estoque do produto vendido
            await conexao.query(
                `UPDATE produtos SET quantidade_estoque = quantidade_estoque - ? WHERE id = ?`,
                [item.quantidade, item.produtoId]
            );
        }

        // Processa cada forma de pagamento (pode ser mais de um cartão + cupom, RN0034)
        let algumaRecusada = false;

        for (const pagamento of dados.pagamentos) {
            let status = 'aprovado';
            let codigoAutorizacao = null;

            if (pagamento.tipo === 'cartao') {
                const resultado = autorizarPagamentoCartao(pagamento.numeroFinal4, pagamento.valor);
                status = resultado.aprovado ? 'aprovado' : 'recusado';
                codigoAutorizacao = resultado.codigoAutorizacao;

                if (!resultado.aprovado) algumaRecusada = true;
            }

            await conexao.query(
                `INSERT INTO pagamentos (pedido_id, tipo, cartao_id, valor, status, codigo_autorizacao)
                VALUES (?, ?, ?, ?, ?, ?)`,
                [pedidoId, pagamento.tipo, pagamento.cartaoId || null, pagamento.valor, status, codigoAutorizacao]
            );
        }

        // RN0038: se alguma forma de pagamento foi recusada, o pedido inteiro vira REPROVADA
        const statusFinal = algumaRecusada ? 'REPROVADA' : 'EM_PROCESSAMENTO';
        await conexao.query(`UPDATE pedidos SET status = ? WHERE id = ?`, [statusFinal, pedidoId]);

        await conexao.commit();
        return { pedidoId, status: statusFinal };

    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }
}

// RF0025: histórico de compras do cliente
async function buscarPedidosPorCliente(clienteId) {
    const [pedidos] = await db.query(
        `SELECT id, status, subtotal, frete, desconto, total, criado_em
        FROM pedidos WHERE cliente_id = ? ORDER BY criado_em DESC`,
        [clienteId]
    );

    // Para cada pedido, busca os itens (evita N+1 "manual" fazendo uma query por pedido — aceitável para o volume de um protótipo)
    for (const pedido of pedidos) {
        const [itens] = await db.query(
            `SELECT produto_id, nome_produto, quantidade, preco_unitario FROM itens_pedido WHERE pedido_id = ?`,
            [pedido.id]
        );
        pedido.itens = itens;
    }

    return pedidos;
}

// Detalhe de um pedido específico (itens + pagamentos)
async function buscarPedidoPorId(pedidoId) {
    const [pedidos] = await db.query('SELECT * FROM pedidos WHERE id = ?', [pedidoId]);
    if (pedidos.length === 0) return null;

    const pedido = pedidos[0];

    const [itens] = await db.query('SELECT * FROM itens_pedido WHERE pedido_id = ?', [pedidoId]);
    const [pagamentos] = await db.query('SELECT * FROM pagamentos WHERE pedido_id = ?', [pedidoId]);

    return { ...pedido, itens, pagamentos };
}

module.exports = {
    criarPedido,
    buscarPedidosPorCliente,
    buscarPedidoPorId,
};