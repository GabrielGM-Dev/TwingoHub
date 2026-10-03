// RF0034: cálculo de frete (simulado por região, conforme padrão combinado).
// Valor = base da região do estado de entrega + adicional por cada unidade além da primeira.
// Os valores ficam em config/carrinho.js.
const { FRETE_ADICIONAL_POR_UNIDADE, FRETE_BASE_POR_REGIAO, REGIAO_POR_ESTADO } = require('../config/carrinho');

function erroFrete(mensagem) {
    const erro = new Error(mensagem);
    erro.status = 400;
    return erro;
}

// itens: [{ quantidade }]  |  estado: sigla da UF do endereço de entrega
// Retorna { valor, regiao, estado, unidades }. Carrinho vazio => frete 0.
function calcularFrete(itens, estado) {
    const uf = String(estado || '').trim().toUpperCase();
    const regiao = REGIAO_POR_ESTADO[uf];

    if (!regiao) {
        throw erroFrete('Estado do endereço de entrega inválido para cálculo de frete');
    }

    const unidades = (itens || []).reduce((soma, item) => soma + Number(item.quantidade || 0), 0);

    if (unidades === 0) {
        return { valor: 0, regiao, estado: uf, unidades: 0 };
    }

    // Em centavos para não acumular erro de ponto flutuante
    const centavos = Math.round(FRETE_BASE_POR_REGIAO[regiao] * 100)
        + Math.round(FRETE_ADICIONAL_POR_UNIDADE * 100) * (unidades - 1);

    return { valor: centavos / 100, regiao, estado: uf, unidades };
}

module.exports = { calcularFrete };
