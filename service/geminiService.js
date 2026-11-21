// service/geminiService.js
// Única parte do sistema que fala com a IA generativa (Gemini). Se a IA falhar, só o chat é afetado:
// o erro sobe como ErroIA e o controller responde 503, sem derrubar navegação, carrinho ou checkout (DVP 7.2).
const { GoogleGenAI } = require('@google/genai');

const TEMPO_LIMITE_MS = Number(process.env.GEMINI_TIMEOUT_MS) || 25000;
const MODELO_PADRAO = 'gemini-flash-latest';

class ErroIA extends Error {
    constructor(mensagem, motivo) {
        super(mensagem);
        this.name = 'ErroIA';
        this.motivo = motivo; // 'sem_chave' | 'limite' | 'indisponivel' | 'tempo' | 'resposta_vazia'
    }
}

let clienteIA = null;
function obterClienteIA() {
    // A chave vem do .env (DVP 7.2): nunca fica escrita no código
    if (!process.env.GEMINI_API_KEY) {
        throw new ErroIA('GEMINI_API_KEY não está definida no .env', 'sem_chave');
    }
    if (!clienteIA) clienteIA = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    return clienteIA;
}

function comTempoLimite(promessa) {
    let temporizador;
    const limite = new Promise((_, rejeitar) => {
        temporizador = setTimeout(() => rejeitar(new ErroIA('A IA demorou demais para responder', 'tempo')), TEMPO_LIMITE_MS);
    });
    return Promise.race([promessa, limite]).finally(() => clearTimeout(temporizador));
}

// O Gemini exige o histórico alternando user / model e começando por user
function montarHistorico(conversa) {
    const historico = [];
    for (const mensagem of conversa) {
        const papel = mensagem.papel === 'cliente' ? 'user' : 'model';
        const anterior = historico[historico.length - 1];
        if (historico.length === 0 && papel !== 'user') continue;
        if (anterior && anterior.role === papel) continue;
        historico.push({ role: papel, parts: [{ text: mensagem.texto }] });
    }
    if (historico.length && historico[historico.length - 1].role === 'user') historico.pop();
    return historico;
}

async function chamarUmaVez({ instrucao, conversa, mensagem }) {
    const ai = obterClienteIA();
    // Cria a sessão de chat com o histórico e as regras
    const chat = ai.chats.create({
        model: process.env.GEMINI_MODEL || MODELO_PADRAO,
        config: { systemInstruction: instrucao, temperature: 0.4, maxOutputTokens: 800 },
        history: montarHistorico(conversa),
    });
    const resposta = await comTempoLimite(chat.sendMessage({ message: mensagem }));
    const texto = (resposta.text || '').trim();
    if (!texto) throw new ErroIA('A IA devolveu uma resposta vazia', 'resposta_vazia');
    return texto;
}

function traduzirErro(erro) {
    if (erro instanceof ErroIA) return erro;
    const status = erro && (erro.status || erro.code);
    if (status === 429) return new ErroIA('Limite de uso da IA atingido', 'limite');
    return new ErroIA(`Falha ao chamar a IA: ${erro && erro.message ? erro.message : erro}`, 'indisponivel');
}

// Tenta de novo uma vez quando a falha costuma ser passageira (limite por minuto, sobrecarga)
async function responder(dados) {
    try {
        return await chamarUmaVez(dados);
    } catch (primeiroErro) {
        const erro = traduzirErro(primeiroErro);
        if (erro.motivo === 'limite' || erro.motivo === 'indisponivel') {
            await new Promise((resolver) => setTimeout(resolver, 1500));
            try {
                return await chamarUmaVez(dados);
            } catch (segundoErro) {
                throw traduzirErro(segundoErro);
            }
        }
        throw erro;
    }
}

module.exports = { responder, montarHistorico, ErroIA };