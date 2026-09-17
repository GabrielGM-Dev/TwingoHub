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