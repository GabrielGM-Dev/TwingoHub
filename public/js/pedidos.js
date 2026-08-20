function abrirDetalhes(botao) {
    const linha = botao.closest('tr');
    const celulas = linha.querySelectorAll('td');

    document.getElementById('modal-numero-pedido').textContent = celulas[0].textContent;
    document.getElementById('modal-cliente').textContent = celulas[1].textContent;
    document.getElementById('modal-data').textContent = celulas[2].textContent;
    document.getElementById('modal-total').textContent = celulas[3].textContent;

    document.getElementById('modal-overlay').classList.add('aberto');
}

function fecharModal() {
    document.getElementById('modal-overlay').classList.remove('aberto');
}