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

// Cria um cupom promocional (o de troca é gerado pelo sistema, RN0036)
router.post('/api/cupons', async (req, res) => {
    try {
        const codigo = String(req.body.codigo || '').trim().toUpperCase();
        const valor = Number(req.body.valor);

        if (!codigo || codigo.length > 30) {
            return res.status(400).json({ erro: 'Informe um código de até 30 caracteres' });
        }
        if (!(valor > 0)) {
            return res.status(400).json({ erro: 'O valor do cupom deve ser maior que zero' });
        }

        await cupomModel.criarCupomPromocional(codigo, valor);
        res.status(201).json({ codigo, tipo: 'promocional', valor });
    } catch (erro) {
        if (erro.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ erro: 'Já existe um cupom com este código' });
        }
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao criar cupom' });
    }
});

module.exports = router;