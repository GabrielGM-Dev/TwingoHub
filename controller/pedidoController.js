const pedidoModel = require('../model/pedidoModel');

async function criarPedido(req, res) {
    try {
        const { clienteId, enderecoEntregaId, itens, pagamentos, subtotal, frete, desconto, total } = req.body;

        if (!clienteId || !enderecoEntregaId) {
            return res.status(400).json({ erro: 'Cliente e endereço de entrega são obrigatórios' });
        }
        if (!itens || itens.length === 0) {
            return res.status(400).json({ erro: 'O pedido precisa ter ao menos um item' });
        }
        if (!pagamentos || pagamentos.length === 0) {
            return res.status(400).json({ erro: 'É necessário informar ao menos uma forma de pagamento' });
        }

        // RN0034: valor mínimo de R$ 10,00 por cartão (exceto se coberto por cupom, RN0035 — simplificado aqui)
        for (const pagamento of pagamentos) {
            if (pagamento.tipo === 'cartao' && pagamento.valor < 10) {
                return res.status(400).json({ erro: 'O valor mínimo por cartão é de R$ 10,00' });
            }
        }

        const resultado = await pedidoModel.criarPedido({
            clienteId, enderecoEntregaId, itens, pagamentos, subtotal, frete, desconto, total
        });

        res.status(201).json(resultado);

    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao criar pedido' });
    }
}

async function historicoPorCliente(req, res) {
    try {
        const pedidos = await pedidoModel.buscarPedidosPorCliente(req.params.clienteId);
        res.json(pedidos);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao buscar histórico de pedidos' });
    }
}

async function buscarPedidoPorId(req, res) {
    try {
        const pedido = await pedidoModel.buscarPedidoPorId(req.params.id);
        if (!pedido) {
            return res.status(404).json({ erro: 'Pedido não encontrado' });
        }
        res.json(pedido);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao buscar pedido' });
    }
}

module.exports = { criarPedido, historicoPorCliente, buscarPedidoPorId };