const express = require('express');
const router = express.Router();
const cupomModel = require('../model/cupomModel');

router.get('/api/cupons/:codigo', async (req, res) => {
    try {
        const cupom = await cupomModel.buscarCupomPorCodigo(req.params.codigo);
        if (!cupom || cupom.utilizado) {
            return res.status(404).json({ erro: 'Cupom inválido ou já utilizado' });
        }
        res.json({ codigo: cupom.codigo, tipo: cupom.tipo, valor: cupom.valor });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao buscar cupom' });
    }
});

module.exports = router;