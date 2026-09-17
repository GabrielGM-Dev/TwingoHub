describe("CRUD de Clientes - Inativar e Reativar", () => {
  it("CT12 - RF0023 - Deve permitir inativar um cliente", () => {
    cy.criarClienteViaApi().then((cliente) => {
      // ============================
      // ACESSA A LISTAGEM
      // ============================

      cy.visit("/admin/clientes");

      cy.contains("#corpo-tabela tr", cliente.nome, {
        timeout: 10000,
      }).should("be.visible");

      // ============================
      // PREPARA A INATIVAÇÃO
      // ============================

      cy.intercept("PATCH", "**/api/clientes/*/inativar").as(
        "inativarCliente",
      );

      cy.contains("#corpo-tabela tr", cliente.nome).within(() => {
        cy.contains("inativar").click();
      });

      // Confirma no modal da própria aplicação (não é mais um confirm() nativo)
      cy.get("#modal-confirmar").should("have.class", "aberto");
      cy.get("#modal-confirmar-botao").click();

      // Aguarda a requisição
      cy.wait("@inativarCliente").its("response.statusCode").should("eq", 200);

      // ============================
      // VERIFICA O STATUS
      // ============================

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
      // ============================
      // ACESSA A LISTAGEM
      // ============================

      cy.visit("/admin/clientes");

      cy.contains("#corpo-tabela tr", cliente.nome, {
        timeout: 10000,
      }).should("be.visible");

      // ============================
      // INATIVA
      // ============================

      cy.intercept("PATCH", "**/api/clientes/*/inativar").as(
        "inativarCliente",
      );

      cy.contains("#corpo-tabela tr", cliente.nome).within(() => {
        cy.contains("inativar").click();
      });

      cy.get("#modal-confirmar").should("have.class", "aberto");
      cy.get("#modal-confirmar-botao").click();

      cy.wait("@inativarCliente").its("response.statusCode").should("eq", 200);

      // ============================
      // PROCURA ENTRE OS INATIVOS
      // ============================

      cy.reload();

      cy.get("#filtro-status").select("inativo");

      // ============================
      // VERIFICA SE O CLIENTE AINDA EXISTE
      // ============================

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
      // Inativa via API para focar o teste na ação de reativar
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

      // ============================
      // PREPARA A REATIVAÇÃO
      // ============================

      cy.intercept("PATCH", "**/api/clientes/*/reativar").as(
        "reativarCliente",
      );

      cy.contains("#corpo-tabela tr", cliente.nome).within(() => {
        cy.contains("reativar").click();
      });

      cy.get("#modal-confirmar").should("have.class", "aberto");
      cy.get("#modal-confirmar-botao").click();

      cy.wait("@reativarCliente").its("response.statusCode").should("eq", 200);

      // ============================
      // VERIFICA O STATUS
      // ============================

      cy.reload();

      cy.get("#filtro-status").select("ativo");

      cy.contains("#corpo-tabela tr", cliente.nome, {
        timeout: 10000,
      }).should("be.visible");

      cy.contains("#corpo-tabela tr", cliente.nome).should("contain", "Ativo");
    });
  });
});
