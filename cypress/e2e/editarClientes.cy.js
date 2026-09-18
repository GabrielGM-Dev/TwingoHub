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
        });
    });

    it("CT12 - RF0026 - Deve permitir editar um endereço de entrega existente", () => {
        cy.criarClienteViaApi().then((cliente) => {

            cy.visit(`/perfil?id=${cliente.id}`);

            // O cliente já nasce com 1 endereço de entrega (cadastrado via criarClienteViaApi)
            cy.get("#lista-enderecos .item-endereco-cartao").should("have.length", 1);

            // ============================
            // ABRE A EDIÇÃO PELO ÍCONE DE LÁPIS
            // ============================

            cy.get("#lista-enderecos .btn-editar").first().click();

            cy.get("#modal-endereco").should("have.class", "aberto");
            cy.get("#modal-endereco-titulo").should("contain", "Editar endereço de entrega");

            // Confere que o modal veio preenchido com os dados já existentes
            cy.get("#novo-apelido").should("have.value", "Casa");
            cy.get("#novo-logradouro").should("have.value", "Rua Teste");

            // ============================
            // ALTERA E SALVA
            // ============================

            const novoLogradouro = `Rua Editada ${Date.now()}`;

            cy.get("#novo-logradouro").clear().type(novoLogradouro);
            cy.get("#novo-numero").clear().type("999");

            cy.intercept("PUT", "**/api/perfil/*/endereco/*").as("atualizarEndereco");

            cy.get("#modal-endereco .btn-salvar").click();

            cy.wait("@atualizarEndereco").its("response.statusCode").should("eq", 200);

            // ============================
            // VERIFICA A ALTERAÇÃO NA LISTA
            // ============================

            cy.get("#lista-enderecos .item-detalhe")
                .should("contain", novoLogradouro)
                .and("contain", "999");

            // Continua existindo só 1 endereço (foi uma edição, não uma criação)
            cy.get("#lista-enderecos .item-endereco-cartao").should("have.length", 1);
        });
    });

    it("CT13 - RN0021 - Deve permitir editar o endereço de cobrança", () => {
        cy.criarClienteViaApi().then((cliente) => {

            cy.visit(`/perfil?id=${cliente.id}`);

            cy.get("#lista-endereco-cobranca .item-endereco-cartao").should("have.length", 1);

            // ============================
            // ABRE A EDIÇÃO
            // ============================

            cy.get("#lista-endereco-cobranca .btn-editar").click();

            cy.get("#modal-endereco-titulo").should("contain", "Editar endereço de cobrança");

            // O campo de apelido não se aplica a endereço de cobrança, deve ficar escondido
            cy.get(".campo:has(#novo-apelido)").should("not.be.visible");

            // ============================
            // ALTERA E SALVA
            // ============================

            const novaCidade = `Cidade Editada ${Date.now()}`;

            cy.get("#novo-cidade").clear().type(novaCidade);

            cy.intercept("PUT", "**/api/perfil/*/cobranca").as("atualizarCobranca");

            cy.get("#modal-endereco .btn-salvar").click();

            cy.wait("@atualizarCobranca").its("response.statusCode").should("eq", 200);

            // ============================
            // VERIFICA A ALTERAÇÃO
            // ============================

            cy.get("#lista-endereco-cobranca .item-detalhe").should("contain", novaCidade);

            // Continua existindo só 1 endereço de cobrança (RN0021 - exatamente um)
            cy.get("#lista-endereco-cobranca .item-endereco-cartao").should("have.length", 1);
        });
    });

});