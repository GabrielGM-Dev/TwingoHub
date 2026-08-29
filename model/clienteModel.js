const db = require('../config/db');

// Busca todos os dados de um cliente pelo ID, incluindo endereços e cartões
async function buscarPerfilCompleto(clienteId) {
    const [clientes] = await db.query('SELECT * FROM clientes WHERE id = ?', [clienteId]);

    if (clientes.length === 0) {
        return null;
    }

    const cliente = clientes[0];

    const [enderecos] = await db.query('SELECT * FROM enderecos_entrega WHERE cliente_id = ?', [clienteId]);
    const [cartoes] = await db.query('SELECT * FROM cartoes WHERE cliente_id = ?', [clienteId]);

    // Nunca devolvemos o hash da senha pro front-end, por segurança
    delete cliente.senha_hash;

    return {
        ...cliente,
        enderecos,
        cartoes
    };
}

// Atualiza os dados pessoais (RF0022)
async function atualizarDadosPessoais(clienteId, dados) {
    await db.query(
        `UPDATE clientes SET nome = ?, genero = ?, data_nascimento = ?, telefone = ?, email = ? WHERE id = ?`,
        [dados.nome, dados.genero, dados.dataNascimento, dados.telefone, dados.email, clienteId]
    );
}

// Atualiza só a senha, já recebendo o hash pronto (RF0028)
async function atualizarSenha(clienteId, senhaHash) {
    await db.query('UPDATE clientes SET senha_hash = ? WHERE id = ?', [senhaHash, clienteId]);
}

// Busca só o hash da senha atual, pra conferir antes de trocar
async function buscarSenhaHash(clienteId) {
    const [linhas] = await db.query('SELECT senha_hash FROM clientes WHERE id = ?', [clienteId]);
    return linhas.length > 0 ? linhas[0].senha_hash : null;
}

// ---- Endereços (RF0026 / RNF0034) ----

async function adicionarEndereco(clienteId, endereco) {
    const [resultado] = await db.query(
        `INSERT INTO enderecos_entrega
        (cliente_id, apelido, tipo_residencia, tipo_logradouro, logradouro, numero, bairro, cep, cidade, estado, pais, observacoes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [clienteId, endereco.apelido, endereco.tipoResidencia, endereco.tipoLogradouro, endereco.logradouro,
         endereco.numero, endereco.bairro, endereco.cep, endereco.cidade, endereco.estado, endereco.pais, endereco.observacoes]
    );
    return resultado.insertId;
}

async function removerEndereco(enderecoId, clienteId) {
    // O "AND cliente_id = ?" impede que um cliente remova endereço de outro cliente
    await db.query('DELETE FROM enderecos_entrega WHERE id = ? AND cliente_id = ?', [enderecoId, clienteId]);
}

// ---- Cartões (RF0027) ----

async function adicionarCartao(clienteId, cartao) {
    // Se o novo cartão for marcado como preferencial, tira o status dos outros primeiro
    if (cartao.preferencial) {
        await db.query('UPDATE cartoes SET preferencial = FALSE WHERE cliente_id = ?', [clienteId]);
    }

    const [resultado] = await db.query(
        `INSERT INTO cartoes (cliente_id, numero_final4, nome_impresso, bandeira, validade_mes, validade_ano, preferencial)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [clienteId, cartao.numeroFinal4, cartao.nomeImpresso, cartao.bandeira, cartao.validadeMes, cartao.validadeAno, cartao.preferencial]
    );
    return resultado.insertId;
}

async function removerCartao(cartaoId, clienteId) {
    await db.query('DELETE FROM cartoes WHERE id = ? AND cliente_id = ?', [cartaoId, clienteId]);
}

module.exports = {
    buscarPerfilCompleto,
    atualizarDadosPessoais,
    atualizarSenha,
    buscarSenhaHash,
    adicionarEndereco,
    removerEndereco,
    adicionarCartao,
    removerCartao
};