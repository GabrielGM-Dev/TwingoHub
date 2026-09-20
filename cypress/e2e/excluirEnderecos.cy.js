describe("Endereços - Excluir", () => {
  it("CT16 - Deve permitir excluir um endereço de entrega", () => {
    cy.criarClienteViaApi().then((cliente) => {
      cy.visit(`/perfil?id=${cliente.id}`);

      cy.get("#lista-enderecos .item-endereco-cartao").should("have.length", 1);

      cy.intercept("DELETE", `**/api/perfil/${cliente.id}/endereco/*`).as(
        "excluirEndereco",
      );

      cy.on("window:confirm", () => true);

      cy.get("#lista-enderecos .btn-remover-item").first().click();

      cy.wait("@excluirEndereco").its("response.statusCode").should("eq", 200);

      cy.reload();

      cy.get("#lista-enderecos .item-endereco-cartao").should("have.length", 0);
    });
  });
});
