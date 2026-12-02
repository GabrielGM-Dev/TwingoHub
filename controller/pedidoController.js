const pedidoModel = require("../model/pedidoModel");
const freteModel = require("../model/freteModel");
const cupomModel = require("../model/cupomModel");
const logModel = require("../model/logModel");
const carrinhoModel = require("../model/carrinhoModel");
const validacaoAutomatica = require("../model/validacaoAutomatica");

async function criarPedido(req, res) {
  try {
    const { clienteId, enderecoEntregaId, itens, pagamentos } = req.body;

    if (!clienteId || !enderecoEntregaId) {
      return res
        .status(400)
        .json({ erro: "Cliente e endereço de entrega são obrigatórios" });
    }
    if (!itens || itens.length === 0) {
      return res
        .status(400)
        .json({ erro: "O pedido precisa ter ao menos um item" });
    }
    if (!pagamentos || pagamentos.length === 0) {
      return res
        .status(400)
        .json({
          erro: "É necessário informar ao menos uma forma de pagamento",
        });
    }

    const subtotal = Number(
      itens
        .reduce((soma, item) => soma + item.precoUnitario * item.quantidade, 0)
        .toFixed(2),
    );

    const frete = await freteModel.calcularFrete(itens, enderecoEntregaId);
    const valorCompra = Number((subtotal + frete).toFixed(2));

    const validacao = await cupomModel.validarCupons(
      pagamentos,
      valorCompra,
      clienteId,
    );
    if (validacao.erro) {
      return res.status(400).json({ erro: validacao.erro });
    }
    const { cuponsValidados, pagamentosCupom, desconto, excedente } = validacao;

    const pagamentosCartao = pagamentos
      .filter((p) => p.tipo === "cartao")
      .map((p) => ({ ...p, valor: Number(p.valor) }));

    const existeCupom = cuponsValidados.length > 0;

    for (const cartao of pagamentosCartao) {
      if (cartao.valor <= 0) {
        return res
          .status(400)
          .json({
            erro: "O valor pago em cada cartão deve ser maior que zero",
          });
      }
      if (cartao.valor < 10 && !existeCupom) {
        return res
          .status(400)
          .json({ erro: "O valor mínimo por cartão é de R$ 10,00" });
      }
    }

    const total = Number((valorCompra - desconto).toFixed(2));
    const somaCartoes = Number(
      pagamentosCartao.reduce((soma, p) => soma + p.valor, 0).toFixed(2),
    );

    if (Math.abs(somaCartoes - total) > 0.01) {
      return res.status(400).json({
        erro: `O valor dos cartões (R$ ${somaCartoes.toFixed(2)}) deve ser igual ao restante da compra (R$ ${total.toFixed(2)})`,
      });
    }

    const resultado = await pedidoModel.criarPedido({
      clienteId,
      enderecoEntregaId,
      itens,
      pagamentos: [...pagamentosCartao, ...pagamentosCupom],
      subtotal,
      frete,
      desconto,
      total,
    });

    const cupomTrocaGerado = await cupomModel.consumirCupons(
      cuponsValidados,
      excedente,
      clienteId,
    );

    await carrinhoModel.limparCarrinho(clienteId);

    await logModel.registrarLog(
      `cliente-${clienteId}`,
      "CRIAR_PEDIDO",
      "pedidos",
      resultado.pedidoId,
      {
        itens,
        pagamentos: [...pagamentosCartao, ...pagamentosCupom],
        subtotal,
        frete,
        desconto,
        total,
      },
    );

    res.status(201).json({ ...resultado, cupomTrocaGerado });
    validacaoAutomatica.agendar(resultado.pedidoId);
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: "Erro ao criar pedido" });
  }
}

async function historicoPorCliente(req, res) {
  try {
    const pedidos = await pedidoModel.buscarPedidosPorCliente(
      req.params.clienteId,
    );
    res.json(pedidos);
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: "Erro ao buscar histórico de pedidos" });
  }
}

async function buscarPedidoPorId(req, res) {
  try {
    const pedido = await pedidoModel.buscarPedidoPorId(req.params.id);
    if (!pedido) return res.status(404).json({ erro: "Pedido não encontrado" });
    res.json(pedido);
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: "Erro ao buscar pedido" });
  }
}

async function calcularFrete(req, res) {
  try {
    const { itens, enderecoEntregaId } = req.body;

    if (!itens || itens.length === 0 || !enderecoEntregaId) {
      return res
        .status(400)
        .json({ erro: "Itens e endereço de entrega são obrigatórios" });
    }

    const frete = await freteModel.calcularFrete(itens, enderecoEntregaId);
    res.json({ frete });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: "Erro ao calcular frete" });
  }
}

module.exports = {
  criarPedido,
  historicoPorCliente,
  buscarPedidoPorId,
  calcularFrete,
};
