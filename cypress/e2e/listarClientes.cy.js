describe("CRUD de Clientes - Consultar", () => {
  it("CT10 - RF0024 - Deve consultar e listar clientes cadastrados", () => {
    const timestamp = Date.now();

    const cliente = {
      nome: `Cliente Consulta ${timestamp}`,
      cpf: `${timestamp}`.slice(-11),
      email: `consulta${timestamp}@email.com`,
      senha: "Teste@123",
    };

    // ============================
    // CADASTRA CLIENTE PARA TESTE
    // ============================

    cy.visit("/cadastro");

    cy.get("#nome").type(cliente.nome);
    cy.get("#genero").select("Masculino");
    cy.get("#nascimento").type("2000-01-01");
    cy.get("#cpf").type(cliente.cpf);

    cy.get("#tipo-telefone").select("Celular");
    cy.get("#ddd-telefone").type("11");
    cy.get("#numero-telefone").type("999999999");

    cy.get("#email").type(cliente.email);
    cy.get("#senha").type(cliente.senha);
    cy.get("#confirmar-senha").type(cliente.senha);

    cy.get("#cob-tipo-residencia").select("Casa");
    cy.get("#cob-tipo-logradouro").select("Rua");
    cy.get("#cob-logradouro").type("Rua Teste");
    cy.get("#cob-numero").type("100");
    cy.get("#cob-bairro").type("Centro");
    cy.get("#cob-cep").type("12345678");
    cy.get("#cob-cidade").type("São Paulo");
    cy.get("#cob-estado").type("SP");

    cy.get(".ent-apelido").first().type("Casa");
    cy.get(".ent-tipo-residencia").first().select("Casa");
    cy.get(".ent-tipo-logradouro").first().select("Rua");
    cy.get(".ent-logradouro").first().type("Rua Teste");
    cy.get(".ent-numero").first().type("100");
    cy.get(".ent-bairro").first().type("Centro");
    cy.get(".ent-cep").first().type("12345678");
    cy.get(".ent-cidade").first().type("São Paulo");
    cy.get(".ent-estado").first().type("SP");

    cy.get(".btn-salvar-link").click();

    cy.contains("Cliente cadastrado com sucesso!", {
      timeout: 10000,
    }).should("be.visible");

    // ============================
    // CONSULTA A LISTA
    // ============================

    cy.visit("/admin/clientes");

    cy.contains("#corpo-tabela tr", cliente.nome, {
      timeout: 10000,
    }).should("be.visible");

    // ============================
    // VERIFICA OS DADOS
    // ============================

    cy.contains("#corpo-tabela tr", cliente.nome).should(
      "contain",
      cliente.email,
    );
  });
});
