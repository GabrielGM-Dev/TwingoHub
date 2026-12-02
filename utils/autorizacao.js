function exigirAdministrador(req, res, next) {
  const perfil = String(req.query.perfil || req.headers["x-perfil"] || "")
    .trim()
    .toLowerCase();

  // 401: nenhum perfil foi informado
  if (!perfil) {
    return res
      .status(401)
      .json({ erro: "Informe o perfil do usuário para acessar o gráfico." });
  }

  // 403: o perfil informado não é administrador
  if (perfil !== "administrador") {
    return res
      .status(403)
      .json({ erro: "Acesso restrito ao perfil administrador." });
  }

  next();
}

module.exports = { exigirAdministrador };
