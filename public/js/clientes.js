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
        linha.dataset.status = 'inativo';
    }
}

// RF0024 - Consulta de clientes com filtro.
// Combina busca textual (nome, email, telefone, cidade - de forma isolada ou combinada)
// com o filtro de status (ativo/inativo), aplicados juntos sobre as linhas da tabela.
function filtrarClientes() {
    const campoBusca = document.getElementById('busca-cliente');
    const campoStatus = document.getElementById('filtro-status');
    const semResultados = document.getElementById('sem-resultados');

    const termo = normalizarTexto(campoBusca.value.trim());
    const status = campoStatus.value;
    const linhas = document.querySelectorAll('#corpo-tabela tr');

    let visiveis = 0;

    linhas.forEach(function (linha) {
        const texto = normalizarTexto(linha.textContent);
        const statusLinha = linha.dataset.status || 'ativo';

        const combinaTexto = texto.includes(termo);
        const combinaStatus = status === 'todos' || status === statusLinha;
        const mostrar = combinaTexto && combinaStatus;

        linha.style.display = mostrar ? '' : 'none';
        if (mostrar) visiveis++;
    });

    if (semResultados) {
        semResultados.style.display = visiveis === 0 ? 'block' : 'none';
    }
}

document.addEventListener('DOMContentLoaded', function () {
    const campoBusca = document.getElementById('busca-cliente');
    const campoStatus = document.getElementById('filtro-status');

    if (campoBusca) campoBusca.addEventListener('input', filtrarClientes);
    if (campoStatus) campoStatus.addEventListener('change', filtrarClientes);
});

// Deixa a busca insensível a maiúsculas/minúsculas e acentos
// (ex: "sao paulo" deve encontrar "São Paulo")
function normalizarTexto(texto) {
    return texto
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}