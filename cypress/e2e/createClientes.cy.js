describe('Cadastro de Cliente', () => {

    it('deve cadastrar um cliente com sucesso', () => {

        cy.visit('http://localhost:3500/cadastro');


        // =========================
        // DADOS PESSOAIS
        // =========================

        cy.get('#nome')
            .type('Cliente Teste Cypress');

        cy.get('#genero')
            .select('masculino');

        cy.get('#nascimento')
            .type('2000-05-15');

        cy.get('#cpf')
            .type('52998224725');

        cy.get('#tipo-telefone')
            .select('celular');

        cy.get('#ddd-telefone')
            .type('11');

        cy.get('#numero-telefone')
            .type('999999999');

        cy.get('#email')
            .type('cliente.cypress@example.com');

        cy.get('#senha')
            .type('Teste@123');

        cy.get('#confirmar-senha')
            .type('Teste@123');


        // =========================
        // ENDEREÇO DE COBRANÇA
        // =========================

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

        // Brasil já vem preenchido


        // =========================
        // ENDEREÇO DE ENTREGA
        // =========================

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

        // Brasil já vem preenchido


        // =========================
        // CADASTRAR
        // =========================

        cy.intercept('POST', '**/api/clientes').as('criarCliente');

        cy.get('.btn-salvar-link').click();

        cy.wait('@criarCliente').then((interception) => {
            expect(interception.response.statusCode).to.equal(201);
            expect(interception.response.body.mensagem).to.equal('Cliente cadastrado');
        });

        cy.url().should('include', '/login');

    });

});