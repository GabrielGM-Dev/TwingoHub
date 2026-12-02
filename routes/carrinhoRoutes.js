const express = require("express");
const router = express.Router();
const carrinhoController = require("../controller/carrinhoController");

router.get("/api/carrinho/:clienteId", carrinhoController.exibirCarrinho);
router.post("/api/carrinho/:clienteId/itens", carrinhoController.adicionarItem);
router.put(
  "/api/carrinho/:clienteId/itens/:produtoId",
  carrinhoController.atualizarQuantidade,
);
router.delete(
  "/api/carrinho/:clienteId/itens/:produtoId",
  carrinhoController.removerItem,
);

module.exports = router;
