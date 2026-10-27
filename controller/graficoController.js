// controller/graficoController.js
// Histórico de vendas por categoria (RF0055, RNF0043). Acesso só do administrador (a trava fica na rota).
const graficoModel = require('../model/graficoModel');
const { indiceDoMes, mesDoIndice, listarMeses } = require('../utils/meses');
const { inteiroPositivo, responderErro } = require('../utils/respostas');

// GET /api/admin/vendas/categorias
async function listarCategorias(req, res) {
    try {
        res.json(await graficoModel.listarCategorias());
    } catch (erro) {
        responderErro(res, erro, 'Erro ao listar as categorias');
    }
}

// GET /api/admin/vendas/historico?inicio=2026-01&fim=2026-06&categorias=1,2,3
async function historico(req, res) {
    try {
        const indiceInicio = indiceDoMes(req.query.inicio);
        const indiceFim = indiceDoMes(req.query.fim);

        if (indiceInicio === null || indiceFim === null) {
            return res.status(400).json({ erro: 'Informe as duas datas no formato AAAA-MM.' });
        }

        // RF0056: a data final não pode ser anterior à inicial
        if (indiceFim < indiceInicio) {
            return res.status(400).json({ erro: 'A data final não pode ser anterior à data inicial.' });
        }

        // RN0072: intervalo de 1 a 24 meses
        const intervalo = indiceFim - indiceInicio;
        if (intervalo < 1) {
            return res.status(400).json({ erro: 'O período deve ter no mínimo 1 mês de intervalo.' });
        }
        if (intervalo > 24) {
            return res.status(400).json({ erro: 'O período deve ter no máximo 24 meses de intervalo.' });
        }

        const ids = [...new Set(String(req.query.categorias || '').split(',').map(inteiroPositivo).filter(Boolean))];
        if (ids.length === 0) {
            return res.status(400).json({ erro: 'Selecione ao menos uma categoria.' });
        }
        if (ids.length > 50) {
            return res.status(400).json({ erro: 'Categorias demais na consulta.' });
        }

        const categorias = await graficoModel.categoriasPorIds(ids);
        if (categorias.length === 0) {
            return res.status(400).json({ erro: 'Categoria inválida.' });
        }

        const linhas = await graficoModel.totaisPorMesECategoria({
            inicioData: `${mesDoIndice(indiceInicio)}-01`,
            fimExclusivo: `${mesDoIndice(indiceFim + 1)}-01`,
            categoriaIds: categorias.map((categoria) => categoria.id),
        });

        const totais = new Map(linhas.map((linha) => [`${linha.mes}|${linha.categoria_id}`, Number(linha.total)]));
        const meses = listarMeses(indiceInicio, indiceFim);

        // RN0073: mês sem venda vale R$ 0,00, para a linha do gráfico ficar contínua
        res.json({
            meses,
            categorias: categorias.map((categoria) => ({
                id: categoria.id,
                nome: categoria.nome,
                valores: meses.map((mes) => Math.round((totais.get(`${mes}|${categoria.id}`) || 0) * 100) / 100),
            })),
        });
    } catch (erro) {
        responderErro(res, erro, 'Erro ao consultar o histórico de vendas');
    }
}

module.exports = { listarCategorias, historico };