const express = require("express");
const router = express.Router();
const produtoController = require("../controller/produtoController");

router.get("/api/categorias", produtoController.listarCategorias);
router.get("/api/produtos", produtoController.listarProdutos);
router.get("/api/produtos/:id", produtoController.buscarProdutoPorId);

module.exports = router;
