
function autorizar(numeroFinal4) {
    return { aprovado: String(numeroFinal4) !== '0000' };
}

module.exports = { autorizar };