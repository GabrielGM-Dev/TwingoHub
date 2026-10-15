// controller/pedidoStatusController.js
const pedidoStatusModel = require('../model/pedidoStatusModel');
const { PEDIDO } = require('../model/statusPedido');
const { inteiroPositivo, responderErro } = require('../utils/respostas');

// GET /api/admin/pedidos?status=APROVADA
async function listarPedidos(req, res) {
    try {
        const status = req.query.status;

        if (status && !Object.values(PEDIDO).includes(status)) {
            return res.status(400).json({ erro: 'Status inválido' });
        }

        res.json(await pedidoStatusModel.listarPedidos(status));
    } catch (erro) {
        responderErro(res, erro, 'Erro ao listar pedidos');
    }
}

// POST /api/admin/pedidos/:id/validar-pagamento   (RN0037, RN0038)
async function validarPagamento(req, res) {
    try {
        const pedidoId = inteiroPositivo(req.params.id);
        if (!pedidoId) return res.status(400).json({ erro: 'Pedido inválido' });

        res.json(await pedidoStatusModel.validarPagamento(pedidoId));
    } catch (erro) {
        responderErro(res, erro, 'Erro ao validar o pagamento');
    }
}

// PATCH /api/admin/pedidos/:id/despachar   (RF0039, RN0039)
async function despachar(req, res) {
    try {
        const pedidoId = inteiroPositivo(req.params.id);
        if (!pedidoId) return res.status(400).json({ erro: 'Pedido inválido' });

        res.json(await pedidoStatusModel.despachar(pedidoId));
    } catch (erro) {
        responderErro(res, erro, 'Erro ao despachar o pedido');
    }
}

// PATCH /api/admin/pedidos/:id/entregar   (RF0040, RN0040)
async function entregar(req, res) {
    try {
        const pedidoId = inteiroPositivo(req.params.id);
        if (!pedidoId) return res.status(400).json({ erro: 'Pedido inválido' });

        res.json(await pedidoStatusModel.entregar(pedidoId));
    } catch (erro) {
        responderErro(res, erro, 'Erro ao confirmar a entrega');
    }
}

// PATCH /api/pedidos/:id/cancelar   body: { clienteId }
async function cancelar(req, res) {
    try {
        const pedidoId = inteiroPositivo(req.params.id);
        const clienteId = inteiroPositivo(req.body.clienteId);

        if (!pedidoId || !clienteId) {
            return res.status(400).json({ erro: 'Pedido e cliente são obrigatórios' });
        }

        res.json(await pedidoStatusModel.cancelar(pedidoId, clienteId));
    } catch (erro) {
        responderErro(res, erro, 'Erro ao cancelar o pedido');
    }
}

module.exports = { listarPedidos, validarPagamento, despachar, entregar, cancelar };