// routes/pedidoStatusRoutes.js
const express = require('express');
const router = express.Router();
const pedidoStatusController = require('../controller/pedidoStatusController');

// Admin
router.get('/api/admin/pedidos', pedidoStatusController.listarPedidos);
router.post('/api/admin/pedidos/:id/validar-pagamento', pedidoStatusController.validarPagamento);
router.patch('/api/admin/pedidos/:id/despachar', pedidoStatusController.despachar);
router.patch('/api/admin/pedidos/:id/entregar', pedidoStatusController.entregar);

// Cliente
router.patch('/api/pedidos/:id/cancelar', pedidoStatusController.cancelar);

module.exports = router;