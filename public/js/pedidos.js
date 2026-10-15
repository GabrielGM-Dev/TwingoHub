// Tela de pedidos do admin.
// Lista: GET /api/admin/pedidos (filtro opcional ?status=)
// Ações: validar pagamento (RN0037/RN0038), despachar (RF0039/RN0039) e confirmar entrega (RF0040/RN0040)

const STATUS_PEDIDO = {
    EM_PROCESSAMENTO: { texto: 'Em processamento', classe: 'status-pendente' },
    APROVADA: { texto: 'Aprovada', classe: 'status-enviado' },
    REPROVADA: { texto: 'Reprovada', classe: 'status-cancelado' },
    EM_TRANSPORTE: { texto: 'Em transporte', classe: 'status-enviado' },
    ENTREGUE: { texto: 'Entregue', classe: 'status-entregue' },
    EM_TROCA: { texto: 'Em troca', classe: 'status-pendente' },
    TROCA_AUTORIZADA: { texto: 'Troca autorizada', classe: 'status-enviado' },
    TROCADO: { texto: 'Trocado', classe: 'status-entregue' },
    CANCELADA: { texto: 'Cancelada', classe: 'status-cancelado' },
};

let pedidos = [];
let pedidoAberto = null;

document.addEventListener('DOMContentLoaded', function () {
    document.getElementById('filtro-status').addEventListener('change', carregarPedidos);
    carregarPedidos();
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
    return STATUS_PEDIDO[status] || { texto: status, classe: 'status-pendente' };
}

// ---------- Lista ----------

async function carregarPedidos() {
    const corpo = document.getElementById('corpo-tabela-pedidos');
    const semResultados = document.getElementById('sem-resultados-pedidos');
    const status = document.getElementById('filtro-status').value;

    try {
        const resposta = await fetch('/api/admin/pedidos' + (status ? '?status=' + status : ''));
        if (!resposta.ok) throw new Error('Erro ' + resposta.status);

        pedidos = await resposta.json();
    } catch (erro) {
        console.error(erro);
        corpo.innerHTML = '';
        semResultados.textContent = 'Não foi possível carregar os pedidos.';
        semResultados.style.display = 'block';
        return;
    }

    renderizarPedidos();
}

function renderizarPedidos() {
    const corpo = document.getElementById('corpo-tabela-pedidos');
    const semResultados = document.getElementById('sem-resultados-pedidos');

    corpo.innerHTML = '';

    if (pedidos.length === 0) {
        semResultados.textContent = 'Nenhum pedido encontrado.';
        semResultados.style.display = 'block';
        return;
    }
    semResultados.style.display = 'none';

    pedidos.forEach(function (pedido) {
        const status = dadosDoStatus(pedido.status);
        const linha = document.createElement('tr');

        linha.appendChild(criarElemento('td', '', '#' + pedido.id));
        linha.appendChild(criarElemento('td', '', pedido.cliente_nome));
        linha.appendChild(criarElemento('td', '', new Date(pedido.criado_em).toLocaleDateString('pt-BR')));
        linha.appendChild(criarElemento('td', '', formatarMoeda(pedido.total)));

        const celulaStatus = document.createElement('td');
        celulaStatus.appendChild(criarElemento('span', 'status-badge ' + status.classe, status.texto));
        linha.appendChild(celulaStatus);

        const celulaAcoes = criarElemento('td', 'acoes');
        const botaoVer = criarElemento('button', 'btn-icone', 'ver');
        botaoVer.type = 'button';
        botaoVer.addEventListener('click', () => abrirDetalhes(pedido.id));
        celulaAcoes.appendChild(botaoVer);
        linha.appendChild(celulaAcoes);

        corpo.appendChild(linha);
    });
}

// ---------- Modal ----------

function abrirDetalhes(pedidoId) {
    pedidoAberto = pedidos.find((pedido) => pedido.id === pedidoId);
    if (!pedidoAberto) return;

    document.getElementById('modal-erro').textContent = '';
    document.getElementById('modal-resultado').textContent = '';

    preencherModal();
    carregarDetalhesDoPedido(pedidoAberto.id);

    document.getElementById('modal-overlay').classList.add('aberto');
}

// Mostra só a ação que o status atual permite
function preencherModal() {
    const pedido = pedidoAberto;
    const status = dadosDoStatus(pedido.status);

    document.getElementById('modal-numero-pedido').textContent = '#' + pedido.id;
    document.getElementById('modal-cliente').textContent = pedido.cliente_nome;
    document.getElementById('modal-data').textContent = new Date(pedido.criado_em).toLocaleDateString('pt-BR');
    document.getElementById('modal-total').textContent = formatarMoeda(pedido.total);
    document.getElementById('modal-status-atual').textContent = status.texto;

    const linhaMotivo = document.getElementById('modal-motivo-linha');
    linhaMotivo.style.display = pedido.motivo_status ? 'block' : 'none';
    document.getElementById('modal-motivo').textContent = pedido.motivo_status || '';

    const acaoPorStatus = {
        EM_PROCESSAMENTO: 'acao-validar',
        APROVADA: 'acao-despachar',
        EM_TRANSPORTE: 'acao-entregar',
    };
    const acaoAtual = acaoPorStatus[pedido.status];

    ['acao-validar', 'acao-despachar', 'acao-entregar'].forEach(function (id) {
        document.getElementById(id).style.display = id === acaoAtual ? 'block' : 'none';
    });
    document.getElementById('acao-nenhuma').style.display = acaoAtual ? 'none' : 'block';
}

function descreverPagamento(pagamento) {
    const valor = formatarMoeda(pagamento.valor);

    if (pagamento.tipo === 'cartao') {
        return `${pagamento.bandeira} •••• ${pagamento.numero_final4} (${valor})`;
    }
    if (pagamento.tipo === 'cupom_troca') {
        return `Cupom de troca ${pagamento.codigo_cupom} (${valor})`;
    }
    return `Cupom promocional ${pagamento.codigo_cupom} (${valor})`;
}

async function carregarDetalhesDoPedido(pedidoId) {
    const itensEl = document.getElementById('modal-itens');
    const pagamentosEl = document.getElementById('modal-pagamentos');

    itensEl.textContent = 'Carregando...';
    pagamentosEl.textContent = '';

    try {
        const resposta = await fetch('/api/pedidos/' + pedidoId);
        if (!resposta.ok) throw new Error('Erro ' + resposta.status);

        const pedido = await resposta.json();

        // Se o admin abriu outro pedido enquanto isso, descarta esta resposta
        if (!pedidoAberto || pedidoAberto.id !== pedidoId) return;

        itensEl.textContent = pedido.itens.map((item) => `${item.quantidade}x ${item.nome_produto}`).join(', ');
        pagamentosEl.textContent = pedido.pagamentos.map(descreverPagamento).join(' + ');
    } catch (erro) {
        console.error(erro);
        itensEl.textContent = 'Não foi possível carregar os itens.';
    }
}

function fecharModal() {
    document.getElementById('modal-overlay').classList.remove('aberto');
    pedidoAberto = null;
}

// ---------- Ações ----------

// Executa a ação no servidor, atualiza a lista e redesenha o modal com o novo status
async function executarAcao(url, metodo, mensagemDeSucesso) {
    const erroEl = document.getElementById('modal-erro');
    const resultadoEl = document.getElementById('modal-resultado');
    erroEl.textContent = '';
    resultadoEl.textContent = '';

    if (!pedidoAberto) return;
    const pedidoId = pedidoAberto.id;

    let dados;
    try {
        const resposta = await fetch(url, { method: metodo });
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

    await carregarPedidos();

    pedidoAberto = pedidos.find((pedido) => pedido.id === pedidoId) || null;
    if (pedidoAberto) preencherModal();

    resultadoEl.textContent = mensagemDeSucesso(dados);
}

function validarPagamento() {
    if (!pedidoAberto) return;

    executarAcao(`/api/admin/pedidos/${pedidoAberto.id}/validar-pagamento`, 'POST', function (dados) {
        return dados.status === 'APROVADA'
            ? 'Pagamento aprovado. A baixa em estoque foi realizada.'
            : 'Pagamento reprovado: ' + dados.motivo + '. Nenhum item foi baixado do estoque.';
    });
}

function despacharPedido() {
    if (!pedidoAberto) return;

    executarAcao(`/api/admin/pedidos/${pedidoAberto.id}/despachar`, 'PATCH', () => 'Pedido enviado para transporte.');
}

function entregarPedido() {
    if (!pedidoAberto) return;

    executarAcao(`/api/admin/pedidos/${pedidoAberto.id}/entregar`, 'PATCH', () => 'Entrega confirmada. O cliente já pode solicitar troca.');
}