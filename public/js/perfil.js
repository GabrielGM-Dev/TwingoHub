const ID_TESTE = 7;

let perfilAtual = null;
let idCliente = null;
let idEnderecoEditando = null;
let idCartaoEditando = null;
let editandoCobranca = false;

document.addEventListener("DOMContentLoaded", function () {
    const parametros = new URLSearchParams(window.location.search);
    idCliente = parametros.get("id") || ID_TESTE;
    carregarPerfil();
});

async function carregarPerfil() {
    const resposta = await fetch("/api/perfil/" + idCliente);

    if (!resposta.ok) {
        alert("Cliente não encontrado para o ID: " + idCliente);
        return;
    }

    perfilAtual = await resposta.json();

    document.getElementById("perfil-codigo").textContent = "Cliente Nº " + perfilAtual.codigo;
    document.getElementById("perfil-ranking").textContent = perfilAtual.ranking;

    document.getElementById("campo-nome").value = perfilAtual.nome;
    document.getElementById("campo-genero").value = (perfilAtual.genero || "").toLowerCase();
    document.getElementById("campo-nascimento").value = perfilAtual.data_nascimento.split("T")[0];
    document.getElementById("campo-cpf").value = perfilAtual.cpf;
    document.getElementById("campo-telefone").value = perfilAtual.telefone;
    document.getElementById("campo-email").value = perfilAtual.email;

    renderizarEnderecos(perfilAtual.enderecos);
    renderizarEnderecoCobranca(perfilAtual)
    renderizarCartoes(perfilAtual.cartoes);
}

function renderizarEnderecos(enderecos) {
    const container = document.getElementById('lista-enderecos');
    container.innerHTML = '';

    enderecos.forEach(function (endereco) {
        const item = document.createElement('div');
        item.className = 'item-endereco-cartao';
        item.innerHTML = `
            <div>
                <span class="item-apelido">${endereco.apelido}</span>
                <span class="item-detalhe">${endereco.tipo_logradouro} ${endereco.logradouro}, ${endereco.numero} — ${endereco.bairro}, ${endereco.cidade}/${endereco.estado}, ${endereco.cep}</span>
            </div>
            <div class="item-acoes">
                <button type="button" class="btn-editar" onclick="abrirEdicaoEndereco(${endereco.id})" title="Editar">
                    <i class="fa-solid fa-pen"></i>
                </button>
                <button type="button" class="btn-remover-item" onclick="removerEndereco(${endereco.id})" title="Remover">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
        `;
        container.appendChild(item);
    });
}

function renderizarEnderecoCobranca(perfil) {
    const container = document.getElementById('lista-endereco-cobranca');
    container.innerHTML = '';

    // Se vier como array por engano, pega só o primeiro item — deixa a tela funcionando mesmo assim
    let cobranca = perfil.endereco_cobranca;
    if (Array.isArray(cobranca)) {
        cobranca = cobranca.length > 0 ? cobranca[0] : null;
    }

    if (!cobranca) {
        container.innerHTML = '<p class="sem-dados">Nenhum endereço de cobrança cadastrado.</p>';
        return;
    }

    const item = document.createElement('div');
    item.className = 'item-endereco-cartao';
    item.innerHTML = `
        <div>
            <span class="item-apelido">Endereço de cobrança</span>
            <span class="item-detalhe">${cobranca.tipo_logradouro} ${cobranca.logradouro}, ${cobranca.numero} — ${cobranca.bairro}, ${cobranca.cidade}/${cobranca.estado}, ${cobranca.cep}</span>
        </div>
        <div class="item-acoes">
            <button type="button" class="btn-editar" onclick="abrirEdicaoCobranca()" title="Editar">
                <i class="fa-solid fa-pen"></i>
            </button>
        </div>
    `;
    container.appendChild(item);
}

function abrirEdicaoCobranca() {
    editandoCobranca = false;
    document.querySelector('.campo:has(#novo-apelido)').style.display = '';
    const cobranca = perfilAtual.endereco_cobranca;
    if (!cobranca) return;

    idEnderecoEditando = null; // marca especial: null significa "não é endereço de entrega"
    editandoCobranca = true;

    document.getElementById('modal-endereco-titulo').textContent = 'Editar endereço de cobrança';

    document.getElementById('novo-apelido').value = '';
    document.querySelector('#modal-endereco [for], .campo:has(#novo-apelido)').style.display = 'none'; // esconde o campo de apelido, que não existe em cobrança

    document.getElementById('novo-tipo-residencia').value = cobranca.tipo_residencia;
    document.getElementById('novo-tipo-logradouro').value = cobranca.tipo_logradouro;
    document.getElementById('novo-logradouro').value = cobranca.logradouro;
    document.getElementById('novo-numero').value = cobranca.numero;
    document.getElementById('novo-bairro').value = cobranca.bairro;
    document.getElementById('novo-cep').value = cobranca.cep;
    document.getElementById('novo-cidade').value = cobranca.cidade;
    document.getElementById('novo-estado').value = cobranca.estado;
    document.getElementById('novo-pais').value = cobranca.pais;
    document.getElementById('novo-observacoes').value = cobranca.observacoes || '';

    abrirModal('modal-endereco');
}

function renderizarCartoes(cartoes) {
    const container = document.getElementById('lista-cartoes');
    container.innerHTML = '';

    cartoes.forEach(function (cartao) {
        const tagPreferencial = cartao.preferencial ? '<span class="tag-preferencial">Preferencial</span>' : '';

        const item = document.createElement('div');
        item.className = 'item-endereco-cartao';
        item.innerHTML = `
            <div>
                <span class="item-apelido">${cartao.bandeira} •••• ${cartao.numero_final4} ${tagPreferencial}</span>
                <span class="item-detalhe">${cartao.nome_impresso} — Válido até ${cartao.validade_mes}/${cartao.validade_ano}</span>
            </div>
            <div class="item-acoes">
                <button type="button" class="btn-editar" onclick="abrirEdicaoCartao(${cartao.id})" title="Editar">
                    <i class="fa-solid fa-pen"></i>
                </button>
                <button type="button" class="btn-remover-item" onclick="removerCartao(${cartao.id})" title="Remover">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
        `;
        container.appendChild(item);
    });
}

async function salvarDadosPessoais() {
    const dados = {
        nome: document.getElementById("campo-nome").value,
        genero: document.getElementById("campo-genero").value,
        dataNascimento: document.getElementById("campo-nascimento").value,
        telefone: document.getElementById("campo-telefone").value,
        email: document.getElementById("campo-email").value,
    };

    const resposta = await fetch("/api/perfil/" + idCliente, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados),
    });

    alert(resposta.ok ? "Dados atualizados com sucesso!" : "Erro ao atualizar os dados.");
}

async function salvarSenha() {
    const dados = {
        senhaAtual: document.getElementById("senha-atual").value,
        novaSenha: document.getElementById("nova-senha").value,
        confirmarSenha: document.getElementById("confirmar-senha").value,
    };

    const resposta = await fetch("/api/perfil/" + idCliente + "/senha", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados),
    });

    const resultado = await resposta.json();

    if (resposta.ok) {
        alert("Senha atualizada com sucesso!");
        fecharModal("modal-senha");
    } else {
        alert(resultado.erro);
    }
}

// ---- Endereço: abrir para CRIAR ----
function abrirNovoEndereco() {
    editandoCobranca = false;
    document.querySelector('.campo:has(#novo-apelido)').style.display = '';
    idEnderecoEditando = null;
    document.getElementById('modal-endereco-titulo').textContent = 'Novo endereço de entrega';

    document.getElementById('novo-apelido').value = '';
    document.getElementById('novo-tipo-residencia').value = 'casa';
    document.getElementById('novo-tipo-logradouro').value = 'rua';
    document.getElementById('novo-logradouro').value = '';
    document.getElementById('novo-numero').value = '';
    document.getElementById('novo-bairro').value = '';
    document.getElementById('novo-cep').value = '';
    document.getElementById('novo-cidade').value = '';
    document.getElementById('novo-estado').value = '';
    document.getElementById('novo-pais').value = 'Brasil';
    document.getElementById('novo-observacoes').value = '';

    abrirModal('modal-endereco');
}

// ---- Endereço: abrir para EDITAR (preenche com o que já existe) ----
function abrirEdicaoEndereco(id) {
    const endereco = perfilAtual.enderecos.find(e => e.id === id);
    if (!endereco) return;

    idEnderecoEditando = id;
    document.getElementById('modal-endereco-titulo').textContent = 'Editar endereço de entrega';

    document.getElementById('novo-apelido').value = endereco.apelido;
    document.getElementById('novo-tipo-residencia').value = endereco.tipo_residencia;
    document.getElementById('novo-tipo-logradouro').value = endereco.tipo_logradouro;
    document.getElementById('novo-logradouro').value = endereco.logradouro;
    document.getElementById('novo-numero').value = endereco.numero;
    document.getElementById('novo-bairro').value = endereco.bairro;
    document.getElementById('novo-cep').value = endereco.cep;
    document.getElementById('novo-cidade').value = endereco.cidade;
    document.getElementById('novo-estado').value = endereco.estado;
    document.getElementById('novo-pais').value = endereco.pais;
    document.getElementById('novo-observacoes').value = endereco.observacoes || '';

    abrirModal('modal-endereco');
}

// Decide se CRIA ou ATUALIZA, dependendo se idEnderecoEditando está preenchido
async function salvarEndereco() {
    const dados = {
        apelido: document.getElementById("novo-apelido").value,
        tipoResidencia: document.getElementById("novo-tipo-residencia").value,
        tipoLogradouro: document.getElementById("novo-tipo-logradouro").value,
        logradouro: document.getElementById("novo-logradouro").value,
        numero: document.getElementById("novo-numero").value,
        bairro: document.getElementById("novo-bairro").value,
        cep: document.getElementById("novo-cep").value,
        cidade: document.getElementById("novo-cidade").value,
        estado: document.getElementById("novo-estado").value,
        pais: document.getElementById("novo-pais").value,
        observacoes: document.getElementById("novo-observacoes").value,
    };

    if (editandoCobranca) {
        await fetch("/api/perfil/" + idCliente + "/cobranca", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(dados),
        });
    } else if (idEnderecoEditando) {
        await fetch("/api/perfil/" + idCliente + "/endereco/" + idEnderecoEditando, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(dados),
        });
    } else {
        await fetch("/api/perfil/" + idCliente + "/endereco", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(dados),
        });
    }

    fecharModal("modal-endereco");
    carregarPerfil();
}

async function removerEndereco(id) {
    if (!confirm("Deseja realmente remover este endereço?")) return;
    await fetch("/api/perfil/" + idCliente + "/endereco/" + id, { method: "DELETE" });
    carregarPerfil();
}

// ---- Cartão: abrir para CRIAR ----
function abrirNovoCartao() {
    idCartaoEditando = null;
    document.getElementById('modal-cartao-titulo').textContent = 'Novo cartão de crédito';
    document.getElementById('label-numero-cartao').textContent = 'Número do cartão';

    document.getElementById('novo-numero-cartao').value = '';
    document.getElementById('novo-numero-cartao').placeholder = '0000 0000 0000 0000';
    document.getElementById('novo-nome-cartao').value = '';
    document.getElementById('novo-bandeira').value = '';
    document.getElementById('novo-cvv').value = '';
    document.getElementById('novo-cartao-preferencial').checked = false;

    abrirModal('modal-cartao');
}

// ---- Cartão: abrir para EDITAR ----
// Não é possível reexibir o número completo (só guardamos os 4 últimos dígitos),
// então o campo fica em branco, com instrução clara de que só precisa preencher se quiser TROCAR o número
function abrirEdicaoCartao(id) {
    const cartao = perfilAtual.cartoes.find(c => c.id === id);
    if (!cartao) return;

    idCartaoEditando = id;
    document.getElementById('modal-cartao-titulo').textContent = 'Editar cartão de crédito';
    document.getElementById('label-numero-cartao').textContent = 'Número do cartão (deixe em branco para manter o atual)';

    document.getElementById('novo-numero-cartao').value = '';
    document.getElementById('novo-numero-cartao').placeholder = 'Atual: •••• ' + cartao.numero_final4;
    document.getElementById('novo-nome-cartao').value = cartao.nome_impresso;
    document.getElementById('novo-bandeira').value = cartao.bandeira;
    document.getElementById('novo-cvv').value = '';
    document.getElementById('novo-cartao-preferencial').checked = !!cartao.preferencial;

    abrirModal('modal-cartao');
}

async function salvarCartao() {
    const dados = {
        numeroCartao: document.getElementById("novo-numero-cartao").value,
        nomeImpresso: document.getElementById("novo-nome-cartao").value,
        bandeira: document.getElementById("novo-bandeira").value,
        validadeMes: "01",
        validadeAno: "2030",
        preferencial: document.getElementById("novo-cartao-preferencial").checked,
    };

    if (idCartaoEditando) {
        await fetch("/api/perfil/" + idCliente + "/cartao/" + idCartaoEditando, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(dados),
        });
    } else {
        await fetch("/api/perfil/" + idCliente + "/cartao", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(dados),
        });
    }

    fecharModal("modal-cartao");
    carregarPerfil();
}

async function removerCartao(id) {
    if (!confirm("Deseja realmente remover este cartão?")) return;
    await fetch("/api/perfil/" + idCliente + "/cartao/" + id, { method: "DELETE" });
    carregarPerfil();
}

function abrirModal(idModal) {
    document.getElementById(idModal).classList.add("aberto");
}
function fecharModal(idModal) {
    document.getElementById(idModal).classList.remove("aberto");
}