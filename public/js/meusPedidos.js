// Histórico de compras (RF0025): dados vêm de GET /api/pedidos/cliente/:clienteId.
// O cliente vem de ?id= na URL, igual às telas de pagamento e perfil (se não vier, usa o cliente 1).

const STATUS_PEDIDO = {
    EM_PROCESSAMENTO: { texto: 'Em Processamento', classe: 'status-pendente' },
    REPROVADA: { texto: 'Reprovada', classe: 'status-cancelado' },
};

document.addEventListener('DOMContentLoaded', carregarHistorico);

function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
}

function formatarValorPedido(valor) {
    return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function mostrarMensagemHistorico(container, texto) {
    container.innerHTML = '';
    container.appendChild(criarElemento('p', '', texto));
}

async function carregarHistorico() {
    // Aceita o container com id (como no HTML novo) ou só pela classe (caso o id tenha ficado de fora)
    const container = document.getElementById('lista-pedidos-cliente') || document.querySelector('.lista-pedidos-cliente');

    if (!container) {
        console.error('meusPedidos.js: não encontrei o container dos pedidos (id="lista-pedidos-cliente") no HTML.');
        return;
    }

    const idCliente = new URLSearchParams(window.location.search).get('id') || 1;

    let pedidos;
    try {
        const resposta = await fetch('/api/pedidos/cliente/' + encodeURIComponent(idCliente));

        if (!resposta.ok) {
            mostrarMensagemHistorico(container, 'Não foi possível carregar os pedidos (erro ' + resposta.status + ').');
            return;
        }

        pedidos = await resposta.json();
    } catch (erro) {
        console.error(erro);
        mostrarMensagemHistorico(container, 'Não foi possível carregar os pedidos: ' + erro.message);
        return;
    }

    if (pedidos.length === 0) {
        mostrarMensagemHistorico(container, 'Você ainda não fez nenhum pedido (cliente nº ' + idCliente + ').');
        return;
    }

    container.innerHTML = '';

    pedidos.forEach(function (pedido) {
        const status = STATUS_PEDIDO[pedido.status] || { texto: pedido.status, classe: 'status-pendente' };
        const resumoItens = pedido.itens.map(item => `${item.quantidade}x ${item.nome_produto}`).join(', ');

        const card = criarElemento('div', 'pedido-card');

        // Topo: número, data e status
        const topo = criarElemento('div', 'pedido-card-topo');
        const identificacao = document.createElement('div');
        identificacao.appendChild(criarElemento('span', 'pedido-numero', 'Pedido #' + pedido.id));
        identificacao.appendChild(criarElemento('span', 'pedido-data',
            'Realizado em ' + new Date(pedido.criado_em).toLocaleDateString('pt-BR')));
        topo.appendChild(identificacao);
        topo.appendChild(criarElemento('span', 'status-badge ' + status.classe, status.texto));

        // Itens e total
        const resumo = criarElemento('div', 'pedido-itens-resumo');
        resumo.appendChild(criarElemento('span', '', resumoItens));
        resumo.appendChild(criarElemento('span', 'pedido-total', formatarValorPedido(pedido.total)));

        // Ações: "Ver detalhes" abre a confirmação com os dados REAIS deste pedido
        const acoes = criarElemento('div', 'pedido-card-acoes');
        const detalhes = criarElemento('a', 'btn-detalhes-pedido', 'Ver detalhes');
        detalhes.href = '/confirmacao?pedidoId=' + pedido.id;
        acoes.appendChild(detalhes);

        card.appendChild(topo);
        card.appendChild(resumo);
        card.appendChild(acoes);
        container.appendChild(card);
    });
}