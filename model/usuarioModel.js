const db = require("../config/db");

async function buscarPerfil(usuarioId) {
  const [linhas] = await db.query(
    "SELECT id, nome, perfil, ativo FROM clientes WHERE id = ?",
    [usuarioId],
  );
  return linhas.length > 0 ? linhas[0] : null;
}

module.exports = { buscarPerfil };
