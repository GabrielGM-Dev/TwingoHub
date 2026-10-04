const db = require('./db') || require('../config/db');

// RF0034: calcula o frete com base na quantidade de itens e no endereço de entrega
async function calcularFrete(itens, enderecoEntregaId) {
    const totalItens = itens.reduce((soma, item) => soma + item.quantidade, 0);
    const subtotal = itens.reduce((soma, item) => soma + (item.precoUnitario * item.quantidade), 0);

    const [enderecos] = await db.query('SELECT estado FROM enderecos_entrega WHERE id = ?', [enderecoEntregaId]);
    const estado = enderecos.length > 0 ? enderecos[0].estado : null;

    if (subtotal >= 300) {
        return 0;
    }

    let frete = 15.00;

    if (totalItens > 2) {
        frete += (totalItens - 2) * 5.00;
    }

    if (estado && estado.toUpperCase() !== 'SP') {
        frete += 10.00;
    }

    return Number(frete.toFixed(2));
}

module.exports = { calcularFrete };