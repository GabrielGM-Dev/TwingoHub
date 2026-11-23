// service/geminiService.js
// Única parte do sistema que fala com a IA generativa (Gemini). Se a IA falhar, só o chat é afetado:
// o erro sobe como ErroIA e o controller responde 503, sem derrubar navegação, carrinho ou checkout (DVP 7.2).
const { GoogleGenAI } = require('@google/genai');

// Tempo máximo de cada tentativa. Uma resposta normal leva poucos segundos; se passar disso, a conexão provavelmente
// travou, e tentar de novo costuma resolver. São até 2 tentativas.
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
    if (!clienteIA) {
        // v1beta é a versão onde ficam os apelidos (-latest) e os modelos mais novos; a v1 estável não os tem
        clienteIA = new GoogleGenAI({
            apiKey: process.env.GEMINI_API_KEY,
            httpOptions: { apiVersion: process.env.GEMINI_API_VERSION || 'v1beta' },
        });
    }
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

// Nível de raciocínio do modelo. Os Gemini 3.x raciocinam em nível "high" por padrão, o que deixa a resposta lenta
// e gasta tokens à toa em um chat de loja. "low" é suficiente. Use GEMINI_THINKING_LEVEL=off para não enviar nada.
const NIVEL_RACIOCINIO = (process.env.GEMINI_THINKING_LEVEL || 'low').toLowerCase();
let raciocinioSuportado = NIVEL_RACIOCINIO !== 'off'; // vira false se o modelo recusar o parâmetro

async function chamarUmaVez({ instrucao, conversa, mensagem }, modeloAlternativo) {
    const ai = obterClienteIA();
    const config = { systemInstruction: instrucao, temperature: 0.4, maxOutputTokens: 1500 };
    if (raciocinioSuportado) config.thinkingConfig = { thinkingLevel: NIVEL_RACIOCINIO };

    // Cria a sessão de chat com o histórico e as regras
    const chat = ai.chats.create({
        model: modeloAlternativo || process.env.GEMINI_MODEL || MODELO_PADRAO,
        config,
        history: montarHistorico(conversa),
    });
    const inicio = Date.now();
    const resposta = await comTempoLimite(chat.sendMessage({ message: mensagem }));
    const duracaoMs = Date.now() - inicio;

    // Consumo de tokens desta chamada (aparece no terminal do Node)
    const uso = resposta.usageMetadata;
    if (uso) {
        console.log(`[chatbot] tokens: entrada ${uso.promptTokenCount || 0}` +
            `, saída ${uso.candidatesTokenCount || 0}` +
            `, raciocínio ${uso.thoughtsTokenCount || 0}` +
            `, em cache ${uso.cachedContentTokenCount || 0}` +
            `, tempo ${duracaoMs} ms`);
    }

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

// Tenta de novo uma vez quando a falha costuma ser passageira (limite por minuto, sobrecarga, conexão travada)
async function responder(dados) {
    try {
        return await chamarUmaVez(dados);
    } catch (primeiroErro) {
        const textoErro = String((primeiroErro && primeiroErro.message) || '');
        if (raciocinioSuportado && /thinking/i.test(textoErro) && /400|INVALID_ARGUMENT/i.test(`${primeiroErro.status || ''} ${textoErro}`)) {
            console.warn('[chatbot] O modelo não aceita thinkingLevel; seguindo sem ele.');
            raciocinioSuportado = false;
            return chamarUmaVez(dados).catch((e) => { throw traduzirErro(e); });
        }
        const erro = traduzirErro(primeiroErro);
        if (erro.motivo === 'limite' || erro.motivo === 'indisponivel' || erro.motivo === 'tempo') {
            const reserva = process.env.GEMINI_MODEL_RESERVA;
            console.warn(`[chatbot] Tentativa falhou (${erro.motivo}): ${String(erro.message).slice(0, 300)}`);
            console.warn(`[chatbot] Tentando de novo${reserva ? ` com o modelo de reserva (${reserva})` : ''}.`);
            await new Promise((resolver) => setTimeout(resolver, erro.motivo === 'tempo' ? 300 : 1500));
            try {
                return await chamarUmaVez(dados, reserva);
            } catch (segundoErro) {
                // Modelo de reserva inexistente ou descontinuado (404): vale mais tentar o principal de novo do que desistir
                if (reserva && /404|NOT_FOUND|no longer available/i.test(String((segundoErro && segundoErro.message) || ''))) {
                    console.warn(`[chatbot] O modelo de reserva (${reserva}) não está disponível. Corrija GEMINI_MODEL_RESERVA no .env. Tentando o modelo principal de novo.`);
                    try {
                        return await chamarUmaVez(dados);
                    } catch (terceiroErro) {
                        throw traduzirErro(terceiroErro);
                    }
                }
                throw traduzirErro(segundoErro);
            }
        }
        throw erro;
    }
}

module.exports = { responder, montarHistorico, ErroIA };