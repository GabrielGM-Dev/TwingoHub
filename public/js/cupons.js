function abrirModal() {
    document.getElementById('form-cupom').reset();
    document.getElementById('modal-overlay').classList.add('aberto');
}

function fecharModal() {
    document.getElementById('modal-overlay').classList.remove('aberto');
}

function excluirCupom(botao) {
    const confirmar = confirm('Deseja realmente excluir este cupom?');
    if (confirmar) {
        botao.closest('tr').remove();
    }
}