const express = require('express');
const router = express.Router();
const path = require('path');

router.get('/loginAdm', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'loginAdm.html'));
});

router.get('/admin/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'dashboard.html'));
});

router.get('/admin/clientes', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'clientes.html'));
});

router.get('/admin/clientes/editar', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'clienteEditar.html'));
});

router.get('/admin/produtos', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'produtos.html'));
});

router.get('/admin/produtos/novo', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'cadastroProduto.html'));
});

router.get('/admin/produtos/editar', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'editarProduto.html'));
});

router.get('/admin/pedidos', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'pedidos.html'));
});

router.get('/admin/trocas', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'trocas.html'));
});

router.get('/admin/cupons', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'cupons.html'));
});

module.exports = router;