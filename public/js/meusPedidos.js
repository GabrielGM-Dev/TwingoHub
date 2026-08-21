function abrirModalTroca(numeroPedido) {
    document.getElementById('modal-troca-numero').textContent = '#' + numeroPedido;
    document.getElementById('modal-troca').classList.add('aberto');
}

function fecharModalTroca() {
    document.getElementById('modal-troca').classList.remove('aberto');
}