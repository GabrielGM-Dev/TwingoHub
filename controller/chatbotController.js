// controller/chatbotController.js
// Chatbot de recomendação com IA generativa (RNF0044). Uso do perfil cliente.
// O cliente é identificado pelo id na tela (?id=), no mesmo estilo da tela "Meus pedidos".
const chatbotModel = require('../model/chatbotModel');
const gemini = require('../service/geminiService');
const { montarInstrucao, selecionarCatalogo } = require('../service/promptChatbot');
const recomendador = require('../service/recomendador');

const MAX_MENSAGEM = 500;
const AVALIACOES = ['UTIL', 'NAO_UTIL'];

function inteiroPositivo(valor) {
    const numero = Number(valor);
    return Number.isInteger(numero) && numero > 0 ? numero : null;
}

function textoOpcional(valor, maximo) {
    const texto = String(valor == null ? '' : valor).trim();
    return texto === '' ? null : texto.slice(0, maximo);
}

function erroInterno(res, erro, mensagem) {
    console.error(`[chatbot] ${mensagem}:`, erro);
    res.status(500).json({ erro: mensagem });
}

// Valida o id do cliente e confirma que ele existe. Devolve o cliente, ou null depois de responder o erro.
async function exigirCliente(req, res, origem) {
    const clienteId = inteiroPositivo(origem.clienteId);
    if (!clienteId) {
        res.status(400).json({ erro: 'Informe o cliente (clienteId).' });
        return null;
    }
    const cliente = await chatbotModel.buscarCliente(clienteId);
    if (!cliente) {
        res.status(404).json({ erro: 'Cliente não encontrado.' });
        return null;
    }
    return cliente;
}

// GET /api/chatbot/contexto?clienteId=1  -> dados para montar a tela do chat
async function contexto(req, res) {
    try {
        const cliente = await exigirCliente(req, res, req.query);
        if (!cliente) return;
        const [preferencia, conversa, categorias] = await Promise.all([
            chatbotModel.buscarPreferencia(cliente.id),
            chatbotModel.conversaDoCliente(cliente.id),
            chatbotModel.listarCategorias(),
        ]);
        res.json({ cliente, preferencia, conversa, categorias });
    } catch (erro) {
        erroInterno(res, erro, 'Erro ao carregar o chat');
    }
}

// PUT /api/chatbot/preferencias  { clienteId, anoTwingo, versaoTwingo, categoriasInteresse, observacoes }
async function salvarPreferencias(req, res) {
    try {
        const cliente = await exigirCliente(req, res, req.body || {});
        if (!cliente) return;
        const corpo = req.body;

        let anoTwingo = null;
        if (corpo.anoTwingo !== undefined && corpo.anoTwingo !== null && corpo.anoTwingo !== '') {
            anoTwingo = inteiroPositivo(corpo.anoTwingo);
            // O Twingo (1ª geração) foi fabricado entre 1992 e 2007
            if (!anoTwingo || anoTwingo < 1992 || anoTwingo > 2007) {
                return res.status(400).json({ erro: 'Informe um ano de Twingo entre 1992 e 2007.' });
            }
        }

        await chatbotModel.salvarPreferencia(cliente.id, {
            anoTwingo,
            versaoTwingo: textoOpcional(corpo.versaoTwingo, 60),
            categoriasInteresse: textoOpcional(corpo.categoriasInteresse, 255),
            observacoes: textoOpcional(corpo.observacoes, 255),
        });
        res.json({ mensagem: 'Preferências salvas.' });
    } catch (erro) {
        erroInterno(res, erro, 'Erro ao salvar as preferências');
    }
}

// Peças do catálogo que a resposta cita pelo nome (para a tela mostrar os cartões)
function pecasCitadas(resposta, catalogo) {
    const texto = resposta.toLowerCase();
    return catalogo
        .filter((peca) => peca.nome && texto.includes(String(peca.nome).toLowerCase()))
        .slice(0, 5)
        .map((peca) => ({ id: peca.id, nome: peca.nome, preco: Number(peca.preco) }));
}

// POST /api/chatbot/mensagem  { clienteId, mensagem }
async function enviarMensagem(req, res) {
    try {
        const cliente = await exigirCliente(req, res, req.body || {});
        if (!cliente) return;

        const mensagem = String(req.body.mensagem || '').trim();
        if (!mensagem) return res.status(400).json({ erro: 'Digite uma mensagem.' });
        if (mensagem.length > MAX_MENSAGEM) {
            return res.status(400).json({ erro: `A mensagem pode ter no máximo ${MAX_MENSAGEM} caracteres.` });
        }

        const [preferencia, compras, categorias, catalogo, conversa, uteis, naoUteis] = await Promise.all([
            chatbotModel.buscarPreferencia(cliente.id),
            chatbotModel.comprasDoCliente(cliente.id),
            chatbotModel.categoriasDoCliente(cliente.id),
            chatbotModel.catalogoDisponivel(),
            chatbotModel.conversaDoCliente(cliente.id, 8),
            chatbotModel.paresAvaliados({ avaliacao: 'UTIL', clienteId: cliente.id, limite: 3 }),
            chatbotModel.paresAvaliados({ avaliacao: 'NAO_UTIL', clienteId: cliente.id, limite: 3 }),
        ]);

        // Só as peças mais relevantes vão no prompt (menos tokens); as citadas são procuradas no catálogo inteiro
        const catalogoRelevante = selecionarCatalogo(catalogo, mensagem, categorias, preferencia && preferencia.categoriasInteresse);

        // Modelo treinado com vendas e feedback (scripts/treinarModelo.js). Sem o arquivo do modelo, segue sem ele.
        const interesses = preferencia && preferencia.categoriasInteresse ? String(preferencia.categoriasInteresse).split(/,\s*/) : [];
        const sugeridas = recomendador.recomendar(recomendador.carregarModelo(), {
            comprasIds: compras.map((c) => c.produtoId), catalogo, categoriasInteresse: interesses, limite: 5,
        });
        // garante que as indicadas estejam na lista de peças que a IA pode citar
        const idsNoPrompt = new Set(catalogoRelevante.map((p) => p.id));
        const catalogoDoPrompt = catalogoRelevante.concat(sugeridas.filter((p) => !idsNoPrompt.has(p.id)));
        const instrucao = montarInstrucao({ cliente, preferencia, compras, categorias, catalogo: catalogoDoPrompt, uteis, naoUteis, sugeridas });

        // Para a apresentação: CHATBOT_DEBUG=1 no .env mostra no terminal exatamente o que o Gemini recebeu
        if (process.env.CHATBOT_DEBUG === '1') {
            console.log(`\n[chatbot][debug] ===== Instruções enviadas ao Gemini (cliente ${cliente.id}) =====\n${instrucao}\n[chatbot][debug] ===== Pergunta: ${mensagem}\n`);
        }

        let resposta;
        try {
            resposta = await gemini.responder({ instrucao, conversa, mensagem });
        } catch (erro) {
            console.error(`[chatbot] IA indisponível (${erro.motivo || 'desconhecido'}):`, erro.message);
            const texto = erro.motivo === 'limite'
                ? 'O assistente está recebendo muitas perguntas agora. Tente de novo em alguns instantes.'
                : 'O assistente está indisponível no momento. Você pode continuar navegando e comprando normalmente.';
            return res.status(503).json({ erro: texto });
        }

        // Só grava a conversa depois que a IA respondeu, para não ficar pergunta sem resposta
        const perguntaId = await chatbotModel.salvarMensagem(cliente.id, 'cliente', mensagem);
        const mensagemId = await chatbotModel.salvarMensagem(cliente.id, 'assistente', resposta, perguntaId);

        res.json({ mensagemId, resposta, pecas: pecasCitadas(resposta, catalogo) });
    } catch (erro) {
        erroInterno(res, erro, 'Erro ao enviar a mensagem');
    }
}

// POST /api/chatbot/feedback  { clienteId, mensagemId, avaliacao: "UTIL" | "NAO_UTIL" }
async function registrarFeedback(req, res) {
    try {
        const cliente = await exigirCliente(req, res, req.body || {});
        if (!cliente) return;

        const mensagemId = inteiroPositivo(req.body.mensagemId);
        const avaliacao = String(req.body.avaliacao || '').toUpperCase();
        if (!mensagemId) return res.status(400).json({ erro: 'Informe a mensagem (mensagemId).' });
        if (!AVALIACOES.includes(avaliacao)) {
            return res.status(400).json({ erro: 'A avaliação deve ser UTIL ou NAO_UTIL.' });
        }

        const gravou = await chatbotModel.registrarFeedback(cliente.id, mensagemId, avaliacao);
        if (!gravou) return res.status(404).json({ erro: 'Resposta não encontrada para este cliente.' });
        res.json({ mensagem: 'Feedback registrado.', avaliacao });
    } catch (erro) {
        erroInterno(res, erro, 'Erro ao registrar o feedback');
    }
}

// GET /api/admin/chatbot/feedback  -> totais e últimas avaliações (para mostrar o feedback registrado)
async function resumoDoFeedback(req, res) {
    try {
        const [totais, recentes] = await Promise.all([
            chatbotModel.resumoDoFeedback(),
            chatbotModel.paresAvaliados({ limite: 20 }),
        ]);
        res.json({ totais, recentes });
    } catch (erro) {
        erroInterno(res, erro, 'Erro ao consultar o feedback');
    }
}

// GET /api/admin/chatbot/modelo  -> dados do último treino (para mostrar na apresentação)
function infoDoModelo(req, res) {
    res.json(recomendador.resumoDoModelo(recomendador.carregarModelo()));
}

module.exports = { infoDoModelo, contexto, salvarPreferencias, enviarMensagem, registrarFeedback, resumoDoFeedback, pecasCitadas };