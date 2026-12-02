const db = require("../config/db");
const pedidoStatusModel = require("./pedidoStatusModel");
const { PEDIDO } = require("./statusPedido");

const bruto = process.env.VALIDACAO_PAGAMENTO_MS;
const ATRASO_MS = bruto === undefined || bruto === "" ? 8000 : Number(bruto);
const DESLIGADA = Number.isNaN(ATRASO_MS) || ATRASO_MS < 0;

function agendar(pedidoId) {
  if (DESLIGADA) return;

  setTimeout(async function () {
    try {
      await pedidoStatusModel.validarPagamento(pedidoId);
    } catch (erro) {
      // Erro de negócio (404/409) significa que o pedido já foi processado ou cancelado: é normal
      if (!erro.status) {
        console.error(
          "Falha na validação automática do pedido " + pedidoId,
          erro,
        );
      }
    }
  }, ATRASO_MS);
}

// Se o servidor reiniciou, os temporizadores se perderam: reagenda os pedidos que ficaram parados
async function retomarPendentes() {
  if (DESLIGADA) return;

  try {
    const [pedidos] = await db.query(
      "SELECT id FROM pedidos WHERE status = ?",
      [PEDIDO.EM_PROCESSAMENTO],
    );
    pedidos.forEach((pedido) => agendar(pedido.id));
  } catch (erro) {
    console.error("Não foi possível retomar as validações pendentes", erro);
  }
}

module.exports = { agendar, retomarPendentes };
