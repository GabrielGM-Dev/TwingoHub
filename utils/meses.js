// utils/meses.js
// Funções puras para trabalhar com meses no formato "AAAA-MM" (o mesmo do <input type="month">).
const FORMATO_MES = /^(\d{4})-(0[1-9]|1[0-2])$/;

// "2026-06" vira um número de meses (ano * 12 + mês). Assim dá para somar e subtrair meses sem tratar a virada de ano.
function indiceDoMes(texto) {
    const partes = FORMATO_MES.exec(String(texto || ''));
    if (!partes) return null;
    return Number(partes[1]) * 12 + (Number(partes[2]) - 1);
}

function mesDoIndice(indice) {
    const ano = Math.floor(indice / 12);
    const mes = (indice % 12) + 1;
    return `${ano}-${String(mes).padStart(2, '0')}`;
}

// Todos os meses do intervalo, do primeiro ao último (inclusive): ["2026-01", "2026-02", ...]
function listarMeses(indiceInicio, indiceFim) {
    const meses = [];
    for (let indice = indiceInicio; indice <= indiceFim; indice++) {
        meses.push(mesDoIndice(indice));
    }
    return meses;
}

module.exports = { indiceDoMes, mesDoIndice, listarMeses };