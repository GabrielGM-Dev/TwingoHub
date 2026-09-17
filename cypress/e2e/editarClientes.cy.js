describe("CRUD de Clientes - Alterar", () => {
  it("CT11 - RF0022 - Deve permitir alterar os dados cadastrais pelo Perfil", () => {
    // O cliente é criado direto via API: o formulário de cadastro já é
    // testado em cadastroClientes.cy.js, aqui só precisamos de um
    // cliente existente para editar.
    cy.criarClienteViaApi().then((cliente) => {
      const timestamp = Date.now();

      const alterado = {
        nome: `Cliente Alterado ${timestamp}`,
        email: `alterado${timestamp}@email.com`,
        telefone: "(11) 988888888",
      };

      // ============================
      // ACESSA O PERFIL DO CLIENTE
      // (a edição de dados cadastrais é feita no Perfil, não no admin)
      // ============================

      cy.visit(`/perfil?id=${cliente.id}`);

      // Confere que o Perfil carregou os dados corretos do cliente
      cy.get("#campo-nome").should("have.value", cliente.nome);
      cy.get("#campo-email").should("have.value", cliente.email);
      cy.get("#campo-telefone").should("have.value", cliente.telefone);

      // ============================
      // ALTERA OS DADOS
      // ============================

      cy.get("#campo-nome").clear().type(alterado.nome);
      cy.get("#campo-email").clear().type(alterado.email);
      cy.get("#campo-telefone").clear().type(alterado.telefone);

      cy.intercept("PUT", "**/api/perfil/*").as("atualizarPerfil");

      cy.on("window:alert", (mensagem) => {
        expect(mensagem).to.equal("Dados atualizados com sucesso!");
      });

      cy.get(".btn-salvar-secao").click();

      cy.wait("@atualizarPerfil").its("response.statusCode").should("eq", 200);

      // ============================
      // VERIFICA A ALTERAÇÃO
      // ============================

      cy.reload();

      cy.get("#campo-nome").should("have.value", alterado.nome);
      cy.get("#campo-email").should("have.value", alterado.email);
      cy.get("#campo-telefone").should("have.value", alterado.telefone);

      // OBS: o Perfil ainda não tem um campo para EDITAR um endereço
      // já existente (só é possível adicionar um novo ou remover um
      // existente), por isso esse cenário não é coberto aqui.
    });
  });
});
