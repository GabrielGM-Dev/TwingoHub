// Pega o id do cliente que veio na URL (?id=...), setado pelo link "editar" da listagem
function obterIdDaUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}

// Busca o cliente na API e preenche o formulário
async function carregarCliente() {
  const id = obterIdDaUrl();
  const mensagemErro = document.getElementById("mensagem-erro");

  if (!id) {
    mensagemErro.textContent = "Nenhum cliente foi informado para edição.";
    mensagemErro.style.display = "block";
    return;
  }

  try {
    const resposta = await fetch(`/api/clientes/${id}`);

    if (!resposta.ok) {
      throw new Error("Cliente não encontrado");
    }

    const cliente = await resposta.json();

    document.getElementById("codigo-cliente").value = cliente.codigo || "";
    document.getElementById("nome").value = cliente.nome || "";
    document.getElementById("email").value = cliente.email || "";
    document.getElementById("telefone").value = cliente.telefone || "";
    document.getElementById("cidade").value = cliente.cidade
      ? `${cliente.cidade} - ${cliente.estado}`
      : "-";
  } catch (erro) {
    console.error("Erro ao carregar cliente:", erro);
    mensagemErro.textContent = "Não foi possível carregar os dados do cliente.";
    mensagemErro.style.display = "block";
  }
}

// Envia os dados atualizados para a API
async function salvarCliente(evento) {
  evento.preventDefault();

  const id = obterIdDaUrl();
  const mensagemErro = document.getElementById("mensagem-erro");
  mensagemErro.style.display = "none";

  const dados = {
    nome: document.getElementById("nome").value,
    email: document.getElementById("email").value,
    telefone: document.getElementById("telefone").value,
  };

  try {
    const resposta = await fetch(`/api/clientes/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    });

    const resultado = await resposta.json();

    if (!resposta.ok) {
      mensagemErro.textContent =
        resultado.erro || "Erro ao salvar as alterações.";
      mensagemErro.style.display = "block";
      return;
    }

    window.location.href = "/admin/clientes";
  } catch (erro) {
    console.error("Erro ao salvar cliente:", erro);
    mensagemErro.textContent = "Erro ao salvar as alterações.";
    mensagemErro.style.display = "block";
  }
}

document.addEventListener("DOMContentLoaded", function () {
  carregarCliente();

  const form = document.getElementById("form-editar-cliente");
  if (form) form.addEventListener("submit", salvarCliente);
});
