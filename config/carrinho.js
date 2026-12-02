const PRAZO_MINUTOS = Number(process.env.CARRINHO_PRAZO_MINUTOS) || 30;
const AVISO_MINUTOS = 5;
const FRETE_ADICIONAL_POR_UNIDADE = 2.5;

const FRETE_BASE_POR_REGIAO = {
  Sudeste: 15.0,
  Sul: 20.0,
  "Centro-Oeste": 25.0,
  Nordeste: 30.0,
  Norte: 40.0,
};

const REGIAO_POR_ESTADO = {
  SP: "Sudeste",
  RJ: "Sudeste",
  MG: "Sudeste",
  ES: "Sudeste",
  PR: "Sul",
  SC: "Sul",
  RS: "Sul",
  DF: "Centro-Oeste",
  GO: "Centro-Oeste",
  MT: "Centro-Oeste",
  MS: "Centro-Oeste",
  BA: "Nordeste",
  SE: "Nordeste",
  AL: "Nordeste",
  PE: "Nordeste",
  PB: "Nordeste",
  RN: "Nordeste",
  CE: "Nordeste",
  PI: "Nordeste",
  MA: "Nordeste",
  AM: "Norte",
  PA: "Norte",
  AC: "Norte",
  RO: "Norte",
  RR: "Norte",
  AP: "Norte",
  TO: "Norte",
};

module.exports = {
  PRAZO_MINUTOS,
  AVISO_MINUTOS,
  FRETE_ADICIONAL_POR_UNIDADE,
  FRETE_BASE_POR_REGIAO,
  REGIAO_POR_ESTADO,
};
