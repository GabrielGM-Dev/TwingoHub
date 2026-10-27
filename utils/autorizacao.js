// utils/autorizacao.js
// Trava de acesso do gráfico: só o perfil administrador passa.
// Não há login real: o perfil vem do login simulado da tela (guardado no navegador) e chega aqui em ?perfil=
// (ou no cabeçalho x-perfil). O servidor só libera a consulta quando o perfil informado é "administrador".
function exigirAdministrador(req, res, next) {
    const perfil = String(req.query.perfil || req.headers['x-perfil'] || '').trim().toLowerCase();

    // 401: nenhum perfil foi informado
    if (!perfil) {
        return res.status(401).json({ erro: 'Informe o perfil do usuário para acessar o gráfico.' });
    }

    // 403: o perfil informado não é administrador
    if (perfil !== 'administrador') {
        return res.status(403).json({ erro: 'Acesso restrito ao perfil administrador.' });
    }

    next();
}

module.exports = { exigirAdministrador };