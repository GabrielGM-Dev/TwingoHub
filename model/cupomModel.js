const db = require("../config/db");
const logModel = require("./logModel");

async function buscarCupomPorCodigo(codigo) {
  const [linhas] = await db.query("SELECT * FROM cupons WHERE codigo = ?", [
    codigo,
  ]);
  return linhas.length > 0 ? linhas[0] : null;
}

async function marcarComoUtilizado(cupomId, clienteId) {
  await db.query("UPDATE cupons SET utilizado = TRUE WHERE id = ?", [cupomId]);
  await logModel.registrarLog(
    `cliente-${clienteId}`,
    "UTILIZAR_CUPOM",
    "cupons",
    cupomId,
    { utilizado: true },
  );
}

async function criarCupomTroca(clienteId, valor) {
  const codigo = "TROCA-" + Date.now().toString().slice(-6);
  const [resultado] = await db.query(
    'INSERT INTO cupons (codigo, tipo, valor, cliente_id) VALUES (?, "troca", ?, ?)',
    [codigo, valor, clienteId],
  );
  await logModel.registrarLog(
    `cliente-${clienteId}`,
    "GERAR_CUPOM_TROCA",
    "cupons",
    resultado.insertId,
    { codigo, valor },
  );
  return codigo;
}

// Só VALIDA (RN0033, RN0036). Não altera nada no banco.
async function validarCupons(pagamentos, valorTotalCompra, clienteId) {
  const pagamentosCupomInformados = pagamentos.filter(
    (p) => p.tipo === "cupom_promocional" || p.tipo === "cupom_troca",
  );
  const codigos = pagamentosCupomInformados.map((p) => p.codigoCupom);

  if (new Set(codigos).size !== codigos.length) {
    return { erro: "O mesmo cupom não pode ser usado mais de uma vez" };
  }

  const cuponsValidados = [];
  for (const codigo of codigos) {
    const cupom = await buscarCupomPorCodigo(codigo);

    if (!cupom) return { erro: `Cupom "${codigo}" não encontrado` };
    if (cupom.utilizado) return { erro: `Cupom "${codigo}" já foi utilizado` };
    // Number() nos dois lados: o id do banco é número, mas o que vem do front pode ser texto
    if (
      cupom.tipo === "troca" &&
      Number(cupom.cliente_id) !== Number(clienteId)
    ) {
      return { erro: `Cupom "${codigo}" não pertence a este cliente` };
    }

    cuponsValidados.push(cupom);
  }

  // RN0033: o tipo vem do BANCO, não do que o front-end disse (o front poderia mentir)
  if (cuponsValidados.filter((c) => c.tipo === "promocional").length > 1) {
    return { erro: "Apenas um cupom promocional pode ser usado por compra" };
  }

  const somaCupons = cuponsValidados.reduce(
    (soma, c) => soma + Number(c.valor),
    0,
  );

  // RN0036: não permitir cupom desnecessário
  if (cuponsValidados.length > 1) {
    for (const cupom of cuponsValidados) {
      if (somaCupons - Number(cupom.valor) >= valorTotalCompra) {
        return {
          erro: "Não é necessário usar todos os cupons selecionados para cobrir esta compra",
        };
      }
    }
  }

  // RN0035: o desconto usa sempre o valor máximo dos cupons, limitado ao valor da compra
  const desconto = Number(Math.min(somaCupons, valorTotalCompra).toFixed(2));
  const excedente =
    somaCupons > valorTotalCompra
      ? Number((somaCupons - valorTotalCompra).toFixed(2))
      : 0;

  const pagamentosCupom = cuponsValidados.map((c) => ({
    tipo: c.tipo === "troca" ? "cupom_troca" : "cupom_promocional",
    codigoCupom: c.codigo,
    valor: Number(c.valor),
  }));

  return { cuponsValidados, pagamentosCupom, desconto, excedente };
}

// Aplica os efeitos (marca como usado + gera cupom de troca do excedente, RN0036).
// Chamada SÓ DEPOIS que o pedido foi criado com sucesso.
async function consumirCupons(cuponsValidados, excedente, clienteId) {
  for (const cupom of cuponsValidados) {
    await marcarComoUtilizado(cupom.id, clienteId);
  }

  if (excedente > 0) {
    const codigo = await criarCupomTroca(clienteId, excedente);
    return { codigo, valor: excedente };
  }
  return null;
}

async function criarCupomPromocional(codigo, valor) {
  const [resultado] = await db.query(
    'INSERT INTO cupons (codigo, tipo, valor, cliente_id) VALUES (?, "promocional", ?, NULL)',
    [codigo, valor],
  );
  // RNF0012: toda escrita é registrada
  await logModel.registrarLog(
    "admin",
    "CRIAR_CUPOM",
    "cupons",
    resultado.insertId,
    { codigo, valor },
  );
  return resultado.insertId;
}

async function listarCupons({ tipo, utilizado, codigo } = {}) {
  let sql = `SELECT c.id, c.codigo, c.tipo, c.valor, c.utilizado, c.criado_em, c.cliente_id, cl.nome AS cliente_nome
               FROM cupons c
               LEFT JOIN clientes cl ON cl.id = c.cliente_id
               WHERE 1 = 1`;
  const parametros = [];

  if (tipo) {
    sql += " AND c.tipo = ?";
    parametros.push(tipo);
  }
  if (utilizado !== undefined) {
    sql += " AND c.utilizado = ?";
    parametros.push(utilizado ? 1 : 0);
  }
  if (codigo) {
    sql += " AND c.codigo LIKE ?";
    parametros.push(`%${codigo}%`);
  }

  sql += " ORDER BY c.id DESC LIMIT 200";

  const [linhas] = await db.query(sql, parametros);
  return linhas;
}

/*listar cupons do cliente logado*/

async function listar(clienteId) {
  const [resultado] = await db.query(
    `
    SELECT c.id, c.codigo, c.tipo, c.valor, c.utilizado
    FROM
        cupons c
    WHERE
        c.cliente_id = ?
    `,
    [clienteId],
  );

  return resultado;
}

module.exports = {
  buscarCupomPorCodigo,
  validarCupons,
  consumirCupons,
  criarCupomPromocional,
  listarCupons,
  listar,
};
