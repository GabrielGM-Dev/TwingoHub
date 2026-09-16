describe("CRUD de Clientes - Alterar", () => {
  it("CT11 - RF0022 - Deve permitir alterar os dados cadastrais", () => {
    const timestamp = Date.now();

    const cliente = {
      nome: `Cliente Original ${timestamp}`,
      cpf: `${timestamp}`.slice(-11),
      email: `original${timestamp}@email.com`,
      senha: "Teste@123",
    };

    const alterado = {
      nome: `Cliente Alterado ${timestamp}`,
      email: `alterado${timestamp}@email.com`,
      telefone: "988888888",
    };

    // ============================
    // CADASTRA CLIENTE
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
    // ACESSA A LISTAGEM
    // ============================

    cy.visit("/admin/clientes");

    cy.contains("#corpo-tabela tr", cliente.nome, {
      timeout: 10000,
    }).should("be.visible");

    // ============================
    // ABRE A EDIÇÃO
    // ============================

    cy.contains("#corpo-tabela tr", cliente.nome).within(() => {
      cy.contains("editar").click();
    });

    // ============================
    // ALTERA OS DADOS
    // ============================

    cy.get("#nome").clear().type(alterado.nome);

    cy.get("#email").clear().type(alterado.email);

    cy.get("#telefone").clear().type(alterado.telefone);

    cy.get(".btn-salvar-link").click();

    // ============================
    // VERIFICA A ALTERAÇÃO
    // ============================

    cy.url().should("include", "/admin/clientes");

    cy.contains("#corpo-tabela tr", alterado.nome, {
      timeout: 10000,
    }).should("be.visible");

    cy.contains("#corpo-tabela tr", alterado.nome)
      .should("contain", alterado.email)
      .and("contain", alterado.telefone);
  });
});
