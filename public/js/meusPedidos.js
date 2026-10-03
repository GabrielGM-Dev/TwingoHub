let idClienteAtual = null;

document.addEventListener('DOMContentLoaded', function () {
    const parametros = new URLSearchParams(window.location.search);
    idClienteAtual = parametros.get('id') || 1;
    carregarHistorico();
});

async function carregarHistorico() {
    const resposta = await fetch('/api/pedidos/cliente/' + idClienteAtual);
    const pedidos = await resposta.json();

    const container = document.getElementById('lista-pedidos-cliente');
    container.innerHTML = '';

    if (pedidos.length === 0) {
        container.innerHTML = '<p>Você ainda não fez nenhum pedido.</p>';
        return;
    }

    pedidos.forEach(function (pedido) {
        const card = document.createElement('div');
        card.className = 'pedido-card';

        const itensTexto = pedido.itens.map(i => `${i.quantidade}x ${i.nome_produto}`).join(', ');

        card.innerHTML = `
            <div class="pedido-card-topo">
                <div>
                    <span class="pedido-numero">Pedido #${pedido.id}</span>
                    <span class="pedido-data">Realizado em ${new Date(pedido.criado_em).toLocaleDateString('pt-BR')}</span>
                </div>
                <span class="status-badge status-pendente">${pedido.status}</span>
            </div>
            <div class="pedido-itens-resumo">
                <span>${itensTexto}</span>
                <span class="pedido-total">R$ ${Number(pedido.total).toFixed(2).replace('.', ',')}</span>
            </div>
        `;

        container.appendChild(card);
    });
}