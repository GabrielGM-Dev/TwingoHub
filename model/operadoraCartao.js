// model/operadoraCartao.js
// RN0037: a validação do cartão pela operadora pode ser SIMULADA (observação do professor no DRS:
// "método estático ou tabela fake").
// Regra do simulador: recusa cartões terminados em 0000 e aceita todos os outros.
// O final 0000 existe só para os testes automatizados conseguirem provocar uma recusa.
function autorizar(numeroFinal4) {
    return { aprovado: String(numeroFinal4) !== '0000' };
}

module.exports = { autorizar };