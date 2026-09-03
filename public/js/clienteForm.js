document.addEventListener('DOMContentLoaded', function () {
    const form = document.getElementById('form-cliente-completo');
    form.addEventListener('submit', enviarCadastro);
});

// Clona o bloco de endereço de entrega já existente na tela, limpa os valores, e adiciona no final
function adicionarEndereco() {
    const blocoOriginal = document.querySelector('[data-bloco="endereco"]');
    const clone = blocoOriginal.cloneNode(true);

    // Limpa todos os inputs/selects/textarea do clone, pra não repetir os valores do primeiro
    clone.querySelectorAll('input[type="text"], textarea').forEach(campo => campo.value = '');
    clone.querySelector('.ent-pais').value = 'Brasil'; // exceção: país já vem preenchido

    document.getElementById('lista-enderecos').appendChild(clone);
}

// Remove um bloco de endereço, mas nunca deixa remover o último (RN0022 exige pelo menos 1)
function removerEndereco(botao) {
    const bloco = botao.closest('[data-bloco="endereco"]');
    const totalBlocos = document.querySelectorAll('[data-bloco="endereco"]').length;

    if (totalBlocos <= 1) {
        alert('É necessário manter ao menos um endereço de entrega.');
        return;
    }

    bloco.remove();
}

// Cartões são opcionais, então o bloco é montado via JavaScript (não existe um fixo no HTML)
function adicionarCartao() {
    const container = document.getElementById('lista-cartoes');

    const bloco = document.createElement('div');
    bloco.className = 'bloco-repetivel';
    bloco.dataset.bloco = 'cartao';

    bloco.innerHTML = `
        <div class="bloco-repetivel-topo">
            <div class="campo campo-largo">
                <label>Número do cartão</label>
                <input type="text" class="cart-numero" placeholder="0000 0000 0000 0000">
            </div>
            <button type="button" class="btn-remover-bloco" onclick="removerCartao(this)">Remover</button>
        </div>

        <div class="form-grid">
            <div class="campo">
                <label>Nome impresso</label>
                <input type="text" class="cart-nome">
            </div>
            <div class="campo">
                <label>Bandeira</label>
                <select class="cart-bandeira">
                    <option value="">Selecione</option>
                    <option>Visa</option>
                    <option>Mastercard</option>
                    <option>Elo</option>
                    <option>American Express</option>
                </select>
            </div>
            <div class="campo">
                <label>Código de segurança</label>
                <input type="text" class="cart-cvv" maxlength="4">
            </div>
            <label class="checkbox-preferencial">
                <input type="checkbox" class="cart-preferencial">
                Cartão preferencial
            </label>
        </div>
    `;

    container.appendChild(bloco);
}

function removerCartao(botao) {
    botao.closest('[data-bloco="cartao"]').remove();
}

async function enviarCadastro(evento) {
    evento.preventDefault();

    const erroEl = document.getElementById('erro-senha');
    erroEl.textContent = '';

    const senha = document.getElementById('senha').value;
    const confirmarSenha = document.getElementById('confirmar-senha').value;

    // Validação no front-end primeiro, pra feedback rápido (o back-end valida de novo por segurança)
    if (senha !== confirmarSenha) {
        erroEl.textContent = 'As senhas não coincidem.';
        return;
    }

    const regraSenhaForte = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*(),.?":{}|<>]).{8,}$/;
    if (!regraSenhaForte.test(senha)) {
        erroEl.textContent = 'A senha deve ter 8+ caracteres, maiúsculas, minúsculas e caractere especial.';
        return;
    }

    const dados = {
        nome: document.getElementById('nome').value,
        genero: document.getElementById('genero').value,
        dataNascimento: document.getElementById('nascimento').value,
        cpf: document.getElementById('cpf').value,
        telefone: `(${document.getElementById('ddd-telefone').value}) ${document.getElementById('numero-telefone').value}`,
        email: document.getElementById('email').value,
        senha,
        confirmarSenha,

        cobranca: {
            tipoResidencia: document.getElementById('cob-tipo-residencia').value,
            tipoLogradouro: document.getElementById('cob-tipo-logradouro').value,
            logradouro: document.getElementById('cob-logradouro').value,
            numero: document.getElementById('cob-numero').value,
            bairro: document.getElementById('cob-bairro').value,
            cep: document.getElementById('cob-cep').value,
            cidade: document.getElementById('cob-cidade').value,
            estado: document.getElementById('cob-estado').value,
            pais: document.getElementById('cob-pais').value,
            observacoes: document.getElementById('cob-observacoes').value
        },

        entregas: coletarEnderecos(),
        cartoes: coletarCartoes()
    };

    const resposta = await fetch('/api/clientes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dados)
    });

    const resultado = await resposta.json();

    if (resposta.ok) {
        alert('Cadastro realizado com sucesso! Seu código de cliente é ' + resultado.codigo);
        window.location.href = '/login';
    } else {
        erroEl.textContent = resultado.erro;
    }
}

// Percorre todos os blocos de endereço de entrega na tela e monta um array de objetos
function coletarEnderecos() {
    const blocos = document.querySelectorAll('[data-bloco="endereco"]');

    return Array.from(blocos).map(function (bloco) {
        return {
            apelido: bloco.querySelector('.ent-apelido').value,
            tipoResidencia: bloco.querySelector('.ent-tipo-residencia').value,
            tipoLogradouro: bloco.querySelector('.ent-tipo-logradouro').value,
            logradouro: bloco.querySelector('.ent-logradouro').value,
            numero: bloco.querySelector('.ent-numero').value,
            bairro: bloco.querySelector('.ent-bairro').value,
            cep: bloco.querySelector('.ent-cep').value,
            cidade: bloco.querySelector('.ent-cidade').value,
            estado: bloco.querySelector('.ent-estado').value,
            pais: bloco.querySelector('.ent-pais').value,
            observacoes: bloco.querySelector('.ent-observacoes').value
        };
    });
}

// Mesma lógica, mas para os cartões (que podem não existir nenhum)
function coletarCartoes() {
    const blocos = document.querySelectorAll('[data-bloco="cartao"]');

    return Array.from(blocos).map(function (bloco) {
        const numeroCompleto = bloco.querySelector('.cart-numero').value;
        return {
            numeroFinal4: numeroCompleto.replace(/\s/g, '').slice(-4),
            nomeImpresso: bloco.querySelector('.cart-nome').value,
            bandeira: bloco.querySelector('.cart-bandeira').value,
            validadeMes: '01',
            validadeAno: '2030',
            preferencial: bloco.querySelector('.cart-preferencial').checked
        };
    });
}