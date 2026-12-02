require("dotenv").config();
const { responder } = require("../service/geminiService");

async function principal() {
  console.log(`Modelo: ${process.env.GEMINI_MODEL || "gemini-flash-latest"}`);
  for (let i = 1; i <= 5; i++) {
    const inicio = Date.now();
    try {
      const texto = await responder({
        instrucao: "Responda em no máximo 10 palavras.",
        conversa: [],
        mensagem: "Diga olá.",
      });
      console.log(
        `#${i}: ${Date.now() - inicio} ms  ->  ${texto.slice(0, 60)}`,
      );
    } catch (erro) {
      console.log(
        `#${i}: ${Date.now() - inicio} ms  ->  FALHOU (${erro.motivo || "erro"}): ${erro.message.slice(0, 120)}`,
      );
    }
  }
}
principal();
