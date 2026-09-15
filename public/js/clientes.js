function abrirModal() {
  document.getElementById("modal-titulo").textContent = "Novo Cliente";
  document.getElementById("form-cliente").reset();
  document.getElementById("modal-overlay").classList.add("aberto");
}

function fecharModal() {
  document.getElementById("modal-overlay").classList.remove("aberto");
}

// RF0024 - Consulta de clientes com filtro.
function filtrarClientes() {
  const campoBusca = document.getElementById("busca-cliente");
  const campoStatus = document.getElementById("filtro-status");
  const semResultados = document.getElementById("sem-resultados");

  const termo = normalizarTexto(campoBusca.value.trim());
  const status = campoStatus.value;
  const linhas = document.querySelectorAll("#corpo-tabela tr");

  let visiveis = 0;

  linhas.forEach(function (linha) {
    const texto = normalizarTexto(linha.textContent);
    const statusLinha = linha.dataset.status || "ativo";

    const combinaTexto = texto.includes(termo);
    const combinaStatus = status === "todos" || status === statusLinha;
    const mostrar = combinaTexto && combinaStatus;

    linha.style.display = mostrar ? "" : "none";
    if (mostrar) visiveis++;
  });

  if (semResultados) {
    semResultados.style.display = visiveis === 0 ? "block" : "none";
  }
}

// Busca os clientes reais na API e desenha a tabela
document.addEventListener('DOMContentLoaded', function () {
    carregarClientes();

    const campoBusca = document.getElementById('busca-cliente');
    const campoStatus = document.getElementById('filtro-status');

    if (campoBusca) campoBusca.addEventListener('input', filtrarClientes);
    if (campoStatus) campoStatus.addEventListener('change', filtrarClientes);
});

async function carregarClientes() {
    const resposta = await fetch('/api/clientes');
    const clientes = await resposta.json();
    renderizarTabela(clientes);
}

function renderizarTabela(clientes) {
    const corpoTabela = document.getElementById('corpo-tabela');
    const semResultados = document.getElementById('sem-resultados');

    corpoTabela.innerHTML = '';

    if (clientes.length === 0) {
        semResultados.style.display = 'block';
        return;
    }
    semResultados.style.display = 'none';

    clientes.forEach(function (cliente) {
        const linha = document.createElement('tr');
        linha.dataset.status = cliente.ativo ? 'ativo' : 'inativo';

        const statusBadge = cliente.ativo
            ? '<span class="status-badge status-entregue">Ativo</span>'
            : '<span class="status-badge status-cancelado">Inativo</span>';

        const botaoAcao = cliente.ativo
            ? `<button class="btn-icone" onclick="inativarCliente(${cliente.id})">inativar</button>`
            : `<button class="btn-icone" onclick="reativarCliente(${cliente.id})">reativar</button>`;

        linha.innerHTML = `
            <td>${cliente.nome}</td>
            <td>${cliente.email}</td>
            <td>${cliente.telefone || '—'}</td>
            <td>${cliente.cidade ? cliente.cidade + '/' + cliente.estado : '—'}</td>
            <td>${statusBadge}</td>
            <td class="acoes">
                <a href="/admin/clientes/editar?id=${cliente.id}" class="btn-icone">editar</a>
                ${botaoAcao}
            </td>
        `;

        corpoTabela.appendChild(linha);
    });

    filtrarClientes();
}

async function inativarCliente(id) {
    const confirmar = confirm('Deseja realmente inativar este cliente? Ele não poderá mais acessar o sistema.');
    if (!confirmar) return;

    await fetch('/api/clientes/' + id + '/inativar', { method: 'PATCH' });
    carregarClientes();
}

async function reativarCliente(id) {
    const confirmar = confirm('Deseja reativar este cliente?');
    if (!confirmar) return;

    await fetch('/api/clientes/' + id + '/reativar', { method: 'PATCH' });
    carregarClientes();
}

function normalizarTexto(texto) {
    return texto
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}