// Paleta de cores fixas, uma por categoria (RNF0043: cor distinta por categoria)
const CORES_CATEGORIA = {
    'Motor': '#007442',
    'Freios': '#ed2b00',
    'Suspensão': '#230271',
    'Elétrica': '#ffb400',
    'Carroceria': '#0a3d91',
    'Interior': '#8a6d00'
};

let grafico = null;
let ultimosDadosGerados = null; // guarda os dados do gráfico atual, para o botão de exportar

document.addEventListener('DOMContentLoaded', function () {

    // Define um período padrão inicial: últimos 3 meses
    const hoje = new Date();
    const tresMesesAtras = new Date();
    tresMesesAtras.setMonth(hoje.getMonth() - 2);

    document.getElementById('data-inicio').value = formatarParaInput(tresMesesAtras);
    document.getElementById('data-fim').value = formatarParaInput(hoje);

    const ctx = document.getElementById('grafico-pedidos').getContext('2d');

    grafico = new Chart(ctx, {
        type: 'line',
        data: { labels: [], datasets: [] },
        options: {
            responsive: true,
            plugins: {
                legend: {
                    display: true,
                    position: 'bottom' // RNF0045
                },
                tooltip: {
                    callbacks: {
                        // RNF0046: tooltip com valor exato, já formatado em R$
                        label: function (contexto) {
                            const valor = contexto.parsed.y;
                            return contexto.dataset.label + ': ' + formatarMoeda(valor);
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        // RNF0044: eixo Y em formato monetário brasileiro
                        callback: function (valor) {
                            return formatarMoeda(valor);
                        }
                    }
                }
            }
        }
    });

    gerarGrafico();
});

// Chamado pelo botão "Gerar gráfico"
function gerarGrafico() {
    const inicioTexto = document.getElementById('data-inicio').value;
    const fimTexto = document.getElementById('data-fim').value;
    const erroEl = document.getElementById('erro-periodo');
    erroEl.textContent = '';

    if (!inicioTexto || !fimTexto) {
        erroEl.textContent = 'Selecione as duas datas.';
        return;
    }

    const inicio = new Date(inicioTexto + '-01'); // força considerar o mês inteiro
    const fim = new Date(fimTexto + '-01');

    if (fim < inicio) {
        erroEl.textContent = 'A data final não pode ser anterior à data inicial.';
        return;
    }

    // RN0072: intervalo mínimo de 1 mês e máximo de 24 meses
    const diferencaMeses = diferencaEmMeses(inicio, fim);
    if (diferencaMeses < 1) {
        erroEl.textContent = 'O período deve ter no mínimo 1 mês de intervalo.';
        return;
    }
    if (diferencaMeses > 24) {
        erroEl.textContent = 'O período deve ter no máximo 24 meses de intervalo.';
        return;
    }

    // RF0057: pega só as categorias marcadas
    const categoriasMarcadas = Array.from(document.querySelectorAll('.cat-checkbox:checked'))
        .map(checkbox => checkbox.value);

    if (categoriasMarcadas.length === 0) {
        erroEl.textContent = 'Selecione ao menos uma categoria.';
        return;
    }

    const dados = gerarDadosMockPorMes(inicio, fim, categoriasMarcadas);
    ultimosDadosGerados = dados;

    grafico.data.labels = dados.labels;
    grafico.data.datasets = dados.datasets;
    grafico.update();
}

// RN0071: agrupa por mês. RN0073: categoria sem venda no mês vira R$ 0 (linha contínua)
function gerarDadosMockPorMes(dataInicio, dataFim, categorias) {
    const labels = [];
    const dataAtual = new Date(dataInicio);

    // Monta os rótulos de cada mês dentro do intervalo (ex: "Jun/26", "Jul/26"...)
    while (dataAtual <= dataFim) {
        labels.push(formatarMesAno(dataAtual));
        dataAtual.setMonth(dataAtual.getMonth() + 1);
    }

    // Para cada categoria selecionada, gera uma linha de valores mockados (um por mês)
    const datasets = categorias.map(function (categoria) {
        const valores = labels.map(function () {
            // Simula "às vezes uma categoria não vende naquele mês" (RN0073), gerando R$ 0 ocasionalmente
            const semVenda = Math.random() < 0.15;
            return semVenda ? 0 : Math.floor(Math.random() * 15000) + 2000;
        });

        return {
            label: categoria,
            data: valores,
            borderColor: CORES_CATEGORIA[categoria] || '#999999',
            backgroundColor: CORES_CATEGORIA[categoria] || '#999999',
            borderWidth: 2,
            tension: 0.3,
            fill: false,
            pointRadius: 3
        };
    });

    return { labels, datasets };
}

// RF0058: exporta os dados atualmente exibidos no gráfico como um arquivo CSV
function exportarDados() {
    if (!ultimosDadosGerados) {
        alert('Gere o gráfico antes de exportar.');
        return;
    }

    // Nota (RN0074): em um cenário real, apenas vendas com status APROVADA, EM TRANSPORTE
    // ou ENTREGUE entrariam nesse cálculo — aqui os valores são mockados para fins de protótipo.

    let conteudoCSV = 'Período,Categoria,Valor (R$)\n';

    ultimosDadosGerados.datasets.forEach(function (dataset) {
        dataset.data.forEach(function (valor, indice) {
            const periodo = ultimosDadosGerados.labels[indice];
            conteudoCSV += `${periodo},${dataset.label},${valor.toFixed(2)}\n`;
        });
    });

    const blob = new Blob([conteudoCSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = 'vendas-por-categoria.csv';
    link.click();

    URL.revokeObjectURL(url);
}

// ---- Funções auxiliares de formatação ----

function formatarMoeda(valor) {
    return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatarMesAno(data) {
    const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const anoAbreviado = String(data.getFullYear()).slice(-2);
    return `${meses[data.getMonth()]}/${anoAbreviado}`;
}

function formatarParaInput(data) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    return `${ano}-${mes}`;
}

function diferencaEmMeses(inicio, fim) {
    return (fim.getFullYear() - inicio.getFullYear()) * 12 + (fim.getMonth() - inicio.getMonth());
}