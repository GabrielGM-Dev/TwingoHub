describe('Cadastro de Cliente', () => {
    beforeEach(() => {
        cy.visit("http://localhost:3500/cadastro");
    })

    it('deve cadastrar um cliente com sucesso', () => {

        cy.get('#nome')
            .type('Cliente Teste Cypress');

        cy.get('#genero')
            .select('masculino');

        cy.get('#nascimento')
            .type('2000-05-15');

        cy.get('#cpf')
            .type('52998214725');

        cy.get('#tipo-telefone')
            .select('celular');

        cy.get('#ddd-telefone')
            .type('11');

        cy.get('#numero-telefone')
            .type('999999999');

        cy.get('#email')
            .type('cliente.cypress1@example.com');

        cy.get('#senha')
            .type('Teste@123');

        cy.get('#confirmar-senha')
            .type('Teste@123');

        cy.get('#cob-tipo-residencia')
            .select('casa');

        cy.get('#cob-tipo-logradouro')
            .select('rua');

        cy.get('#cob-logradouro')
            .type('Rua Teste Cypress');

        cy.get('#cob-numero')
            .type('123');

        cy.get('#cob-bairro')
            .type('Centro');

        cy.get('#cob-cep')
            .type('08700000');

        cy.get('#cob-cidade')
            .type('Mogi das Cruzes');

        cy.get('#cob-estado')
            .type('SP');

        cy.get('.ent-apelido')
            .type('Casa');

        cy.get('.ent-tipo-residencia')
            .select('casa');

        cy.get('.ent-tipo-logradouro')
            .select('rua');

        cy.get('.ent-logradouro')
            .type('Rua Entrega Cypress');

        cy.get('.ent-numero')
            .type('456');

        cy.get('.ent-bairro')
            .type('Centro');

        cy.get('.ent-cep')
            .type('08700000');

        cy.get('.ent-cidade')
            .type('Mogi das Cruzes');

        cy.get('.ent-estado')
            .type('SP');

        cy.get('.btn-salvar-link').click();

        cy.contains('Cliente cadastrado com sucesso!').should("be.visible")
    });

    it("CT02 - RN0021 - Não deve cadastrar cliente sem endereço de cobrança", () => {

        cy.get("#nome").type("Cliente Teste Sem Cobranca");
        cy.get("#genero").select("masculino");
        cy.get("#nascimento").type("2000-05-15");
        cy.get("#cpf").type("98765432100");
        cy.get("#tipo-telefone").select("celular");
        cy.get("#ddd-telefone").type("11");
        cy.get("#numero-telefone").type("988888888");
        cy.get("#email").type("cliente.semcobranca@example.com");
        cy.get("#senha").type("Teste@123");
        cy.get("#confirmar-senha").type("Teste@123");

        // ENDEREÇO DE COBRANÇA
        // Não preencher

        cy.get(".ent-apelido").type("Casa");
        cy.get(".ent-tipo-residencia").select("casa");
        cy.get(".ent-tipo-logradouro").select("rua");
        cy.get(".ent-logradouro").type("Rua Entrega Cypress");
        cy.get(".ent-numero").type("456");
        cy.get(".ent-bairro").type("Centro");
        cy.get(".ent-cep").type("08700000");
        cy.get(".ent-cidade").type("Mogi das Cruzes");
        cy.get(".ent-estado").type("SP");

        cy.intercept("POST", "**/api/clientes").as("criarCliente");

        cy.get(".btn-salvar-link").click();

        cy.wait("@criarCliente").then((interception) => {
            expect(interception.response.statusCode).to.equal(400);
        });

    });

    it("CT03 - RN0022 - Não deve cadastrar cliente sem endereço de entrega", () => {

        // DADOS PESSOAIS
        cy.get("#nome").type("Cliente Teste Sem Entrega");
        cy.get("#genero").select("masculino");
        cy.get("#nascimento").type("2000-05-15");
        cy.get("#cpf").type("11122233344");
        cy.get("#tipo-telefone").select("celular");
        cy.get("#ddd-telefone").type("11");
        cy.get("#numero-telefone").type("977777777");
        cy.get("#email").type("cliente.sementrega@example.com");
        cy.get("#senha").type("Teste@123");
        cy.get("#confirmar-senha").type("Teste@123");

        // ENDEREÇO DE COBRANÇA
        cy.get("#cob-tipo-residencia").select("casa");
        cy.get("#cob-tipo-logradouro").select("rua");
        cy.get("#cob-logradouro").type("Rua Cobranca Cypress");
        cy.get("#cob-numero").type("123");
        cy.get("#cob-bairro").type("Centro");
        cy.get("#cob-cep").type("08700000");
        cy.get("#cob-cidade").type("Mogi das Cruzes");
        cy.get("#cob-estado").type("SP");

        // ENDEREÇO DE ENTREGA
        // Não preencher

        cy.intercept("POST", "**/api/clientes").as("criarCliente");

        cy.get(".btn-salvar-link").click();

        cy.wait("@criarCliente").then((interception) => {

            expect(interception.response.statusCode).to.equal(400);

            expect(interception.response.body.erro).to.equal(
                "É necessário cadastrar ao menos um endereço de entrega"
            );

        });

    });

    it("CT04 - RN0023 - Não deve cadastrar endereço com campo obrigatório ausente", () => {

        // DADOS PESSOAIS
        cy.get("#nome").type("Cliente Teste Endereco Incompleto");
        cy.get("#genero").select("masculino");
        cy.get("#nascimento").type("2000-05-15");
        cy.get("#cpf").type("22233344455");
        cy.get("#tipo-telefone").select("celular");
        cy.get("#ddd-telefone").type("11");
        cy.get("#numero-telefone").type("966666666");
        cy.get("#email").type("cliente.endereco@example.com");
        cy.get("#senha").type("Teste@123");
        cy.get("#confirmar-senha").type("Teste@123");

        // ENDEREÇO DE COBRANÇA
        cy.get("#cob-tipo-residencia").select("casa");
        cy.get("#cob-tipo-logradouro").select("rua");
        cy.get("#cob-logradouro").type("Rua Teste Cypress");

        // Número obrigatório NÃO preenchido

        cy.get("#cob-bairro").type("Centro");
        cy.get("#cob-cep").type("08700000");
        cy.get("#cob-cidade").type("Mogi das Cruzes");
        cy.get("#cob-estado").type("SP");

        // ENDEREÇO DE ENTREGA
        cy.get(".ent-apelido").type("Casa");
        cy.get(".ent-tipo-residencia").select("casa");
        cy.get(".ent-tipo-logradouro").select("rua");
        cy.get(".ent-logradouro").type("Rua Entrega Cypress");
        cy.get(".ent-numero").type("456");
        cy.get(".ent-bairro").type("Centro");
        cy.get(".ent-cep").type("08700000");
        cy.get(".ent-cidade").type("Mogi das Cruzes");
        cy.get(".ent-estado").type("SP");

        cy.intercept("POST", "**/api/clientes").as("criarCliente");

        cy.get(".btn-salvar-link").click();

        cy.wait("@criarCliente").then((interception) => {

            expect(interception.response.statusCode).to.equal(400);

        });

    });

    it("CT05 - RN0026 - Não deve cadastrar cliente sem nome", () => {

        // DADOS PESSOAIS
        // Nome NÃO preenchido

        cy.get("#genero").select("masculino");
        cy.get("#nascimento").type("2000-05-15");
        cy.get("#cpf").type("33344455566");
        cy.get("#tipo-telefone").select("celular");
        cy.get("#ddd-telefone").type("11");
        cy.get("#numero-telefone").type("955555555");
        cy.get("#email").type("cliente.semnome@example.com");
        cy.get("#senha").type("Teste@123");
        cy.get("#confirmar-senha").type("Teste@123");

        // ENDEREÇO DE COBRANÇA
        cy.get("#cob-tipo-residencia").select("casa");
        cy.get("#cob-tipo-logradouro").select("rua");
        cy.get("#cob-logradouro").type("Rua Cobranca Cypress");
        cy.get("#cob-numero").type("123");
        cy.get("#cob-bairro").type("Centro");
        cy.get("#cob-cep").type("08700000");
        cy.get("#cob-cidade").type("Mogi das Cruzes");
        cy.get("#cob-estado").type("SP");

        // ENDEREÇO DE ENTREGA
        cy.get(".ent-apelido").type("Casa");
        cy.get(".ent-tipo-residencia").select("casa");
        cy.get(".ent-tipo-logradouro").select("rua");
        cy.get(".ent-logradouro").type("Rua Entrega Cypress");
        cy.get(".ent-numero").type("456");
        cy.get(".ent-bairro").type("Centro");
        cy.get(".ent-cep").type("08700000");
        cy.get(".ent-cidade").type("Mogi das Cruzes");
        cy.get(".ent-estado").type("SP");

        cy.intercept("POST", "**/api/clientes").as("criarCliente");

        cy.get(".btn-salvar-link").click();

        cy.wait("@criarCliente").then((interception) => {

            expect(interception.response.statusCode).to.equal(400);

            expect(interception.response.body.erro).to.equal(
                "O nome é obrigatorio"
            );

        });

    });

    it("CT06 - RNF0031 - Não deve cadastrar com senha fraca", () => {

        // DADOS PESSOAIS
        cy.get("#nome").type("Cliente Teste Senha Fraca");
        cy.get("#genero").select("masculino");
        cy.get("#nascimento").type("2000-05-15");
        cy.get("#cpf").type("44455566677");
        cy.get("#tipo-telefone").select("celular");
        cy.get("#ddd-telefone").type("11");
        cy.get("#numero-telefone").type("944444444");
        cy.get("#email").type("cliente.senhafraca@example.com");

        // SENHA FRACA
        cy.get("#senha").type("teste123");
        cy.get("#confirmar-senha").type("teste123");

        // ENDEREÇO DE COBRANÇA
        cy.get("#cob-tipo-residencia").select("casa");
        cy.get("#cob-tipo-logradouro").select("rua");
        cy.get("#cob-logradouro").type("Rua Cobranca Cypress");
        cy.get("#cob-numero").type("123");
        cy.get("#cob-bairro").type("Centro");
        cy.get("#cob-cep").type("08700000");
        cy.get("#cob-cidade").type("Mogi das Cruzes");
        cy.get("#cob-estado").type("SP");

        // ENDEREÇO DE ENTREGA
        cy.get(".ent-apelido").type("Casa");
        cy.get(".ent-tipo-residencia").select("casa");
        cy.get(".ent-tipo-logradouro").select("rua");
        cy.get(".ent-logradouro").type("Rua Entrega Cypress");
        cy.get(".ent-numero").type("456");
        cy.get(".ent-bairro").type("Centro");
        cy.get(".ent-cep").type("08700000");
        cy.get(".ent-cidade").type("Mogi das Cruzes");
        cy.get(".ent-estado").type("SP");

        cy.get(".btn-salvar-link").click();

        cy.contains('A senha deve ter 8+ caracteres, maiúsculas, minúsculas e caractere especial.').should("be.visible");

    });

    it("CT07 - RNF0032 - Não deve cadastrar com senhas diferentes", () => {

        // DADOS PESSOAIS
        cy.get("#nome").type("Cliente Teste Confirmacao");
        cy.get("#genero").select("masculino");
        cy.get("#nascimento").type("2000-05-15");
        cy.get("#cpf").type("55566677788");
        cy.get("#tipo-telefone").select("celular");
        cy.get("#ddd-telefone").type("11");
        cy.get("#numero-telefone").type("933333333");
        cy.get("#email").type("cliente.confirmacao@example.com");

        // SENHAS DIFERENTES
        cy.get("#senha").type("Teste@123");
        cy.get("#confirmar-senha").type("Teste@456");

        // ENDEREÇO DE COBRANÇA
        cy.get("#cob-tipo-residencia").select("casa");
        cy.get("#cob-tipo-logradouro").select("rua");
        cy.get("#cob-logradouro").type("Rua Cobranca Cypress");
        cy.get("#cob-numero").type("123");
        cy.get("#cob-bairro").type("Centro");
        cy.get("#cob-cep").type("08700000");
        cy.get("#cob-cidade").type("Mogi das Cruzes");
        cy.get("#cob-estado").type("SP");

        // ENDEREÇO DE ENTREGA
        cy.get(".ent-apelido").type("Casa");
        cy.get(".ent-tipo-residencia").select("casa");
        cy.get(".ent-tipo-logradouro").select("rua");
        cy.get(".ent-logradouro").type("Rua Entrega Cypress");
        cy.get(".ent-numero").type("456");
        cy.get(".ent-bairro").type("Centro");
        cy.get(".ent-cep").type("08700000");
        cy.get(".ent-cidade").type("Mogi das Cruzes");
        cy.get(".ent-estado").type("SP");

        cy.get(".btn-salvar-link").click();
        cy.contains('As senhas não coincidem.').should("be.visible");

    });

});