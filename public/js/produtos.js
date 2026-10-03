// ---------- Modais (estoque / inativar / ativar) ----------
function abrirModalEstoque(nomeProduto) {
    document.getElementById('estoque-produto-nome').textContent = nomeProduto;
    document.getElementById('modal-estoque').classList.add('aberto');
}

function abrirModalInativar(nomeProduto) {
    document.getElementById('inativar-produto-nome').textContent = nomeProduto;
    document.getElementById('modal-inativar').classList.add('aberto');
}

function abrirModalAtivar(nomeProduto) {
    document.getElementById('ativar-produto-nome').textContent = nomeProduto;
    document.getElementById('modal-ativar').classList.add('aberto');
}

function fecharModal(idModal) {
    document.getElementById(idModal).classList.remove('aberto');
}

// ---------- Listagem de produtos (RF0015: consulta com filtros) ----------
document.addEventListener('DOMContentLoaded', function () {
    carregarProdutos();

    document.getElementById('btn-filtrar-produtos').addEventListener('click', carregarProdutos);
    document.getElementById('btn-limpar-filtros').addEventListener('click', limparFiltros);

    // Enter no campo de busca também filtra
    document.getElementById('filtro-nome').addEventListener('keydown', function (evento) {
        if (evento.key === 'Enter') carregarProdutos();
    });
});

// Monta a query string só com os filtros que o usuário preencheu
function montarParametros() {
    const parametros = new URLSearchParams();

    const categoria = document.getElementById('filtro-categoria').value;
    const status = document.getElementById('filtro-status').value;
    const estoque = document.getElementById('filtro-estoque').value;
    const nome = document.getElementById('filtro-nome').value.trim();

    if (categoria !== 'todas') parametros.set('categoria', categoria);
    if (estoque !== 'todos') parametros.set('estoque', estoque);
    if (nome) parametros.set('nome', nome);

    // A API só devolve ativos por padrão; o admin precisa ver os inativos também
    parametros.set('status', status);

    return parametros;
}

async function carregarProdutos() {
    const corpoTabela = document.getElementById('corpo-tabela-produtos');
    const semResultados = document.getElementById('sem-resultados-produtos');

    try {
        const resposta = await fetch('/api/produtos?' + montarParametros().toString());
        if (!resposta.ok) throw new Error('Falha ao buscar produtos');

        const produtos = await resposta.json();
        renderizarProdutos(produtos);
    } catch (erro) {
        console.error(erro);
        corpoTabela.innerHTML = '';
        semResultados.textContent = 'Não foi possível carregar os produtos.';
        semResultados.style.display = 'block';
    }
}

function limparFiltros() {
    document.getElementById('filtro-categoria').value = 'todas';
    document.getElementById('filtro-status').value = 'todos';
    document.getElementById('filtro-estoque').value = 'todos';
    document.getElementById('filtro-nome').value = '';
    carregarProdutos();
}

function renderizarProdutos(produtos) {
    const corpoTabela = document.getElementById('corpo-tabela-produtos');
    const semResultados = document.getElementById('sem-resultados-produtos');

    corpoTabela.innerHTML = '';

    if (produtos.length === 0) {
        semResultados.textContent = 'Nenhum produto encontrado com esse filtro.';
        semResultados.style.display = 'block';
        return;
    }
    semResultados.style.display = 'none';

    produtos.forEach(function (produto) {
        const linha = document.createElement('tr');
        const ativo = !!produto.ativo;

        const tagsCategorias = produto.categorias
            ? produto.categorias.split(', ').map(nome => `<span class="mini-tag">${escaparHtml(nome)}</span>`).join('')
            : '—';

        const statusBadge = ativo
            ? '<span class="status-badge status-entregue">Ativo</span>'
            : '<span class="status-badge status-cancelado">Inativo</span>';

        linha.innerHTML = `
            <td><span class="codigo-produto">${escaparHtml(produto.codigo)}</span></td>
            <td>${escaparHtml(produto.nome)}</td>
            <td>${tagsCategorias}</td>
            <td>${formatarMoeda(produto.valor_venda)}</td>
            <td><span class="estoque-badge ${classeEstoque(produto.quantidade_estoque)}">${produto.quantidade_estoque} un.</span></td>
            <td>${statusBadge}</td>
            <td class="acoes">
                <a href="/admin/produtos/editar?id=${produto.id}" class="btn-icone">editar</a>
                <button class="btn-icone" data-acao="estoque">estoque</button>
                <button class="btn-icone" data-acao="${ativo ? 'inativar' : 'ativar'}">${ativo ? 'inativar' : 'ativar'}</button>
            </td>
        `;

        // O nome do produto vai por closure (não por texto no onclick), então aspas no nome não quebram nada
        linha.querySelector('[data-acao="estoque"]').addEventListener('click', () => abrirModalEstoque(produto.nome));
        linha.querySelector('[data-acao="inativar"]')?.addEventListener('click', () => abrirModalInativar(produto.nome));
        linha.querySelector('[data-acao="ativar"]')?.addEventListener('click', () => abrirModalAtivar(produto.nome));

        corpoTabela.appendChild(linha);
    });
}

// Mesmas faixas usadas pelo filtro da API (zerado = 0, baixo = 1 a 5, ok = acima de 5)
function classeEstoque(quantidade) {
    if (quantidade === 0) return 'estoque-zerado';
    if (quantidade <= 5) return 'estoque-baixo';
    return 'estoque-ok';
}

function formatarMoeda(valor) {
    return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// Evita que um nome de produto com < > & " quebre o HTML da tabela
function escaparHtml(texto) {
    return String(texto ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
