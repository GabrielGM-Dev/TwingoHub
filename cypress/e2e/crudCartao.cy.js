describe("Cartões - CRUD", () => {

    it("CT01 - RF0027 - Deve permitir adicionar um cartão pelo Perfil", () => {
        cy.criarClienteViaApi().then((cliente) => {

            cy.visit(`/perfil?id=${cliente.id}`);

            cy.get("#lista-cartoes .item-endereco-cartao").should("have.length", 0);

            cy.get('button[onclick="abrirNovoCartao()"]').click();

            cy.get("#novo-numero-cartao").type("4111 2222 3333 4444");
            cy.get("#novo-nome-cartao").type("CLIENTE TESTE");
            cy.get("#novo-bandeira").select("Visa");

            cy.intercept("POST", "**/api/perfil/*/cartao").as("adicionarCartao");

            cy.get("#modal-cartao .btn-salvar").click();

            cy.wait("@adicionarCartao").its("response.statusCode").should("eq", 200);

            cy.get("#lista-cartoes .item-endereco-cartao").should("have.length", 1);
            cy.get("#lista-cartoes .item-apelido").should("contain", "4444");
            cy.get("#lista-cartoes .item-detalhe").should("contain", "CLIENTE TESTE");
        });
    });

    it("CT02 - RN0024 - Não deve adicionar cartão sem bandeira", () => {
        cy.criarClienteViaApi().then((cliente) => {

            cy.visit(`/perfil?id=${cliente.id}`);

            cy.get('button[onclick="abrirNovoCartao()"]').click();

            cy.get("#novo-numero-cartao").type("4111 2222 3333 4444");
            cy.get("#novo-nome-cartao").type("CLIENTE TESTE");
            cy.intercept("POST", "**/api/perfil/*/cartao").as("adicionarCartao");

            cy.get("#modal-cartao .btn-salvar").click();

            cy.wait("@adicionarCartao").then((interception) => {
                expect(interception.response.statusCode).to.equal(400);
                expect(interception.response.body.erro).to.equal("A bandeira do cartão é obrigatória");
            });
        });
    });

    it("CT03 - RN0025 - Não deve aceitar uma bandeira fora da lista permitida", () => {
    cy.criarClienteViaApi().then((cliente) => {

        cy.request({
            method: "POST",
            url: `/api/perfil/${cliente.id}/cartao`,
            failOnStatusCode: false,
            body: {
                numeroCartao: "4111 2222 3333 4444",
                nomeImpresso: "CLIENTE TESTE",
                bandeira: "BandeiraInventada",
                validadeMes: "12",
                validadeAno: "2030",
                preferencial: false
            }
        }).then((resposta) => {

            expect(resposta.status).to.equal(400);

            expect(resposta.body.erro).to.equal(
                "Bandeira não registrada no sistema"
            );

        });

    });
});

    it("CT04 - Deve exibir o cartão cadastrado com o número mascarado", () => {
        cy.criarClienteViaApi({
            cartoes: [
                {
                    numeroFinal4: "9876",
                    nomeImpresso: "MARIA OLIVEIRA",
                    bandeira: "Mastercard",
                    validadeMes: "03",
                    validadeAno: "2028",
                    preferencial: false,
                },
            ],
        }).then((cliente) => {

            cy.visit(`/perfil?id=${cliente.id}`);

            cy.get("#lista-cartoes .item-apelido").should("contain", "Mastercard");
            cy.get("#lista-cartoes .item-apelido").should("contain", "9876");
            cy.get("#lista-cartoes .item-detalhe").should("contain", "MARIA OLIVEIRA");
            cy.get("#lista-cartoes .item-detalhe").should("contain", "03/2028");
            cy.get("#lista-cartoes").should("not.contain", "9876222233334444");
        });
    });

    it("CT05 - RF0027 - Deve permitir editar um cartão sem alterar o número salvo", () => {
        cy.criarClienteViaApi({
            cartoes: [
                {
                    numeroFinal4: "1234",
                    nomeImpresso: "NOME ANTIGO",
                    bandeira: "Elo",
                    validadeMes: "01",
                    validadeAno: "2027",
                    preferencial: false,
                },
            ],
        }).then((cliente) => {

            cy.visit(`/perfil?id=${cliente.id}`);

            cy.get("#lista-cartoes .btn-editar").click();

            cy.get("#modal-cartao-titulo").should("contain", "Editar cartão de crédito");

            cy.get("#novo-numero-cartao").should("have.value", "");
            cy.get("#novo-nome-cartao").clear().type("NOME NOVO");

            cy.intercept("PUT", "**/api/perfil/*/cartao/*").as("atualizarCartao");

            cy.get("#modal-cartao .btn-salvar").click();

            cy.wait("@atualizarCartao").its("response.statusCode").should("eq", 200);

            cy.get("#lista-cartoes .item-detalhe").should("contain", "NOME NOVO");
            cy.get("#lista-cartoes .item-apelido").should("contain", "1234");
        });
    });

    it("CT06 - RF0027 - Ao marcar um cartão como preferencial, o anterior deve deixar de ser", () => {
        cy.criarClienteViaApi({
            cartoes: [
                {
                    numeroFinal4: "1111",
                    nomeImpresso: "CARTAO UM",
                    bandeira: "Visa",
                    validadeMes: "01",
                    validadeAno: "2030",
                    preferencial: true,
                },
            ],
        }).then((cliente) => {

            cy.visit(`/perfil?id=${cliente.id}`);

            cy.get("#lista-cartoes .tag-preferencial").should("have.length", 1);

            cy.get('button[onclick="abrirNovoCartao()"]').click();

            cy.get("#novo-numero-cartao").type("5555 6666 7777 8888");
            cy.get("#novo-nome-cartao").type("CARTAO DOIS");
            cy.get("#novo-bandeira").select("Mastercard");
            cy.get("#novo-cartao-preferencial").check();

            cy.intercept("POST", "**/api/perfil/*/cartao").as("adicionarCartao");

            cy.get("#modal-cartao .btn-salvar").click();

            cy.wait("@adicionarCartao").its("response.statusCode").should("eq", 200);

            cy.get("#lista-cartoes .item-endereco-cartao").should("have.length", 2);
            cy.get("#lista-cartoes .tag-preferencial").should("have.length", 1);
            cy.get("#lista-cartoes .item-apelido")
                .contains("8888")
                .should("contain", "Preferencial");
        });
    });

    it("CT07 - Deve permitir excluir um cartão", () => {
        cy.criarClienteViaApi({
            cartoes: [
                {
                    numeroFinal4: "4321",
                    nomeImpresso: "CLIENTE TESTE",
                    bandeira: "Visa",
                    validadeMes: "05",
                    validadeAno: "2029",
                    preferencial: false,
                },
            ],
        }).then((cliente) => {

            cy.visit(`/perfil?id=${cliente.id}`);

            cy.get("#lista-cartoes .item-endereco-cartao").should("have.length", 1);

            cy.intercept("DELETE", `**/api/perfil/${cliente.id}/cartao/*`).as("excluirCartao");

            cy.on("window:confirm", () => true);

            cy.get("#lista-cartoes .btn-remover-item").click();

            cy.wait("@excluirCartao").its("response.statusCode").should("eq", 200);

            cy.reload();

            cy.get("#lista-cartoes .item-endereco-cartao").should("have.length", 0);
        });
    });

});