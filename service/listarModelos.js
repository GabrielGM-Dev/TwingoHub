// scripts/listarModelos.js
// Lista os modelos do Gemini que a SUA chave aceita para conversar (generateContent).
// Use quando aparecer "model not found": copie um nome da lista para GEMINI_MODEL no .env.
//
// Uso:  node scripts/listarModelos.js
require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

async function principal() {
    if (!process.env.GEMINI_API_KEY) {
        console.error('Defina GEMINI_API_KEY no .env antes de rodar.');
        process.exitCode = 1;
        return;
    }
    const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: { apiVersion: process.env.GEMINI_API_VERSION || 'v1beta' },
    });

    const nomes = [];
    for await (const modelo of await ai.models.list()) {
        const acoes = modelo.supportedActions || [];
        if (!acoes.includes('generateContent')) continue;
        nomes.push(String(modelo.name).replace(/^models\//, ''));
    }
    nomes.sort();

    const flash = nomes.filter((n) => /flash/i.test(n) && !/(image|tts|live|embedding|audio|robotics|computer)/i.test(n));
    console.log('Modelos Flash para o chat (use um destes em GEMINI_MODEL):');
    flash.forEach((n) => console.log('  ' + n));
    console.log(`\nTodos os modelos que aceitam conversa (${nomes.length}):`);
    nomes.forEach((n) => console.log('  ' + n));
    console.log(`\nModelo configurado hoje: ${process.env.GEMINI_MODEL || '(nenhum, usa gemini-flash-latest)'}`);
}

principal().catch((erro) => {
    console.error('Falha ao listar os modelos:', erro.message);
    process.exitCode = 1;
});