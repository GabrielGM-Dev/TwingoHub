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

// Busca os clientes reais na API e desenha a tabela
async function carregarClientes() {
    try {
        const resposta = await fetch('/api/clientes');

        if (!resposta.ok) {
            throw new Error('Falha ao buscar clientes: ' + resposta.status);
        }

        const clientes = await resposta.json();
        renderizarTabela(clientes);
    } catch (erro) {
        console.error('Erro ao carregar clientes:', erro);
    }
}

function renderizarTabela(clientes) {
    const corpo = document.getElementById('corpo-tabela');
    corpo.innerHTML = '';

    clientes.forEach(function (cliente) {
        const linha = document.createElement('tr');
        // TODO: quando existir a coluna "ativo" no banco, usar o valor real aqui
        linha.dataset.status = 'ativo';

        linha.innerHTML = `
            <td>${cliente.nome}</td>
            <td>${cliente.email}</td>
            <td>${cliente.telefone}</td>
            <td>${cliente.cidade ? cliente.cidade + ' - ' + cliente.estado : '-'}</td>
            <td class="acoes">
                <button class="btn-icone" onclick="inativarCliente(this)">Inativar</button>
            </td>
        `;
        corpo.appendChild(linha);
    });

    filtrarClientes();
}

document.addEventListener('DOMContentLoaded', function () {
    carregarClientes();

    const campoBusca = document.getElementById('busca-cliente');
    const campoStatus = document.getElementById('filtro-status');

    if (campoBusca) campoBusca.addEventListener('input', filtrarClientes);
    if (campoStatus) campoStatus.addEventListener('change', filtrarClientes);
});

function normalizarTexto(texto) {
    return texto
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}