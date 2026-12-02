// routes/graficoRoutes.js
const express = require("express");
const router = express.Router();
const graficoController = require("../controller/graficoController");
const { exigirAdministrador } = require("../utils/autorizacao");

// Só o perfil administrador acessa (401 sem usuário informado, 403 para outro perfil)
router.get(
  "/api/admin/vendas/categorias",
  exigirAdministrador,
  graficoController.listarCategorias,
);
router.get(
  "/api/admin/vendas/historico",
  exigirAdministrador,
  graficoController.historico,
);

module.exports = router;
