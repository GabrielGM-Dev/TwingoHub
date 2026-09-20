describe("CRUD de Clientes - Inativar e Reativar", () => {
  it("CT12 - RF0023 - Deve permitir inativar um cliente", () => {
    cy.criarClienteViaApi().then((cliente) => {
  
      cy.visit("/admin/clientes");

      cy.contains("#corpo-tabela tr", cliente.nome, {
        timeout: 10000,
      }).should("be.visible");

      cy.intercept("PATCH", "**/api/clientes/*/inativar").as(
        "inativarCliente",
      );

      cy.contains("#corpo-tabela tr", cliente.nome).within(() => {
        cy.contains("inativar").click();
      });

      cy.get("#modal-confirmar").should("have.class", "aberto");
      cy.get("#modal-confirmar-botao").click();

      cy.wait("@inativarCliente").its("response.statusCode").should("eq", 200);

      cy.reload();

      cy.contains("#corpo-tabela tr", cliente.nome, {
        timeout: 10000,
      }).should("be.visible");

      cy.contains("#corpo-tabela tr", cliente.nome).should(
        "contain",
        "Inativo",
      );
    });
  });

  it("CT13 - RF0023 - Cliente inativado não deve ser excluído", () => {
    cy.criarClienteViaApi().then((cliente) => {

      cy.visit("/admin/clientes");

      cy.contains("#corpo-tabela tr", cliente.nome, {
        timeout: 10000,
      }).should("be.visible");

      cy.intercept("PATCH", "**/api/clientes/*/inativar").as(
        "inativarCliente",
      );

      cy.contains("#corpo-tabela tr", cliente.nome).within(() => {
        cy.contains("inativar").click();
      });

      cy.get("#modal-confirmar").should("have.class", "aberto");
      cy.get("#modal-confirmar-botao").click();

      cy.wait("@inativarCliente").its("response.statusCode").should("eq", 200);

      cy.reload();

      cy.get("#filtro-status").select("inativo");

      cy.contains("#corpo-tabela tr", cliente.nome, {
        timeout: 10000,
      }).should("be.visible");

      cy.contains("#corpo-tabela tr", cliente.nome)
        .should("contain", cliente.email)
        .and("contain", "Inativo");
    });
  });

  it("CT15 - RF0023 - Deve permitir reativar um cliente inativo", () => {
    cy.criarClienteViaApi().then((cliente) => {
      cy.request("PATCH", `/api/clientes/${cliente.id}/inativar`);

      cy.visit("/admin/clientes");

      cy.get("#filtro-status").select("inativo");

      cy.contains("#corpo-tabela tr", cliente.nome, {
        timeout: 10000,
      }).should("be.visible");

      cy.contains("#corpo-tabela tr", cliente.nome).should(
        "contain",
        "Inativo",
      );

      cy.intercept("PATCH", "**/api/clientes/*/reativar").as(
        "reativarCliente",
      );

      cy.contains("#corpo-tabela tr", cliente.nome).within(() => {
        cy.contains("reativar").click();
      });

      cy.get("#modal-confirmar").should("have.class", "aberto");
      cy.get("#modal-confirmar-botao").click();

      cy.wait("@reativarCliente").its("response.statusCode").should("eq", 200);

      cy.reload();

      cy.get("#filtro-status").select("ativo");

      cy.contains("#corpo-tabela tr", cliente.nome, {
        timeout: 10000,
      }).should("be.visible");

      cy.contains("#corpo-tabela tr", cliente.nome).should("contain", "Ativo");
    });
  });
});
