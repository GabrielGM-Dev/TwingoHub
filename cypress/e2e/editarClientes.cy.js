describe("CRUD de Clientes - Alterar", () => {

    it("CT11 - RF0022 - Deve permitir alterar os dados cadastrais pelo Perfil", () => {
        cy.criarClienteViaApi().then((cliente) => {
            const timestamp = Date.now();

            const alterado = {
                nome: `Cliente Alterado ${timestamp}`,
                email: `alterado${timestamp}@email.com`,
                telefone: "(11) 988888888",
            };

            cy.visit(`/perfil?id=${cliente.id}`);

            cy.get("#campo-nome").should("have.value", cliente.nome);
            cy.get("#campo-email").should("have.value", cliente.email);
            cy.get("#campo-telefone").should("have.value", cliente.telefone);

            cy.get("#campo-nome").clear().type(alterado.nome);
            cy.get("#campo-email").clear().type(alterado.email);
            cy.get("#campo-telefone").clear().type(alterado.telefone);

            cy.intercept("PUT", "**/api/perfil/*").as("atualizarPerfil");

            cy.on("window:alert", (mensagem) => {
                expect(mensagem).to.equal("Dados atualizados com sucesso!");
            });

            cy.get(".btn-salvar-secao").click();

            cy.wait("@atualizarPerfil").its("response.statusCode").should("eq", 200);
            cy.reload();

            cy.get("#campo-nome").should("have.value", alterado.nome);
            cy.get("#campo-email").should("have.value", alterado.email);
            cy.get("#campo-telefone").should("have.value", alterado.telefone);
        });
    });

    it("CT12 - RF0026 - Deve permitir editar um endereço de entrega existente", () => {
        cy.criarClienteViaApi().then((cliente) => {

            cy.visit(`/perfil?id=${cliente.id}`);

            cy.get("#lista-enderecos .item-endereco-cartao").should("have.length", 1);

            cy.get("#lista-enderecos .btn-editar").first().click();

            cy.get("#modal-endereco").should("have.class", "aberto");
            cy.get("#modal-endereco-titulo").should("contain", "Editar endereço de entrega");

            cy.get("#novo-apelido").should("have.value", "Casa");
            cy.get("#novo-logradouro").should("have.value", "Rua Teste");

            const novoLogradouro = `Rua Editada ${Date.now()}`;

            cy.get("#novo-logradouro").clear().type(novoLogradouro);
            cy.get("#novo-numero").clear().type("999");

            cy.intercept("PUT", "**/api/perfil/*/endereco/*").as("atualizarEndereco");

            cy.get("#modal-endereco .btn-salvar").click();

            cy.wait("@atualizarEndereco").its("response.statusCode").should("eq", 200);

            cy.get("#lista-enderecos .item-detalhe")
                .should("contain", novoLogradouro)
                .and("contain", "999");
            cy.get("#lista-enderecos .item-endereco-cartao").should("have.length", 1);
        });
    });

    it("CT13 - RN0021 - Deve permitir editar o endereço de cobrança", () => {
        cy.criarClienteViaApi().then((cliente) => {

            cy.visit(`/perfil?id=${cliente.id}`);

            cy.get("#lista-endereco-cobranca .item-endereco-cartao").should("have.length", 1);

            cy.get("#lista-endereco-cobranca .btn-editar").click();

            cy.get("#modal-endereco-titulo").should("contain", "Editar endereço de cobrança");

            cy.get(".campo:has(#novo-apelido)").should("not.be.visible");

            const novaCidade = `Cidade Editada ${Date.now()}`;

            cy.get("#novo-cidade").clear().type(novaCidade);

            cy.intercept("PUT", "**/api/perfil/*/cobranca").as("atualizarCobranca");

            cy.get("#modal-endereco .btn-salvar").click();

            cy.wait("@atualizarCobranca").its("response.statusCode").should("eq", 200);

            cy.get("#lista-endereco-cobranca .item-detalhe").should("contain", novaCidade);

            cy.get("#lista-endereco-cobranca .item-endereco-cartao").should("have.length", 1);
        });
    });

    describe("Endereços - Alteração Isolada", () => {
        it("CT14 - RNF0034 - Alterar um endereço não deve afetar os dados pessoais do cliente", () => {
            cy.criarClienteViaApi().then((cliente) => {
            cy.visit(`/perfil?id=${cliente.id}`);

            cy.get("#lista-enderecos .btn-editar").first().click();

            const novoLogradouro = `Rua RNF0034 ${Date.now()}`;
            cy.get("#novo-logradouro").clear().type(novoLogradouro);

            cy.intercept("PUT", "**/api/perfil/*/endereco/*").as("atualizarEndereco");
            cy.get("#modal-endereco .btn-salvar").click();
            cy.wait("@atualizarEndereco");

            cy.reload();

            cy.get("#campo-nome").should("have.value", cliente.nome);
            cy.get("#campo-email").should("have.value", cliente.email);
            cy.get("#campo-cpf").should("have.value", cliente.cpf);
            cy.get("#campo-telefone").should("have.value", cliente.telefone);

            cy.get("#lista-enderecos .item-detalhe").should("contain", novoLogradouro);
            });
        });
    });

    describe("Perfil - Alterar Senha", () => {

    it("CT23 - RF0028 - Deve permitir alterar apenas a senha, sem afetar os demais dados", () => {
        cy.criarClienteViaApi().then((cliente) => {

            cy.visit(`/perfil?id=${cliente.id}`);

            cy.get(".btn-link-senha").click();
            cy.get("#modal-senha").should("have.class", "aberto");

            const novaSenha = "NovaSenha@456";

            cy.get("#senha-atual").type(cliente.senha);
            cy.get("#nova-senha").type(novaSenha);
            cy.get("#confirmar-senha").type(novaSenha);

            cy.intercept("PUT", "**/api/perfil/*/senha").as("atualizarSenha");

            cy.on("window:alert", (mensagem) => {
                expect(mensagem).to.equal("Senha atualizada com sucesso!");
            });

            cy.get("#modal-senha .btn-salvar").click();

            cy.wait("@atualizarSenha").its("response.statusCode").should("eq", 200);

            cy.get("#modal-senha").should("not.have.class", "aberto");

            cy.reload();

            cy.get("#campo-nome").should("have.value", cliente.nome);
            cy.get("#campo-email").should("have.value", cliente.email);
            cy.get("#campo-cpf").should("have.value", cliente.cpf);
            cy.get("#campo-telefone").should("have.value", cliente.telefone);
        });
    });

        it("CT15 - RF0028 - Não deve alterar a senha se a senha atual estiver incorreta", () => {
            cy.criarClienteViaApi().then((cliente) => {

                cy.visit(`/perfil?id=${cliente.id}`);

                cy.get(".btn-link-senha").click();

                cy.get("#senha-atual").type("SenhaErrada@999");
                cy.get("#nova-senha").type("NovaSenha@456");
                cy.get("#confirmar-senha").type("NovaSenha@456");

                cy.intercept("PUT", "**/api/perfil/*/senha").as("atualizarSenha");

                cy.on("window:alert", (mensagem) => {
                    expect(mensagem).to.equal("Senha atual incorreta");
                });

                cy.get("#modal-senha .btn-salvar").click();

                cy.wait("@atualizarSenha").its("response.statusCode").should("eq", 401);
            });
        });

        it("CT16 - RNF0031 - Não deve alterar para uma senha fraca", () => {
            cy.criarClienteViaApi().then((cliente) => {

                cy.visit(`/perfil?id=${cliente.id}`);

                cy.get(".btn-link-senha").click();

                cy.get("#senha-atual").type(cliente.senha);
                cy.get("#nova-senha").type("senhafraca");
                cy.get("#confirmar-senha").type("senhafraca");

                cy.intercept("PUT", "**/api/perfil/*/senha").as("atualizarSenha");

                cy.on("window:alert", (mensagem) => {
                    expect(mensagem).to.equal(
                        "A senha deve ter no mínimo 8 caracteres, com maiúsculas, minúsculas e caracteres especiais"
                    );
                });

                cy.get("#modal-senha .btn-salvar").click();

                cy.wait("@atualizarSenha").its("response.statusCode").should("eq", 400);
            });
        });

        it("CT17 - RNF0032 - Não deve alterar a senha se a confirmação não coincidir", () => {
            cy.criarClienteViaApi().then((cliente) => {

                cy.visit(`/perfil?id=${cliente.id}`);

                cy.get(".btn-link-senha").click();

                cy.get("#senha-atual").type(cliente.senha);
                cy.get("#nova-senha").type("NovaSenha@456");
                cy.get("#confirmar-senha").type("NovaSenha@789");

                cy.intercept("PUT", "**/api/perfil/*/senha").as("atualizarSenha");

                cy.on("window:alert", (mensagem) => {
                    expect(mensagem).to.equal("As senhas não coincidem");
                });

                cy.get("#modal-senha .btn-salvar").click();

                cy.wait("@atualizarSenha").its("response.statusCode").should("eq", 400);
            });
        });

    });

});