const PEDIDO = Object.freeze({
  EM_PROCESSAMENTO: "EM_PROCESSAMENTO",
  APROVADA: "APROVADA",
  REPROVADA: "REPROVADA",
  EM_TRANSPORTE: "EM_TRANSPORTE",
  ENTREGUE: "ENTREGUE",
  EM_TROCA: "EM_TROCA",
  TROCA_AUTORIZADA: "TROCA_AUTORIZADA",
  TROCADO: "TROCADO",
  CANCELADA: "CANCELADA",
});

// Status de uma solicitação de troca (RN0041, RF0042, RN0042)
const TROCA = Object.freeze({
  EM_TROCA: "EM_TROCA",
  TROCA_AUTORIZADA: "TROCA_AUTORIZADA",
  TROCADO: "TROCADO",
});

// Erro com status HTTP, para o controller responder corretamente
function erroNegocio(status, mensagem) {
  const erro = new Error(mensagem);
  erro.status = status;
  return erro;
}

module.exports = { PEDIDO, TROCA, erroNegocio };
