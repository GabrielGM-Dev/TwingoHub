const db = require('../config/db');

// RNF0012: registra data, hora, usuário responsável e os dados de toda operação de escrita
async function registrarLog(usuario, acao, tabelaAfetada, registroId, dados) {
    await db.query(
        'INSERT INTO logs (usuario, acao, tabela_afetada, registro_id, dados_novos) VALUES (?, ?, ?, ?, ?)',
        [usuario, acao, tabelaAfetada, registroId, JSON.stringify(dados)]
    );
    // Observação: "criado_em" é preenchido automaticamente pelo banco (DEFAULT CURRENT_TIMESTAMP),
    // cobrindo data e hora exigidas pela regra sem precisarmos calcular isso em JavaScript.
}

async function buscarLogsDoUsuario(usuario) {
    const [linhas] = await db.query(
        'SELECT usuario, acao, tabela_afetada, registro_id, criado_em FROM logs WHERE usuario = ? ORDER BY id',
        [usuario]
    );
    return linhas;
}
// acrescente buscarLogsDoUsuario no module.exports

module.exports = { registrarLog, buscarLogsDoUsuario };