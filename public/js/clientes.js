function abrirModal() {
    document.getElementById('modal-titulo').textContent = 'Novo Cliente';
    document.getElementById('form-cliente').reset();
    document.getElementById('modal-overlay').classList.add('aberto');
}

function fecharModal() {
    document.getElementById('modal-overlay').classList.remove('aberto');
}

function inativarCliente(botao) {
    const confirmar = confirm('Deseja realmente inativar este cliente?');
    if (confirmar) {
        const linha = botao.closest('tr');
        linha.classList.add('cliente-inativo');
    }
}