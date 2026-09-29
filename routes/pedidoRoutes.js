const express = require('express');
const router = express.Router();
const pedidoController = require('../controller/pedidoController');

router.post('/api/pedidos', pedidoController.criarPedido);
router.get('/api/pedidos/cliente/:clienteId', pedidoController.historicoPorCliente);
router.get('/api/pedidos/:id', pedidoController.buscarPedidoPorId);

module.exports = router;