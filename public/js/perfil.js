// ---- CONFIGURAÇÃO DE TESTE ----
// Enquanto não existe login/sessão, troque esse ID pelo de qualquer cliente
// cadastrado no banco (confira rodando "SELECT id, nome FROM clientes;" no Workbench).
const ID_TESTE = 6;

let perfilAtual = null;
let idCliente = null;

document.addEventListener('DOMContentLoaded', function () {
    const parametros = new URLSearchParams(window.location.search);

    idCliente = parametros.get('id') || ID_TESTE;

    carregarPerfil();
});

async function carregarPerfil() {
    const resposta = await fetch('/api/perfil/' + idCliente);

    if (!resposta.ok) {
        alert('Cliente não encontrado para o ID: ' + idCliente);
        return;
    }

    perfilAtual = await resposta.json();

    document.getElementById('perfil-codigo').textContent = 'Cliente Nº ' + perfilAtual.codigo;
    document.getElementById('perfil-ranking').textContent = perfilAtual.ranking;

    document.getElementById('campo-nome').value = perfilAtual.nome;
    document.getElementById('campo-genero').value = perfilAtual.genero;
    document.getElementById('campo-nascimento').value = perfilAtual.data_nascimento.split('T')[0];
    document.getElementById('campo-cpf').value = perfilAtual.cpf;
    document.getElementById('campo-telefone').value = perfilAtual.telefone;
    document.getElementById('campo-email').value = perfilAtual.email;

    renderizarEnderecos(perfilAtual.enderecos);
    renderizarCartoes(perfilAtual.cartoes);
}

// ---- as funções renderizarEnderecos e renderizarCartoes continuam iguais ----

async function salvarDadosPessoais() {
    const dados = {
        nome: document.getElementById('campo-nome').value,
        genero: document.getElementById('campo-genero').value,
        dataNascimento: document.getElementById('campo-nascimento').value,
        telefone: document.getElementById('campo-telefone').value,
        email: document.getElementById('campo-email').value
    };

    const resposta = await fetch('/api/perfil/' + idCliente, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dados)
    });

    alert(resposta.ok ? 'Dados atualizados com sucesso!' : 'Erro ao atualizar os dados.');
}

async function salvarSenha() {
    const dados = {
        senhaAtual: document.getElementById('senha-atual').value,
        novaSenha: document.getElementById('nova-senha').value,
        confirmarSenha: document.getElementById('confirmar-senha').value
    };

    const resposta = await fetch('/api/perfil/' + idCliente + '/senha', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dados)
    });

    const resultado = await resposta.json();

    if (resposta.ok) {
        alert('Senha atualizada com sucesso!');
        fecharModal('modal-senha');
    } else {
        alert(resultado.erro);
    }
}

async function salvarEndereco() {
    const dados = {
        apelido: document.getElementById('novo-apelido').value,
        tipoResidencia: document.getElementById('novo-tipo-residencia').value,
        tipoLogradouro: document.getElementById('novo-tipo-logradouro').value,
        logradouro: document.getElementById('novo-logradouro').value,
        numero: document.getElementById('novo-numero').value,
        bairro: document.getElementById('novo-bairro').value,
        cep: document.getElementById('novo-cep').value,
        cidade: document.getElementById('novo-cidade').value,
        estado: document.getElementById('novo-estado').value,
        pais: document.getElementById('novo-pais').value,
        observacoes: document.getElementById('novo-observacoes').value
    };

    await fetch('/api/perfil/' + idCliente + '/endereco', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dados)
    });

    fecharModal('modal-endereco');
    carregarPerfil();
}

async function removerEndereco(id) {
    if (!confirm('Deseja realmente remover este endereço?')) return;
    await fetch('/api/perfil/' + idCliente + '/endereco/' + id, { method: 'DELETE' });
    carregarPerfil();
}

async function salvarCartao() {
    const dados = {
        numeroCartao: document.getElementById('novo-numero-cartao').value,
        nomeImpresso: document.getElementById('novo-nome-cartao').value,
        bandeira: document.getElementById('novo-bandeira').value,
        validadeMes: '01',
        validadeAno: '2030',
        preferencial: document.getElementById('novo-cartao-preferencial').checked
    };

    await fetch('/api/perfil/' + idCliente + '/cartao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dados)
    });

    fecharModal('modal-cartao');
    carregarPerfil();
}

async function removerCartao(id) {
    if (!confirm('Deseja realmente remover este cartão?')) return;
    await fetch('/api/perfil/' + idCliente + '/cartao/' + id, { method: 'DELETE' });
    carregarPerfil();
}

function abrirModal(idModal) { document.getElementById(idModal).classList.add('aberto'); }
function fecharModal(idModal) { document.getElementById(idModal).classList.remove('aberto'); }