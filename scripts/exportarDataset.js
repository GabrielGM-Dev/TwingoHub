// scripts/exportarDataset.js
// Exporta as conversas avaliadas (vendas + feedback) para um arquivo .jsonl no formato de ajuste supervisionado do
// Gemini ({"contents":[{"role":"user",...},{"role":"model",...}]}). Só entram as respostas marcadas como ÚTEIS.
//
// Uso:  node scripts/exportarDataset.js            (grava em dataset_chatbot.jsonl na pasta atual)
//       node scripts/exportarDataset.js saida.jsonl
//
// ATENÇÃO: o Gemini gratuito não oferece ajuste fino. Este arquivo documenta os dados disponíveis para treino e
// permite usá-los se o grupo tiver acesso a um modelo ajustável (ex.: Vertex AI). Ele NÃO treina nada sozinho.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const db = require('../config/db');
const chatbotModel = require('../model/chatbotModel');

async function principal() {
    const destino = path.resolve(process.argv[2] || 'dataset_chatbot.jsonl');
    const uteis = await chatbotModel.paresAvaliados({ avaliacao: 'UTIL', limite: 5000 });
    const resumo = await chatbotModel.resumoDoFeedback();

    const linhas = uteis.map((par) => JSON.stringify({
        contents: [
            { role: 'user', parts: [{ text: par.pergunta }] },
            { role: 'model', parts: [{ text: par.resposta }] },
        ],
    }));
    fs.writeFileSync(destino, linhas.join('\n') + (linhas.length ? '\n' : ''), 'utf8');

    console.log(`Feedback registrado: ${resumo.UTIL} úteis, ${resumo.NAO_UTIL} não úteis.`);
    console.log(`Exemplos gravados em ${destino}: ${linhas.length}`);
}

principal()
    .catch((erro) => { console.error('Falha ao exportar:', erro.message); process.exitCode = 1; })
    .finally(() => { if (db.end) db.end(); });