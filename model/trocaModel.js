// model/trocaModel.js
// Fluxo de troca do DRS:
//   cliente solicita (RF0041, RN0041, RN0043)      -> EM_TROCA
//   admin autoriza (RF0042, RN0046 notifica)        -> TROCA_AUTORIZADA
//   admin confirma o recebimento (RF0044, RN0042)   -> TROCADO
//     + informa se os itens voltam ao estoque (RF0044, RF0054)
//     + o sistema gera o cupom de troca (RF0045)
const db = require('../config/db');
const logModel = require('./logModel');
const { PEDIDO, TROCA, erroNegocio } = require('./statusPedido');

// Valor em reais de um item, calculado em centavos para não acumular erro de arredondamento
function valorDoItem(precoUnitario, quantidade) {
    return Math.round(Number(precoUnitario) * 100) * quantidade / 100;
}

// Bloqueia a linha da solicitação e confere o status esperado
async function travarTroca(conexao, trocaId, statusEsperado, mensagemSeStatusErrado) {
    const [trocas] = await conexao.query('SELECT * FROM trocas WHERE id = ? FOR UPDATE', [trocaId]);

    if (trocas.length === 0) {
        throw erroNegocio(404, 'Solicitação de troca não encontrada');
    }
    if (trocas[0].status !== statusEsperado) {
        throw erroNegocio(409, mensagemSeStatusErrado);
    }
    return trocas[0];
}

// RF0041: o cliente solicita a troca de itens de um pedido seu.
// RN0043: só pedidos ENTREGUES aceitam troca.
// RN0041: cada UNIDADE selecionada gera uma solicitação EM_TROCA própria, mesmo quando é o mesmo item
// (5x Correia Dentada = 5 unidades que o cliente escolhe e troca uma a uma). Cada entrada de itensPedidoIds é UMA
// unidade: o mesmo id repetido significa várias unidades daquele item.
// Se o cliente seleciona TODAS as unidades do pedido de uma vez, é a troca da compra inteira:
// uma única solicitação e o pedido também passa a EM_TROCA.
async function solicitarTroca({ pedidoId, clienteId, itensPedidoIds, motivo, observacoes }) {
    const conexao = await db.getConnection();
    let resultado;

    try {
        await conexao.beginTransaction();

        const [pedidos] = await conexao.query('SELECT id, cliente_id, status FROM pedidos WHERE id = ? FOR UPDATE', [pedidoId]);

        if (pedidos.length === 0) {
            throw erroNegocio(404, 'Pedido não encontrado');
        }
        if (Number(pedidos[0].cliente_id) !== Number(clienteId)) {
            throw erroNegocio(403, 'Este pedido não pertence a este cliente');
        }
        if (pedidos[0].status !== PEDIDO.ENTREGUE) {
            throw erroNegocio(409, 'Só é possível solicitar troca de itens de pedidos ENTREGUES');
        }

        const [itens] = await conexao.query(
            'SELECT id, quantidade, preco_unitario FROM itens_pedido WHERE pedido_id = ?',
            [pedidoId]
        );

        // Quantas unidades de cada item o cliente selecionou
        const pedidas = new Map();
        for (const id of itensPedidoIds) {
            pedidas.set(id, (pedidas.get(id) || 0) + 1);
        }

        // Unidades de cada item que já têm solicitação de troca
        const [jaSolicitadas] = await conexao.query(
            `SELECT item_pedido_id, SUM(quantidade) AS unidades
             FROM trocas WHERE pedido_id = ? AND item_pedido_id IS NOT NULL
             GROUP BY item_pedido_id`,
            [pedidoId]
        );
        const unidadesEmTroca = new Map(jaSolicitadas.map((linha) => [linha.item_pedido_id, Number(linha.unidades)]));

        for (const [itemId, quantidadePedida] of pedidas) {
            const item = itens.find((candidato) => candidato.id === itemId);

            if (!item) {
                throw erroNegocio(400, 'Há itens selecionados que não pertencem a este pedido');
            }
            if (quantidadePedida > item.quantidade - (unidadesEmTroca.get(itemId) || 0)) {
                throw erroNegocio(409, 'Um ou mais itens já têm solicitação de troca para as unidades selecionadas');
            }
        }

        const totalDeUnidades = itens.reduce((soma, item) => soma + item.quantidade, 0);
        const unidadesJaEmTroca = [...unidadesEmTroca.values()].reduce((soma, unidades) => soma + unidades, 0);

        // RN0041: todas as unidades do pedido, de uma só vez, é a troca da compra inteira
        const compraInteira = unidadesJaEmTroca === 0 && itensPedidoIds.length === totalDeUnidades;
        const trocaIds = [];

        if (compraInteira) {
            const valor = itens.reduce((soma, item) => soma + valorDoItem(item.preco_unitario, item.quantidade), 0);

            const [inserida] = await conexao.query(
                `INSERT INTO trocas (pedido_id, item_pedido_id, quantidade, cliente_id, status, motivo, observacoes, valor)
                 VALUES (?, NULL, ?, ?, ?, ?, ?, ?)`,
                [pedidoId, totalDeUnidades, clienteId, TROCA.EM_TROCA, motivo, observacoes, Number(valor.toFixed(2))]
            );
            trocaIds.push(inserida.insertId);

            await conexao.query('UPDATE pedidos SET status = ? WHERE id = ?', [PEDIDO.EM_TROCA, pedidoId]);
        } else {
            // Uma solicitação para CADA unidade escolhida
            for (const itemId of itensPedidoIds) {
                const item = itens.find((candidato) => candidato.id === itemId);

                const [inserida] = await conexao.query(
                    `INSERT INTO trocas (pedido_id, item_pedido_id, quantidade, cliente_id, status, motivo, observacoes, valor)
                     VALUES (?, ?, 1, ?, ?, ?, ?, ?)`,
                    [pedidoId, item.id, clienteId, TROCA.EM_TROCA, motivo, observacoes, valorDoItem(item.preco_unitario, 1)]
                );
                trocaIds.push(inserida.insertId);
            }
        }

        await conexao.commit();
        resultado = { trocaIds, compraInteira, status: TROCA.EM_TROCA };
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }

    await logModel.registrarLog(`cliente-${clienteId}`, 'SOLICITAR_TROCA', 'trocas', resultado.trocaIds[0], {
        pedidoId, itensPedidoIds, motivo, compraInteira: resultado.compraInteira,
    });

    return resultado;
}

// RF0043 (admin) e consulta do cliente: lista solicitações, com filtros opcionais
async function listarTrocas({ clienteId, status } = {}) {
    let sql = `SELECT t.id, t.pedido_id, t.item_pedido_id, t.cliente_id, cl.nome AS cliente_nome,
                      t.status, t.motivo, t.observacoes, t.valor, t.retorna_estoque, t.cupom_codigo, t.criado_em,
                      (t.item_pedido_id IS NULL) AS compra_inteira,
                      COALESCE(i.nome_produto, 'Compra inteira') AS descricao, t.quantidade
               FROM trocas t
               JOIN clientes cl ON cl.id = t.cliente_id
               LEFT JOIN itens_pedido i ON i.id = t.item_pedido_id
               WHERE 1 = 1`;
    const parametros = [];

    if (clienteId) {
        sql += ' AND t.cliente_id = ?';
        parametros.push(clienteId);
    }
    if (status) {
        sql += ' AND t.status = ?';
        parametros.push(status);
    }

    sql += ' ORDER BY t.id DESC';

    const [linhas] = await db.query(sql, parametros);
    return linhas;
}

// RF0042: o admin autoriza a troca. RN0046: o cliente é notificado.
async function autorizarTroca(trocaId) {
    const conexao = await db.getConnection();
    let troca;

    try {
        await conexao.beginTransaction();

        troca = await travarTroca(conexao, trocaId, TROCA.EM_TROCA, 'Só solicitações EM TROCA podem ser autorizadas');

        await conexao.query('UPDATE trocas SET status = ?, autorizado_em = NOW() WHERE id = ?', [TROCA.TROCA_AUTORIZADA, trocaId]);

        if (troca.item_pedido_id === null) {
            await conexao.query('UPDATE pedidos SET status = ? WHERE id = ?', [PEDIDO.TROCA_AUTORIZADA, troca.pedido_id]);
        }

        await conexao.query(
            'INSERT INTO notificacoes (cliente_id, mensagem) VALUES (?, ?)',
            [troca.cliente_id, `Sua solicitação de troca #${troca.id} do pedido #${troca.pedido_id} foi autorizada.`]
        );

        await conexao.commit();
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }

    await logModel.registrarLog('admin', 'AUTORIZAR_TROCA', 'trocas', trocaId, { pedidoId: troca.pedido_id });
    return { trocaId, status: TROCA.TROCA_AUTORIZADA };
}

// RF0044, RN0042, RF0045 e RF0054: o admin confirma que os itens chegaram.
// Em uma única transação: solicitação vira TROCADO, o estoque recebe os itens (se o admin mandou),
// o cupom de troca é criado e, na troca da compra inteira, o pedido também vira TROCADO.
async function confirmarRecebimento(trocaId, retornaEstoque) {
    const conexao = await db.getConnection();
    let troca;
    let itens;
    let cupom;
    let idDoCupom;

    try {
        await conexao.beginTransaction();

        troca = await travarTroca(conexao, trocaId, TROCA.TROCA_AUTORIZADA, 'Só solicitações com troca AUTORIZADA podem ter o recebimento confirmado');

        if (troca.item_pedido_id !== null) {
            // Troca por unidade: volta ao estoque só a quantidade que ESTA solicitação cobre
            const [linhas] = await conexao.query('SELECT produto_id FROM itens_pedido WHERE id = ?', [troca.item_pedido_id]);
            itens = linhas.map((linha) => ({ produto_id: linha.produto_id, quantidade: troca.quantidade }));
        } else {
            // Troca da compra inteira: voltam todas as unidades de todos os itens
            const [linhas] = await conexao.query('SELECT produto_id, quantidade FROM itens_pedido WHERE pedido_id = ?', [troca.pedido_id]);
            itens = linhas;
        }

        if (retornaEstoque) {
            for (const item of itens) {
                await conexao.query(
                    'UPDATE produtos SET quantidade_estoque = quantidade_estoque + ? WHERE id = ?',
                    [item.quantidade, item.produto_id]
                );
            }
        }

        // RF0045: cupom de troca com o valor dos itens devolvidos, disponível para o cliente
        cupom = { codigo: `TROCA-T${troca.id}-${Date.now().toString().slice(-5)}`, valor: Number(troca.valor) };

        const [cupomCriado] = await conexao.query(
            'INSERT INTO cupons (codigo, tipo, valor, cliente_id) VALUES (?, "troca", ?, ?)',
            [cupom.codigo, cupom.valor, troca.cliente_id]
        );
        idDoCupom = cupomCriado.insertId;

        await conexao.query(
            'UPDATE trocas SET status = ?, retorna_estoque = ?, cupom_codigo = ?, recebido_em = NOW() WHERE id = ?',
            [TROCA.TROCADO, retornaEstoque, cupom.codigo, trocaId]
        );

        if (troca.item_pedido_id === null) {
            await conexao.query('UPDATE pedidos SET status = ? WHERE id = ?', [PEDIDO.TROCADO, troca.pedido_id]);
        }

        await conexao.commit();
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }

    // RNF0012: um log para cada escrita relevante
    await logModel.registrarLog('admin', 'CONFIRMAR_RECEBIMENTO_TROCA', 'trocas', trocaId, { retornaEstoque, pedidoId: troca.pedido_id });
    await logModel.registrarLog('admin', 'GERAR_CUPOM_TROCA', 'cupons', idDoCupom, { codigo: cupom.codigo, valor: cupom.valor, trocaId });

    if (retornaEstoque) {
        for (const item of itens) {
            await logModel.registrarLog('admin', 'ENTRADA_ESTOQUE', 'produtos', item.produto_id, { quantidade: item.quantidade, trocaId });
        }
    }

    return { trocaId, status: TROCA.TROCADO, cupom, retornouAoEstoque: retornaEstoque };
}

// RN0046: notificações do cliente
async function listarNotificacoes(clienteId) {
    const [linhas] = await db.query(
        'SELECT id, mensagem, criado_em FROM notificacoes WHERE cliente_id = ? ORDER BY id DESC',
        [clienteId]
    );
    return linhas;
}

// RF0045: cupons de troca "disponibilizados" ao cliente
async function listarCuponsDeTroca(clienteId) {
    const [linhas] = await db.query(
        'SELECT codigo, valor, utilizado, criado_em FROM cupons WHERE cliente_id = ? AND tipo = "troca" ORDER BY id DESC',
        [clienteId]
    );
    return linhas;
}

module.exports = {
    solicitarTroca,
    listarTrocas,
    autorizarTroca,
    confirmarRecebimento,
    listarNotificacoes,
    listarCuponsDeTroca,
};