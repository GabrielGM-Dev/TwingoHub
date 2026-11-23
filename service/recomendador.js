// service/recomendador.js
// Modelo de recomendação TREINADO com as vendas (pedidos ENTREGUE) e o feedback (Útil / Não útil) da loja.
// Não chama a IA e não acessa o banco: recebe dados prontos, o que facilita testar e explicar.
//
// Como aprende (treinar):
//   1. Similaridade entre peças  : peças compradas pelos mesmos clientes ficam "parecidas" (cosseno).
//   2. Similaridade de categorias: categorias compradas pelos mesmos clientes ficam "parecidas".
//   3. Popularidade              : quantos clientes diferentes compraram cada peça.
//   4. Feedback                  : peças citadas em respostas marcadas como Úteis ganham peso; em Não úteis, perdem.
//   5. Ajuste dos pesos          : testa combinações de pesos e fica com a que mais acerta em um teste do tipo
//                                  "esconde uma compra do cliente e vê se o modelo a recomenda" (leave-one-out).
// Como usa (recomendar): pontua cada peça do catálogo para um cliente e devolve as melhores, que vão no prompt do Gemini.
const fs = require('fs');
const path = require('path');

const CAMINHO_PADRAO = path.join(process.cwd(), 'modelo_recomendacao.json');
const PESOS_PADRAO = { itens: 1, categorias: 0.5, popularidade: 0.2, feedback: 0.5 };
const MAX_PARES_AVALIACAO = 150;

function normalizar(texto) {
    return String(texto || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

function listaDeCategorias(texto) {
    return String(texto || '').split(/,\s*/).map(normalizar).filter(Boolean);
}

function adicionar(mapa, chave, valor) {
    if (!mapa.has(chave)) mapa.set(chave, new Set());
    mapa.get(chave).add(valor);
}

// Similaridade do cosseno entre conjuntos de clientes: |A ∩ B| / raiz(|A| * |B|)
function similaridades(gruposPorChave) {
    const chaves = [...gruposPorChave.keys()];
    const resultado = {};
    for (let i = 0; i < chaves.length; i++) {
        for (let j = i + 1; j < chaves.length; j++) {
            const a = gruposPorChave.get(chaves[i]);
            const b = gruposPorChave.get(chaves[j]);
            let comuns = 0;
            for (const cliente of a) if (b.has(cliente)) comuns++;
            if (!comuns) continue;
            const valor = Number((comuns / Math.sqrt(a.size * b.size)).toFixed(4));
            (resultado[chaves[i]] = resultado[chaves[i]] || {})[chaves[j]] = valor;
            (resultado[chaves[j]] = resultado[chaves[j]] || {})[chaves[i]] = valor;
        }
    }
    return resultado;
}

// Parte do modelo que depende só das compras (é a que "aprende" com as vendas)
function aprenderComCompras(compras, categoriasPorProduto) {
    const clientesPorPeca = new Map();
    const clientesPorCategoria = new Map();
    const clientes = new Set();
    for (const compra of compras) {
        clientes.add(compra.clienteId);
        adicionar(clientesPorPeca, String(compra.produtoId), compra.clienteId);
        for (const categoria of categoriasPorProduto[String(compra.produtoId)] || []) {
            adicionar(clientesPorCategoria, categoria, compra.clienteId);
        }
    }
    const popularidade = {};
    for (const [peca, grupo] of clientesPorPeca) popularidade[peca] = Number((grupo.size / clientes.size).toFixed(4));
    return {
        similaridadePecas: similaridades(clientesPorPeca),
        similaridadeCategorias: similaridades(clientesPorCategoria),
        popularidade,
    };
}

// Pontuação de uma peça para um cliente. Cada parte vale de 0 a 1 e é multiplicada pelo peso aprendido.
function componentes(parte, feedback, cliente, peca) {
    let pecas = 0;
    if (cliente.comprados.size) {
        for (const comprado of cliente.comprados) pecas += (parte.similaridadePecas[peca.id] || {})[comprado] || 0;
        pecas /= cliente.comprados.size;
    }
    let categorias = 0;
    if (peca.categorias.length && cliente.categorias.size) {
        for (const categoria of peca.categorias) {
            let melhor = 0;
            for (const dele of cliente.categorias) {
                const valor = categoria === dele ? 1 : ((parte.similaridadeCategorias[categoria] || {})[dele] || 0);
                if (valor > melhor) melhor = valor;
            }
            categorias += melhor;
        }
        categorias /= peca.categorias.length;
    }
    return {
        itens: pecas,
        categorias,
        popularidade: parte.popularidade[peca.id] || 0,
        feedback: feedback[peca.id] || 0,
    };
}

function pontuacao(comp, pesos) {
    return pesos.itens * comp.itens + pesos.categorias * comp.categorias
        + pesos.popularidade * comp.popularidade + pesos.feedback * comp.feedback;
}

// Peso de feedback de cada peça: (úteis - não úteis) / (total + 1), entre -1 e 1
function aprenderComFeedback(feedbacks, produtos) {
    const contagem = {};
    const nomes = produtos
        .map((p) => ({ id: String(p.id), nome: normalizar(p.nome) }))
        .filter((p) => p.nome.length >= 4);
    for (const feedback of feedbacks) {
        const texto = normalizar(feedback.resposta);
        for (const produto of nomes) {
            if (!texto.includes(produto.nome)) continue;
            const atual = contagem[produto.id] || { uteis: 0, naoUteis: 0 };
            if (feedback.avaliacao === 'UTIL') atual.uteis++; else atual.naoUteis++;
            contagem[produto.id] = atual;
        }
    }
    const pesos = {};
    for (const [id, c] of Object.entries(contagem)) {
        pesos[id] = Number(((c.uteis - c.naoUteis) / (c.uteis + c.naoUteis + 1)).toFixed(4));
    }
    return pesos;
}

function combinacoesDePesos(feedbackPadrao) {
    const lista = [{ ...PESOS_PADRAO }];
    for (const itens of [0, 0.5, 1]) {
        for (const categorias of [0, 0.5, 1]) {
            for (const popularidade of [0, 0.2, 0.5]) {
                if (!itens && !categorias && !popularidade) continue;
                lista.push({ itens, categorias, popularidade, feedback: feedbackPadrao });
            }
        }
    }
    return lista;
}

// Teste "leave-one-out": para cada compra de um cliente que tem 2 ou mais peças, esconde essa compra, treina sem ela
// e confere se a peça escondida aparece entre as K primeiras recomendações.
function avaliar({ compras, categoriasPorProduto, produtos, feedback }, k = 5) {
    const porCliente = new Map();
    for (const c of compras) adicionar(porCliente, c.clienteId, String(c.produtoId));

    let pares = [];
    for (const [cliente, pecas] of porCliente) {
        if (pecas.size < 2) continue;
        for (const peca of pecas) pares.push({ cliente, peca });
    }
    if (pares.length < 4) return { avaliado: false, motivo: 'poucos clientes com 2 ou mais peças compradas' };
    if (pares.length > MAX_PARES_AVALIACAO) {
        const passo = pares.length / MAX_PARES_AVALIACAO;
        pares = Array.from({ length: MAX_PARES_AVALIACAO }, (_, i) => pares[Math.floor(i * passo)]);
    }

    const catalogo = produtos.map((p) => ({ id: String(p.id), categorias: categoriasPorProduto[String(p.id)] || [] }));
    const combinacoes = combinacoesDePesos(PESOS_PADRAO.feedback);
    const acertos = combinacoes.map(() => 0);
    let acertosPopularidade = 0;
    let candidatosTotal = 0;

    for (const par of pares) {
        const semPar = compras.filter((c) => !(c.clienteId === par.cliente && String(c.produtoId) === par.peca));
        const parte = aprenderComCompras(semPar, categoriasPorProduto);
        const comprados = new Set([...porCliente.get(par.cliente)].filter((p) => p !== par.peca));
        const cliente = { comprados, categorias: new Set() };
        for (const comprado of comprados) for (const cat of categoriasPorProduto[comprado] || []) cliente.categorias.add(cat);
        const candidatos = catalogo.filter((p) => !comprados.has(p.id));
        candidatosTotal += candidatos.length;

        const brutos = candidatos.map((p) => ({ id: p.id, comp: componentes(parte, feedback, cliente, p) }));
        combinacoes.forEach((pesos, indice) => {
            const ordenados = brutos
                .map((b) => ({ id: b.id, nota: pontuacao(b.comp, pesos) }))
                .sort((a, b) => b.nota - a.nota || (a.id < b.id ? -1 : 1));
            if (ordenados.slice(0, k).some((o) => o.id === par.peca)) acertos[indice]++;
        });
        const porPopularidade = brutos
            .map((b) => ({ id: b.id, nota: b.comp.popularidade }))
            .sort((a, b) => b.nota - a.nota || (a.id < b.id ? -1 : 1));
        if (porPopularidade.slice(0, k).some((o) => o.id === par.peca)) acertosPopularidade++;
    }

    let melhor = 0;
    acertos.forEach((valor, indice) => { if (valor > acertos[melhor]) melhor = indice; }); // empate: fica o primeiro (padrão)
    return {
        avaliado: true,
        k,
        pares: pares.length,
        pesos: combinacoes[melhor],
        taxaDeAcertoModelo: Number((acertos[melhor] / pares.length).toFixed(4)),
        taxaDeAcertoPadrao: Number((acertos[0] / pares.length).toFixed(4)),
        taxaDeAcertoPopularidade: Number((acertosPopularidade / pares.length).toFixed(4)),
        taxaDeAcertoAleatorio: Number(Math.min(1, k / (candidatosTotal / pares.length)).toFixed(4)),
    };
}

// Treina o modelo com as vendas e o feedback. Devolve o objeto que é gravado em modelo_recomendacao.json
function treinar({ compras, categoriasPorProduto, produtos, feedbacks }, opcoes = {}) {
    const categorias = {};
    for (const [id, nomes] of Object.entries(categoriasPorProduto)) categorias[id] = nomes.map(normalizar);

    const feedback = aprenderComFeedback(feedbacks, produtos);
    const parte = aprenderComCompras(compras, categorias);
    const avaliacao = avaliar({ compras, categoriasPorProduto: categorias, produtos, feedback }, opcoes.k || 5);

    return {
        versao: 1,
        treinadoEm: new Date().toISOString(),
        dados: {
            clientes: new Set(compras.map((c) => c.clienteId)).size,
            pecasCompradas: new Set(compras.map((c) => c.produtoId)).size,
            compras: compras.length,
            feedbacksUteis: feedbacks.filter((f) => f.avaliacao === 'UTIL').length,
            feedbacksNaoUteis: feedbacks.filter((f) => f.avaliacao === 'NAO_UTIL').length,
        },
        pesos: avaliacao.avaliado ? avaliacao.pesos : { ...PESOS_PADRAO },
        avaliacao,
        similaridadePecas: parte.similaridadePecas,
        similaridadeCategorias: parte.similaridadeCategorias,
        popularidade: parte.popularidade,
        feedback,
        categoriasDoProduto: categorias,
    };
}

// ---------- Uso do modelo treinado ----------
let cache = { caminho: null, data: 0, modelo: null };

function caminhoDoModelo() {
    return process.env.MODELO_RECOMENDACAO || CAMINHO_PADRAO;
}

// Lê o arquivo do modelo (e só relê quando ele muda, então treinar de novo vale sem reiniciar o servidor)
function carregarModelo() {
    const caminho = caminhoDoModelo();
    try {
        const data = fs.statSync(caminho).mtimeMs;
        if (cache.caminho === caminho && cache.data === data) return cache.modelo;
        cache = { caminho, data, modelo: JSON.parse(fs.readFileSync(caminho, 'utf8')) };
        return cache.modelo;
    } catch (erro) {
        return null; // sem modelo treinado, o chatbot funciona como antes
    }
}

function resumoDoModelo(modelo) {
    if (!modelo) return { treinado: false };
    return {
        treinado: true,
        treinadoEm: modelo.treinadoEm,
        dados: modelo.dados,
        pesos: modelo.pesos,
        avaliacao: modelo.avaliacao,
    };
}

function motivoPrincipal(comp, pesos) {
    const partes = [
        ['é parecida com peças que o cliente já comprou', pesos.itens * comp.itens],
        ['é de uma categoria que o cliente compra ou prefere', pesos.categorias * comp.categorias],
        ['é muito comprada pelos clientes', pesos.popularidade * comp.popularidade],
        ['recebeu feedback positivo', pesos.feedback * Math.max(0, comp.feedback)],
    ];
    partes.sort((a, b) => b[1] - a[1]);
    return partes[0][0];
}

// Melhores peças do catálogo para este cliente, da mais para a menos relevante (não repete o que ele já comprou)
function recomendar(modelo, { comprasIds = [], catalogo = [], categoriasInteresse = [], limite = 5 }) {
    if (!modelo) return [];
    const comprados = new Set(comprasIds.map(String));
    const cliente = { comprados, categorias: new Set(categoriasInteresse.map(normalizar).filter(Boolean)) };
    for (const id of comprados) for (const cat of modelo.categoriasDoProduto[id] || []) cliente.categorias.add(cat);

    return catalogo
        .filter((peca) => !comprados.has(String(peca.id)))
        .map((peca) => {
            const id = String(peca.id);
            const categorias = peca.categorias ? listaDeCategorias(peca.categorias) : (modelo.categoriasDoProduto[id] || []);
            const comp = componentes(modelo, modelo.feedback, cliente, { id, categorias });
            return { peca, comp, nota: pontuacao(comp, modelo.pesos) };
        })
        .filter((item) => item.nota > 0)
        .sort((a, b) => b.nota - a.nota || a.peca.id - b.peca.id)
        .slice(0, limite)
        .map((item) => ({ ...item.peca, nota: Number(item.nota.toFixed(3)), motivo: motivoPrincipal(item.comp, modelo.pesos) }));
}

module.exports = { treinar, avaliar, recomendar, carregarModelo, resumoDoModelo, caminhoDoModelo, PESOS_PADRAO };