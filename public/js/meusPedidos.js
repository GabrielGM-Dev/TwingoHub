// Meus Pedidos (cliente): histórico (RF0025), solicitar troca (RF0041, RN0041, RN0043),
// cancelar compra, solicitações de troca e notificações (RN0046).
// O cliente vem de ?id= na URL, como nas outras telas (se não vier, usa o cliente 1).

const STATUS_PEDIDO = {
    EM_PROCESSAMENTO: { texto: 'Em Processamento', classe: 'status-pendente' },
    APROVADA: { texto: 'Aprovada', classe: 'status-enviado' },
    REPROVADA: { texto: 'Reprovada', classe: 'status-cancelado' },
    EM_TRANSPORTE: { texto: 'Em Transporte', classe: 'status-enviado' },
    ENTREGUE: { texto: 'Entregue', classe: 'status-entregue' },
    EM_TROCA: { texto: 'Em Troca', classe: 'status-pendente' },
    TROCA_AUTORIZADA: { texto: 'Troca Autorizada', classe: 'status-enviado' },
    TROCADO: { texto: 'Trocado', classe: 'status-entregue' },
    CANCELADA: { texto: 'Cancelada', classe: 'status-cancelado' },
};

const STATUS_TROCA = {
    EM_TROCA: 'Em troca',
    TROCA_AUTORIZADA: 'Troca autorizada',
    TROCADO: 'Trocado',
};

let idCliente = null;
let pedidos = [];
let pedidoDaTroca = null;
let temporizadorAtualizacao = null;

document.addEventListener('DOMContentLoaded', function () {
    idCliente = new URLSearchParams(window.location.search).get('id') || 1;
    atualizarTudo();
});

function atualizarTudo() {
    return Promise.all([carregarHistorico(), carregarTrocas(), carregarNotificacoes()]);
}

function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
}

function formatarValor(valor) {
    return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function dadosDoStatus(status) {
    return STATUS_PEDIDO[status] || { texto: status, classe: 'status-pendente' };
}

// Cada unidade do item é uma troca própria. O servidor devolve, por item, as solicitações
// (cada uma com a quantidade que cobre); aqui elas viram "um status por unidade".
function statusPorUnidade(item) {
    return (item.trocas || []).flatMap((troca) => Array(Number(troca.quantidade)).fill(troca.status));
}

function unidadesDisponiveis(item) {
    return item.quantidade - statusPorUnidade(item).length;
}

// ---------- Histórico ----------

async function carregarHistorico() {
    const container = document.getElementById('lista-pedidos-cliente');

    try {
        const resposta = await fetch('/api/pedidos/cliente/' + encodeURIComponent(idCliente));

        if (!resposta.ok) {
            container.innerHTML = '';
            container.appendChild(criarElemento('p', '', 'Não foi possível carregar os pedidos (erro ' + resposta.status + ').'));
            return;
        }

        pedidos = await resposta.json();
    } catch (erro) {
        console.error(erro);
        container.innerHTML = '';
        container.appendChild(criarElemento('p', '', 'Não foi possível carregar os pedidos: ' + erro.message));
        return;
    }

    renderizarPedidos();
    agendarAtualizacao();
}

function renderizarPedidos() {
    const container = document.getElementById('lista-pedidos-cliente');
    container.innerHTML = '';

    if (pedidos.length === 0) {
        container.appendChild(criarElemento('p', '', 'Você ainda não fez nenhum pedido (cliente nº ' + idCliente + ').'));
        return;
    }

    pedidos.forEach(function (pedido) {
        const status = dadosDoStatus(pedido.status);
        const card = criarElemento('div', 'pedido-card');

        // Topo: número, data e status
        const topo = criarElemento('div', 'pedido-card-topo');
        const identificacao = document.createElement('div');
        identificacao.appendChild(criarElemento('span', 'pedido-numero', 'Pedido #' + pedido.id));
        identificacao.appendChild(criarElemento('span', 'pedido-data',
            'Realizado em ' + new Date(pedido.criado_em).toLocaleDateString('pt-BR')));
        topo.appendChild(identificacao);
        topo.appendChild(criarElemento('span', 'status-badge ' + status.classe, status.texto));
        card.appendChild(topo);

        // Itens (com a situação da troca de cada item, quando houver) e total
        const resumo = criarElemento('div', 'pedido-itens-resumo');
        const itensEl = document.createElement('span');

        pedido.itens.forEach(function (item, posicao) {
            if (posicao > 0) itensEl.appendChild(document.createTextNode(', '));
            itensEl.appendChild(document.createTextNode(`${item.quantidade}x ${item.nome_produto}`));

            // Uma etiqueta por situação, com a quantidade de unidades: "2× Em troca"
            const contagem = {};
            statusPorUnidade(item).forEach(function (status) {
                contagem[status] = (contagem[status] || 0) + 1;
            });

            Object.keys(contagem).forEach(function (status) {
                itensEl.appendChild(criarElemento('span', 'tag-troca-item', `${contagem[status]}× ${STATUS_TROCA[status] || status}`));
            });
        });

        resumo.appendChild(itensEl);
        resumo.appendChild(criarElemento('span', 'pedido-total', formatarValor(pedido.total)));
        card.appendChild(resumo);

        // Motivo, quando o pedido foi reprovado ou cancelado
        if (pedido.motivo_status) {
            card.appendChild(criarElemento('p', 'pedido-motivo', 'Motivo: ' + pedido.motivo_status));
        }

        // Ações
        const acoes = criarElemento('div', 'pedido-card-acoes');

        const detalhes = criarElemento('a', 'btn-detalhes-pedido', 'Ver detalhes');
        detalhes.href = '/confirmacao?pedidoId=' + pedido.id;
        acoes.appendChild(detalhes);

        // RN0043: só pedidos ENTREGUES aceitam troca; unidades que já têm troca não entram de novo
        const temItemTrocavel = pedido.itens.some((item) => unidadesDisponiveis(item) > 0);
        if (pedido.status === 'ENTREGUE' && temItemTrocavel) {
            const botaoTroca = criarElemento('button', 'btn-solicitar-troca');
            botaoTroca.type = 'button';
            botaoTroca.appendChild(criarElemento('i', 'fa-solid fa-rotate-left'));
            botaoTroca.appendChild(document.createTextNode(' Solicitar troca'));
            botaoTroca.addEventListener('click', () => abrirModalTroca(pedido.id));
            acoes.appendChild(botaoTroca);
        }

        // Cancelamento: até o despacho (EM PROCESSAMENTO ou APROVADA)
        if (pedido.status === 'EM_PROCESSAMENTO' || pedido.status === 'APROVADA') {
            const botaoCancelar = criarElemento('button', 'btn-cancelar-pedido', 'Cancelar compra');
            botaoCancelar.type = 'button';
            botaoCancelar.addEventListener('click', () => cancelarCompra(pedido.id));
            acoes.appendChild(botaoCancelar);
        }

        card.appendChild(acoes);
        container.appendChild(card);
    });
}

// O pedido sai de EM PROCESSAMENTO sozinho (validação automática do pagamento):
// enquanto houver pedido nessa situação, a tela se atualiza, sem atrapalhar o modal aberto.
function agendarAtualizacao() {
    clearTimeout(temporizadorAtualizacao);

    const haPedidoEmProcessamento = pedidos.some((pedido) => pedido.status === 'EM_PROCESSAMENTO');
    if (!haPedidoEmProcessamento) return;

    temporizadorAtualizacao = setTimeout(function () {
        if (document.getElementById('modal-troca').classList.contains('aberto')) {
            agendarAtualizacao();
            return;
        }
        atualizarTudo();
    }, 4000);
}

// ---------- Solicitar troca ----------

function abrirModalTroca(pedidoId) {
    pedidoDaTroca = pedidos.find((pedido) => pedido.id === pedidoId);
    if (!pedidoDaTroca) return;

    document.getElementById('modal-troca-numero').textContent = ' #' + pedidoDaTroca.id;
    document.getElementById('erro-troca').textContent = '';
    document.getElementById('obs-troca').value = '';
    document.getElementById('motivo-troca').selectedIndex = 0;

    const lista = document.getElementById('modal-troca-itens');
    lista.innerHTML = '';

    pedidoDaTroca.itens.forEach(function (item) {
        const jaSolicitadas = statusPorUnidade(item);
        const disponiveis = item.quantidade - jaSolicitadas.length;

        // Uma linha para CADA unidade: o cliente escolhe quais quer trocar.
        // As unidades que já estão em troca ficam no fim, desabilitadas, com a situação de cada uma.
        for (let unidade = 0; unidade < item.quantidade; unidade++) {
            const jaEmTroca = unidade >= disponiveis;

            const rotulo = criarElemento('label', 'item-selecionavel');

            const caixa = document.createElement('input');
            caixa.type = 'checkbox';
            caixa.value = item.id;
            caixa.disabled = jaEmTroca;
            rotulo.appendChild(caixa);

            let texto = `1x ${item.nome_produto} — ${formatarValor(item.preco_unitario)}`;
            if (jaEmTroca) {
                const status = jaSolicitadas[unidade - disponiveis];
                texto += ` (${STATUS_TROCA[status] || status})`;
            }
            rotulo.appendChild(criarElemento('span', '', texto));

            lista.appendChild(rotulo);
        }
    });

    document.getElementById('modal-troca').classList.add('aberto');
}

function fecharModalTroca() {
    document.getElementById('modal-troca').classList.remove('aberto');
    pedidoDaTroca = null;
}

async function confirmarTroca() {
    const erroEl = document.getElementById('erro-troca');
    erroEl.textContent = '';

    if (!pedidoDaTroca) return;

    const itens = Array.from(document.querySelectorAll('#modal-troca-itens input:checked')).map((caixa) => Number(caixa.value));

    if (itens.length === 0) {
        erroEl.textContent = 'Selecione ao menos um item para a troca.';
        return;
    }

    try {
        const resposta = await fetch('/api/pedidos/' + pedidoDaTroca.id + '/trocas', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                clienteId: Number(idCliente),
                itens,
                motivo: document.getElementById('motivo-troca').value,
                observacoes: document.getElementById('obs-troca').value,
            }),
        });
        const dados = await resposta.json();

        if (!resposta.ok) {
            erroEl.textContent = dados.erro;
            return;
        }
    } catch (erro) {
        console.error(erro);
        erroEl.textContent = 'Não foi possível falar com o servidor.';
        return;
    }

    fecharModalTroca();
    await atualizarTudo();
}

// ---------- Cancelar compra ----------

async function cancelarCompra(pedidoId) {
    if (!confirm('Deseja realmente cancelar este pedido?')) return;

    try {
        const resposta = await fetch('/api/pedidos/' + pedidoId + '/cancelar', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ clienteId: Number(idCliente) }),
        });

        if (!resposta.ok) {
            const dados = await resposta.json();
            alert(dados.erro);
        }
    } catch (erro) {
        console.error(erro);
        alert('Não foi possível falar com o servidor.');
    }

    await atualizarTudo();
}

// ---------- Solicitações de troca do cliente ----------

async function carregarTrocas() {
    const container = document.getElementById('lista-trocas');
    container.innerHTML = '';

    let trocas;
    try {
        const resposta = await fetch('/api/trocas/cliente/' + encodeURIComponent(idCliente));
        if (!resposta.ok) throw new Error('Erro ' + resposta.status);
        trocas = await resposta.json();
    } catch (erro) {
        console.error(erro);
        container.appendChild(criarElemento('p', '', 'Não foi possível carregar as solicitações de troca.'));
        return;
    }

    if (trocas.length === 0) {
        container.appendChild(criarElemento('p', '', 'Você ainda não solicitou nenhuma troca.'));
        return;
    }

    trocas.forEach(function (troca) {
        const descricao = troca.compra_inteira ? 'Compra inteira' : `${troca.quantidade}x ${troca.descricao}`;
        let situacao = STATUS_TROCA[troca.status] || troca.status;

        if (troca.status === 'TROCADO' && troca.cupom_codigo) {
            situacao += ` — cupom ${troca.cupom_codigo} de ${formatarValor(troca.valor)} disponível no seu perfil`;
        }

        const linha = criarElemento('div', 'linha-troca');
        linha.appendChild(criarElemento('span', '', `Troca #${troca.id} do pedido #${troca.pedido_id}: ${descricao}`));
        linha.appendChild(criarElemento('strong', '', situacao));
        container.appendChild(linha);
    });
}

// ---------- Notificações (RN0046) ----------

async function carregarNotificacoes() {
    const container = document.getElementById('area-notificacoes');
    container.innerHTML = '';

    try {
        const resposta = await fetch('/api/notificacoes/cliente/' + encodeURIComponent(idCliente));
        if (!resposta.ok) return;

        const notificacoes = await resposta.json();

        notificacoes.slice(0, 5).forEach(function (notificacao) {
            const data = new Date(notificacao.criado_em).toLocaleDateString('pt-BR');
            container.appendChild(criarElemento('div', 'notificacao', `${notificacao.mensagem} (${data})`));
        });
    } catch (erro) {
        console.error(erro);
    }
}