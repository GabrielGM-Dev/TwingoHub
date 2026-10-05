const express = require('express');
const router = express.Router();
const cupomModel = require('../model/cupomModel');

router.get('/api/cupons/:codigo', async (req, res) => {
    try {
        const cupom = await cupomModel.buscarCupomPorCodigo(req.params.codigo);

        if (!cupom) return res.status(404).json({ erro: 'Cupom não encontrado' });
        if (cupom.utilizado) return res.status(400).json({ erro: 'Cupom já foi utilizado' });

        if (cupom.tipo === 'troca' && req.query.clienteId &&
            Number(cupom.cliente_id) !== Number(req.query.clienteId)) {
            return res.status(403).json({ erro: 'Este cupom não pertence a este cliente' });
        }

        res.json({ codigo: cupom.codigo, tipo: cupom.tipo, valor: cupom.valor });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao buscar cupom' });
    }
});

module.exports = router;