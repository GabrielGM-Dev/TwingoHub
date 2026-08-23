// clienteForm.js
// Lógica compartilhada entre clienteNovo.html e clienteEditar.html:
// - RF0026: múltiplos endereços de entrega, cada um com um nome curto (apelido)
// - RF0027: múltiplos cartões de crédito, com um marcado como preferencial
// - RNF0032: confirmação de senha obrigatória ao definir/trocar a senha

document.addEventListener('DOMContentLoaded', function () {
    const form = document.getElementById('form-cliente-completo');
    if (!form) return;

    atualizarBotoesRemoverEndereco();

    form.addEventListener('submit', function (evento) {
        evento.preventDefault();

        if (!validarSenhaConfirmacao()) return;
        if (!validarPeloMenosUmEndereco()) return;

        // Protótipo front-end: ainda não há backend, então só simulamos o salvamento.
        window.location.href = 'clientes.html';
    });
});

// ---------- Endereços de entrega (RF0026) ----------

function adicionarEndereco() {
    const lista = document.getElementById('lista-enderecos');
    const primeiroBloco = lista.querySelector('[data-bloco="endereco"]');

    const novoBloco = primeiroBloco.cloneNode(true);
    limparCamposDoBloco(novoBloco);

    lista.appendChild(novoBloco);
    atualizarBotoesRemoverEndereco();
}

function removerEndereco(botao) {
    const lista = document.getElementById('lista-enderecos');
    const blocos = lista.querySelectorAll('[data-bloco="endereco"]');

    if (blocos.length <= 1) {
        alert('É necessário manter pelo menos um endereço de entrega.');
        return;
    }

    botao.closest('[data-bloco="endereco"]').remove();
    atualizarBotoesRemoverEndereco();
}

function atualizarBotoesRemoverEndereco() {
    const lista = document.getElementById('lista-enderecos');
    if (!lista) return;

    const blocos = lista.querySelectorAll('[data-bloco="endereco"]');
    blocos.forEach(function (bloco) {
        const btnRemover = bloco.querySelector('.btn-remover-bloco');
        if (btnRemover) {
            btnRemover.disabled = blocos.length <= 1;
        }
    });
}

function validarPeloMenosUmEndereco() {
    const lista = document.getElementById('lista-enderecos');
    if (!lista) return true;

    const blocos = lista.querySelectorAll('[data-bloco="endereco"]');
    if (blocos.length === 0) {
        alert('Cadastre pelo menos um endereço de entrega.');
        return false;
    }
    return true;
}

// ---------- Cartões de crédito (RF0027) ----------

function adicionarCartao() {
    const lista = document.getElementById('lista-cartoes');
    const blocoExistente = lista.querySelector('[data-bloco="cartao"]');

    let novoBloco;
    if (blocoExistente) {
        novoBloco = blocoExistente.cloneNode(true);
        limparCamposDoBloco(novoBloco);
        // Cartão novo nunca começa marcado como preferencial automaticamente
        novoBloco.querySelector('input[type="radio"]').checked = false;
    } else {
        novoBloco = criarBlocoCartaoVazio();
    }

    lista.appendChild(novoBloco);
}

function removerCartao(botao) {
    const bloco = botao.closest('[data-bloco="cartao"]');
    const eraPreferencial = bloco.querySelector('input[type="radio"]').checked;

    bloco.remove();

    // Se o cartão removido era o preferencial, marca o primeiro que sobrou (se houver)
    if (eraPreferencial) {
        const lista = document.getElementById('lista-cartoes');
        const primeiroRestante = lista.querySelector('[data-bloco="cartao"] input[type="radio"]');
        if (primeiroRestante) primeiroRestante.checked = true;
    }
}

function criarBlocoCartaoVazio() {
    const div = document.createElement('div');
    div.className = 'bloco-repetivel';
    div.dataset.bloco = 'cartao';
    div.innerHTML = `
        <div class="bloco-repetivel-topo">
            <label class="opcao-preferencial">
                <input type="radio" name="cartao-preferencial"> Preferencial
            </label>
            <button type="button" class="btn-remover-bloco" onclick="removerCartao(this)">Remover</button>
        </div>

        <div class="form-grid">
            <div class="campo campo-largo">
                <label>Número do cartão</label>
                <input type="text" class="cartao-numero" placeholder="0000 0000 0000 0000">
            </div>

            <div class="campo">
                <label>Nome impresso no cartão</label>
                <input type="text" class="cartao-nome">
            </div>

            <div class="campo">
                <label>Bandeira</label>
                <select class="cartao-bandeira">
                    <option value="">Selecione</option>
                    <option value="visa">Visa</option>
                    <option value="mastercard">Mastercard</option>
                    <option value="elo">Elo</option>
                    <option value="amex">American Express</option>
                </select>
            </div>

            <div class="campo">
                <label>Código de segurança</label>
                <input type="text" class="cartao-cvv" maxlength="4" placeholder="000">
            </div>
        </div>
    `;
    return div;
}

// ---------- Utilitário comum ----------

// Limpa os valores de um bloco clonado (endereço ou cartão) antes de inserir na lista
function limparCamposDoBloco(bloco) {
    bloco.querySelectorAll('input[type="text"], input[type="password"]').forEach(function (input) {
        input.value = '';
    });
    bloco.querySelectorAll('textarea').forEach(function (textarea) {
        textarea.value = '';
    });
    bloco.querySelectorAll('select').forEach(function (select) {
        select.selectedIndex = 0;
    });
    bloco.querySelectorAll('input[type="radio"]').forEach(function (radio) {
        radio.checked = false;
    });
}

// ---------- Confirmação de senha (RNF0032) ----------

function validarSenhaConfirmacao() {
    const form = document.getElementById('form-cliente-completo');
    const senhaInput = document.getElementById('senha');
    const confirmarInput = document.getElementById('confirmar-senha');
    const erroEl = document.getElementById('erro-senha');

    if (!senhaInput || !confirmarInput) return true;

    erroEl.textContent = '';

    const modo = form.dataset.modo; // 'novo' ou 'editar'
    const senha = senhaInput.value;
    const confirmar = confirmarInput.value;

    // No cadastro (novo), senha é obrigatória.
    // Na edição, senha é opcional - só valida se o usuário decidiu trocá-la.
    if (modo === 'novo' && !senha) {
        erroEl.textContent = 'Informe uma senha.';
        return false;
    }

    if (!senha && !confirmar) {
        return true; // edição sem troca de senha
    }

    if (senha !== confirmar) {
        erroEl.textContent = 'As senhas digitadas não coincidem.';
        return false;
    }

    return true;
}
