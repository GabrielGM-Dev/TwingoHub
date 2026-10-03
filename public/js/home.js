// Home: carrega os destaques do banco (GET /api/produtos devolve só produtos ativos)
document.addEventListener('DOMContentLoaded', async function () {
    const grade = document.getElementById('grid-produtos');

    try {
        const resposta = await fetch('/api/produtos');
        if (!resposta.ok) throw new Error('Erro ' + resposta.status);

        const produtos = await resposta.json();

        if (produtos.length === 0) {
            grade.innerHTML = '<p class="mensagem-vazia">Nenhum produto disponível no momento.</p>';
            return;
        }

        renderizarCards(grade, produtos.slice(0, 8));
    } catch (erro) {
        console.error(erro);
        grade.innerHTML = '<p class="mensagem-vazia">Não foi possível carregar os produtos.</p>';
    }
});
