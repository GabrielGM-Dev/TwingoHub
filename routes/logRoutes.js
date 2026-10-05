const express = require('express');
const router = express.Router();
const logModel = require('../model/logModel');

router.get('/api/logs', async (req, res) => {
    if (!req.query.usuario) {
        return res.status(400).json({ erro: 'Informe o usuário (?usuario=)' });
    }
    try {
        res.json(await logModel.buscarLogsDoUsuario(req.query.usuario));
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao buscar logs' });
    }
});

module.exports = router;