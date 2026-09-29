// Simula um gateway de pagamento (aprovação de cartão), conforme observação do professor:
// "Isso pode ser SIMULADO através de um método estático ou uma tabela fake."
//
// Regra do mock: qualquer cartão é aprovado, EXCETO se os 4 últimos dígitos forem "0000"
// (usado propositalmente para testar o caminho de recusa nos testes automatizados).
function autorizarPagamentoCartao(numeroFinal4, valor) {
    const aprovado = numeroFinal4 !== '0000';

    return {
        aprovado,
        codigoAutorizacao: aprovado ? 'AUTH-' + Date.now() : null,
    };
}

module.exports = { autorizarPagamentoCartao };