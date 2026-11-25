const express = require("express");
const router = express.Router();
const path = require("path");
const clienteController = require("../controller/clienteController");

// Paginas da loja (lado do cliente)
router.get("/home", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "view", "home.html"));
});

router.get("/login", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "view", "login.html"));
});

router.get("/cadastro", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "view", "clienteNovo.html"));
});

router.get("/carrinho", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "view", "carrinho.html"));
});

router.get("/pagamento", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "view", "pagamento.html"));
});

router.get("/confirmacao", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "view", "confirmacao.html"));
});

router.get("/pedidos-cliente", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "view", "meusPedidos.html"));
});

router.get("/perfil", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "view", "perfil.html"));
});

router.get("/produto-detalhes", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "view", "detalheProduto.html"));
});

// Página de categoria genérica: /categoria?nome=Motor ou /categoria?categorias=1,3
router.get("/categoria", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "view", "categoria.html"));
});

// Endereço antigo da página de Motor: mantém os links funcionando
router.get("/motor", (req, res) => {
  res.redirect("/categoria?nome=Motor");
});

// Rotas da API
router.get("/api/clientes", clienteController.listarClientes);
router.post("/api/clientes", clienteController.criarCliente);
router.get("/api/clientes/:id", clienteController.buscarClientePorId);
router.put("/api/clientes/:id", clienteController.atualizarCliente);

router.get("/api/perfil/:id", clienteController.getPerfil);
router.put("/api/perfil/:id", clienteController.atualizarDadosPessoais);
router.put("/api/perfil/:id/senha", clienteController.atualizarSenha);
router.post("/api/perfil/:id/endereco", clienteController.adicionarEndereco);
router.delete(
  "/api/perfil/:id/endereco/:enderecoId",
  clienteController.removerEndereco,
);
router.post("/api/perfil/:id/cartao", clienteController.adicionarCartao);
router.delete(
  "/api/perfil/:id/cartao/:cartaoId",
  clienteController.removerCartao,
);

// inativar
router.patch("/api/clientes/:id/inativar", clienteController.inativarCliente);
router.patch("/api/clientes/:id/reativar", clienteController.reativarCliente);

//edição de endereço
router.put(
  "/api/perfil/:id/endereco/:enderecoId",
  clienteController.atualizarEndereco,
);

router.put("/api/perfil/:id/cobranca", clienteController.atualizarCobranca);
router.put(
  "/api/perfil/:id/cartao/:cartaoId",
  clienteController.atualizarCartao,
);

router.get("/notificacoes", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "view", "notificacoes.html"));
});

module.exports = router;
