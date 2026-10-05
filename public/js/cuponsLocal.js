// Cupons aplicados na tela do carrinho precisam "viajar" até a tela de pagamento.
// Como são duas páginas diferentes, guardamos no localStorage (uma chave por cliente,
// para não misturar os cupons de clientes diferentes durante os testes).

function chaveCuponsLocal(clienteId) {
    return 'cupons_twingohub_' + clienteId;
}

function obterCuponsLocal(clienteId) {
    try {
        const dados = localStorage.getItem(chaveCuponsLocal(clienteId));
        return dados ? JSON.parse(dados) : [];
    } catch (erro) {
        return [];
    }
}

// cupons: [{ codigo, tipo: 'promocional' | 'troca', valor }]
function salvarCuponsLocal(clienteId, cupons) {
    try {
        localStorage.setItem(chaveCuponsLocal(clienteId), JSON.stringify(cupons));
    } catch (erro) {
        // localStorage indisponível: o pagamento apenas não vai receber os cupons
    }
}

function limparCuponsLocal(clienteId) {
    try {
        localStorage.removeItem(chaveCuponsLocal(clienteId));
    } catch (erro) {
        // nada a fazer
    }
}