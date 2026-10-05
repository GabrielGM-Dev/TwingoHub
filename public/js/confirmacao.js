document.addEventListener('DOMContentLoaded', async function () {
    const parametros = new URLSearchParams(window.location.search);
    const pedidoId = parametros.get('pedidoId');

    if (!pedidoId) {
        alert('Nenhum pedido encontrado.');
        window.location.href = '/home';
        return;
    }

    const resposta = await fetch('/api/pedidos/' + pedidoId);

    if (!resposta.ok) {
        alert('Pedido não encontrado.');
        window.location.href = '/home';
        return;
    }

    const pedido = await resposta.json();
    renderizarPedido(pedido);

    const novoCupom = parametros.get('novoCupom');
    const novoCupomValor = parametros.get('novoCupomValor');

    if (novoCupom) {
        const avisoEl = document.getElementById('confirmacao-cupom-troca');
        avisoEl.style.display = 'block';
        avisoEl.innerHTML = `<i class="fa-solid fa-gift"></i> Um cupom de troca de ${formatarMoeda(novoCupomValor)} foi gerado para você: <strong>${novoCupom}</strong> (referente ao valor excedente dos cupons usados nesta compra — RN0036).`;
    }

});

function renderizarPedido(pedido) {
    document.getElementById('confirmacao-numero-pedido').textContent = '#' + pedido.id;
    document.getElementById('confirmacao-status').textContent = traduzirStatus(pedido.status);

    // ---- Itens ----
    const containerItens = document.getElementById('confirmacao-itens');
    containerItens.innerHTML = '';

    pedido.itens.forEach(function (item) {
        const linha = document.createElement('div');
        linha.className = 'item-resumo-final';
        linha.innerHTML = `
            <span>${item.quantidade}x ${item.nome_produto}</span>
            <span>${formatarMoeda(item.quantidade * item.preco_unitario)}</span>
        `;
        containerItens.appendChild(linha);
    });

    // ---- Totais ----
    document.getElementById('confirmacao-subtotal').textContent = formatarMoeda(pedido.subtotal);
    document.getElementById('confirmacao-frete').textContent = formatarMoeda(pedido.frete);
    document.getElementById('confirmacao-desconto').textContent = '— ' + formatarMoeda(pedido.desconto);
    document.getElementById('confirmacao-total').textContent = formatarMoeda(pedido.total);

    // ---- Endereço ----
    const endereco = pedido.endereco;
    document.getElementById('confirmacao-endereco').textContent = endereco
        ? `${endereco.tipo_logradouro} ${endereco.logradouro}, ${endereco.numero} — ${endereco.bairro}, ${endereco.cidade}/${endereco.estado}`
        : 'Endereço não encontrado';

    // ---- Formas de pagamento ----
    const textoPagamentos = pedido.pagamentos.map(function (pagamento) {
        if (pagamento.tipo === 'cartao') {
            return `${pagamento.bandeira} •••• ${pagamento.numero_final4} (${formatarMoeda(pagamento.valor)})`;
        }
        if (pagamento.tipo === 'cupom_promocional') {
            return `Cupom promocional ${pagamento.codigo_cupom} (${formatarMoeda(pagamento.valor)})`;
        }
        if (pagamento.tipo === 'cupom_troca') {
            return `Cupom de troca ${pagamento.codigo_cupom} (${formatarMoeda(pagamento.valor)})`;
        }
        return '';
    }).join(' + ');

    document.getElementById('confirmacao-pagamentos').textContent = textoPagamentos;
}

function traduzirStatus(status) {
    const mapa = { EM_PROCESSAMENTO: 'Em Processamento', REPROVADA: 'Reprovada' };
    return mapa[status] || status;
}

function formatarMoeda(valor) {
    return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}