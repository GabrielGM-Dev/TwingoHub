const bcrypt = require('bcrypt');
const clienteModel = require('../model/clienteModel.js');

// Função auxiliar: toda rota que recebe :codigo passa por aqui primeiro
async function resolverClienteId(req, res) {
    const clienteId = await clienteModel.buscarIdPorCodigo(req.params.codigo);
    if (!clienteId) {
        res.status(404).json({ erro: 'Cliente não encontrado para este código' });
        return null;
    }
    return clienteId;
}

async function criarCliente(req, res) {
    try {
        const { nome, genero, dataNascimento, cpf, telefone, email, senha, cobranca, entregas, cartoes } = req.body;

        if (!nome) {
            return res.status(400).json({ erro: 'O nome é obrigatorio' });
        }

        const regraSenhaForte = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*(),.?":{}|<>]).{8,}$/;
        if (!regraSenhaForte.test(senha)) {
            return res.status(400).json({ erro: 'A senha deve ter no mínimo 8 caracteres, com maiúsculas, minúsculas e caracteres especiais' });
        }

        if (!cobranca) {
            return res.status(400).json({ erro: 'O endereço de cobrança é obrigatório' });
        }
        if (!entregas || entregas.length === 0) {
            return res.status(400).json({ erro: 'É necessário cadastrar ao menos um endereço de entrega' });
        }

        // RNF0033: senha criptografada — agora REALMENTE usada abaixo
        const senhaHash = await bcrypt.hash(senha, 10);

        const resultado = await clienteModel.criarClienteCompleto({
            ...req.body,
            senha: senhaHash // sobrescreve a senha em texto puro pelo hash antes de mandar ao Model
        });

        res.status(201).json({ mensagem: "Cliente cadastrado", codigo: resultado.codigo });

    } catch (erro) {
        if (erro.code === 'ER_DUP_ENTRY') {
            if (erro.message.includes('cpf')) {
                return res.status(409).json({ erro: 'Este CPF já está cadastrado' });
            }
            if (erro.message.includes('email')) {
                return res.status(409).json({ erro: 'Este email já está cadastrado' });
            }
            return res.status(409).json({ erro: 'Dado duplicado no cadastro' });
        }

        console.error(erro);
        res.status(500).json({ erro: 'Erro ao cadastrar cliente' });
    }
}

async function getPerfil(req, res) {
    try {
        const clienteId = await resolverClienteId(req, res);
        if (!clienteId) return; // resolverClienteId já respondeu o 404

        const perfil = await clienteModel.buscarPerfilCompleto(clienteId);
        res.json(perfil);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao buscar perfil' });
    }
}

async function atualizarDadosPessoais(req, res) {
    try {
        const clienteId = await resolverClienteId(req, res);
        if (!clienteId) return;

        await clienteModel.atualizarDadosPessoais(clienteId, req.body);
        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao atualizar dados pessoais' });
    }
}

async function atualizarSenha(req, res) {
    try {
        const clienteId = await resolverClienteId(req, res);
        if (!clienteId) return;

        const { senhaAtual, novaSenha, confirmarSenha } = req.body;

        if (novaSenha !== confirmarSenha) {
            return res.status(400).json({ erro: 'As senhas não coincidem' });
        }

        const regraSenhaForte = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*(),.?":{}|<>]).{8,}$/;
        if (!regraSenhaForte.test(novaSenha)) {
            return res.status(400).json({ erro: 'A senha deve ter no mínimo 8 caracteres, com maiúsculas, minúsculas e caracteres especiais' });
        }

        const hashAtual = await clienteModel.buscarSenhaHash(clienteId);
        const senhaCorreta = await bcrypt.compare(senhaAtual, hashAtual);

        if (!senhaCorreta) {
            return res.status(401).json({ erro: 'Senha atual incorreta' });
        }

        const novoHash = await bcrypt.hash(novaSenha, 10);
        await clienteModel.atualizarSenha(clienteId, novoHash);

        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao atualizar senha' });
    }
}

async function adicionarEndereco(req, res) {
    try {
        const clienteId = await resolverClienteId(req, res);
        if (!clienteId) return;

        const id = await clienteModel.adicionarEndereco(clienteId, req.body);
        res.json({ sucesso: true, id });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao adicionar endereço' });
    }
}

async function removerEndereco(req, res) {
    try {
        const clienteId = await resolverClienteId(req, res);
        if (!clienteId) return;

        // Antes, os dois argumentos vinham iguais (req.params.id duas vezes) — agora vêm de params diferentes
        await clienteModel.removerEndereco(req.params.enderecoId, clienteId);
        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao remover endereço' });
    }
}

async function adicionarCartao(req, res) {
    try {
        const clienteId = await resolverClienteId(req, res);
        if (!clienteId) return;

        const { numeroCartao, nomeImpresso, bandeira, validadeMes, validadeAno, preferencial } = req.body;
        const numeroFinal4 = numeroCartao.replace(/\s/g, '').slice(-4);

        const id = await clienteModel.adicionarCartao(clienteId, {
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
        const clienteId = await resolverClienteId(req, res);
        if (!clienteId) return;

        await clienteModel.removerCartao(req.params.cartaoId, clienteId);
        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao remover cartão' });
    }
}

async function listarClientes(req, res) {
    try {
        const clientes = await clienteModel.listarClientes();
        res.json(clientes);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao listar clientes' });
    }
}

module.exports = {
    criarCliente,
    getPerfil,
    atualizarDadosPessoais,
    atualizarSenha,
    adicionarEndereco,
    removerEndereco,
    adicionarCartao,
    removerCartao,
    listarClientes
};