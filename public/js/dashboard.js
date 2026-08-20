document.addEventListener('DOMContentLoaded', function () {

    const dadosPorPeriodo = {
        semana: {
            labels: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
            valores: [4, 7, 3, 8, 6, 10, 5]
        },
        mes: {
            labels: ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4'],
            valores: [22, 30, 18, 27]
        },
        ano: {
            labels: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
            valores: [80, 95, 70, 110, 90, 130, 100, 120, 105, 115, 98, 140]
        }
    };

    const ctx = document.getElementById('grafico-pedidos').getContext('2d');

    const corPrincipal = getComputedStyle(document.documentElement).getPropertyValue('--cor-principal').trim();
    const corSecundaria = getComputedStyle(document.documentElement).getPropertyValue('--cor-secundaria').trim();

    const grafico = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dadosPorPeriodo.semana.labels,
            datasets: [{
                label: 'Pedidos',
                data: dadosPorPeriodo.semana.valores,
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

    const botoes = document.querySelectorAll('.periodo-btn');

    botoes.forEach(function (botao) {
        botao.addEventListener('click', function () {

            botoes.forEach(b => b.classList.remove('ativo'));
            botao.classList.add('ativo');

            const periodo = botao.dataset.periodo; 
            const novosDados = dadosPorPeriodo[periodo];

            grafico.data.labels = novosDados.labels;
            grafico.data.datasets[0].data = novosDados.valores;
            grafico.update();
        });
    });

});