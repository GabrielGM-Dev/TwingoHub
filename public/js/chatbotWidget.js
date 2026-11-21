// public/js/chatbotWidget.js
// Botão flutuante + overlay do chatbot. Basta incluir este script (e o chatbotWidget.css) em qualquer página:
// ele mesmo cria o botão e o overlay, então a home e as páginas de vitrine usam exatamente o mesmo código.

(function () {
    'use strict';

    let clienteId = null;
    let carregado = false;      // já buscou o contexto (conversa, preferências) neste carregamento de página?
    let ocupado = false;        // aguardando resposta da IA
    let elementoAnterior = null; // quem tinha o foco antes de abrir, para devolver ao fechar

    const el = {};              // referências aos elementos, preenchidas em montar()

    // ---------- Quem é o cliente ----------

    // Ordem: ?id= na URL (útil em testes), função obterClienteId() do loja.js, depois o localStorage.
    function descobrirClienteId() {
        const candidatos = [];
        try { candidatos.push(new URLSearchParams(window.location.search).get('id')); } catch (e) { /* sem URL */ }
        try {
            if (typeof window.obterClienteId === 'function') candidatos.push(window.obterClienteId());
        } catch (e) { /* loja.js ausente */ }
        try { candidatos.push(localStorage.getItem('twingohub_cliente_id')); } catch (e) { /* sem storage */ }

        for (const candidato of candidatos) {
            const numero = Number(candidato);
            if (Number.isInteger(numero) && numero > 0) return numero;
        }
        return null;
    }

    // ---------- Utilitários ----------

    function formatarMoeda(valor) {
        return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }

    async function chamarApi(url, opcoes) {
        const resposta = await fetch(url, opcoes);
        let corpo = {};
        try { corpo = await resposta.json(); } catch (e) { /* resposta sem corpo */ }
        if (!resposta.ok) throw new Error(corpo.erro || 'Erro inesperado.');
        return corpo;
    }

    function enviarJson(metodo, corpo) {
        return { method: metodo, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) };
    }

    function rolarParaOFim() {
        el.mensagens.scrollTop = el.mensagens.scrollHeight;
    }

    // ---------- Montagem do botão e do overlay ----------

    function montar() {
        if (document.getElementById('twchat-abrir')) return; // já existe (script incluído duas vezes)

        const botao = document.createElement('button');
        botao.type = 'button';
        botao.id = 'twchat-abrir';
        botao.className = 'twchat-botao';
        botao.setAttribute('aria-label', 'Abrir o assistente TwingoHub');
        botao.innerHTML = '<i class="fa-solid fa-robot" aria-hidden="true"></i><span class="twchat-botao-texto">Assistente</span>';

        const overlay = document.createElement('div');
        overlay.id = 'twchat-overlay';
        overlay.className = 'twchat-overlay';
        overlay.hidden = true;
        // Estrutura fixa: nenhum dado de usuário entra aqui, só no textContent dos balões
        overlay.innerHTML = `
            <div class="twchat-caixa" role="dialog" aria-modal="true" aria-labelledby="twchat-titulo">
                <header class="twchat-cabecalho">
                    <div class="twchat-cabecalho-info">
                        <i class="fa-solid fa-robot" aria-hidden="true"></i>
                        <div>
                            <h2 id="twchat-titulo">Assistente TwingoHub</h2>
                            <span class="twchat-subtitulo" id="twchat-subtitulo">Peças e dúvidas sobre o seu Twingo</span>
                        </div>
                    </div>
                    <button type="button" class="twchat-fechar" id="twchat-fechar" aria-label="Fechar o assistente">×</button>
                </header>

                <details class="twchat-preferencias" id="twchat-preferencias" hidden>
                    <summary>Minhas preferências</summary>
                    <form id="twchat-form-pref">
                        <label>Ano do Twingo
                            <input type="number" id="twchat-pref-ano" min="1992" max="2007" placeholder="ex.: 1996">
                        </label>
                        <label>Versão
                            <input type="text" id="twchat-pref-versao" maxlength="60" placeholder="ex.: Easy 1.2">
                        </label>
                        <label>Categoria de interesse
                            <select id="twchat-pref-categoria"><option value="">Sem preferência</option></select>
                        </label>
                        <label>Observações
                            <input type="text" id="twchat-pref-observacoes" maxlength="255" placeholder="ex.: uso diário na cidade">
                        </label>
                        <div class="twchat-pref-linha">
                            <button type="submit" class="twchat-btn-secundario" id="twchat-pref-salvar">Salvar</button>
                            <span id="twchat-pref-status" role="status"></span>
                        </div>
                    </form>
                </details>

                <div class="twchat-mensagens" id="twchat-mensagens" aria-live="polite"></div>

                <form class="twchat-entrada-area" id="twchat-form">
                    <input type="text" id="twchat-entrada" maxlength="500" autocomplete="off"
                           placeholder="Digite sua mensagem..." aria-label="Mensagem para o assistente">
                    <button type="submit" class="twchat-enviar" id="twchat-enviar" aria-label="Enviar mensagem">
                        <i class="fa-solid fa-paper-plane" aria-hidden="true"></i>
                    </button>
                </form>
            </div>`;

        document.body.appendChild(botao);
        document.body.appendChild(overlay);

        el.botao = botao;
        el.overlay = overlay;
        el.caixa = overlay.querySelector('.twchat-caixa');
        el.fechar = overlay.querySelector('#twchat-fechar');
        el.subtitulo = overlay.querySelector('#twchat-subtitulo');
        el.mensagens = overlay.querySelector('#twchat-mensagens');
        el.form = overlay.querySelector('#twchat-form');
        el.entrada = overlay.querySelector('#twchat-entrada');
        el.enviar = overlay.querySelector('#twchat-enviar');
        el.preferencias = overlay.querySelector('#twchat-preferencias');
        el.formPref = overlay.querySelector('#twchat-form-pref');

        botao.addEventListener('click', abrir);
        el.fechar.addEventListener('click', fechar);
        overlay.addEventListener('mousedown', (evento) => { if (evento.target === overlay) fechar(); });
        document.addEventListener('keydown', aoPressionarTecla);
        el.form.addEventListener('submit', aoEnviarMensagem);
        el.formPref.addEventListener('submit', aoSalvarPreferencias);
    }

    // ---------- Abrir e fechar ----------

    function abrir() {
        elementoAnterior = document.activeElement;
        el.overlay.hidden = false;
        document.body.classList.add('twchat-aberto');
        if (!carregado) carregarContexto();
        setTimeout(() => (el.entrada.disabled ? el.fechar : el.entrada).focus(), 0);
    }

    function fechar() {
        el.overlay.hidden = true;
        document.body.classList.remove('twchat-aberto');
        if (elementoAnterior && typeof elementoAnterior.focus === 'function') elementoAnterior.focus();
    }

    function aoPressionarTecla(evento) {
        if (el.overlay.hidden) return;
        if (evento.key === 'Escape') { fechar(); return; }
        if (evento.key !== 'Tab') return;

        // Mantém o Tab dentro do overlay enquanto ele está aberto
        const focaveis = Array.from(el.caixa.querySelectorAll('button, input, select, summary, [href]'))
            .filter((item) => !item.disabled && item.offsetParent !== null);
        if (!focaveis.length) return;
        const primeiro = focaveis[0];
        const ultimo = focaveis[focaveis.length - 1];
        if (evento.shiftKey && document.activeElement === primeiro) { evento.preventDefault(); ultimo.focus(); }
        else if (!evento.shiftKey && document.activeElement === ultimo) { evento.preventDefault(); primeiro.focus(); }
    }

    // ---------- Mensagens ----------

    function adicionarMensagem({ papel, texto, mensagemId, avaliacao, pecas }) {
        const balao = document.createElement('div');
        balao.className = `twchat-msg twchat-msg-${papel}`;

        const conteudo = document.createElement('div');
        conteudo.className = 'twchat-msg-texto';
        conteudo.textContent = texto; // textContent: o texto da IA nunca vira HTML
        balao.appendChild(conteudo);

        if (pecas && pecas.length) {
            const lista = document.createElement('div');
            lista.className = 'twchat-pecas';
            pecas.forEach((peca) => {
                const chip = document.createElement('span');
                chip.className = 'twchat-peca';
                chip.textContent = `${peca.nome} · ${formatarMoeda(peca.preco)}`;
                lista.appendChild(chip);
            });
            balao.appendChild(lista);
        }

        if (papel === 'assistente' && mensagemId) balao.appendChild(criarBarraDeFeedback(mensagemId, avaliacao));

        el.mensagens.appendChild(balao);
        rolarParaOFim();
        return balao;
    }

    function criarBarraDeFeedback(mensagemId, avaliacaoInicial) {
        const barra = document.createElement('div');
        barra.className = 'twchat-feedback';

        const pergunta = document.createElement('span');
        pergunta.textContent = 'Esta resposta ajudou?';

        const util = document.createElement('button');
        util.type = 'button';
        util.className = 'twchat-btn-feedback twchat-btn-util';
        util.textContent = '👍 Útil';

        const naoUtil = document.createElement('button');
        naoUtil.type = 'button';
        naoUtil.className = 'twchat-btn-feedback twchat-btn-nao-util';
        naoUtil.textContent = '👎 Não útil';

        const status = document.createElement('span');
        status.className = 'twchat-feedback-ok';
        status.setAttribute('role', 'status');

        function marcar(avaliacao) {
            util.classList.toggle('ativo', avaliacao === 'UTIL');
            naoUtil.classList.toggle('ativo', avaliacao === 'NAO_UTIL');
            util.setAttribute('aria-pressed', String(avaliacao === 'UTIL'));
            naoUtil.setAttribute('aria-pressed', String(avaliacao === 'NAO_UTIL'));
            status.textContent = avaliacao ? 'Feedback registrado' : '';
        }

        async function enviar(avaliacao) {
            try {
                await chamarApi('/api/chatbot/feedback', enviarJson('POST', { clienteId, mensagemId, avaliacao }));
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

    function mostrarErro(texto) {
        const balao = adicionarMensagem({ papel: 'assistente', texto });
        balao.classList.add('twchat-msg-erro');
    }

    // ---------- Carregar a conversa ----------

    function preencherPreferencias(preferencia, categorias) {
        const seletor = document.getElementById('twchat-pref-categoria');
        categorias.forEach((categoria) => {
            const opcao = document.createElement('option');
            opcao.value = categoria.nome;
            opcao.textContent = categoria.nome;
            seletor.appendChild(opcao);
        });
        if (!preferencia) return;
        document.getElementById('twchat-pref-ano').value = preferencia.anoTwingo || '';
        document.getElementById('twchat-pref-versao').value = preferencia.versaoTwingo || '';
        document.getElementById('twchat-pref-observacoes').value = preferencia.observacoes || '';
        seletor.value = preferencia.categoriasInteresse || '';
    }

    async function carregarContexto() {
        clienteId = descobrirClienteId();
        if (!clienteId) {
            el.entrada.disabled = true;
            el.enviar.disabled = true;
            mostrarErro('Não consegui identificar o seu cadastro. Entre na sua conta para usar o assistente.');
            return;
        }

        try {
            const dados = await chamarApi(`/api/chatbot/contexto?clienteId=${encodeURIComponent(clienteId)}`);
            carregado = true;
            el.subtitulo.textContent = `Olá, ${dados.cliente.nome}! Posso ajudar com peças e dúvidas.`;
            el.preferencias.hidden = false;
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
            el.entrada.disabled = true;
            el.enviar.disabled = true;
            mostrarErro(erro.message);
        }
    }

    // ---------- Enviar pergunta e salvar preferências ----------

    async function aoEnviarMensagem(evento) {
        evento.preventDefault();
        const texto = el.entrada.value.trim();
        if (!texto || ocupado || !carregado) return;

        ocupado = true;
        adicionarMensagem({ papel: 'cliente', texto });
        el.entrada.value = '';
        el.enviar.disabled = true;
        const digitando = adicionarMensagem({ papel: 'assistente', texto: 'Digitando…' });
        digitando.classList.add('twchat-msg-digitando');

        try {
            const dados = await chamarApi('/api/chatbot/mensagem', enviarJson('POST', { clienteId, mensagem: texto }));
            digitando.remove();
            adicionarMensagem({ papel: 'assistente', texto: dados.resposta, mensagemId: dados.mensagemId, pecas: dados.pecas });
        } catch (erro) {
            digitando.remove();
            mostrarErro(erro.message);
        } finally {
            ocupado = false;
            el.enviar.disabled = false;
            el.entrada.focus();
        }
    }

    async function aoSalvarPreferencias(evento) {
        evento.preventDefault();
        const status = document.getElementById('twchat-pref-status');
        status.textContent = '';
        try {
            await chamarApi('/api/chatbot/preferencias', enviarJson('PUT', {
                clienteId,
                anoTwingo: document.getElementById('twchat-pref-ano').value,
                versaoTwingo: document.getElementById('twchat-pref-versao').value,
                categoriasInteresse: document.getElementById('twchat-pref-categoria').value,
                observacoes: document.getElementById('twchat-pref-observacoes').value,
            }));
            status.textContent = 'Preferências salvas';
        } catch (erro) {
            status.textContent = erro.message;
        }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar);
    else montar();
})();