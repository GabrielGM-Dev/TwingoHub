const carrinhoModel = require('../model/carrinhoModel');
const { calcularFrete } = require('../utils/frete');

// Converte o id da URL/body em inteiro positivo (ou null se inválido)
function inteiroPositivo(valor) {
    const numero = Number(valor);
    return Number.isInteger(numero) && numero > 0 ? numero : null;
}

// Responde com o status do erro de negócio (400/404/409) ou 500 para o restante
function responderErro(res, erro, mensagemPadrao) {
    if (erro.status) {
        return res.status(erro.status).json({ erro: erro.message });
    }
    if (erro.code === 'ER_NO_REFERENCED_ROW_2') {
        return res.status(404).json({ erro: 'Cliente não encontrado' });
    }
    console.error(erro);
    res.status(500).json({ erro: mensagemPadrao });
}

// GET /api/carrinho/:clienteId            -> itens
// GET /api/carrinho/:clienteId?enderecoId -> itens + frete + total
async function exibirCarrinho(req, res) {
    try {
        const clienteId = inteiroPositivo(req.params.clienteId);
        if (!clienteId) {
            return res.status(400).json({ erro: 'Cliente inválido' });
        }

        const carrinho = await carrinhoModel.obterCarrinho(clienteId);

        carrinho.frete = null;
        carrinho.total = null;

        if (req.query.enderecoId !== undefined) {
            const enderecoId = inteiroPositivo(req.query.enderecoId);
            if (!enderecoId) {
                return res.status(400).json({ erro: 'Endereço inválido' });
            }

            const endereco = await carrinhoModel.buscarEnderecoEntrega(clienteId, enderecoId);
            if (!endereco) {
                return res.status(404).json({ erro: 'Endereço de entrega não encontrado para este cliente' });
            }

            carrinho.frete = calcularFrete(carrinho.itens, endereco.estado);
            carrinho.total = Math.round((carrinho.subtotal + carrinho.frete.valor) * 100) / 100;
        }

        res.json(carrinho);
    } catch (erro) {
        responderErro(res, erro, 'Erro ao buscar carrinho');
    }
}

// POST /api/carrinho/:clienteId/itens   body: { produtoId, quantidade }
async function adicionarItem(req, res) {
    try {
        const clienteId = inteiroPositivo(req.params.clienteId);
        const produtoId = inteiroPositivo(req.body.produtoId);
        const quantidade = inteiroPositivo(req.body.quantidade ?? 1);

        if (!clienteId || !produtoId || !quantidade) {
            return res.status(400).json({ erro: 'Cliente, produto e quantidade precisam ser números inteiros positivos' });
        }

        const resultado = await carrinhoModel.adicionarItem(clienteId, produtoId, quantidade);
        res.status(201).json({ sucesso: true, removidos: resultado.removidos });
    } catch (erro) {
        responderErro(res, erro, 'Erro ao adicionar item ao carrinho');
    }
}

// PUT /api/carrinho/:clienteId/itens/:produtoId   body: { quantidade }
async function atualizarQuantidade(req, res) {
    try {
        const clienteId = inteiroPositivo(req.params.clienteId);
        const produtoId = inteiroPositivo(req.params.produtoId);
        const quantidade = inteiroPositivo(req.body.quantidade);

        if (!clienteId || !produtoId || !quantidade) {
            return res.status(400).json({ erro: 'Cliente, produto e quantidade precisam ser números inteiros positivos' });
        }

        await carrinhoModel.atualizarQuantidade(clienteId, produtoId, quantidade);
        res.json({ sucesso: true });
    } catch (erro) {
        responderErro(res, erro, 'Erro ao atualizar item do carrinho');
    }
}

// DELETE /api/carrinho/:clienteId/itens/:produtoId
async function removerItem(req, res) {
    try {
        const clienteId = inteiroPositivo(req.params.clienteId);
        const produtoId = inteiroPositivo(req.params.produtoId);

        if (!clienteId || !produtoId) {
            return res.status(400).json({ erro: 'Cliente e produto inválidos' });
        }

        await carrinhoModel.removerItem(clienteId, produtoId);
        res.json({ sucesso: true });
    } catch (erro) {
        responderErro(res, erro, 'Erro ao remover item do carrinho');
    }
}

module.exports = {
    exibirCarrinho,
    adicionarItem,
    atualizarQuantidade,
    removerItem,
};
