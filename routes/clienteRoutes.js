const express = require('express');
const router = express.Router();
const path = require('path');
const clienteController = require('../controller/clienteController');

// ---- Rota da página HTML ----
router.get('/perfil', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'perfil.html'));
});

router.get('/cadastro', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'clienteNovo.html'));
});

router.get('/clientes', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'clientes.html'));
});

// ---- Rotas da API ----
router.get('/api/clientes', clienteController.listarClientes);
router.get('/api/perfil', clienteController.getPerfil);
router.put('/api/perfil', clienteController.atualizarDadosPessoais);
router.put('/api/perfil/senha', clienteController.atualizarSenha);
router.post('/api/perfil/endereco', clienteController.adicionarEndereco);
router.delete('/api/perfil/endereco/:id', clienteController.removerEndereco);
router.post('/api/perfil/cartao', clienteController.adicionarCartao);
router.delete('/api/perfil/cartao/:id', clienteController.removerCartao);
router.post('/api/clientes', clienteController.criarCliente);

module.exports = router;