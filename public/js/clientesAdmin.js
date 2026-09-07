document.addEventListener('DOMContentLoaded', carregarClientes);

async function carregarClientes() {
    const resposta = await fetch('/api/clientes');
    const clientes = await resposta.json();

    const corpoTabela = document.querySelector('.tabela-clientes tbody');
    corpoTabela.innerHTML = '';

    clientes.forEach(function (cliente) {
        const linha = document.createElement('tr');
        linha.innerHTML = `
            <td>${cliente.nome}</td>
            <td>${cliente.email}</td>
            <td>${cliente.telefone || '—'}</td>
            <td>${cliente.cidade ? cliente.cidade + '/' + cliente.estado : '—'}</td>
            <td class="acoes">
                <a href="/perfil?codigo=${cliente.codigo}" class="btn-icone" target="_blank">ver perfil</a>
            </td>
        `;
        corpoTabela.appendChild(linha);
    });
}