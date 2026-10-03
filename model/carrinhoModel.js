const db = require('../config/db');
const { PRAZO_MINUTOS, AVISO_MINUTOS } = require('../config/carrinho');

// Erro com status HTTP, para o controller responder corretamente
function erroNegocio(status, mensagem) {
    const erro = new Error(mensagem);
    erro.status = status;
    return erro;
}

// Converte DECIMAL (vem como string do mysql2) para centavos inteiros
function paraCentavos(valor) {
    return Math.round(Number(valor) * 100);
}

// RN0044: itens de OUTROS clientes cujo carrinho ainda está dentro do prazo ficam reservados.
// Disponível para o cliente = estoque - reservado por outros.
async function estoqueDisponivel(conexao, produtoId, clienteId) {
    const [linhas] = await conexao.query(
        `SELECT p.quantidade_estoque - COALESCE((
                    SELECT SUM(ic.quantidade)
                    FROM itens_carrinho ic
                    JOIN (SELECT cliente_id, MAX(adicionado_em) AS ultimo
                          FROM itens_carrinho GROUP BY cliente_id) u ON u.cliente_id = ic.cliente_id
                    WHERE ic.produto_id = p.id
                      AND ic.cliente_id <> ?
                      AND TIMESTAMPDIFF(SECOND, u.ultimo, NOW()) < ?
                ), 0) AS disponivel
         FROM produtos p
         WHERE p.id = ? AND p.ativo = TRUE`,
        [clienteId, PRAZO_MINUTOS * 60, produtoId]
    );

    return linhas.length > 0 ? Number(linhas[0].disponivel) : null; // null = produto inexistente/inativo
}

// Busca os itens do carrinho já com dados do produto e segundos restantes do prazo
async function buscarItensBrutos(conexao, clienteId) {
    const [linhas] = await conexao.query(
        `SELECT ic.produto_id, ic.quantidade,
                p.codigo, p.nome, p.valor_venda, p.quantidade_estoque, p.ativo, p.imagem_url,
                (SELECT GROUP_CONCAT(c.nome SEPARATOR ', ')
                   FROM produto_categoria pc JOIN categorias c ON c.id = pc.categoria_id
                  WHERE pc.produto_id = p.id) AS categorias,
                GREATEST(0, ? - TIMESTAMPDIFF(SECOND,
                    (SELECT MAX(adicionado_em) FROM itens_carrinho WHERE cliente_id = ic.cliente_id),
                    NOW())) AS segundos_restantes
         FROM itens_carrinho ic
         JOIN produtos p ON p.id = ic.produto_id
         WHERE ic.cliente_id = ?
         ORDER BY ic.adicionado_em, ic.id`,
        [PRAZO_MINUTOS * 60, clienteId]
    );
    return linhas;
}

// RN0044/RN0045: se o prazo estourou, TODOS os itens do carrinho são removidos (desbloqueados)
async function removerExpirados(conexao, clienteId) {
    const itens = await buscarItensBrutos(conexao, clienteId);

    if (itens.length === 0 || Number(itens[0].segundos_restantes) > 0) {
        return [];
    }

    await conexao.query('DELETE FROM itens_carrinho WHERE cliente_id = ?', [clienteId]);

    return itens.map(item => ({
        produtoId: item.produto_id,
        nome: item.nome,
        quantidade: item.quantidade,
        motivo: 'EXPIROU',
    }));
}

// RF0031: exibe os itens do carrinho.
// Aplica as regras RN0044/RN0045 (prazo) e RN0032 (mudança de estoque entre adicionar e comprar).
async function obterCarrinho(clienteId) {
    const removidos = await removerExpirados(db, clienteId);
    const ajustados = [];
    const itens = [];

    const brutos = await buscarItensBrutos(db, clienteId);

    for (const item of brutos) {
        const disponivel = item.ativo ? await estoqueDisponivel(db, item.produto_id, clienteId) : null;

        // Produto inativado ou sem estoque: remove com alerta (RN0032)
        if (disponivel === null || disponivel <= 0) {
            await db.query('DELETE FROM itens_carrinho WHERE cliente_id = ? AND produto_id = ?', [clienteId, item.produto_id]);
            removidos.push({ produtoId: item.produto_id, nome: item.nome, quantidade: item.quantidade, motivo: 'INDISPONIVEL' });
            continue;
        }

        let quantidade = item.quantidade;

        // Estoque menor que a quantidade do carrinho: atualiza automaticamente e avisa (RN0032)
        if (quantidade > disponivel) {
            await db.query('UPDATE itens_carrinho SET quantidade = ? WHERE cliente_id = ? AND produto_id = ?', [disponivel, clienteId, item.produto_id]);
            ajustados.push({ produtoId: item.produto_id, nome: item.nome, quantidadeAnterior: quantidade, quantidadeNova: disponivel });
            quantidade = disponivel;
        }

        itens.push({
            produtoId: item.produto_id,
            codigo: item.codigo,
            nome: item.nome,
            categorias: item.categorias,
            imagemUrl: item.imagem_url,
            precoUnitario: Number(item.valor_venda),
            quantidade,
            estoqueMaximo: disponivel, // o que o cliente pode pedir no máximo (usado no max do input de quantidade)
            totalItem: paraCentavos(item.valor_venda) * quantidade / 100,
        });
    }

    const subtotal = itens.reduce((soma, item) => soma + paraCentavos(item.precoUnitario) * item.quantidade, 0) / 100;

    // Segundos restantes do prazo (o mesmo para todos os itens, pois conta do último adicionado)
    let segundosRestantes = 0;
    if (itens.length > 0) {
        const [linha] = await db.query(
            `SELECT GREATEST(0, ? - TIMESTAMPDIFF(SECOND, MAX(adicionado_em), NOW())) AS segundos
             FROM itens_carrinho WHERE cliente_id = ?`,
            [PRAZO_MINUTOS * 60, clienteId]
        );
        segundosRestantes = Number(linha[0].segundos);
    }

    return {
        itens,
        subtotal,
        removidos,
        ajustados,
        segundosRestantes,
        avisoExpiracao: itens.length > 0 && segundosRestantes <= AVISO_MINUTOS * 60, // RN0044
    };
}

// RF0031/RF0032/RN0031: adiciona item (ou soma à quantidade já existente) validando o estoque
async function adicionarItem(clienteId, produtoId, quantidade) {
    const conexao = await db.getConnection();

    try {
        await conexao.beginTransaction();

        // Trava a linha do produto para dois clientes não "furarem" o estoque ao mesmo tempo
        const [produto] = await conexao.query('SELECT id FROM produtos WHERE id = ? FOR UPDATE', [produtoId]);
        if (produto.length === 0) {
            throw erroNegocio(404, 'Produto não encontrado');
        }

        // Se o carrinho anterior já venceu, limpa antes de começar um novo prazo
        const removidos = await removerExpirados(conexao, clienteId);

        const disponivel = await estoqueDisponivel(conexao, produtoId, clienteId);
        if (disponivel === null) {
            throw erroNegocio(400, 'Produto inativo, não pode ser adicionado ao carrinho');
        }

        const [atual] = await conexao.query(
            'SELECT quantidade FROM itens_carrinho WHERE cliente_id = ? AND produto_id = ?',
            [clienteId, produtoId]
        );
        const quantidadeNoCarrinho = atual.length > 0 ? atual[0].quantidade : 0;

        if (disponivel <= 0) {
            throw erroNegocio(409, 'Produto indisponível em estoque');
        }
        if (quantidadeNoCarrinho + quantidade > disponivel) {
            throw erroNegocio(409, `Quantidade indisponível. Restam ${disponivel} unidade(s) (você já tem ${quantidadeNoCarrinho} no carrinho)`);
        }

        // adicionado_em = NOW() reinicia o prazo (contado a partir do último item incluído)
        await conexao.query(
            `INSERT INTO itens_carrinho (cliente_id, produto_id, quantidade) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE quantidade = quantidade + VALUES(quantidade), adicionado_em = NOW()`,
            [clienteId, produtoId, quantidade]
        );

        await conexao.commit();
        return { removidos };
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }
}

// RF0032: altera a quantidade de um item que já está no carrinho
async function atualizarQuantidade(clienteId, produtoId, quantidade) {
    const disponivel = await estoqueDisponivel(db, produtoId, clienteId);
    if (disponivel === null) {
        throw erroNegocio(400, 'Produto inativo ou inexistente');
    }
    if (quantidade > disponivel) {
        throw erroNegocio(409, `Quantidade indisponível. Restam ${disponivel} unidade(s) em estoque`);
    }

    const [resultado] = await db.query(
        'UPDATE itens_carrinho SET quantidade = ? WHERE cliente_id = ? AND produto_id = ?',
        [quantidade, clienteId, produtoId]
    );
    if (resultado.affectedRows === 0) {
        throw erroNegocio(404, 'Item não encontrado no carrinho');
    }
}

// RF0031: remove um item do carrinho
async function removerItem(clienteId, produtoId) {
    const [resultado] = await db.query(
        'DELETE FROM itens_carrinho WHERE cliente_id = ? AND produto_id = ?',
        [clienteId, produtoId]
    );
    if (resultado.affectedRows === 0) {
        throw erroNegocio(404, 'Item não encontrado no carrinho');
    }
}

// Para o checkout (Gabriel): esvazia o carrinho após o pedido ser criado.
// Aceita uma conexão opcional para rodar dentro da mesma transação do pedido.
async function limparCarrinho(clienteId, conexao = db) {
    await conexao.query('DELETE FROM itens_carrinho WHERE cliente_id = ?', [clienteId]);
}

// RF0034: o endereço precisa pertencer ao cliente para calcular o frete
async function buscarEnderecoEntrega(clienteId, enderecoId) {
    const [linhas] = await db.query(
        'SELECT id, apelido, cidade, estado FROM enderecos_entrega WHERE id = ? AND cliente_id = ?',
        [enderecoId, clienteId]
    );
    return linhas.length > 0 ? linhas[0] : null;
}

module.exports = {
    obterCarrinho,
    adicionarItem,
    atualizarQuantidade,
    removerItem,
    limparCarrinho,
    buscarEnderecoEntrega,
};
