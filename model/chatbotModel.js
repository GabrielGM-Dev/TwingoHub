// model/chatbotModel.js
// Acesso ao banco do chatbot (RNF0044): preferências, mensagens, feedback e os dados que alimentam o prompt.
const db = require('../config/db');

// Nomes de tabelas e colunas já existentes no projeto. Se o seu banco usar outros nomes, ajuste SÓ aqui.
const CLIENTE = { tabela: 'clientes', id: 'id', nome: 'nome' };
const PRODUTO = { tabela: 'produtos', id: 'id', nome: 'nome', preco: 'valor_venda', estoque: 'quantidade_estoque', ativo: 'ativo' };
const CATEGORIA = { tabela: 'categorias', id: 'id', nome: 'nome' };
const VINCULO = { tabela: 'produto_categoria', produto: 'produto_id', categoria: 'categoria_id' };

// Só compras concluídas contam como "histórico de compras"
const STATUS_COMPRA = 'ENTREGUE';

async function buscarCliente(clienteId) {
    const [linhas] = await db.query(
        `SELECT ${CLIENTE.id} AS id, ${CLIENTE.nome} AS nome FROM ${CLIENTE.tabela} WHERE ${CLIENTE.id} = ?`,
        [clienteId]
    );
    return linhas[0] || null;
}

async function buscarPreferencia(clienteId) {
    const [linhas] = await db.query(
        `SELECT ano_twingo AS anoTwingo, versao_twingo AS versaoTwingo,
                categorias_interesse AS categoriasInteresse, observacoes
         FROM chat_preferencia WHERE cliente_id = ?`,
        [clienteId]
    );
    return linhas[0] || null;
}

async function salvarPreferencia(clienteId, { anoTwingo, versaoTwingo, categoriasInteresse, observacoes }) {
    await db.query(
        `INSERT INTO chat_preferencia (cliente_id, ano_twingo, versao_twingo, categorias_interesse, observacoes)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE ano_twingo = VALUES(ano_twingo), versao_twingo = VALUES(versao_twingo),
                                 categorias_interesse = VALUES(categorias_interesse), observacoes = VALUES(observacoes)`,
        [clienteId, anoTwingo, versaoTwingo, categoriasInteresse, observacoes]
    );
}

// Últimas peças compradas pelo cliente (do mais recente para o mais antigo), com quantidade total
async function comprasDoCliente(clienteId, limite = 15) {
    const [linhas] = await db.query(
        `SELECT i.produto_id AS produtoId,
                COALESCE(MAX(pr.${PRODUTO.nome}), MAX(i.nome_produto)) AS nome,
                SUM(i.quantidade) AS quantidade,
                MAX(p.criado_em) AS ultimaCompra
         FROM pedidos p
         JOIN itens_pedido i ON i.pedido_id = p.id
         LEFT JOIN ${PRODUTO.tabela} pr ON pr.${PRODUTO.id} = i.produto_id
         WHERE p.cliente_id = ? AND p.status = ?
         GROUP BY i.produto_id
         ORDER BY ultimaCompra DESC
         LIMIT ?`,
        [clienteId, STATUS_COMPRA, limite]
    );
    return linhas;
}

// Categorias em que o cliente mais comprou (por quantidade de itens)
async function categoriasDoCliente(clienteId, limite = 5) {
    const [linhas] = await db.query(
        `SELECT c.${CATEGORIA.nome} AS nome, SUM(i.quantidade) AS itens
         FROM pedidos p
         JOIN itens_pedido i ON i.pedido_id = p.id
         JOIN ${VINCULO.tabela} vc ON vc.${VINCULO.produto} = i.produto_id
         JOIN ${CATEGORIA.tabela} c ON c.${CATEGORIA.id} = vc.${VINCULO.categoria}
         WHERE p.cliente_id = ? AND p.status = ?
         GROUP BY c.${CATEGORIA.id}, c.${CATEGORIA.nome}
         ORDER BY itens DESC
         LIMIT ?`,
        [clienteId, STATUS_COMPRA, limite]
    );
    return linhas;
}

// Peças ativas e com estoque, com as categorias de cada uma (é a lista que a IA pode recomendar)
async function catalogoDisponivel(limite = 300) {
    const [linhas] = await db.query(
        `SELECT pr.${PRODUTO.id} AS id, pr.${PRODUTO.nome} AS nome, pr.${PRODUTO.preco} AS preco,
                pr.${PRODUTO.estoque} AS estoque,
                GROUP_CONCAT(DISTINCT c.${CATEGORIA.nome} ORDER BY c.${CATEGORIA.nome} SEPARATOR ', ') AS categorias
         FROM ${PRODUTO.tabela} pr
         LEFT JOIN ${VINCULO.tabela} vc ON vc.${VINCULO.produto} = pr.${PRODUTO.id}
         LEFT JOIN ${CATEGORIA.tabela} c ON c.${CATEGORIA.id} = vc.${VINCULO.categoria}
         WHERE pr.${PRODUTO.estoque} > 0 AND pr.${PRODUTO.ativo} = TRUE
         GROUP BY pr.${PRODUTO.id}, pr.${PRODUTO.nome}, pr.${PRODUTO.preco}, pr.${PRODUTO.estoque}
         ORDER BY pr.${PRODUTO.id}
         LIMIT ?`,
        [limite]
    );
    return linhas;
}

async function listarCategorias() {
    const [linhas] = await db.query(
        `SELECT ${CATEGORIA.id} AS id, ${CATEGORIA.nome} AS nome FROM ${CATEGORIA.tabela} ORDER BY ${CATEGORIA.id}`
    );
    return linhas;
}

// Grava uma mensagem e devolve o id
// respondeA: id da pergunta do cliente que esta resposta do assistente responde (null para perguntas)
async function salvarMensagem(clienteId, papel, texto, respondeA = null) {
    const [resultado] = await db.query(
        'INSERT INTO chat_mensagem (cliente_id, papel, texto, responde_a) VALUES (?, ?, ?, ?)',
        [clienteId, papel, texto, respondeA]
    );
    return resultado.insertId;
}

// Conversa do cliente (só mensagens reais do chat, não a massa de teste), mais antigas primeiro
async function conversaDoCliente(clienteId, limite = 30) {
    const [linhas] = await db.query(
        `SELECT * FROM (
             SELECT m.id, m.papel, m.texto, f.avaliacao
             FROM chat_mensagem m
             LEFT JOIN chat_feedback f ON f.mensagem_id = m.id
             WHERE m.cliente_id = ? AND m.origem = 'CHAT'
             ORDER BY m.id DESC
             LIMIT ?
         ) ultimas
         ORDER BY id ASC`,
        [clienteId, limite]
    );
    return linhas;
}

// Registra (ou troca) a avaliação de uma resposta do assistente. Devolve false se a mensagem não for do cliente
// ou não for uma resposta do assistente.
async function registrarFeedback(clienteId, mensagemId, avaliacao) {
    const [mensagens] = await db.query(
        `SELECT id FROM chat_mensagem WHERE id = ? AND cliente_id = ? AND papel = 'assistente'`,
        [mensagemId, clienteId]
    );
    if (mensagens.length === 0) return false;

    await db.query(
        `INSERT INTO chat_feedback (mensagem_id, cliente_id, avaliacao) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE avaliacao = VALUES(avaliacao), criado_em = CURRENT_TIMESTAMP`,
        [mensagemId, clienteId, avaliacao]
    );
    return true;
}

// Pares pergunta / resposta já avaliados. É a base do aprendizado pelo feedback (e do arquivo de treino).
// Com clienteId, devolve só as avaliações daquele cliente (é o que vai para o prompt dele).
async function paresAvaliados({ avaliacao, clienteId, limite = 200 } = {}) {
    const filtros = [];
    const parametros = [];
    if (avaliacao) { filtros.push('f.avaliacao = ?'); parametros.push(avaliacao); }
    if (clienteId) { filtros.push('f.cliente_id = ?'); parametros.push(clienteId); }
    parametros.push(limite);
    const [linhas] = await db.query(
        `SELECT f.avaliacao, f.cliente_id AS clienteId, q.texto AS pergunta, a.texto AS resposta
         FROM chat_feedback f
         JOIN chat_mensagem a ON a.id = f.mensagem_id
         JOIN chat_mensagem q ON q.id = a.responde_a
         ${filtros.length ? 'WHERE ' + filtros.join(' AND ') : ''}
         ORDER BY f.criado_em DESC
         LIMIT ?`,
        parametros
    );
    return linhas;
}

async function resumoDoFeedback() {
    const [linhas] = await db.query(
        'SELECT avaliacao, COUNT(*) AS total FROM chat_feedback GROUP BY avaliacao'
    );
    const resumo = { UTIL: 0, NAO_UTIL: 0 };
    linhas.forEach((linha) => { resumo[linha.avaliacao] = Number(linha.total); });
    return resumo;
}

// ---------- Dados para treinar o modelo de recomendação (scripts/treinarModelo.js) ----------
// Uma linha por cliente e peça comprada (só pedidos ENTREGUE)
async function comprasParaTreino() {
    const [linhas] = await db.query(
        `SELECT p.cliente_id AS clienteId, i.produto_id AS produtoId, SUM(i.quantidade) AS quantidade
         FROM pedidos p
         JOIN itens_pedido i ON i.pedido_id = p.id
         WHERE p.status = ? AND i.produto_id IS NOT NULL
         GROUP BY p.cliente_id, i.produto_id`,
        [STATUS_COMPRA]
    );
    return linhas.map((l) => ({ clienteId: l.clienteId, produtoId: l.produtoId, quantidade: Number(l.quantidade) }));
}

// Categorias de cada peça: { "<produtoId>": ["Motor", "Freios"] }
async function categoriasPorProduto() {
    const [linhas] = await db.query(
        `SELECT vc.${VINCULO.produto} AS produtoId, c.${CATEGORIA.nome} AS nome
         FROM ${VINCULO.tabela} vc JOIN ${CATEGORIA.tabela} c ON c.${CATEGORIA.id} = vc.${VINCULO.categoria}`
    );
    const mapa = {};
    linhas.forEach((l) => { (mapa[String(l.produtoId)] = mapa[String(l.produtoId)] || []).push(l.nome); });
    return mapa;
}

async function produtosParaTreino() {
    const [linhas] = await db.query(`SELECT ${PRODUTO.id} AS id, ${PRODUTO.nome} AS nome FROM ${PRODUTO.tabela}`);
    return linhas;
}

// Toda avaliação já feita, com o texto da resposta avaliada
async function feedbacksParaTreino() {
    const [linhas] = await db.query(
        `SELECT f.avaliacao, a.texto AS resposta
         FROM chat_feedback f JOIN chat_mensagem a ON a.id = f.mensagem_id`
    );
    return linhas;
}

module.exports = {
    buscarCliente, buscarPreferencia, salvarPreferencia, comprasDoCliente, categoriasDoCliente,
    catalogoDisponivel, listarCategorias, salvarMensagem, conversaDoCliente, registrarFeedback,
    paresAvaliados, resumoDoFeedback,
    comprasParaTreino, categoriasPorProduto, produtosParaTreino, feedbacksParaTreino,
};