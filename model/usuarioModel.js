// model/usuarioModel.js
// O perfil de acesso fica em clientes.perfil ('cliente' ou 'administrador'). Não há login: o usuário é identificado pelo id
// (o mesmo ?id= que o projeto já usa para o cliente) e o perfil é conferido no banco a cada consulta.
const db = require('../config/db');

async function buscarPerfil(usuarioId) {
    const [linhas] = await db.query(
        'SELECT id, nome, perfil, ativo FROM clientes WHERE id = ?',
        [usuarioId]
    );
    return linhas.length > 0 ? linhas[0] : null;
}

module.exports = { buscarPerfil };