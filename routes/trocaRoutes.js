// routes/trocaRoutes.js
const express = require('express');
const router = express.Router();
const trocaController = require('../controller/trocaController');

// Cliente
router.post('/api/pedidos/:id/trocas', trocaController.solicitar);
router.get('/api/trocas/cliente/:clienteId', trocaController.listarDoCliente);
router.get('/api/notificacoes/cliente/:clienteId', trocaController.listarNotificacoes);
router.get('/api/cupons/cliente/:clienteId', trocaController.listarCuponsDoCliente);

// Admin
router.get('/api/admin/trocas', trocaController.listarAdmin);
router.patch('/api/admin/trocas/:id/autorizar', trocaController.autorizar);
router.patch('/api/admin/trocas/:id/confirmar-recebimento', trocaController.confirmarRecebimento);

module.exports = router;