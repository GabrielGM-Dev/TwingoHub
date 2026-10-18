// controller/trocaController.js
const trocaModel = require('../model/trocaModel');
const { TROCA } = require('../model/statusPedido');
const { inteiroPositivo, responderErro } = require('../utils/respostas');

// POST /api/pedidos/:id/trocas   body: { clienteId, itens: [idDoItemDoPedido, ...], motivo, observacoes }   (RF0041; um id por UNIDADE, repetido se forem várias do mesmo item)
async function solicitar(req, res) {
    try {
        const pedidoId = inteiroPositivo(req.params.id);
        const clienteId = inteiroPositivo(req.body.clienteId);
        const motivo = String(req.body.motivo || '').trim();
        const observacoes = String(req.body.observacoes || '').trim() || null;
        // Cada entrada é UMA unidade: o mesmo id repetido = várias unidades do mesmo item (RN0041)
        const itens = Array.isArray(req.body.itens) ? req.body.itens.map((id) => inteiroPositivo(id)) : [];

        if (!pedidoId || !clienteId) {
            return res.status(400).json({ erro: 'Pedido e cliente são obrigatórios' });
        }
        if (itens.length === 0 || itens.includes(null)) {
            return res.status(400).json({ erro: 'Selecione ao menos um item válido para a troca' });
        }
        if (!motivo) {
            return res.status(400).json({ erro: 'Informe o motivo da troca' });
        }

        const resultado = await trocaModel.solicitarTroca({
            pedidoId, clienteId, itensPedidoIds: itens, motivo, observacoes,
        });

        res.status(201).json(resultado);
    } catch (erro) {
        responderErro(res, erro, 'Erro ao solicitar a troca');
    }
}

// GET /api/trocas/cliente/:clienteId
async function listarDoCliente(req, res) {
    try {
        const clienteId = inteiroPositivo(req.params.clienteId);
        if (!clienteId) return res.status(400).json({ erro: 'Cliente inválido' });

        res.json(await trocaModel.listarTrocas({ clienteId }));
    } catch (erro) {
        responderErro(res, erro, 'Erro ao listar as trocas do cliente');
    }
}

// GET /api/admin/trocas?status=EM_TROCA   (RF0043)
async function listarAdmin(req, res) {
    try {
        const status = req.query.status;

        if (status && !Object.values(TROCA).includes(status)) {
            return res.status(400).json({ erro: 'Status inválido' });
        }

        res.json(await trocaModel.listarTrocas({ status }));
    } catch (erro) {
        responderErro(res, erro, 'Erro ao listar as solicitações de troca');
    }
}

// PATCH /api/admin/trocas/:id/autorizar   (RF0042, RN0046)
async function autorizar(req, res) {
    try {
        const trocaId = inteiroPositivo(req.params.id);
        if (!trocaId) return res.status(400).json({ erro: 'Solicitação inválida' });

        res.json(await trocaModel.autorizarTroca(trocaId));
    } catch (erro) {
        responderErro(res, erro, 'Erro ao autorizar a troca');
    }
}

// PATCH /api/admin/trocas/:id/confirmar-recebimento   body: { retornaEstoque: true | false }   (RF0044, RF0045, RF0054)
async function confirmarRecebimento(req, res) {
    try {
        const trocaId = inteiroPositivo(req.params.id);
        if (!trocaId) return res.status(400).json({ erro: 'Solicitação inválida' });

        // RF0044: o admin PRECISA informar se os itens voltam ao estoque
        if (typeof req.body.retornaEstoque !== 'boolean') {
            return res.status(400).json({ erro: 'Informe se os itens retornam ao estoque (true ou false)' });
        }

        res.json(await trocaModel.confirmarRecebimento(trocaId, req.body.retornaEstoque));
    } catch (erro) {
        responderErro(res, erro, 'Erro ao confirmar o recebimento da troca');
    }
}

// GET /api/notificacoes/cliente/:clienteId   (RN0046)
async function listarNotificacoes(req, res) {
    try {
        const clienteId = inteiroPositivo(req.params.clienteId);
        if (!clienteId) return res.status(400).json({ erro: 'Cliente inválido' });

        res.json(await trocaModel.listarNotificacoes(clienteId));
    } catch (erro) {
        responderErro(res, erro, 'Erro ao listar as notificações');
    }
}

// GET /api/cupons/cliente/:clienteId   (RF0045: cupons de troca disponíveis para o cliente)
async function listarCuponsDoCliente(req, res) {
    try {
        const clienteId = inteiroPositivo(req.params.clienteId);
        if (!clienteId) return res.status(400).json({ erro: 'Cliente inválido' });

        res.json(await trocaModel.listarCuponsDeTroca(clienteId));
    } catch (erro) {
        responderErro(res, erro, 'Erro ao listar os cupons do cliente');
    }
}

module.exports = {
    solicitar,
    listarDoCliente,
    listarAdmin,
    autorizar,
    confirmarRecebimento,
    listarNotificacoes,
    listarCuponsDoCliente,
};