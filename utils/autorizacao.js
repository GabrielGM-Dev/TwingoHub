// utils/autorizacao.js
// Trava de acesso do gráfico: só o perfil administrador passa.
// Sem login, o usuário vem em ?usuarioId= (ou no cabeçalho x-usuario-id), e o perfil é lido do banco.
const usuarioModel = require('../model/usuarioModel');
const { inteiroPositivo } = require('./respostas');

async function exigirAdministrador(req, res, next) {
    try {
        const usuarioId = inteiroPositivo(req.query.usuarioId || req.headers['x-usuario-id']);

        // 401: ninguém foi informado
        if (!usuarioId) {
            return res.status(401).json({ erro: 'Informe o usuário para acessar o gráfico.' });
        }

        const usuario = await usuarioModel.buscarPerfil(usuarioId);

        // 403: o usuário não existe, está inativo ou não é administrador
        if (!usuario || !usuario.ativo || usuario.perfil !== 'administrador') {
            return res.status(403).json({ erro: 'Acesso restrito ao perfil administrador.' });
        }

        req.usuario = usuario;
        next();
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao verificar o perfil do usuário.' });
    }
}

module.exports = { exigirAdministrador };