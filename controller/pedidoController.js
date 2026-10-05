const pedidoModel = require('../model/pedidoModel');
const freteModel = require('../model/freteModel');
const cupomModel = require('../model/cupomModel');
const logModel = require('../model/logModel');

async function criarPedido(req, res) {
    try {
        const { clienteId, enderecoEntregaId, itens, pagamentos } = req.body;

        if (!clienteId || !enderecoEntregaId) {
            return res.status(400).json({ erro: 'Cliente e endereço de entrega são obrigatórios' });
        }
        if (!itens || itens.length === 0) {
            return res.status(400).json({ erro: 'O pedido precisa ter ao menos um item' });
        }
        if (!pagamentos || pagamentos.length === 0) {
            return res.status(400).json({ erro: 'É necessário informar ao menos uma forma de pagamento' });
        }

        const subtotal = itens.reduce((soma, item) => soma + (item.precoUnitario * item.quantidade), 0);

        // RF0034: frete sempre recalculado no servidor, nunca confiando no valor enviado pelo front
        const frete = await freteModel.calcularFrete(itens, enderecoEntregaId);

        // ---- Validação e aplicação dos cupons (RN0033, RN0035, RN0036) ----
        const resultadoCupons = await cupomModel.validarEAplicarCupons(pagamentos, subtotal + frete, clienteId);

        if (resultadoCupons.erro) {
            return res.status(400).json({ erro: resultadoCupons.erro });
        }

        const { pagamentosProcessados, desconto, cupomTrocaGerado } = resultadoCupons;

        // ---- RN0034/RN0035: valor mínimo de R$ 10 por cartão, exceto quando há cupom cobrindo o restante ----
        const existeCupom = pagamentosProcessados.some(p => p.tipo === 'cupom_promocional' || p.tipo === 'cupom_troca');

        for (const pagamento of pagamentosProcessados) {
            if (pagamento.tipo === 'cartao' && pagamento.valor < 10 && !existeCupom) {
                return res.status(400).json({ erro: 'O valor mínimo por cartão é de R$ 10,00' });
            }
        }

        const total = subtotal + frete - desconto;

        res.status(201).json({ ...resultado, cupomTrocaGerado });

        const resultado = await pedidoModel.criarPedido({
            clienteId, enderecoEntregaId, itens,
            pagamentos: pagamentosProcessados,
            subtotal, frete, desconto, total,
        });

        // RNF0012: log da criação do pedido
        await logModel.registrarLog(
            `cliente-${clienteId}`,
            'CRIAR_PEDIDO',
            'pedidos',
            resultado.pedidoId,
            { itens, pagamentos: pagamentosProcessados, subtotal, frete, desconto, total }
        );

        res.status(201).json({ ...resultado, cupomTrocaGerado });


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
        if (!pedido) return res.status(404).json({ erro: 'Pedido não encontrado' });
        res.json(pedido);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao buscar pedido' });
    }
}

module.exports = { criarPedido, historicoPorCliente, buscarPedidoPorId };