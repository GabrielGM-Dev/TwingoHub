// Dashboard: histórico de vendas por categoria (RF0055), em gráfico de linhas (RNF0043).
// Dados reais: GET /api/admin/vendas/categorias e GET /api/admin/vendas/historico (só administrador).

// Paleta de cores (uma por categoria). Categorias com outros nomes usam a lista reserva.
const CORES_CATEGORIA = {
    'Motor': '#007442',
    'Freios': '#ed2b00',
    'Suspensão': '#230271',
    'Elétrica': '#ffb400',
    'Carroceria': '#0a3d91',
    'Interior': '#8a6d00'
};
const CORES_RESERVA = ['#007442', '#ed2b00', '#230271', '#ffb400', '#0a3d91', '#8a6d00', '#c2185b', '#00838f'];

let grafico = null;
let usuarioId = null; // quem está acessando (vem de ?id= na URL, como o cliente nas outras telas)

document.addEventListener('DOMContentLoaded', async function () {
    usuarioId = obterUsuarioId();
    manterUsuarioNoMenu();

    // padrão inicial: o mês atual e os 2 anteriores
    const hoje = new Date();
    const atual = hoje.getFullYear() * 12 + hoje.getMonth();

    document.getElementById('data-inicio').value = mesDoIndice(atual - 2);
    document.getElementById('data-fim').value = mesDoIndice(atual);

    criarGrafico();

    // Só consulta o histórico se a pessoa tiver acesso (perfil administrador)
    const liberado = await carregarCategorias();
    if (liberado) gerarGrafico();
});

function criarGrafico() {
    const ctx = document.getElementById('grafico-pedidos').getContext('2d');

    grafico = new Chart(ctx, {
        type: 'line',
        data: { labels: [], datasets: [] },
        options: {
            responsive: true,
            plugins: {
                legend: {
                    display: true,
                    position: 'bottom' // RNF0045 legenda na parte de baixo
                },
                tooltip: {
                    callbacks: {
                        // RNF0046 valor exato em R$ ao passar o cursor
                        label: function (contexto) {
                            return contexto.dataset.label + ': ' + formatarMoeda(contexto.parsed.y);
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        // RNF0044 eixo vertical em formato monetário brasileiro
                        callback: function (valor) {
                            return formatarMoeda(valor);
                        }
                    }
                }
            }
        }
    });
}

// As categorias vêm do banco. Se o usuário não for administrador, a tela mostra só o aviso de acesso restrito.
async function carregarCategorias() {
    const container = document.getElementById('lista-categorias');
    const erroEl = document.getElementById('erro-periodo');

    try {
        const resposta = await fetch('/api/admin/vendas/categorias?' + parametroUsuario());

        if (resposta.status === 401 || resposta.status === 403) {
            mostrarAcessoNegado();
            return false;
        }
        if (!resposta.ok) throw new Error('Erro ' + resposta.status);

        const categorias = await resposta.json();
        container.innerHTML = '';

        categorias.forEach(function (categoria, posicao) {
            const rotulo = document.createElement('label');
            const caixa = document.createElement('input');

            caixa.type = 'checkbox';
            caixa.className = 'cat-checkbox';
            caixa.value = categoria.id;
            caixa.checked = posicao < 2; // começa com as duas primeiras marcadas

            rotulo.appendChild(caixa);
            rotulo.appendChild(document.createTextNode(' ' + categoria.nome));
            container.appendChild(rotulo);
        });

        return true;
    } catch (erro) {
        console.error(erro);
        erroEl.textContent = 'Não foi possível carregar as categorias.';
        return false;
    }
}

// Chamado pelo botão "Gerar gráfico"
async function gerarGrafico() {
    const inicioTexto = document.getElementById('data-inicio').value;
    const fimTexto = document.getElementById('data-fim').value;
    const erroEl = document.getElementById('erro-periodo');
    const tempoEl = document.getElementById('tempo-consulta');

    erroEl.textContent = '';
    tempoEl.textContent = '';

    if (!inicioTexto || !fimTexto) {
        erroEl.textContent = 'Selecione as duas datas.';
        return;
    }

    const indiceInicio = indiceDoMes(inicioTexto);
    const indiceFim = indiceDoMes(fimTexto);

    // RF0056: a data final não pode ser anterior à inicial
    if (indiceFim < indiceInicio) {
        erroEl.textContent = 'A data final não pode ser anterior à data inicial.';
        return;
    }

    // RN0072: intervalo mínimo de 1 mês e máximo de 24 meses
    const intervalo = indiceFim - indiceInicio;
    if (intervalo < 1) {
        erroEl.textContent = 'O período deve ter no mínimo 1 mês de intervalo.';
        return;
    }
    if (intervalo > 24) {
        erroEl.textContent = 'O período deve ter no máximo 24 meses de intervalo.';
        return;
    }

    // RF0055: só as categorias marcadas
    const categoriasMarcadas = Array.from(document.querySelectorAll('.cat-checkbox:checked'))
        .map(function (caixa) { return caixa.value; });

    if (categoriasMarcadas.length === 0) {
        erroEl.textContent = 'Selecione ao menos uma categoria.';
        return;
    }

    const endereco = '/api/admin/vendas/historico?inicio=' + encodeURIComponent(inicioTexto)
        + '&fim=' + encodeURIComponent(fimTexto)
        + '&categorias=' + categoriasMarcadas.join(',')
        + '&' + parametroUsuario();

    try {
        const comecou = performance.now();
        const resposta = await fetch(endereco);
        const dados = await resposta.json();
        const duracao = Math.round(performance.now() - comecou);

        if (resposta.status === 401 || resposta.status === 403) {
            mostrarAcessoNegado();
            return;
        }
        if (!resposta.ok) {
            erroEl.textContent = dados.erro;
            return;
        }

        desenharGrafico(dados);

        // RNF0011: mostra quanto a consulta levou (o limite é 1 segundo)
        tempoEl.textContent = 'Consulta concluída em ' + duracao + ' ms';
    } catch (erro) {
        console.error(erro);
        erroEl.textContent = 'Não foi possível consultar o histórico de vendas.';
    }
}

// RN0071: um ponto por mês. RN0073: mês sem venda chega como 0 e a linha continua.
function desenharGrafico(dados) {
    grafico.data.labels = dados.meses.map(formatarMesAno);

    grafico.data.datasets = dados.categorias.map(function (categoria, posicao) {
        const cor = CORES_CATEGORIA[categoria.nome] || CORES_RESERVA[posicao % CORES_RESERVA.length];

        return {
            label: categoria.nome,
            data: categoria.valores,
            borderColor: cor,
            backgroundColor: cor,
            borderWidth: 2,
            tension: 0.3,
            fill: false,
            pointRadius: 3
        };
    });

    grafico.update();
}

// ---- Perfil de acesso (sem login) ----

// O usuário vem de ?id= na URL. Se a URL não trouxer, usa o último id informado neste navegador,
// para o link "Dashboard" das outras telas do admin continuar funcionando.
function obterUsuarioId() {
    const daUrl = new URLSearchParams(window.location.search).get('id');

    try {
        if (daUrl) {
            localStorage.setItem('twingohub_usuario', daUrl);
            return daUrl;
        }
        return localStorage.getItem('twingohub_usuario');
    } catch (erro) {
        return daUrl;
    }
}

function parametroUsuario() {
    return usuarioId ? 'usuarioId=' + encodeURIComponent(usuarioId) : '';
}

// O link "Dashboard" do menu leva o usuário junto
function manterUsuarioNoMenu() {
    if (!usuarioId) return;

    document.querySelectorAll('.sidebar-item[href="/admin/dashboard"]').forEach(function (link) {
        link.href = '/admin/dashboard?id=' + encodeURIComponent(usuarioId);
    });
}

// Quem não é administrador não vê o gráfico, só o aviso
function mostrarAcessoNegado() {
    document.getElementById('area-grafico').style.display = 'none';
    document.getElementById('acesso-negado').style.display = 'block';
}

// ---- Funções auxiliares ----

function formatarMoeda(valor) {
    return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// "2026-06" -> "Jun/26"
function formatarMesAno(mesTexto) {
    const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const partes = mesTexto.split('-');

    return meses[Number(partes[1]) - 1] + '/' + partes[0].slice(-2);
}

// "2026-06" vira um número de meses (ano * 12 + mês), para comparar e somar meses sem se preocupar com a virada de ano
function indiceDoMes(mesTexto) {
    const partes = mesTexto.split('-');
    return Number(partes[0]) * 12 + (Number(partes[1]) - 1);
}

function mesDoIndice(indice) {
    const ano = Math.floor(indice / 12);
    const mes = (indice % 12) + 1;

    return ano + '-' + String(mes).padStart(2, '0');
}