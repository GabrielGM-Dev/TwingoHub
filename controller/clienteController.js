const bcrypt = require('bcrypt');
const clienteModel = require('../model/clienteModel');

// ATENÇÃO: sem login/sessão implementada ainda, usamos um ID fixo de teste.
// Quando o login estiver pronto, troque isso por algo como: req.session.clienteId
const CLIENTE_TESTE_ID = 1;

async function getPerfil(req, res) {
    try {
        const perfil = await clienteModel.buscarPerfilCompleto(CLIENTE_TESTE_ID);

        if (!perfil) {
            return res.status(404).json({ erro: 'Cliente não encontrado' });
        }

        res.json(perfil);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao buscar perfil' });
    }
}

async function atualizarDadosPessoais(req, res) {
    try {
        await clienteModel.atualizarDadosPessoais(CLIENTE_TESTE_ID, req.body);
        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao atualizar dados pessoais' });
    }
}

async function atualizarSenha(req, res) {
    try {
        const { senhaAtual, novaSenha, confirmarSenha } = req.body;

        // RNF0032: confirmação de senha
        if (novaSenha !== confirmarSenha) {
            return res.status(400).json({ erro: 'As senhas não coincidem' });
        }

        // RNF0031: senha forte (8+ caracteres, maiúscula, minúscula, especial)
        const regraSenhaForte = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*(),.?":{}|<>]).{8,}$/;
        if (!regraSenhaForte.test(novaSenha)) {
            return res.status(400).json({ erro: 'A senha deve ter no mínimo 8 caracteres, com maiúsculas, minúsculas e caracteres especiais' });
        }

        // Confere se a senha atual está correta antes de trocar
        const hashAtual = await clienteModel.buscarSenhaHash(CLIENTE_TESTE_ID);
        const senhaCorreta = await bcrypt.compare(senhaAtual, hashAtual);

        if (!senhaCorreta) {
            return res.status(401).json({ erro: 'Senha atual incorreta' });
        }

        // RNF0033: senha criptografada
        const novoHash = await bcrypt.hash(novaSenha, 10);
        await clienteModel.atualizarSenha(CLIENTE_TESTE_ID, novoHash);

        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao atualizar senha' });
    }
}

async function adicionarEndereco(req, res) {
    try {
        const id = await clienteModel.adicionarEndereco(CLIENTE_TESTE_ID, req.body);
        res.json({ sucesso: true, id });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao adicionar endereço' });
    }
}

async function removerEndereco(req, res) {
    try {
        await clienteModel.removerEndereco(req.params.id, CLIENTE_TESTE_ID);
        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao remover endereço' });
    }
}

async function adicionarCartao(req, res) {
    try {
        const { numeroCartao, nomeImpresso, bandeira, validadeMes, validadeAno, preferencial } = req.body;

        // Guardamos só os últimos 4 dígitos, nunca o número completo
        const numeroFinal4 = numeroCartao.replace(/\s/g, '').slice(-4);

        const id = await clienteModel.adicionarCartao(CLIENTE_TESTE_ID, {
            numeroFinal4, nomeImpresso, bandeira, validadeMes, validadeAno, preferencial: !!preferencial
        });

        res.json({ sucesso: true, id });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao adicionar cartão' });
    }
}

async function removerCartao(req, res) {
    try {
        await clienteModel.removerCartao(req.params.id, CLIENTE_TESTE_ID);
        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao remover cartão' });
    }
}

module.exports = {
    getPerfil,
    atualizarDadosPessoais,
    atualizarSenha,
    adicionarEndereco,
    removerEndereco,
    adicionarCartao,
    removerCartao
};