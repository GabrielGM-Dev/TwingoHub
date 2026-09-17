describe("CRUD de Clientes - Consultar", () => {
  it("CT10 - RF0024 - Deve consultar e listar clientes cadastrados no admin", () => {
    cy.criarClienteViaApi().then((cliente) => {
      // ============================
      // CONSULTA A LISTA (ADMIN)
      // ============================
      // A listagem de admin mostra: nome, email, telefone, cidade/estado e status.

      cy.visit("/admin/clientes");

      cy.contains("#corpo-tabela tr", cliente.nome, {
        timeout: 10000,
      }).should("be.visible");

      cy.contains("#corpo-tabela tr", cliente.nome)
        .should("contain", cliente.email)
        .and("contain", cliente.telefone)
        .and(
          "contain",
          `${cliente.entregas[0].cidade}/${cliente.entregas[0].estado}`,
        )
        .and("contain", "Ativo");
    });
  });

  it("CT14 - RF0024 - Deve exibir os dados do cliente no Perfil", () => {
    cy.criarClienteViaApi().then((cliente) => {
      // ============================
      // CONSULTA OS DADOS (PERFIL)
      // ============================
      // O Perfil mostra os dados completos do próprio cliente: código,
      // nome, gênero, nascimento, CPF, telefone, email e endereços —
      // campos diferentes dos exibidos na listagem do admin.

      cy.visit(`/perfil?id=${cliente.id}`);

      cy.get("#perfil-codigo", { timeout: 10000 }).should(
        "contain",
        cliente.codigo,
      );

      cy.get("#campo-nome").should("have.value", cliente.nome);
      cy.get("#campo-genero").should("have.value", cliente.genero);
      cy.get("#campo-nascimento").should("have.value", cliente.dataNascimento);
      cy.get("#campo-cpf").should("have.value", cliente.cpf);
      cy.get("#campo-telefone").should("have.value", cliente.telefone);
      cy.get("#campo-email").should("have.value", cliente.email);

      cy.get("#lista-enderecos").should(
        "contain",
        cliente.entregas[0].apelido,
      );
    });
  });
});
