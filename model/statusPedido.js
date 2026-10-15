// model/statusPedido.js
// Todos os status do DRS em um só lugar, para nenhum arquivo escrever texto solto.
//
//  EM_PROCESSAMENTO -> APROVADA | REPROVADA                (RN0037/RN0038)
//  APROVADA         -> EM_TRANSPORTE                        (RF0039/RN0039)
//  EM_TRANSPORTE    -> ENTREGUE                             (RF0040/RN0040)
//  ENTREGUE         -> EM_TROCA (compra inteira)            (RF0041/RN0041)
//  EM_TROCA         -> TROCA_AUTORIZADA -> TROCADO          (RF0042, RF0044/RN0042)
//  EM_PROCESSAMENTO -> CANCELADA (cancelamento do cliente)  (RN0074 cita "canceladas")
const PEDIDO = Object.freeze({
    EM_PROCESSAMENTO: 'EM_PROCESSAMENTO',
    APROVADA: 'APROVADA',
    REPROVADA: 'REPROVADA',
    EM_TRANSPORTE: 'EM_TRANSPORTE',
    ENTREGUE: 'ENTREGUE',
    EM_TROCA: 'EM_TROCA',
    TROCA_AUTORIZADA: 'TROCA_AUTORIZADA',
    TROCADO: 'TROCADO',
    CANCELADA: 'CANCELADA',
});

// Status de uma solicitação de troca (RN0041, RF0042, RN0042)
const TROCA = Object.freeze({
    EM_TROCA: 'EM_TROCA',
    TROCA_AUTORIZADA: 'TROCA_AUTORIZADA',
    TROCADO: 'TROCADO',
});

// Erro com status HTTP, para o controller responder corretamente
function erroNegocio(status, mensagem) {
    const erro = new Error(mensagem);
    erro.status = status;
    return erro;
}

module.exports = { PEDIDO, TROCA, erroNegocio };