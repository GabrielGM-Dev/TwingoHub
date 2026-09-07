const express = require('express');
const router = express.Router();
const path = require('path');
const clienteController = require('../controller/clienteController');

// ---- Páginas da loja (lado do cliente) ----
router.get('/home', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'home.html'));
});

router.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'login.html'));
});

router.get('/cadastro', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'clienteNovo.html'));
});

router.get('/carrinho', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'carrinho.html'));
});

router.get('/pagamento', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'pagamento.html'));
});

router.get('/confirmacao', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'confirmacao.html'));
});

router.get('/pedidos-cliente', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'meusPedidos.html'));
});

router.get('/perfil', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'perfil.html'));
});

router.get('/produto-detalhes', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'produto-detalhes.html'));
});

router.get('/motor', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'view', 'motor.html'));
});

// ---- Rotas da API (já existiam) ----
router.get('/api/clientes', clienteController.listarClientes);
router.post('/api/clientes', clienteController.criarCliente);

router.get('/api/perfil/:codigo', clienteController.getPerfil);
router.put('/api/perfil/:codigo', clienteController.atualizarDadosPessoais);
router.put('/api/perfil/:codigo/senha', clienteController.atualizarSenha);
router.post('/api/perfil/:codigo/endereco', clienteController.adicionarEndereco);
router.delete('/api/perfil/:codigo/endereco/:enderecoId', clienteController.removerEndereco);
router.post('/api/perfil/:codigo/cartao', clienteController.adicionarCartao);
router.delete('/api/perfil/:codigo/cartao/:cartaoId', clienteController.removerCartao);

module.exports = router;