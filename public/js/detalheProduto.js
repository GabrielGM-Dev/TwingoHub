// Detalhes do produto: o id vem na URL (/produto-detalhes?id=3) e os dados vêm de GET /api/produtos/:id
let produtoAtual = null;

document.addEventListener('DOMContentLoaded', async function () {
    const id = new URLSearchParams(window.location.search).get('id');

    document.getElementById('btn-adicionar').addEventListener('click', adicionarProdutoAtual);

    if (!id) {
        mostrarErroProduto('Nenhum produto foi informado.');
        return;
    }

    try {
        const resposta = await fetch('/api/produtos/' + encodeURIComponent(id));

        if (!resposta.ok) {
            mostrarErroProduto(resposta.status === 404 ? 'Produto não encontrado.' : 'Não foi possível carregar o produto (erro ' + resposta.status + ').');
            return;
        }

        produtoAtual = await resposta.json();
        preencherProduto(produtoAtual);
    } catch (erro) {
        console.error(erro);
        // Mostra o motivo real na tela (ex.: "formatarMoeda is not defined" quando o loja.js não carrega)
        mostrarErroProduto('Não foi possível carregar o produto: ' + erro.message);
    }
});

function mostrarErroProduto(texto) {
    document.getElementById('nome-produto').textContent = texto;
    document.getElementById('trilha-produto').textContent = '—';
    document.getElementById('preco-produto').textContent = '';
    document.getElementById('estoque-produto').style.display = 'none';
    document.getElementById('btn-adicionar').disabled = true;
}

function preencherProduto(produto) {
    const categorias = (produto.categorias || []).map(c => c.nome);
    const disponivel = produto.ativo && produto.quantidade_estoque > 0;

    document.title = produto.nome + ' TwingoHub';
    document.getElementById('nome-produto').textContent = produto.nome;
    document.getElementById('trilha-produto').textContent = produto.nome;
    document.getElementById('trilha-categoria').textContent = categorias[0] || 'Produtos';
    document.getElementById('preco-produto').textContent = formatarMoeda(produto.valor_venda);
    document.getElementById('descricao-produto').textContent = produto.descricao || '';

    const imagem = document.getElementById('imagem-principal');
    imagem.src = produto.imagem_url || IMAGEM_PADRAO;
    imagem.alt = produto.nome;

    const badge = document.getElementById('estoque-produto');
    if (!produto.ativo) {
        badge.textContent = 'Produto inativo';
    } else if (produto.quantidade_estoque <= 0) {
        badge.textContent = 'Indisponível';
    } else {
        badge.textContent = 'Em estoque: ' + produto.quantidade_estoque + (produto.quantidade_estoque === 1 ? ' unidade' : ' unidades');
    }
    badge.classList.toggle('disponivel', disponivel);
    badge.classList.toggle('indisponivel', !disponivel);

    const campoQuantidade = document.getElementById('qtd-produto');
    campoQuantidade.max = Math.max(produto.quantidade_estoque, 1);
    campoQuantidade.disabled = !disponivel;

    document.getElementById('btn-adicionar').disabled = !disponivel;

    // Mostra POR QUE o botão está desabilitado
    const mensagem = document.getElementById('mensagem-produto');
    if (!produto.ativo) {
        mensagem.textContent = 'Este produto está inativo e não pode ser comprado.';
    } else if (produto.quantidade_estoque <= 0) {
        mensagem.textContent = 'Este produto está sem estoque no momento.';
    } else {
        mensagem.textContent = '';
    }

    // Só mostra o que existe no banco (peso, dimensões, material e garantia ainda não são cadastrados)
    const especificacoes = [
        ['Marca', produto.marca],
        ['Código', produto.codigo],
        ['Código de barras', produto.codigo_barras],
        ['Categorias', categorias.join(', ')],
    ].filter(linha => linha[1]);

    document.getElementById('tabela-especificacoes').innerHTML = especificacoes
        .map(linha => `<tr><td>${escaparHtml(linha[0])}</td><td>${escaparHtml(linha[1])}</td></tr>`)
        .join('');
}

async function adicionarProdutoAtual() {
    if (!produtoAtual) return;

    const quantidade = Number(document.getElementById('qtd-produto').value);

    if (!Number.isInteger(quantidade) || quantidade < 1) {
        mostrarAviso('Informe uma quantidade válida.', 'erro');
        return;
    }

    await adicionarAoCarrinho(produtoAtual.id, quantidade);
}