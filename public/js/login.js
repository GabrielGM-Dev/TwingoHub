// Login SIMULADO (sem banco): o usuário 1 é o cliente e o usuário 2 é o administrador.
// O perfil fica guardado no navegador, e o gráfico de vendas só abre para o perfil administrador.
document.addEventListener('DOMContentLoaded', function () {

    const form = document.getElementById('form-login');
    const mensagemErro = document.getElementById('mensagem-erro');

    const USUARIOS = {
        '1': { senha: '1', perfil: 'cliente', destino: '/home' },
        '2': { senha: '2', perfil: 'administrador', destino: '/admin/dashboard' }
    };

    form.addEventListener('submit', function (evento) {

        evento.preventDefault();

        const email = document.getElementById('Email').value;
        const senha = document.getElementById('Senha').value;

        const usuario = Object.prototype.hasOwnProperty.call(USUARIOS, email) ? USUARIOS[email] : null;

        if (!usuario || usuario.senha !== senha) {
            mensagemErro.textContent = "Email ou senha incorretos.";
            return;
        }

        mensagemErro.textContent = "";

        try {
            localStorage.setItem('twingohub_perfil', usuario.perfil);
        } catch (erro) {
            // sem localStorage o login segue, mas o gráfico ficará restrito
        }

        window.location.href = usuario.destino;
    });

});