const db = require("../config/db");

// Cria um cliente completo: dados pessoais + cobrança + entregas + cartões, tudo ou nada
async function criarClienteCompleto(dados) {
  const conexao = await db.getConnection();

  try {
    await conexao.beginTransaction();

    // Código único simples, baseado em timestamp (suficiente para um protótipo)
    const codigo = "TH-" + Date.now().toString().slice(-6);

    const [resultadoCliente] = await conexao.query(
      `INSERT INTO clientes (codigo, nome, genero, data_nascimento, cpf, telefone, email, senha_hash, ranking)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        codigo,
        dados.nome,
        dados.genero,
        dados.dataNascimento,
        dados.cpf,
        dados.telefone,
        dados.email,
        dados.senha,
      ],
    );

    const clienteId = resultadoCliente.insertId;

    // Endereço de cobrança (RN0021 - exatamente um)
    await conexao.query(
      `INSERT INTO endereco_cobranca
            (cliente_id, tipo_residencia, tipo_logradouro, logradouro, numero, bairro, cep, cidade, estado, pais, observacoes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        clienteId,
        dados.cobranca.tipoResidencia,
        dados.cobranca.tipoLogradouro,
        dados.cobranca.logradouro,
        dados.cobranca.numero,
        dados.cobranca.bairro,
        dados.cobranca.cep,
        dados.cobranca.cidade,
        dados.cobranca.estado,
        dados.cobranca.pais,
        dados.cobranca.observacoes,
      ],
    );

    // Atualiza o endereço de cobrança do cliente (RN0021 - sempre existe exatamente um)
    async function atualizarCobranca(clienteId, endereco) {
      await db.query(
        `UPDATE endereco_cobranca
        SET tipo_residencia = ?, tipo_logradouro = ?, logradouro = ?, numero = ?,
            bairro = ?, cep = ?, cidade = ?, estado = ?, pais = ?, observacoes = ?
        WHERE cliente_id = ?`,
        [
            endereco.tipoResidencia, endereco.tipoLogradouro, endereco.logradouro, endereco.numero,
            endereco.bairro, endereco.cep, endereco.cidade, endereco.estado, endereco.pais,
            endereco.observacoes, clienteId
        ]
      );
    }

    // Endereços de entrega (RN0022 - ao menos um, RF0026 - pode ter vários com apelido)
    for (const endereco of dados.entregas) {
      await conexao.query(
        `INSERT INTO enderecos_entrega
                (cliente_id, apelido, tipo_residencia, tipo_logradouro, logradouro, numero, bairro, cep, cidade, estado, pais, observacoes)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          clienteId,
          endereco.apelido,
          endereco.tipoResidencia,
          endereco.tipoLogradouro,
          endereco.logradouro,
          endereco.numero,
          endereco.bairro,
          endereco.cep,
          endereco.cidade,
          endereco.estado,
          endereco.pais,
          endereco.observacoes,
        ],
      );
    }

    // Cartões (RF0027 - opcional, pode ter zero ou vários)
    for (const cartao of dados.cartoes) {
      await conexao.query(
        `INSERT INTO cartoes (cliente_id, numero_final4, nome_impresso, bandeira, validade_mes, validade_ano, preferencial)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          clienteId,
          cartao.numeroFinal4,
          cartao.nomeImpresso,
          cartao.bandeira,
          cartao.validadeMes,
          cartao.validadeAno,
          cartao.preferencial,
        ],
      );
    }

    await conexao.commit();
    return { clienteId, codigo };
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

// Busca todos os dados de um cliente pelo ID, incluindo endereços e cartões
async function buscarPerfilCompleto(clienteId) {
    const [clientes] = await db.query("SELECT * FROM clientes WHERE id = ?", [clienteId]);

    if (clientes.length === 0) {
        return null;
    }

    const cliente = clientes[0];

    const [cobrancaLinhas] = await db.query("SELECT * FROM endereco_cobranca WHERE cliente_id = ?", [clienteId]);
    const enderecoCobranca = cobrancaLinhas.length > 0 ? cobrancaLinhas[0] : null;

    const [enderecos] = await db.query("SELECT * FROM enderecos_entrega WHERE cliente_id = ?", [clienteId]);
    const [cartoes] = await db.query("SELECT * FROM cartoes WHERE cliente_id = ?", [clienteId]);

    delete cliente.senha_hash;

    return {
        ...cliente,
        endereco_cobranca: enderecoCobranca, // agora é o OBJETO, não o array
        enderecos,
        cartoes,
    };
}

// Atualiza os dados pessoais (RF0022)
async function atualizarDadosPessoais(clienteId, dados) {
  await db.query(
    `UPDATE clientes SET nome = ?, genero = ?, data_nascimento = ?, telefone = ?, email = ? WHERE id = ?`,
    [
      dados.nome,
      dados.genero,
      dados.dataNascimento,
      dados.telefone,
      dados.email,
      clienteId,
    ],
  );
}

// Atualiza só a senha, já recebendo o hash pronto (RF0028)
async function atualizarSenha(clienteId, senhaHash) {
  await db.query("UPDATE clientes SET senha_hash = ? WHERE id = ?", [
    senhaHash,
    clienteId,
  ]);
}

// Busca só o hash da senha atual, pra conferir antes de trocar
async function buscarSenhaHash(clienteId) {
  const [linhas] = await db.query(
    "SELECT senha_hash FROM clientes WHERE id = ?",
    [clienteId],
  );
  return linhas.length > 0 ? linhas[0].senha_hash : null;
}

// ---- Endereços (RF0026 / RNF0034) ----

async function adicionarEndereco(clienteId, endereco) {
  const [resultado] = await db.query(
    `INSERT INTO enderecos_entrega
        (cliente_id, apelido, tipo_residencia, tipo_logradouro, logradouro, numero, bairro, cep, cidade, estado, pais, observacoes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      clienteId,
      endereco.apelido,
      endereco.tipoResidencia,
      endereco.tipoLogradouro,
      endereco.logradouro,
      endereco.numero,
      endereco.bairro,
      endereco.cep,
      endereco.cidade,
      endereco.estado,
      endereco.pais,
      endereco.observacoes,
    ],
  );
  return resultado.insertId;
}

async function removerEndereco(enderecoId, clienteId) {
  // O "AND cliente_id = ?" impede que um cliente remova endereço de outro cliente
  await db.query(
    "DELETE FROM enderecos_entrega WHERE id = ? AND cliente_id = ?",
    [enderecoId, clienteId],
  );
}

// ---- Cartões (RF0027) ----

async function adicionarCartao(clienteId, cartao) {
  // Se o novo cartão for marcado como preferencial, tira o status dos outros primeiro
  if (cartao.preferencial) {
    await db.query(
      "UPDATE cartoes SET preferencial = FALSE WHERE cliente_id = ?",
      [clienteId],
    );
  }

  const [resultado] = await db.query(
    `INSERT INTO cartoes (cliente_id, numero_final4, nome_impresso, bandeira, validade_mes, validade_ano, preferencial)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      clienteId,
      cartao.numeroFinal4,
      cartao.nomeImpresso,
      cartao.bandeira,
      cartao.validadeMes,
      cartao.validadeAno,
      cartao.preferencial,
    ],
  );
  return resultado.insertId;
}

async function removerCartao(cartaoId, clienteId) {
  await db.query("DELETE FROM cartoes WHERE id = ? AND cliente_id = ?", [
    cartaoId,
    clienteId,
  ]);
}

// ---- Listagem (RF0024) ----

// Lista todos os clientes para a tela de admin, já trazendo a cidade
// (usa o endereço de cobrança, que é obrigatório e único por cliente - RN0021)
async function listarClientes() {
  const [linhas] = await db.query(`
        SELECT c.id, c.codigo, c.nome, c.email, c.telefone, c.ativo,
               ee.cidade, ee.estado
        FROM clientes c
        LEFT JOIN enderecos_entrega ee
            ON ee.id = (
                SELECT ee2.id FROM enderecos_entrega ee2
                WHERE ee2.cliente_id = c.id
                ORDER BY ee2.id ASC
                LIMIT 1
            )
        ORDER BY c.nome
    `);
  return linhas;
}

// Busca um cliente pelo id, já trazendo a cidade (mesma lógica da listagem) — usado na tela de Editar Cliente
async function buscarClientePorId(clienteId) {
  const [linhas] = await db.query(
    `
        SELECT c.id, c.codigo, c.nome, c.email, c.telefone, c.ativo,
               ee.cidade, ee.estado
        FROM clientes c
        LEFT JOIN enderecos_entrega ee
            ON ee.id = (
                SELECT ee2.id FROM enderecos_entrega ee2
                WHERE ee2.cliente_id = c.id
                ORDER BY ee2.id ASC
                LIMIT 1
            )
        WHERE c.id = ?
    `,
    [clienteId],
  );

  return linhas.length > 0 ? linhas[0] : null;
}

// Atualiza os dados básicos do cliente pela tela de admin (RF0024 - edição)
async function atualizarCliente(clienteId, dados) {
  await db.query(
    `UPDATE clientes SET nome = ?, email = ?, telefone = ? WHERE id = ?`,
    [dados.nome, dados.email, dados.telefone, clienteId],
  );
}

// Traduz o código público (TH-xxxxxx) para o id interno usado nas outras tabelas
async function buscarIdPorCodigo(codigo) {
  const [linhas] = await db.query("SELECT id FROM clientes WHERE codigo = ?", [
    codigo,
  ]);
  return linhas.length > 0 ? linhas[0].id : null;
}

// Inativa um cliente (RF0023) — ele deixa de poder acessar o sistema, mas o cadastro é preservado
async function inativarCliente(clienteId) {
    await db.query("UPDATE clientes SET ativo = FALSE WHERE id = ?", [clienteId]);
}

// Reativa um cliente que estava inativo
async function reativarCliente(clienteId) {
    await db.query("UPDATE clientes SET ativo = TRUE WHERE id = ?", [clienteId]);
}

// Atualiza um endereço de entrega existente (mantém o mesmo padrão de segurança: só edita se pertencer ao cliente certo)
async function atualizarEndereco(enderecoId, clienteId, endereco) {
    await db.query(
        `UPDATE enderecos_entrega
        SET apelido = ?, tipo_residencia = ?, tipo_logradouro = ?, logradouro = ?,
            numero = ?, bairro = ?, cep = ?, cidade = ?, estado = ?, pais = ?, observacoes = ?
        WHERE id = ? AND cliente_id = ?`,
        [
            endereco.apelido, endereco.tipoResidencia, endereco.tipoLogradouro, endereco.logradouro,
            endereco.numero, endereco.bairro, endereco.cep, endereco.cidade, endereco.estado,
            endereco.pais, endereco.observacoes, enderecoId, clienteId
        ]
    );
}

async function atualizarEnderecoCobranca(enderecoId, clienteId, endereco) {
    await db.query(
        `UPDATE endereco_cobranca
        SET apelido = ?, tipo_residencia = ?, tipo_logradouro = ?, logradouro = ?,
            numero = ?, bairro = ?, cep = ?, cidade = ?, estado = ?, pais = ?, observacoes = ?
        WHERE id = ? AND cliente_id = ?`,
        [
            endereco.apelido, endereco.tipoResidencia, endereco.tipoLogradouro, endereco.logradouro,
            endereco.numero, endereco.bairro, endereco.cep, endereco.cidade, endereco.estado,
            endereco.pais, endereco.observacoes, enderecoId, clienteId
        ]
    );
}

// Atualiza o endereço de cobrança do cliente (RN0021 - sempre existe exatamente um)
async function atualizarCobranca(clienteId, endereco) {
    await db.query(
        `UPDATE endereco_cobranca
        SET tipo_residencia = ?, tipo_logradouro = ?, logradouro = ?, numero = ?,
            bairro = ?, cep = ?, cidade = ?, estado = ?, pais = ?, observacoes = ?
        WHERE cliente_id = ?`,
        [
            endereco.tipoResidencia, endereco.tipoLogradouro, endereco.logradouro, endereco.numero,
            endereco.bairro, endereco.cep, endereco.cidade, endereco.estado, endereco.pais,
            endereco.observacoes, clienteId
        ]
    );
}

// Atualiza um cartão existente. Se "numeroFinal4" não vier preenchido, mantém o número que já estava salvo
// (faz sentido: não tem como reeditar o número completo de um cartão, já que nunca guardamos ele inteiro)
async function atualizarCartao(cartaoId, clienteId, cartao) {
    if (cartao.preferencial) {
        await db.query('UPDATE cartoes SET preferencial = FALSE WHERE cliente_id = ?', [clienteId]);
    }

    if (cartao.numeroFinal4) {
        await db.query(
            `UPDATE cartoes SET numero_final4 = ?, nome_impresso = ?, bandeira = ?, preferencial = ? WHERE id = ? AND cliente_id = ?`,
            [cartao.numeroFinal4, cartao.nomeImpresso, cartao.bandeira, cartao.preferencial, cartaoId, clienteId]
        );
    } else {
        await db.query(
            `UPDATE cartoes SET nome_impresso = ?, bandeira = ?, preferencial = ? WHERE id = ? AND cliente_id = ?`,
            [cartao.nomeImpresso, cartao.bandeira, cartao.preferencial, cartaoId, clienteId]
        );
    }
}

module.exports = {
  criarClienteCompleto,
  buscarPerfilCompleto,
  atualizarDadosPessoais,
  atualizarSenha,
  buscarSenhaHash,
  adicionarEndereco,
  removerEndereco,
  adicionarCartao,
  removerCartao,
  listarClientes,
  buscarClientePorId,
  atualizarCliente,
  inativarCliente,
  reativarCliente,
  atualizarEndereco,
  atualizarEnderecoCobranca,
  atualizarCobranca,
  atualizarCartao
};
