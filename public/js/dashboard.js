document.addEventListener('DOMContentLoaded', function () {

    const ctx = document.getElementById('grafico-pedidos').getContext('2d');

    const corPrincipal = getComputedStyle(document.documentElement).getPropertyValue('--cor-principal').trim();
    const corSecundaria = getComputedStyle(document.documentElement).getPropertyValue('--cor-secundaria').trim();

    // Define um período padrão inicial: últimos 7 dias
    const hoje = new Date();
    const seteDiasAtras = new Date();
    seteDiasAtras.setDate(hoje.getDate() - 6);

    document.getElementById('data-inicio').value = formatarParaInput(seteDiasAtras);
    document.getElementById('data-fim').value = formatarParaInput(hoje);

    const dadosIniciais = gerarDadosMock(seteDiasAtras, hoje);

    const grafico = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dadosIniciais.labels,
            datasets: [{
                label: 'Pedidos',
                data: dadosIniciais.valores,
                backgroundColor: corSecundaria,
                borderColor: corPrincipal,
                borderWidth: 2,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: { beginAtZero: true }
            }
        }
    });

    // Guarda o gráfico numa variável acessível fora do DOMContentLoaded, pra usar no filtrarPeriodo()
    window.graficoPedidos = grafico;

});

// Chamada pelo botão "Filtrar"
function filtrarPeriodo() {
    const inicioTexto = document.getElementById('data-inicio').value;
    const fimTexto = document.getElementById('data-fim').value;
    const erroEl = document.getElementById('erro-periodo');

    erroEl.textContent = '';

    if (!inicioTexto || !fimTexto) {
        erroEl.textContent = 'Selecione as duas datas.';
        return;
    }

    const inicio = new Date(inicioTexto);
    const fim = new Date(fimTexto);

    if (fim < inicio) {
        erroEl.textContent = 'A data final não pode ser anterior à data inicial.';
        return;
    }

    const novosDados = gerarDadosMock(inicio, fim);

    window.graficoPedidos.data.labels = novosDados.labels;
    window.graficoPedidos.data.datasets[0].data = novosDados.valores;
    window.graficoPedidos.update();
}

// Gera labels (datas formatadas) e valores aleatórios para cada dia entre início e fim
function gerarDadosMock(dataInicio, dataFim) {
    const labels = [];
    const valores = [];

    const dataAtual = new Date(dataInicio);

    while (dataAtual <= dataFim) {
        labels.push(formatarParaExibicao(dataAtual));
        valores.push(Math.floor(Math.random() * 12) + 1); // valor mockado entre 1 e 12

        dataAtual.setDate(dataAtual.getDate() + 1);
    }

    return { labels, valores };
}

// Converte um objeto Date para o formato "AAAA-MM-DD" (o que o <input type="date"> espera)
function formatarParaInput(data) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
}

// Converte um objeto Date para o formato "DD/MM" (pra exibir no eixo do gráfico)
function formatarParaExibicao(data) {
    const dia = String(data.getDate()).padStart(2, '0');
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    return `${dia}/${mes}`;
}