const FORMATO_MES = /^(\d{4})-(0[1-9]|1[0-2])$/;

function indiceDoMes(texto) {
  const partes = FORMATO_MES.exec(String(texto || ""));
  if (!partes) return null;
  return Number(partes[1]) * 12 + (Number(partes[2]) - 1);
}

function mesDoIndice(indice) {
  const ano = Math.floor(indice / 12);
  const mes = (indice % 12) + 1;
  return `${ano}-${String(mes).padStart(2, "0")}`;
}

function listarMeses(indiceInicio, indiceFim) {
  const meses = [];
  for (let indice = indiceInicio; indice <= indiceFim; indice++) {
    meses.push(mesDoIndice(indice));
  }
  return meses;
}

const FORMATO_DATA = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function lerData(texto) {
  const partes = FORMATO_DATA.exec(String(texto || ""));
  if (!partes) return null;
  const ano = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  const existe =
    data.getUTCFullYear() === ano &&
    data.getUTCMonth() === mes - 1 &&
    data.getUTCDate() === dia;
  return existe ? { ano, mes, dia } : null;
}

function dataParaTexto(data) {
  const dois = (numero) => String(numero).padStart(2, "0");
  return `${data.getUTCFullYear()}-${dois(data.getUTCMonth() + 1)}-${dois(data.getUTCDate())}`;
}

function somarMeses(texto, quantidade) {
  const { ano, mes, dia } = lerData(texto);
  const total = ano * 12 + (mes - 1) + quantidade;
  const anoDestino = Math.floor(total / 12);
  const mesDestino = total % 12;
  const ultimoDia = new Date(Date.UTC(anoDestino, mesDestino + 1, 0)).getUTCDate();
  return dataParaTexto(new Date(Date.UTC(anoDestino, mesDestino, Math.min(dia, ultimoDia))));
}

function somarDias(texto, quantidade) {
  const { ano, mes, dia } = lerData(texto);
  return dataParaTexto(new Date(Date.UTC(ano, mes - 1, dia + quantidade)));
}

module.exports = { indiceDoMes, mesDoIndice, listarMeses, lerData, somarMeses, somarDias };