// routes/chatbotRoutes.js
// A tela do chat não tem rota própria: é o overlay do chatbotWidget.js, presente em qualquer página.
const express = require('express');
const router = express.Router();
const chatbotController = require('../controller/chatbotController');
const { exigirAdministrador } = require('../utils/autorizacao'); // criado na etapa do gráfico

// API do cliente
router.get('/api/chatbot/contexto', chatbotController.contexto);
router.put('/api/chatbot/preferencias', chatbotController.salvarPreferencias);
router.post('/api/chatbot/mensagem', chatbotController.enviarMensagem);
router.post('/api/chatbot/feedback', chatbotController.registrarFeedback);

// Para a demonstração do feedback registrado (só administrador, como o gráfico)
router.get('/api/admin/chatbot/feedback', exigirAdministrador, chatbotController.resumoDoFeedback);
router.get('/api/admin/chatbot/modelo', exigirAdministrador, chatbotController.infoDoModelo);

module.exports = router;