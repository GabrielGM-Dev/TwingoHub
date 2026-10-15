// Tela de cupons do admin.
// Lista: GET /api/admin/cupons (filtros opcionais ?tipo=, ?status=, ?codigo=)
// Criar cupom promocional: POST /api/cupons
// O cupom de TROCA não é criado aqui: o sistema o gera quando o admin confirma o recebimento de uma troca (RF0045).

let temporizadorBusca = null;

document.addEventListener('DOMContentLoaded', function () {
    document.getElementById('filtro-tipo').addEventListener('change', carregarCupons);
    document.getElementById('filtro-status').addEventListener('change', carregarCupons);

    // Espera o admin parar de digitar antes de buscar
    document.getElementById('filtro-codigo').addEventListener('input', function () {
        clearTimeout(temporizadorBusca);
        temporizadorBusca = setTimeout(carregarCupons, 300);
    });

    document.getElementById('form-cupom').addEventListener('submit', criarCupom);

    carregarCupons();
});

function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
}

function formatarMoeda(valor) {
    return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// ---------- Lista ----------

async function carregarCupons() {
    const corpo = document.getElementById('corpo-tabela-cupons');
    const semResultados = document.getElementById('sem-resultados-cupons');

    const parametros = new URLSearchParams();
    const tipo = document.getElementById('filtro-tipo').value;
    const status = document.getElementById('filtro-status').value;
    const codigo = document.getElementById('filtro-codigo').value.trim();

    if (tipo) parametros.set('tipo', tipo);
    if (status) parametros.set('status', status);
    if (codigo) parametros.set('codigo', codigo);

    let cupons;
    try {
        const resposta = await fetch('/api/admin/cupons?' + parametros.toString());
        if (!resposta.ok) throw new Error('Erro ' + resposta.status);

        cupons = await resposta.json();
    } catch (erro) {
        console.error(erro);
        corpo.innerHTML = '';
        semResultados.textContent = 'Não foi possível carregar os cupons.';
        semResultados.style.display = 'block';
        return;
    }

    corpo.innerHTML = '';

    if (cupons.length === 0) {
        semResultados.textContent = 'Nenhum cupom encontrado.';
        semResultados.style.display = 'block';
        return;
    }
    semResultados.style.display = 'none';

    cupons.forEach(function (cupom) {
        const linha = document.createElement('tr');

        const celulaCodigo = document.createElement('td');
        celulaCodigo.appendChild(criarElemento('span', 'codigo-cupom', cupom.codigo));
        linha.appendChild(celulaCodigo);

        const celulaTipo = document.createElement('td');
        const ehTroca = cupom.tipo === 'troca';
        celulaTipo.appendChild(criarElemento(
            'span',
            'tipo-badge ' + (ehTroca ? 'tipo-troca' : 'tipo-promocional'),
            ehTroca ? 'Troca' : 'Promocional'
        ));
        linha.appendChild(celulaTipo);

        linha.appendChild(criarElemento('td', '', formatarMoeda(cupom.valor)));
        linha.appendChild(criarElemento('td', '', cupom.cliente_nome || '—'));

        const celulaStatus = document.createElement('td');
        celulaStatus.appendChild(criarElemento(
            'span',
            'status-badge ' + (cupom.utilizado ? 'status-cancelado' : 'status-entregue'),
            cupom.utilizado ? 'Utilizado' : 'Disponível'
        ));
        linha.appendChild(celulaStatus);

        corpo.appendChild(linha);
    });
}

// ---------- Modal ----------

function abrirModal() {
    document.getElementById('form-cupom').reset();
    document.getElementById('erro-cupom').textContent = '';
    document.getElementById('modal-overlay').classList.add('aberto');
}

function fecharModal() {
    document.getElementById('modal-overlay').classList.remove('aberto');
}

// ---------- Criar cupom promocional ----------

async function criarCupom(evento) {
    evento.preventDefault();

    const erroEl = document.getElementById('erro-cupom');
    erroEl.textContent = '';

    const codigo = document.getElementById('codigo-cupom').value.trim();
    const valor = Number(document.getElementById('valor-desconto').value);

    if (!codigo) {
        erroEl.textContent = 'Informe o código do cupom.';
        return;
    }
    if (!(valor > 0)) {
        erroEl.textContent = 'O valor do cupom deve ser maior que zero.';
        return;
    }

    try {
        const resposta = await fetch('/api/cupons', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ codigo, valor }),
        });
        const dados = await resposta.json();

        if (!resposta.ok) {
            erroEl.textContent = dados.erro;
            return;
        }
    } catch (erro) {
        console.error(erro);
        erroEl.textContent = 'Não foi possível falar com o servidor.';
        return;
    }

    fecharModal();
    carregarCupons();
}