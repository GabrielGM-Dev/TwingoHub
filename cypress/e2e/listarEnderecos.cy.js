describe("Endereços - Consultar e Listar", () => {
  it("CT01 - RN0022 - Deve listar o endereço de entrega do cliente", () => {
    cy.criarClienteViaApi().then((cliente) => {
      cy.visit(`/perfil?id=${cliente.id}`);

      cy.get("#lista-enderecos .item-endereco-cartao").should("have.length", 1);

      cy.get("#lista-enderecos")
        .should("contain", cliente.entregas[0].apelido)
        .and("contain", cliente.entregas[0].logradouro)
        .and("contain", cliente.entregas[0].numero)
        .and("contain", cliente.entregas[0].bairro)
        .and("contain", cliente.entregas[0].cidade)
        .and("contain", cliente.entregas[0].estado)
        .and("contain", cliente.entregas[0].cep);
    });
  });

  it("CT02 - RN0021 - Deve listar o endereço de cobrança do cliente", () => {
    cy.criarClienteViaApi().then((cliente) => {
      cy.visit(`/perfil?id=${cliente.id}`);

      cy.get("#lista-endereco-cobranca .item-endereco-cartao").should(
        "have.length",
        1,
      );

      cy.get("#lista-endereco-cobranca")
        .should("contain", cliente.cobranca.logradouro)
        .and("contain", cliente.cobranca.numero)
        .and("contain", cliente.cobranca.bairro)
        .and("contain", cliente.cobranca.cidade)
        .and("contain", cliente.cobranca.estado)
        .and("contain", cliente.cobranca.cep);
    });
  });
});
