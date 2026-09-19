describe("Endereços - Excluir", () => {
  it("CT16 - Deve permitir excluir um endereço de entrega", () => {
    cy.criarClienteViaApi().then((cliente) => {
      cy.visit(`/perfil?id=${cliente.id}`);

      // Deve existir inicialmente 1 endereço de entrega
      cy.get("#lista-enderecos .item-endereco-cartao").should("have.length", 1);

      // Intercepta a requisição de exclusão
      cy.intercept("DELETE", `**/api/perfil/${cliente.id}/endereco/*`).as(
        "excluirEndereco",
      );

      // Confirma a exclusão
      cy.on("window:confirm", () => true);

      // Clica no botão de excluir
      cy.get("#lista-enderecos .btn-remover-item").first().click();

      // Verifica se a API respondeu corretamente
      cy.wait("@excluirEndereco").its("response.statusCode").should("eq", 200);

      // Recarrega a página
      cy.reload();

      // O endereço excluído não deve mais aparecer
      cy.get("#lista-enderecos .item-endereco-cartao").should("have.length", 0);
    });
  });
});
