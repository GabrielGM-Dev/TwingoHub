// scripts/treinarModelo.js
// TREINA o modelo de recomendação do chatbot com as vendas (pedidos ENTREGUE) e o feedback (Útil / Não útil) do banco
// e grava o resultado em modelo_recomendacao.json. O chatbot passa a usar esse modelo na próxima pergunta, sem reiniciar.
//
// Uso:  node scripts/treinarModelo.js              (grava modelo_recomendacao.json na pasta atual)
//       node scripts/treinarModelo.js saida.json
//
// Rode de novo sempre que houver novas vendas ou novo feedback: é assim que o modelo "aprende" com o uso da loja.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const db = require('../config/db');
const chatbotModel = require('../model/chatbotModel');
const recomendador = require('../service/recomendador');

function porcentagem(valor) {
    return `${(valor * 100).toFixed(1)}%`;
}

async function principal() {
    const destino = path.resolve(process.argv[2] || recomendador.caminhoDoModelo());

    const [compras, categoriasPorProduto, produtos, feedbacks] = await Promise.all([
        chatbotModel.comprasParaTreino(),
        chatbotModel.categoriasPorProduto(),
        chatbotModel.produtosParaTreino(),
        chatbotModel.feedbacksParaTreino(),
    ]);
    if (!compras.length) {
        console.log('Não há pedidos ENTREGUE no banco; nada para treinar. Rode o SQL da massa do chatbot antes.');
        return;
    }

    console.log('== Dados de treino ==');
    const inicio = Date.now();
    const modelo = recomendador.treinar({ compras, categoriasPorProduto, produtos, feedbacks });
    const d = modelo.dados;
    console.log(`Clientes com compras: ${d.clientes} | peças compradas: ${d.pecasCompradas} | compras (cliente x peça): ${d.compras}`);
    console.log(`Feedback: ${d.feedbacksUteis} úteis, ${d.feedbacksNaoUteis} não úteis`);

    console.log('\n== Treino ==');
    console.log(`Treinado em ${Date.now() - inicio} ms`);
    const a = modelo.avaliacao;
    if (a.avaliado) {
        const p = a.pesos;
        console.log(`Pesos escolhidos: peças parecidas ${p.itens}, categorias ${p.categorias}, popularidade ${p.popularidade}, feedback ${p.feedback}`);
        console.log(`\n== Avaliação (esconde uma compra e vê se o modelo recomenda; ${a.pares} testes, top ${a.k}) ==`);
        console.log(`Modelo treinado ........ ${porcentagem(a.taxaDeAcertoModelo)}`);
        console.log(`Só popularidade ........ ${porcentagem(a.taxaDeAcertoPopularidade)}`);
        console.log(`Aleatório (estimado) ... ${porcentagem(a.taxaDeAcertoAleatorio)}`);
    } else {
        console.log(`Avaliação não feita: ${a.motivo}. Foram usados os pesos padrão.`);
    }

    fs.writeFileSync(destino, JSON.stringify(modelo), 'utf8');
    console.log(`\nModelo gravado em ${destino}`);

    // Exemplo do que o modelo indica para alguns clientes
    const catalogo = await chatbotModel.catalogoDisponivel();
    const clientes = [...new Set(compras.map((c) => c.clienteId))].slice(0, 4);
    console.log('\n== Exemplos de indicação (peças que o cliente ainda não comprou) ==');
    for (const clienteId of clientes) {
        const doCliente = compras.filter((c) => c.clienteId === clienteId).map((c) => c.produtoId);
        const indicadas = recomendador.recomendar(modelo, { comprasIds: doCliente, catalogo, limite: 3 });
        console.log(`Cliente ${clienteId} (${doCliente.length} peças compradas):`);
        indicadas.forEach((p) => console.log(`   - ${p.nome} (nota ${p.nota}) porque ${p.motivo}`));
        if (!indicadas.length) console.log('   - sem indicação');
    }
}

principal()
    .catch((erro) => { console.error('Falha ao treinar:', erro.message); process.exitCode = 1; })
    .finally(() => { if (db.end) db.end(); });