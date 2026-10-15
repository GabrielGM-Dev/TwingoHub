// Tela de trocas do admin.
// Lista (RF0043): GET /api/admin/trocas (filtro opcional ?status=)
// Autorizar (RF0042, RN0046): PATCH /api/admin/trocas/:id/autorizar
// Confirmar recebimento (RF0044, RF0045, RF0054, RN0042): PATCH /api/admin/trocas/:id/confirmar-recebimento

const STATUS_TROCA = {
    EM_TROCA: { texto: 'Em troca', classe: 'status-pendente' },
    TROCA_AUTORIZADA: { texto: 'Troca autorizada', classe: 'status-enviado' },
    TROCADO: { texto: 'Trocado', classe: 'status-entregue' },
};

let trocas = [];
let trocaAberta = null;

document.addEventListener('DOMContentLoaded', function () {
    document.getElementById('filtro-status').addEventListener('change', carregarTrocas);
    carregarTrocas();
});

function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
}

function formatarMoeda(valor) {
    return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function dadosDoStatus(status) {
    return STATUS_TROCA[status] || { texto: status, classe: 'status-pendente' };
}

// "Compra inteira" ou "2x Filtro de Óleo"
function descreverItem(troca) {
    return troca.compra_inteira ? troca.descricao : `${troca.quantidade}x ${troca.descricao}`;
}

// ---------- Lista ----------

async function carregarTrocas() {
    const corpo = document.getElementById('corpo-tabela-trocas');
    const semResultados = document.getElementById('sem-resultados-trocas');
    const status = document.getElementById('filtro-status').value;

    try {
        const resposta = await fetch('/api/admin/trocas' + (status ? '?status=' + status : ''));
        if (!resposta.ok) throw new Error('Erro ' + resposta.status);

        trocas = await resposta.json();
    } catch (erro) {
        console.error(erro);
        corpo.innerHTML = '';
        semResultados.textContent = 'Não foi possível carregar as solicitações de troca.';
        semResultados.style.display = 'block';
        return;
    }

    renderizarTrocas();
}

function renderizarTrocas() {
    const corpo = document.getElementById('corpo-tabela-trocas');
    const semResultados = document.getElementById('sem-resultados-trocas');

    corpo.innerHTML = '';

    if (trocas.length === 0) {
        semResultados.textContent = 'Nenhuma solicitação de troca encontrada.';
        semResultados.style.display = 'block';
        return;
    }
    semResultados.style.display = 'none';

    trocas.forEach(function (troca) {
        const status = dadosDoStatus(troca.status);
        const linha = document.createElement('tr');

        linha.appendChild(criarElemento('td', '', '#' + troca.id));
        linha.appendChild(criarElemento('td', '', '#' + troca.pedido_id));
        linha.appendChild(criarElemento('td', '', troca.cliente_nome));
        linha.appendChild(criarElemento('td', '', descreverItem(troca)));

        const celulaStatus = document.createElement('td');
        celulaStatus.appendChild(criarElemento('span', 'status-badge ' + status.classe, status.texto));
        linha.appendChild(celulaStatus);

        const celulaAcoes = criarElemento('td', 'acoes');
        const botaoVer = criarElemento('button', 'btn-icone', 'ver');
        botaoVer.type = 'button';
        botaoVer.addEventListener('click', () => abrirDetalhes(troca.id));
        celulaAcoes.appendChild(botaoVer);
        linha.appendChild(celulaAcoes);

        corpo.appendChild(linha);
    });
}

// ---------- Modal ----------

function abrirDetalhes(trocaId) {
    trocaAberta = trocas.find((troca) => troca.id === trocaId);
    if (!trocaAberta) return;

    document.getElementById('modal-erro').textContent = '';
    document.getElementById('modal-resultado').textContent = '';
    document.getElementById('retorna-estoque').checked = false;

    preencherModal();
    document.getElementById('modal-overlay').classList.add('aberto');
}

// Mostra só a ação que o status atual permite
function preencherModal() {
    const troca = trocaAberta;
    const status = dadosDoStatus(troca.status);

    document.getElementById('modal-numero-troca').textContent = '#' + troca.id;
    document.getElementById('modal-pedido-origem').textContent = '#' + troca.pedido_id;
    document.getElementById('modal-cliente').textContent = troca.cliente_nome;
    document.getElementById('modal-item').textContent = descreverItem(troca);
    document.getElementById('modal-valor').textContent = formatarMoeda(troca.valor);
    document.getElementById('modal-motivo').textContent = troca.motivo;
    document.getElementById('modal-status-atual').textContent = status.texto;

    document.getElementById('modal-observacoes-linha').style.display = troca.observacoes ? 'block' : 'none';
    document.getElementById('modal-observacoes').textContent = troca.observacoes || '';

    document.getElementById('acao-autorizar').style.display = troca.status === 'EM_TROCA' ? 'block' : 'none';
    document.getElementById('acao-confirmar').style.display = troca.status === 'TROCA_AUTORIZADA' ? 'block' : 'none';

    const finalizado = troca.status === 'TROCADO';
    document.getElementById('acao-finalizado').style.display = finalizado ? 'block' : 'none';

    if (finalizado) {
        const estoque = troca.retorna_estoque ? 'Itens devolvidos ao estoque.' : 'Itens não retornaram ao estoque.';
        document.getElementById('resumo-finalizado').textContent =
            `Troca concluída. Cupom de troca ${troca.cupom_codigo} de ${formatarMoeda(troca.valor)} disponível para o cliente. ${estoque}`;
    }
}

function fecharModal() {
    document.getElementById('modal-overlay').classList.remove('aberto');
    trocaAberta = null;
}

// ---------- Ações ----------

// Envia a ação, atualiza a lista e redesenha o modal com o novo status
async function executarAcao(url, corpo, mensagemDeSucesso) {
    const erroEl = document.getElementById('modal-erro');
    const resultadoEl = document.getElementById('modal-resultado');
    erroEl.textContent = '';
    resultadoEl.textContent = '';

    if (!trocaAberta) return;
    const trocaId = trocaAberta.id;

    let dados;
    try {
        const resposta = await fetch(url, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(corpo),
        });
        dados = await resposta.json();

        if (!resposta.ok) {
            erroEl.textContent = dados.erro;
            return;
        }
    } catch (erro) {
        console.error(erro);
        erroEl.textContent = 'Não foi possível falar com o servidor.';
        return;
    }

    await carregarTrocas();

    trocaAberta = trocas.find((troca) => troca.id === trocaId) || null;
    if (trocaAberta) preencherModal();

    resultadoEl.textContent = mensagemDeSucesso(dados);
}

// RF0042: o admin autoriza a troca e o cliente é notificado (RN0046)
function autorizarTroca() {
    if (!trocaAberta) return;

    executarAcao(`/api/admin/trocas/${trocaAberta.id}/autorizar`, {}, () => 'Troca autorizada. O cliente foi notificado.');
}

// RF0044: o admin informa se os itens voltam ao estoque. RF0045: o sistema gera o cupom de troca.
function confirmarRecebimento() {
    if (!trocaAberta) return;

    const retornaEstoque = document.getElementById('retorna-estoque').checked;

    executarAcao(
        `/api/admin/trocas/${trocaAberta.id}/confirmar-recebimento`,
        { retornaEstoque },
        function (dados) {
            const estoque = dados.retornouAoEstoque ? ' Itens devolvidos ao estoque.' : '';
            return `Troca confirmada. Cupom de troca ${dados.cupom.codigo} de ${formatarMoeda(dados.cupom.valor)} gerado para o cliente.${estoque}`;
        }
    );
}