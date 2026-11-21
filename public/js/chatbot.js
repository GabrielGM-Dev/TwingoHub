// public/js/chatbot.js
// Tela do chat: carrega o contexto, envia as perguntas, mostra as respostas e registra o feedback.

const params = new URLSearchParams(window.location.search);
const clienteId = params.get('id');

const janela = document.getElementById('chat-janela');
const formulario = document.getElementById('chat-form');
const entrada = document.getElementById('chat-entrada');
const botaoEnviar = document.getElementById('btn-enviar');
const contador = document.getElementById('chat-contador');
const aviso = document.getElementById('chat-aviso');

function formatarMoeda(valor) {
    return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function mostrarAviso(texto) {
    aviso.textContent = texto;
    aviso.hidden = !texto;
}

async function chamarApi(url, opcoes) {
    const resposta = await fetch(url, opcoes);
    let corpo = {};
    try { corpo = await resposta.json(); } catch (e) { /* resposta sem corpo */ }
    if (!resposta.ok) {
        const erro = new Error(corpo.erro || 'Erro inesperado.');
        erro.status = resposta.status;
        throw erro;
    }
    return corpo;
}

function rolarParaOFim() {
    janela.scrollTop = janela.scrollHeight;
}

// Cria o balão de uma mensagem. Para respostas do assistente com id, inclui os botões de feedback.
function adicionarMensagem({ papel, texto, mensagemId, avaliacao, pecas }) {
    const balao = document.createElement('div');
    balao.className = `msg msg-${papel}`;
    if (mensagemId) balao.dataset.mensagemId = mensagemId;

    const conteudo = document.createElement('div');
    conteudo.className = 'msg-texto';
    conteudo.textContent = texto; // textContent: o texto da IA nunca vira HTML
    balao.appendChild(conteudo);

    if (pecas && pecas.length) {
        const lista = document.createElement('div');
        lista.className = 'msg-pecas';
        pecas.forEach((peca) => {
            const chip = document.createElement('span');
            chip.className = 'peca-chip';
            chip.textContent = `${peca.nome} · ${formatarMoeda(peca.preco)}`;
            lista.appendChild(chip);
        });
        balao.appendChild(lista);
    }

    if (papel === 'assistente' && mensagemId) {
        balao.appendChild(criarBarraDeFeedback(mensagemId, avaliacao));
    }

    janela.appendChild(balao);
    rolarParaOFim();
    return balao;
}

function criarBarraDeFeedback(mensagemId, avaliacaoInicial) {
    const barra = document.createElement('div');
    barra.className = 'msg-feedback';

    const pergunta = document.createElement('span');
    pergunta.textContent = 'Esta resposta ajudou?';

    const util = document.createElement('button');
    util.type = 'button';
    util.className = 'btn-feedback btn-util';
    util.textContent = '👍 Útil';

    const naoUtil = document.createElement('button');
    naoUtil.type = 'button';
    naoUtil.className = 'btn-feedback btn-nao-util nao-util';
    naoUtil.textContent = '👎 Não útil';

    const status = document.createElement('span');
    status.className = 'feedback-registrado';
    status.setAttribute('role', 'status');

    function marcar(avaliacao) {
        util.classList.toggle('ativo', avaliacao === 'UTIL');
        naoUtil.classList.toggle('ativo', avaliacao === 'NAO_UTIL');
        status.textContent = avaliacao ? 'Feedback registrado' : '';
    }

    async function enviar(avaliacao) {
        try {
            await chamarApi('/api/chatbot/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ clienteId: Number(clienteId), mensagemId, avaliacao }),
            });
            marcar(avaliacao);
        } catch (erro) {
            status.textContent = erro.message;
        }
    }

    util.addEventListener('click', () => enviar('UTIL'));
    naoUtil.addEventListener('click', () => enviar('NAO_UTIL'));

    barra.append(pergunta, util, naoUtil, status);
    marcar(avaliacaoInicial);
    return barra;
}

function preencherPreferencias(preferencia, categorias) {
    const seletor = document.getElementById('pref-categoria');
    categorias.forEach((categoria) => {
        const opcao = document.createElement('option');
        opcao.value = categoria.nome;
        opcao.textContent = categoria.nome;
        seletor.appendChild(opcao);
    });
    if (!preferencia) return;
    document.getElementById('pref-ano').value = preferencia.anoTwingo || '';
    document.getElementById('pref-versao').value = preferencia.versaoTwingo || '';
    document.getElementById('pref-observacoes').value = preferencia.observacoes || '';
    seletor.value = preferencia.categoriasInteresse || '';
}

async function iniciar() {
    if (!clienteId) {
        document.getElementById('chat-saudacao').textContent = '';
        mostrarAviso('Abra o chat com o id do cliente na URL, por exemplo /chatbot?id=1');
        formulario.hidden = true;
        return;
    }

    try {
        const dados = await chamarApi(`/api/chatbot/contexto?clienteId=${encodeURIComponent(clienteId)}`);
        document.getElementById('chat-saudacao').textContent =
            `Olá, ${dados.cliente.nome}! Posso ajudar a encontrar peças para o seu Twingo.`;
        preencherPreferencias(dados.preferencia, dados.categorias);

        if (dados.conversa.length === 0) {
            adicionarMensagem({
                papel: 'assistente',
                texto: 'Oi! Conte o que você procura ou peça uma recomendação com base nas suas compras.',
            });
        }
        dados.conversa.forEach((m) => adicionarMensagem({
            papel: m.papel,
            texto: m.texto,
            mensagemId: m.papel === 'assistente' ? m.id : null,
            avaliacao: m.avaliacao,
        }));
    } catch (erro) {
        document.getElementById('chat-saudacao').textContent = '';
        mostrarAviso(erro.message);
        formulario.hidden = true;
    }
}

formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const texto = entrada.value.trim();
    if (!texto) return;

    adicionarMensagem({ papel: 'cliente', texto });
    entrada.value = '';
    contador.textContent = '0/500';
    botaoEnviar.disabled = true;
    entrada.disabled = true;
    const digitando = adicionarMensagem({ papel: 'assistente', texto: 'Digitando…' });
    digitando.classList.add('msg-digitando');

    try {
        const dados = await chamarApi('/api/chatbot/mensagem', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ clienteId: Number(clienteId), mensagem: texto }),
        });
        digitando.remove();
        adicionarMensagem({
            papel: 'assistente', texto: dados.resposta, mensagemId: dados.mensagemId, pecas: dados.pecas,
        });
    } catch (erro) {
        digitando.remove();
        const balao = adicionarMensagem({ papel: 'assistente', texto: erro.message });
        balao.classList.add('msg-erro');
    } finally {
        botaoEnviar.disabled = false;
        entrada.disabled = false;
        entrada.focus();
    }
});

entrada.addEventListener('input', () => {
    contador.textContent = `${entrada.value.length}/500`;
});

document.getElementById('form-preferencias').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const status = document.getElementById('pref-status');
    status.textContent = '';
    try {
        await chamarApi('/api/chatbot/preferencias', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                clienteId: Number(clienteId),
                anoTwingo: document.getElementById('pref-ano').value,
                versaoTwingo: document.getElementById('pref-versao').value,
                categoriasInteresse: document.getElementById('pref-categoria').value,
                observacoes: document.getElementById('pref-observacoes').value,
            }),
        });
        status.textContent = 'Preferências salvas';
    } catch (erro) {
        status.textContent = erro.message;
    }
});

iniciar();