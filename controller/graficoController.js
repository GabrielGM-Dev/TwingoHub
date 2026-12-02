const graficoModel = require("../model/graficoModel");
const { indiceDoMes, listarMeses, lerData, somarMeses, somarDias } = require("../utils/meses");
const { inteiroPositivo, responderErro } = require("../utils/respostas");

async function listarCategorias(req, res) {
  try {
    res.json(await graficoModel.listarCategorias());
  } catch (erro) {
    responderErro(res, erro, "Erro ao listar as categorias");
  }
}

async function historico(req, res) {
  try {
    const inicio = lerData(req.query.inicio);
    const fim = lerData(req.query.fim);

    if (!inicio || !fim) {
      return res
        .status(400)
        .json({ erro: "Informe as duas datas no formato AAAA-MM-DD." });
    }

    const inicioData = req.query.inicio;
    const fimData = req.query.fim;

    if (fimData < inicioData) {
      return res
        .status(400)
        .json({ erro: "A data final não pode ser anterior à data inicial." });
    }

    if (fimData < somarMeses(inicioData, 1)) {
      return res
        .status(400)
        .json({ erro: "O período deve ter no mínimo 1 mês de intervalo." });
    }
    if (fimData > somarMeses(inicioData, 24)) {
      return res
        .status(400)
        .json({ erro: "O período deve ter no máximo 24 meses de intervalo." });
    }

    const indiceInicio = indiceDoMes(inicioData.slice(0, 7));
    const indiceFim = indiceDoMes(fimData.slice(0, 7));

    const ids = [
      ...new Set(
        String(req.query.categorias || "")
          .split(",")
          .map(inteiroPositivo)
          .filter(Boolean),
      ),
    ];
    if (ids.length === 0) {
      return res
        .status(400)
        .json({ erro: "Selecione ao menos uma categoria." });
    }
    if (ids.length > 50) {
      return res.status(400).json({ erro: "Categorias demais na consulta." });
    }

    const categorias = await graficoModel.categoriasPorIds(ids);
    if (categorias.length === 0) {
      return res.status(400).json({ erro: "Categoria inválida." });
    }

    const linhas = await graficoModel.totaisPorMesECategoria({
      inicioData,
      fimExclusivo: somarDias(fimData, 1), 
      categoriaIds: categorias.map((categoria) => categoria.id),
    });

    const totais = new Map(
      linhas.map((linha) => [
        `${linha.mes}|${linha.categoria_id}`,
        Number(linha.total),
      ]),
    );
    const meses = listarMeses(indiceInicio, indiceFim);

    res.json({
      inicio: inicioData,
      fim: fimData,
      meses,
      categorias: categorias.map((categoria) => ({
        id: categoria.id,
        nome: categoria.nome,
        valores: meses.map(
          (mes) =>
            Math.round((totais.get(`${mes}|${categoria.id}`) || 0) * 100) / 100,
        ),
      })),
    });
  } catch (erro) {
    responderErro(res, erro, "Erro ao consultar o histórico de vendas");
  }
}

module.exports = { listarCategorias, historico };