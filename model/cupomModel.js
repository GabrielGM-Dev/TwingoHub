const db = require('../config/db');
const logModel = require('./logModel');

async function buscarCupomPorCodigo(codigo) {
    const [linhas] = await db.query('SELECT * FROM cupons WHERE codigo = ?', [codigo]);
    return linhas.length > 0 ? linhas[0] : null;
}

async function marcarComoUtilizado(cupomId, clienteId) {
    await db.query('UPDATE cupons SET utilizado = TRUE WHERE id = ?', [cupomId]);
    await logModel.registrarLog(`cliente-${clienteId}`, 'UTILIZAR_CUPOM', 'cupons', cupomId, { utilizado: true });
}

async function criarCupomTroca(clienteId, valor) {
    const codigo = 'TROCA-' + Date.now().toString().slice(-6);
    const [resultado] = await db.query(
        'INSERT INTO cupons (codigo, tipo, valor, cliente_id) VALUES (?, "troca", ?, ?)',
        [codigo, valor, clienteId]
    );
    await logModel.registrarLog(`cliente-${clienteId}`, 'GERAR_CUPOM_TROCA', 'cupons', resultado.insertId, { codigo, valor });
    return codigo;
}

// RN0033/RN0035/RN0036: valida e processa os cupons informados no pagamento de um pedido
async function validarEAplicarCupons(pagamentos, valorTotalCompra, clienteId) {
    const pagamentosCupom = pagamentos.filter(p => p.tipo === 'cupom_promocional' || p.tipo === 'cupom_troca');
    const pagamentosCartao = pagamentos.filter(p => p.tipo === 'cartao');

    // RN0033: apenas 1 cupom promocional por compra
    const promocionais = pagamentosCupom.filter(p => p.tipo === 'cupom_promocional');
    if (promocionais.length > 1) {
        return { erro: 'Apenas um cupom promocional pode ser usado por compra' };
    }

    // Busca e valida cada cupom informado
    const cuponsValidados = [];
    for (const pagamento of pagamentosCupom) {
        const cupom = await buscarCupomPorCodigo(pagamento.codigoCupom);

        if (!cupom) {
            return { erro: `Cupom "${pagamento.codigoCupom}" não encontrado` };
        }
        if (cupom.utilizado) {
            return { erro: `Cupom "${pagamento.codigoCupom}" já foi utilizado` };
        }
        if (cupom.tipo === 'troca' && cupom.cliente_id !== clienteId) {
            return { erro: `Cupom "${pagamento.codigoCupom}" não pertence a este cliente` };
        }

        cuponsValidados.push(cupom);
    }

    const somaCupons = cuponsValidados.reduce((soma, c) => soma + Number(c.valor), 0);

    // RN0036: não permitir uso de cupons além do necessário
    // (se dá pra cobrir a compra usando um subconjunto menor dos cupons escolhidos, está usando cupom desnecessário)
    if (cuponsValidados.length > 1) {
        for (let i = 0; i < cuponsValidados.length; i++) {
            const somaSemEste = somaCupons - Number(cuponsValidados[i].valor);
            if (somaSemEste >= valorTotalCompra) {
                return { erro: 'Não é necessário usar todos os cupons selecionados para cobrir esta compra' };
            }
        }
    }

    // Marca todos os cupons usados como utilizados
    for (const cupom of cuponsValidados) {
        await marcarComoUtilizado(cupom.id, clienteId);
    }

    // RN0036: se a soma dos cupons superar o valor da compra, gera um cupom de troca com a diferença
    let cupomTrocaGerado = null;
    let descontoEfetivo = somaCupons;

    if (somaCupons > valorTotalCompra) {
        const diferenca = Number((somaCupons - valorTotalCompra).toFixed(2));
        const novoCodigoTroca = await criarCupomTroca(clienteId, diferenca);
        cupomTrocaGerado = { codigo: novoCodigoTroca, valor: diferenca };
        descontoEfetivo = valorTotalCompra; // o desconto nunca passa do valor da compra, o excedente virou cupom novo
    }

    const pagamentosProcessados = [
        ...pagamentosCartao,
        ...cuponsValidados.map((cupom, i) => ({
            tipo: pagamentosCupom[i].tipo,
            codigoCupom: cupom.codigo,
            valor: Number(cupom.valor),
        })),
    ];

    return { pagamentosProcessados, desconto: descontoEfetivo, cupomTrocaGerado };
}

module.exports = { buscarCupomPorCodigo, marcarComoUtilizado, criarCupomTroca, validarEAplicarCupons };