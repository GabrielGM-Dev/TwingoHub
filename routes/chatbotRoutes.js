// routes/chatbotRoutes.js
const path = require('path');
const express = require('express');
const router = express.Router();
const chatbotController = require('../controller/chatbotController');
const { exigirAdministrador } = require('../utils/autorizacao'); // criado na etapa do gráfico

// Tela do chat: /chatbot?id=<id do cliente>
router.get('/chatbot', (req, res) => res.sendFile(path.join(__dirname, '../view/chatbot.html')));

// API do cliente
router.get('/api/chatbot/contexto', chatbotController.contexto);
router.put('/api/chatbot/preferencias', chatbotController.salvarPreferencias);
router.post('/api/chatbot/mensagem', chatbotController.enviarMensagem);
router.post('/api/chatbot/feedback', chatbotController.registrarFeedback);

// Para a demonstração do feedback registrado (só administrador, como o gráfico)
router.get('/api/admin/chatbot/feedback', exigirAdministrador, chatbotController.resumoDoFeedback);

module.exports = router;