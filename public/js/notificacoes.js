// Tela de notificações do cliente (RN0046): lista todas as notificações, da mais recente para a mais antiga.
// GET /api/notificacoes/cliente/:clienteId
// O cliente vem de ?id= na URL, como nas outras telas (se não vier, usa o cliente 1).

let idCliente = null;

document.addEventListener('DOMContentLoaded', function () {
    idCliente = new URLSearchParams(window.location.search).get('id') || 1;

    // O botão "Meus pedidos" leva o mesmo cliente junto
    document.getElementById('link-meus-pedidos').href = '/pedidos-cliente?id=' + encodeURIComponent(idCliente);

    carregarNotificacoes();
});

function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
}

async function carregarNotificacoes() {
    const lista = document.getElementById('lista-notificacoes');
    const vazio = document.getElementById('sem-notificacoes');
    const erroEl = document.getElementById('erro-notificacoes');
    const total = document.getElementById('total-notificacoes');

    lista.innerHTML = '';
    erroEl.textContent = '';

    let notificacoes;
    try {
        const resposta = await fetch('/api/notificacoes/cliente/' + encodeURIComponent(idCliente));
        if (!resposta.ok) throw new Error('Erro ' + resposta.status);

        notificacoes = await resposta.json();
    } catch (erro) {
        console.error(erro);
        vazio.style.display = 'none';
        erroEl.textContent = 'Não foi possível carregar as notificações.';
        return;
    }

    if (notificacoes.length === 0) {
        total.textContent = '';
        vazio.style.display = 'block';
        return;
    }

    vazio.style.display = 'none';
    total.textContent = notificacoes.length === 1 ? '1 notificação' : notificacoes.length + ' notificações';

    notificacoes.forEach(function (notificacao) {
        const item = criarElemento('div', 'notificacao-item');

        const icone = criarElemento('div', 'notificacao-icone');
        icone.appendChild(criarElemento('i', 'fa-solid fa-circle-check'));
        item.appendChild(icone);

        const conteudo = criarElemento('div', 'notificacao-conteudo');
        conteudo.appendChild(criarElemento('p', 'notificacao-mensagem', notificacao.mensagem));
        conteudo.appendChild(criarElemento(
            'span',
            'notificacao-data',
            new Date(notificacao.criado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
        ));
        item.appendChild(conteudo);

        lista.appendChild(item);
    });
}