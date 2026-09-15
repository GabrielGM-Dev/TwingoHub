document.addEventListener('DOMContentLoaded', function () {
    const form = document.getElementById('form-cliente-completo');
    form.addEventListener('submit', enviarCadastro);
});

function adicionarEndereco() {
    const blocoOriginal = document.querySelector('[data-bloco="endereco"]');
    const clone = blocoOriginal.cloneNode(true);

    clone.querySelectorAll('input[type="text"], textarea').forEach(campo => campo.value = '');
    clone.querySelector('.ent-pais').value = 'Brasil';

    document.getElementById('lista-enderecos').appendChild(clone);
}

function removerEndereco(botao) {
    const bloco = botao.closest('[data-bloco="endereco"]');
    const totalBlocos = document.querySelectorAll('[data-bloco="endereco"]').length;

    if (totalBlocos <= 1) {
        alert('É necessário manter ao menos um endereço de entrega.');
        return;
    }

    bloco.remove();
}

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
    erroEl.classList.remove('mensagem-sucesso');
    erroEl.classList.add('mensagem-erro');

    const senha = document.getElementById('senha').value;
    const confirmarSenha = document.getElementById('confirmar-senha').value;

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
        erroEl.classList.remove('mensagem-erro');
        erroEl.classList.add('mensagem-sucesso');
        erroEl.innerHTML = `Cliente cadastrado com sucesso! <a href="/login">Ir para o login</a>`;

        document.querySelector('.btn-salvar-link').disabled = true;
    } else {
        erroEl.textContent = resultado.erro;
    }
}

function coletarEnderecos() {
    const blocos = document.querySelectorAll('[data-bloco="endereco"]');

    return Array.from(blocos)
        .map(function (bloco) {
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
        })
        
        .filter(function (endereco) {
            const camposTexto = [
                endereco.apelido, endereco.logradouro, endereco.numero,
                endereco.bairro, endereco.cep, endereco.cidade, endereco.estado
            ];
            return camposTexto.some(valor => valor.trim() !== '');
        });
}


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