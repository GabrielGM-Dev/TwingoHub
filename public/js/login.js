document.addEventListener('DOMContentLoaded', function () {

    const form = document.getElementById('form-login');
    const mensagemErro = document.getElementById('mensagem-erro');

    form.addEventListener('submit', function (evento) {

        evento.preventDefault();

        const email = document.getElementById('Email').value;
        const senha = document.getElementById('Senha').value;

        const usuarioMock = {
            email: "1",
            senha: "1"
        };

        if (email === usuarioMock.email && senha === usuarioMock.senha) {
            mensagemErro.textContent = "";
            window.location.href = "/view/home.html";
        } else {
            mensagemErro.textContent = "Email ou senha incorretos.";
        }

        const usuarioMock2 = {
            email: "2",
            senha: "2"
        };

        if (email === usuarioMock2.email && senha === usuarioMock2.senha) {
            mensagemErro.textContent = "";
            window.location.href = "/view/dashboard.html";
        } else {
            mensagemErro.textContent = "Email ou senha incorretos.";
        }

    });

});