// ***********************************************
// This example commands.js shows you how to
// create various custom commands and overwrite
// existing commands.
//
// For more comprehensive examples of custom
// commands please read more here:
// https://on.cypress.io/custom-commands
// ***********************************************
//
//
// -- This is a parent command --
// Cypress.Commands.add('login', (email, password) => { ... })
//
//
// -- This is a child command --
// Cypress.Commands.add('drag', { prevSubject: 'element'}, (subject, options) => { ... })
//
//
// -- This is a dual command --
// Cypress.Commands.add('dismiss', { prevSubject: 'optional'}, (subject, options) => { ... })
//
//
// -- This will overwrite an existing command --
// Cypress.Commands.overwrite('visit', (originalFn, url, options) => { ... })

// ===================================================================
// cy.criarClienteViaApi(overrides)
//
// Cadastra um cliente diretamente pela API (POST /api/clientes) em vez
// de preencher o formulário de cadastro na tela. O formulário em si já
// é testado a fundo em cadastroClientes.cy.js, então os testes de
// editar/listar/inativar só precisam de UM cliente válido existente —
// não precisam repetir todos os campos de cadastro.
//
// Retorna (encadeável com .then) o objeto do cliente enviado, acrescido
// de "id" e "codigo", que são obtidos consultando GET /api/clientes
// logo em seguida (o POST não devolve o id criado).
// ===================================================================
Cypress.Commands.add("criarClienteViaApi", (overrides = {}) => {
  const timestamp = Date.now() + Math.floor(Math.random() * 1000);

  const clientePadrao = {
    nome: `Cliente Teste ${timestamp}`,
    genero: "masculino",
    dataNascimento: "2000-01-01",
    cpf: `${timestamp}`.slice(-11),
    telefone: "(11) 999999999",
    email: `cliente${timestamp}@email.com`,
    senha: "Teste@123",
    confirmarSenha: "Teste@123",
    cobranca: {
      tipoResidencia: "Casa",
      tipoLogradouro: "Rua",
      logradouro: "Rua Teste",
      numero: "100",
      bairro: "Centro",
      cep: "12345678",
      cidade: "São Paulo",
      estado: "SP",
      pais: "Brasil",
      observacoes: "",
    },
    entregas: [
      {
        apelido: "Casa",
        tipoResidencia: "Casa",
        tipoLogradouro: "Rua",
        logradouro: "Rua Teste",
        numero: "100",
        bairro: "Centro",
        cep: "12345678",
        cidade: "São Paulo",
        estado: "SP",
        pais: "Brasil",
        observacoes: "",
      },
    ],
    cartoes: [],
  };

  const cliente = { ...clientePadrao, ...overrides };

  return cy.request("POST", "/api/clientes", cliente).then(() => {
    return cy.request("GET", "/api/clientes").then((resposta) => {
      const criado = resposta.body.find((item) => item.email === cliente.email);

      expect(criado, "cliente recém-criado deve aparecer em GET /api/clientes").to
        .exist;

      return { ...cliente, id: criado.id, codigo: criado.codigo };
    });
  });
});

// COLE NO FINAL de cypress/support/commands.js (junto do criarClienteViaApi).
// Usa só a API e a tela: não precisa de cy.task nem de mexer no cypress.config.js.

const arredondarCentavos = (valor) => Math.round(valor * 100) / 100;

// Abre uma página que usa o loja.js (carrinho e detalhes do produto).
// O cliente vai em vários nomes de parâmetro porque, na tela de detalhes, "id" é o id do PRODUTO.
// Depois confere se a tela está mesmo usando o cliente do teste; se não estiver, o erro diz onde olhar.
Cypress.Commands.add("visitarLoja", (caminho, clienteId, extras = {}) => {
  const parametros = new URLSearchParams(extras);
  parametros.set("clienteId", clienteId);
  parametros.set("cliente", clienteId);
  if (!parametros.has("id")) parametros.set("id", clienteId);

  cy.visit(`${caminho}?${parametros.toString()}`);

  cy.window().then((win) => {
    expect(typeof win.obterClienteId, "a página carrega o loja.js").to.eq("function");
    expect(
      String(win.obterClienteId()),
      "cliente usado pela tela (confira obterClienteId() no loja.js)",
    ).to.eq(String(clienteId));
  });
});

// Páginas que recebem o cliente em ?id= (pagamento, perfil, pedidos)
Cypress.Commands.add("visitarComId", (caminho, clienteId) => {
  cy.visit(`${caminho}?id=${clienteId}`);
});

// Dois produtos ativos com estoque confortável, do próprio catálogo. Devolve [{...produto, preco}]
Cypress.Commands.add("produtosParaCompra", () => {
  return cy.request("/api/produtos").then(({ body }) => {
    const aptos = body
      .filter((p) => p.ativo && Number(p.quantidade_estoque) >= 10)
      .map((p) => ({ ...p, preco: Number(p.valor_venda) }));

    expect(aptos.length, "o banco precisa ter 2 produtos ativos com estoque >= 10").to.be.at.least(2);

    return aptos.slice(0, 2);
  });
});

// Cliente com N cartões (0 a 2). Devolve { cliente, enderecoId, enderecos, cartoes } com os ids reais do banco
Cypress.Commands.add("prepararClienteDeCompra", ({ cartoes = 1, entregas } = {}) => {
  const modelosCartao = [
    { numeroFinal4: "4321", bandeira: "Visa" },
    { numeroFinal4: "8890", bandeira: "Mastercard" },
  ];

  const overrides = {
    cartoes: Array.from({ length: cartoes }, (_, i) => ({
      ...modelosCartao[i],
      nomeImpresso: "CLIENTE TESTE",
      validadeMes: "05",
      validadeAno: "2029",
      preferencial: i === 0,
    })),
  };
  if (entregas) overrides.entregas = entregas;

  return cy.criarClienteViaApi(overrides).then((cliente) => {
    return cy.request(`/api/perfil/${cliente.id}`).then(({ body }) => ({
      cliente,
      enderecoId: body.enderecos[0].id,
      enderecos: body.enderecos,
      cartoes: body.cartoes,
    }));
  });
});

// Cupom promocional novo, com código único (POST /api/cupons). Devolve o código.
let contadorCupons = 0;
Cypress.Commands.add("criarCupomViaApi", (valor) => {
  contadorCupons += 1;
  const codigo = `TESTE-${Date.now()}-${contadorCupons}`;

  return cy.request("POST", "/api/cupons", { codigo, valor }).then(() => codigo);
});

Cypress.Commands.add("adicionarAoCarrinhoViaApi", (clienteId, produtoId, quantidade) => {
  return cy.request("POST", `/api/carrinho/${clienteId}/itens`, { produtoId, quantidade });
});

// Esvazia o carrinho para os itens de um teste não ficarem reservando estoque nos próximos
Cypress.Commands.add("limparCarrinhoViaApi", (clienteId) => {
  cy.request(`/api/carrinho/${clienteId}`).then(({ body }) => {
    body.itens.forEach((item) => {
      cy.request("DELETE", `/api/carrinho/${clienteId}/itens/${item.produtoId}`);
    });
  });
});

// Subtotal, frete e valor da compra, pela mesma rota de frete que a tela de pagamento usa.
// itens: [{ produto, quantidade }]
Cypress.Commands.add("calcularCompraViaApi", (enderecoId, itens) => {
  const corpo = itens.map(({ produto, quantidade }) => ({
    produtoId: produto.id,
    quantidade,
    precoUnitario: produto.preco,
  }));

  return cy
    .request("POST", "/api/frete/calcular", { itens: corpo, enderecoEntregaId: enderecoId })
    .then(({ body }) => {
      const subtotal = arredondarCentavos(
        itens.reduce((soma, { produto, quantidade }) => soma + produto.preco * quantidade, 0),
      );
      const frete = Number(body.frete);

      return { subtotal, frete, valorCompra: arredondarCentavos(subtotal + frete) };
    });
});

// Caminho real do cliente: itens no carrinho -> tela do carrinho -> "Finalizar compra" -> tela de pagamento.
// Passar pelo carrinho é o que grava os itens para o checkout (o carrinho.js espelha o carrinho do banco).
Cypress.Commands.add("abrirPagamentoComItens", (clienteId, itens) => {
  itens.forEach(({ produto, quantidade }) => {
    cy.adicionarAoCarrinhoViaApi(clienteId, produto.id, quantidade);
  });

  cy.intercept("POST", "**/api/frete/calcular").as("calcularFrete");

  cy.visitarLoja("/carrinho", clienteId);
  cy.get(".item-carrinho").should("have.length", itens.length);
  cy.get("#btn-finalizar").click();

  cy.url().should("include", "/pagamento");
  cy.wait("@calcularFrete");
  cy.get("#select-endereco-entrega option").should("have.length.greaterThan", 0);
});