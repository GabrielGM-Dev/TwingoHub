// model/pedidoStatusModel.js
// Mudanças de status do pedido (RN0037 a RN0040 e cancelamento).
// Cada mudança é um UPDATE condicional ("WHERE status = <esperado>"): se o pedido já mudou, nada é alterado
// e o servidor responde 409. Isso impede duas ações simultâneas de pularem etapas.
const db = require('../config/db');
const logModel = require('./logModel');
const operadoraCartao = require('./operadoraCartao');
const { PEDIDO, erroNegocio } = require('./statusPedido');

// Lista para a tela de pedidos do admin, com filtro opcional por status
async function listarPedidos(status) {
    let sql = `SELECT p.id, p.cliente_id, c.nome AS cliente_nome, p.status, p.motivo_status, p.total, p.criado_em
               FROM pedidos p
               JOIN clientes c ON c.id = p.cliente_id`;
    const parametros = [];

    if (status) {
        sql += ' WHERE p.status = ?';
        parametros.push(status);
    }

    sql += ' ORDER BY p.id DESC';

    const [linhas] = await db.query(sql, parametros);
    return linhas;
}

async function reprovar(pedidoId, motivo) {
    await db.query(
        'UPDATE pedidos SET status = ?, motivo_status = ? WHERE id = ? AND status = ?',
        [PEDIDO.REPROVADA, motivo, pedidoId, PEDIDO.EM_PROCESSAMENTO]
    );
    await logModel.registrarLog('admin', 'REPROVAR_PEDIDO', 'pedidos', pedidoId, { status: PEDIDO.REPROVADA, motivo });

    return { pedidoId, status: PEDIDO.REPROVADA, motivo };
}

// RN0037 e RN0038: valida a forma de pagamento e aprova ou reprova o pedido.
// RN0028/RF0053: a baixa em estoque só acontece aqui, quando a compra é efetivada (aprovada).
async function validarPagamento(pedidoId) {
    const [pedidos] = await db.query('SELECT id, status FROM pedidos WHERE id = ?', [pedidoId]);

    if (pedidos.length === 0) {
        throw erroNegocio(404, 'Pedido não encontrado');
    }
    if (pedidos[0].status !== PEDIDO.EM_PROCESSAMENTO) {
        throw erroNegocio(409, 'Só é possível validar o pagamento de pedidos EM PROCESSAMENTO');
    }

    const [pagamentos] = await db.query(
        `SELECT p.tipo, p.codigo_cupom, c.numero_final4
         FROM pagamentos p
         LEFT JOIN cartoes c ON c.id = p.cartao_id
         WHERE p.pedido_id = ?`,
        [pedidoId]
    );

    // RN0037: cupons verdadeiros e cartões aceitos pela operadora (simulada)
    for (const pagamento of pagamentos) {
        if (pagamento.tipo === 'cartao') {
            if (!operadoraCartao.autorizar(pagamento.numero_final4).aprovado) {
                return reprovar(pedidoId, 'Cartão recusado pela operadora');
            }
        } else {
            const [cupons] = await db.query('SELECT id FROM cupons WHERE codigo = ?', [pagamento.codigo_cupom]);
            if (cupons.length === 0) {
                return reprovar(pedidoId, 'Cupom inválido');
            }
        }
    }

    const [itens] = await db.query('SELECT produto_id, quantidade FROM itens_pedido WHERE pedido_id = ?', [pedidoId]);

    const conexao = await db.getConnection();
    let faltouEstoque = false;

    try {
        await conexao.beginTransaction();

        // "Reserva" o pedido: só uma chamada consegue sair de EM_PROCESSAMENTO
        const [reservado] = await conexao.query(
            'UPDATE pedidos SET status = ?, motivo_status = NULL WHERE id = ? AND status = ?',
            [PEDIDO.APROVADA, pedidoId, PEDIDO.EM_PROCESSAMENTO]
        );
        if (reservado.affectedRows === 0) {
            throw erroNegocio(409, 'O pedido já foi processado');
        }

        // Baixa em estoque, sem permitir estoque negativo
        for (const item of itens) {
            const [baixa] = await conexao.query(
                'UPDATE produtos SET quantidade_estoque = quantidade_estoque - ? WHERE id = ? AND quantidade_estoque >= ?',
                [item.quantidade, item.produto_id, item.quantidade]
            );
            if (baixa.affectedRows === 0) {
                faltouEstoque = true;
                break;
            }
        }

        if (faltouEstoque) {
            await conexao.rollback(); // desfaz a aprovação e as baixas já feitas
        } else {
            await conexao.commit();
        }
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }

    // RN0028: compra não aprovada mantém os itens em estoque (nenhuma baixa foi gravada)
    if (faltouEstoque) {
        return reprovar(pedidoId, 'Estoque insuficiente');
    }

    await logModel.registrarLog('admin', 'APROVAR_PEDIDO', 'pedidos', pedidoId, { status: PEDIDO.APROVADA });
    return { pedidoId, status: PEDIDO.APROVADA };
}

async function mudarStatus(pedidoId, de, para, acao, mensagemSeStatusErrado) {
    const [resultado] = await db.query('UPDATE pedidos SET status = ? WHERE id = ? AND status = ?', [para, pedidoId, de]);

    if (resultado.affectedRows === 0) {
        const [existe] = await db.query('SELECT id FROM pedidos WHERE id = ?', [pedidoId]);
        if (existe.length === 0) {
            throw erroNegocio(404, 'Pedido não encontrado');
        }
        throw erroNegocio(409, mensagemSeStatusErrado);
    }

    await logModel.registrarLog('admin', acao, 'pedidos', pedidoId, { de, para });
    return { pedidoId, status: para };
}

// RF0039 e RN0039: despachar vendas já aprovadas
function despachar(pedidoId) {
    return mudarStatus(pedidoId, PEDIDO.APROVADA, PEDIDO.EM_TRANSPORTE, 'DESPACHAR_PEDIDO',
        'Só pedidos APROVADOS podem ser despachados');
}

// RF0040 e RN0040: confirmar a entrega
function entregar(pedidoId) {
    return mudarStatus(pedidoId, PEDIDO.EM_TRANSPORTE, PEDIDO.ENTREGUE, 'ENTREGAR_PEDIDO',
        'Só pedidos EM TRANSPORTE podem ser entregues');
}

// Cancelamento pelo cliente: só antes da validação do pagamento (nada foi baixado do estoque ainda)
// Cancelamento pelo cliente: até o despacho (EM_PROCESSAMENTO ou APROVADA).
// Pedido APROVADA já teve baixa no estoque (RN0028): os itens voltam ao estoque.
async function cancelar(pedidoId, clienteId) {
    const conexao = await db.getConnection();

    try {
        await conexao.beginTransaction();

        const [pedidos] = await conexao.query('SELECT cliente_id, status FROM pedidos WHERE id = ? FOR UPDATE', [pedidoId]);

        if (pedidos.length === 0) {
            throw erroNegocio(404, 'Pedido não encontrado');
        }
        if (Number(pedidos[0].cliente_id) !== Number(clienteId)) {
            throw erroNegocio(403, 'Este pedido não pertence a este cliente');
        }

        const statusAnterior = pedidos[0].status;
        if (statusAnterior !== PEDIDO.EM_PROCESSAMENTO && statusAnterior !== PEDIDO.APROVADA) {
            throw erroNegocio(409, 'Só é possível cancelar pedidos EM PROCESSAMENTO ou APROVADOS, antes do despacho');
        }

        if (statusAnterior === PEDIDO.APROVADA) {
            const [itens] = await conexao.query('SELECT produto_id, quantidade FROM itens_pedido WHERE pedido_id = ?', [pedidoId]);

            for (const item of itens) {
                await conexao.query(
                    'UPDATE produtos SET quantidade_estoque = quantidade_estoque + ? WHERE id = ?',
                    [item.quantidade, item.produto_id]
                );
            }
        }

        await conexao.query(
            'UPDATE pedidos SET status = ?, motivo_status = ? WHERE id = ?',
            [PEDIDO.CANCELADA, 'Cancelado pelo cliente', pedidoId]
        );

        await conexao.commit();
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }

    await logModel.registrarLog(`cliente-${clienteId}`, 'CANCELAR_PEDIDO', 'pedidos', pedidoId, { status: PEDIDO.CANCELADA });
    return { pedidoId, status: PEDIDO.CANCELADA };
}

module.exports = { listarPedidos, validarPagamento, despachar, entregar, cancelar };