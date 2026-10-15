// utils/respostas.js
// Funções repetidas nos controllers (mesmo padrão do carrinhoController).

// Converte o id da URL/body em inteiro positivo (ou null se inválido)
function inteiroPositivo(valor) {
    const numero = Number(valor);
    return Number.isInteger(numero) && numero > 0 ? numero : null;
}

// Responde com o status do erro de negócio (400/403/404/409) ou 500 para o restante
function responderErro(res, erro, mensagemPadrao) {
    if (erro.status) {
        return res.status(erro.status).json({ erro: erro.message });
    }
    console.error(erro);
    res.status(500).json({ erro: mensagemPadrao });
}

module.exports = { inteiroPositivo, responderErro };