document.addEventListener('DOMContentLoaded', function () {

    const form = document.getElementById('form-login');
    const mensagemErro = document.getElementById('mensagem-erro');

    form.addEventListener('submit', function (evento) {

        evento.preventDefault();

        const email = document.getElementById('Email').value;
        const senha = document.getElementById('Senha').value;

        const usuarioMock = {
            email: "admin@teste.com",
            senha: "1234"
        };

        if (email === usuarioMock.email && senha === usuarioMock.senha) {
            mensagemErro.textContent = "";
            window.location.href = "/view/dashboard.html";
        } else {
            mensagemErro.textContent = "Email ou senha incorretos.";
        }
    });

});