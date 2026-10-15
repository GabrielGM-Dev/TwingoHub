const bcrypt = require('bcrypt');
const clienteModel = require('../model/clienteModel.js');

function validarEndereco(endereco, tipoEndereco) {
    const camposObrigatorios = [
        'tipoResidencia', 'tipoLogradouro', 'logradouro',
        'numero', 'bairro', 'cep', 'cidade', 'estado', 'pais'
    ];

    for (const campo of camposObrigatorios) {
        const valor = endereco[campo];
        if (!valor || valor.toString().trim() === '') {
            return `O campo "${campo}" do endereço de ${tipoEndereco} é obrigatório`;
        }
    }

    return null;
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

        const erroCobranca = validarEndereco(cobranca, 'cobrança');
        if (erroCobranca) {
            return res.status(400).json({ erro: erroCobranca });
        }

        if (!entregas || entregas.length === 0) {
            return res.status(400).json({ erro: 'É necessário cadastrar ao menos um endereço de entrega' });
        }

        for (const endereco of entregas) {
            if (!endereco.apelido || endereco.apelido.trim() === '') {
                return res.status(400).json({ erro: 'Todo endereço de entrega precisa de um apelido (RF0026)' });
            }

            const erroEntrega = validarEndereco(endereco, 'entrega');
            if (erroEntrega) {
                return res.status(400).json({ erro: erroEntrega });
            }
        }

        const senhaHash = await bcrypt.hash(senha, 10);

        const resultado = await clienteModel.criarClienteCompleto({
            ...req.body,
            senha: senhaHash
        });

        res.status(201).json({ mensagem: "Cliente cadastrado" });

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
        const perfil = await clienteModel.buscarPerfilCompleto(req.params.id);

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
        await clienteModel.atualizarDadosPessoais(req.params.id, req.body);
        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao atualizar dados pessoais' });
    }
}

async function atualizarSenha(req, res) {
    try {
        const { senhaAtual, novaSenha, confirmarSenha } = req.body;

        if (novaSenha !== confirmarSenha) {
            return res.status(400).json({ erro: 'As senhas não coincidem' });
        }

        const regraSenhaForte = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*(),.?":{}|<>]).{8,}$/;
        if (!regraSenhaForte.test(novaSenha)) {
            return res.status(400).json({ erro: 'A senha deve ter no mínimo 8 caracteres, com maiúsculas, minúsculas e caracteres especiais' });
        }

        const hashAtual = await clienteModel.buscarSenhaHash(req.params.id);
        const senhaCorreta = await bcrypt.compare(senhaAtual, hashAtual);

        if (!senhaCorreta) {
            return res.status(401).json({ erro: 'Senha atual incorreta' });
        }

        const novoHash = await bcrypt.hash(novaSenha, 10);
        await clienteModel.atualizarSenha(req.params.id, novoHash);

        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao atualizar senha' });
    }
}

async function adicionarEndereco(req, res) {
    try {
        const id = await clienteModel.adicionarEndereco(req.params.id, req.body);
        res.json({ sucesso: true, id });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao adicionar endereço' });
    }
}

async function removerEndereco(req, res) {
    try {
        await clienteModel.removerEndereco(req.params.enderecoId, req.params.id);
        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao remover endereço' });
    }
}

async function adicionarCartao(req, res) {
    try {
        const { numeroCartao, nomeImpresso, bandeira, validadeMes, validadeAno, preferencial } = req.body;

        const erro = validarCartao(req.body, true); // true = número é obrigatório (é criação)
        if (erro) {
            return res.status(400).json({ erro });
        }

        const numeroFinal4 = numeroCartao.replace(/\s/g, '').slice(-4);

        const id = await clienteModel.adicionarCartao(req.params.id, {
            numeroFinal4, nomeImpresso, bandeira, validadeMes, validadeAno, preferencial: !!preferencial
        });

        res.json({ sucesso: true, id });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao adicionar cartão' });
    }
}

const BANDEIRAS_PERMITIDAS = ['Visa', 'Mastercard', 'Elo', 'American Express'];

function validarCartao(cartao, exigirNumero) {
    if (exigirNumero && (!cartao.numeroCartao || cartao.numeroCartao.trim() === '')) {
        return 'O número do cartão é obrigatório';
    }
    if (!cartao.nomeImpresso || cartao.nomeImpresso.trim() === '') {
        return 'O nome impresso no cartão é obrigatório';
    }
    if (!cartao.bandeira || cartao.bandeira.trim() === '') {
        return 'A bandeira do cartão é obrigatória';
    }
    if (!BANDEIRAS_PERMITIDAS.includes(cartao.bandeira)) {
        return 'Bandeira não registrada no sistema';
    }
    return null;
}

async function removerCartao(req, res) {
    try {
        await clienteModel.removerCartao(req.params.cartaoId, req.params.id);
        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao remover cartão' });
    }
}

async function buscarClientePorId(req, res) {
    try {
        const cliente = await clienteModel.buscarClientePorId(req.params.id);

        if (!cliente) {
            return res.status(404).json({ erro: 'Cliente não encontrado' });
        }

        res.json(cliente);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao buscar cliente' });
    }
}

async function atualizarCliente(req, res) {
    try {
        const { nome, email, telefone } = req.body;

        if (!nome || !email || !telefone) {
            return res.status(400).json({ erro: 'Nome, email e telefone são obrigatórios' });
        }

        await clienteModel.atualizarCliente(req.params.id, { nome, email, telefone });
        res.json({ sucesso: true });
    } catch (erro) {
        if (erro.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ erro: 'Este email já está cadastrado para outro cliente' });
        }

        console.error(erro);
        res.status(500).json({ erro: 'Erro ao atualizar cliente' });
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

async function inativarCliente(req, res) {
    try {
        await clienteModel.inativarCliente(req.params.id);
        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao inativar cliente' });
    }
}

async function reativarCliente(req, res) {
    try {
        await clienteModel.reativarCliente(req.params.id);
        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao reativar cliente' });
    }
}

async function atualizarEndereco(req, res) {
    try {
        await clienteModel.atualizarEndereco(req.params.enderecoId, req.params.id, req.body);
        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao atualizar endereço' });
    }
}

async function atualizarEnderecoCobranca(req, res) {
    try {
        await clienteModel.atualizarEnderecoCobranca(req.params.enderecoId, req.params.id, req.body);
        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao atualizar endereço de cobrança' });
    }
}

async function atualizarCobranca(req, res) {
    try {
        const erroEndereco = validarEndereco(req.body, 'cobrança');
        if (erroEndereco) {
            return res.status(400).json({ erro: erroEndereco });
        }

        await clienteModel.atualizarCobranca(req.params.id, req.body);
        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao atualizar endereço de cobrança' });
    }
}

async function atualizarCartao(req, res) {
    try {
        const { numeroCartao, nomeImpresso, bandeira, preferencial } = req.body;

        const erro = validarCartao(req.body, false); // false = número é opcional (pode manter o atual)
        if (erro) {
            return res.status(400).json({ erro });
        }

        const numeroFinal4 = numeroCartao ? numeroCartao.replace(/\s/g, '').slice(-4) : null;

        await clienteModel.atualizarCartao(req.params.cartaoId, req.params.id, {
            numeroFinal4, nomeImpresso, bandeira, preferencial: !!preferencial
        });

        res.json({ sucesso: true });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao atualizar cartão' });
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
    validarCartao,
    removerCartao,
    listarClientes,
    buscarClientePorId,
    atualizarCliente,
    inativarCliente,
    reativarCliente,
    atualizarEndereco,
    atualizarCobranca,
    atualizarCartao
};