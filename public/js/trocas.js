let linhaAberta = null;

function abrirDetalhes(botao) {
    const linha = botao.closest('tr');
    const celulas = linha.querySelectorAll('td');

    linhaAberta = linha;

    document.getElementById('modal-numero-troca').textContent = celulas[0].textContent;
    document.getElementById('modal-pedido-origem').textContent = celulas[1].textContent;
    document.getElementById('modal-cliente').textContent = celulas[2].textContent;
    document.getElementById('modal-item').textContent = celulas[3].textContent;

    const statusTexto = celulas[4].querySelector('.status-badge').textContent.trim();
    document.getElementById('modal-status-atual').textContent = statusTexto;

    // Mostra só a ação correspondente ao status atual da troca (RN0041 a RN0043)
    document.getElementById('acao-autorizar').style.display = 'none';
    document.getElementById('acao-confirmar').style.display = 'none';
    document.getElementById('acao-finalizado').style.display = 'none';

    if (statusTexto === 'Em Troca') {
        document.getElementById('acao-autorizar').style.display = 'block';
    } else if (statusTexto === 'Troca Autorizada') {
        document.getElementById('acao-confirmar').style.display = 'block';
    } else if (statusTexto === 'Trocado') {
        document.getElementById('acao-finalizado').style.display = 'block';
    }

    document.getElementById('modal-overlay').classList.add('aberto');
}

function fecharModal() {
    document.getElementById('modal-overlay').classList.remove('aberto');
    linhaAberta = null;
}

// RF0042: administrador autoriza a troca -> status vira TROCA AUTORIZADA
function autorizarTroca() {
    if (!linhaAberta) return;

    const celulaStatus = linhaAberta.querySelectorAll('td')[4];
    celulaStatus.innerHTML = '<span class="status-badge status-enviado">Troca Autorizada</span>';

    fecharModal();
}

// RF0044/RF0045: confirma recebimento -> status vira TROCADO, cupom gerado, estoque atualizado se marcado
function confirmarRecebimento() {
    if (!linhaAberta) return;

    const retornaEstoque = document.getElementById('retorna-estoque').checked;

    const celulaStatus = linhaAberta.querySelectorAll('td')[4];
    celulaStatus.innerHTML = '<span class="status-badge status-entregue">Trocado</span>';

    // Como é protótipo estático, só simulamos o aviso — sem persistir em lugar nenhum
    if (retornaEstoque) {
        alert('Troca confirmada. Item retornado ao estoque. Cupom de troca gerado para o cliente.');
    } else {
        alert('Troca confirmada. Cupom de troca gerado para o cliente.');
    }

    fecharModal();
}