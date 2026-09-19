describe("Cadastro de Cliente", () => {
  beforeEach(() => {
    cy.visit("/cadastro");
  });

  it("deve cadastrar um cliente com sucesso", () => {
    cy.get("#nome").type("Cliente Teste Cypress");

    cy.get("#genero").select("masculino");

    cy.get("#nascimento").type("2000-05-15");

    cy.get("#cpf").type("52998214725");

    cy.get("#tipo-telefone").select("celular");

    cy.get("#ddd-telefone").type("11");

    cy.get("#numero-telefone").type("999999999");

    cy.get("#email").type("cliente.cypress1@example.com");

    cy.get("#senha").type("Teste@123");

    cy.get("#confirmar-senha").type("Teste@123");

    cy.get("#cob-tipo-residencia").select("casa");

    cy.get("#cob-tipo-logradouro").select("rua");

    cy.get("#cob-logradouro").type("Rua Teste Cypress");

    cy.get("#cob-numero").type("123");

    cy.get("#cob-bairro").type("Centro");

    cy.get("#cob-cep").type("08700000");

    cy.get("#cob-cidade").type("Mogi das Cruzes");

    cy.get("#cob-estado").type("SP");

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

    cy.contains("Cliente cadastrado com sucesso!").should("be.visible");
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
        "É necessário cadastrar ao menos um endereço de entrega",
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

      expect(interception.response.body.erro).to.equal("O nome é obrigatorio");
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

    cy.contains(
      "A senha deve ter 8+ caracteres, maiúsculas, minúsculas e caractere especial.",
    ).should("be.visible");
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
    cy.contains("As senhas não coincidem.").should("be.visible");
  });

  it("CT08 - RNF0033 - Deve armazenar a senha de forma criptografada", () => {
    const timestamp = Date.now();

    const cliente = {
      nome: `Cliente RNF0033 ${timestamp}`,
      cpf: `${timestamp}`.slice(-11),
      email: `rnf0033${timestamp}@email.com`,
      senha: "Teste@123",
    };

    // Dados pessoais
    cy.get("#nome").type(cliente.nome);
    cy.get("#genero").select("Masculino");
    cy.get("#nascimento").type("2000-01-01");
    cy.get("#cpf").type(cliente.cpf);

    // Telefone
    cy.get("#tipo-telefone").select("Celular");
    cy.get("#ddd-telefone").type("11");
    cy.get("#numero-telefone").type("999999999");

    // Acesso
    cy.get("#email").type(cliente.email);
    cy.get("#senha").type(cliente.senha);
    cy.get("#confirmar-senha").type(cliente.senha);

    // Endereço de cobrança
    cy.get("#cob-tipo-residencia").select("Casa");
    cy.get("#cob-tipo-logradouro").select("Rua");
    cy.get("#cob-logradouro").type("Rua Teste");
    cy.get("#cob-numero").type("100");
    cy.get("#cob-bairro").type("Centro");
    cy.get("#cob-cep").type("12345678");
    cy.get("#cob-cidade").type("São Paulo");
    cy.get("#cob-estado").type("SP");

    // Endereço de entrega
    cy.get(".ent-apelido").first().type("Casa");
    cy.get(".ent-tipo-residencia").first().select("Casa");
    cy.get(".ent-tipo-logradouro").first().select("Rua");
    cy.get(".ent-logradouro").first().type("Rua Teste");
    cy.get(".ent-numero").first().type("100");
    cy.get(".ent-bairro").first().type("Centro");
    cy.get(".ent-cep").first().type("12345678");
    cy.get(".ent-cidade").first().type("São Paulo");
    cy.get(".ent-estado").first().type("SP");

    // Salva
    cy.get(".btn-salvar-link").click();

    // Confirma que o cadastro foi realizado
    cy.contains("Cliente cadastrado com sucesso!", {
      timeout: 10000,
    }).should("be.visible");

    // Consulta o cliente criado
    cy.request("GET", "/api/clientes").then((response) => {
      const clienteCriado = response.body.find(
        (item) => item.email === cliente.email,
      );

      expect(clienteCriado).to.exist;

      // A API não deve devolver a senha em texto puro
      expect(clienteCriado.senha).to.not.exist;

      // O hash também não deve ser exposto pela API
      expect(clienteCriado.senha_hash).to.not.exist;
    });
  });

  it("CT09 - RNF0035 - Cada cliente deve receber um código único", () => {
    const timestamp = Date.now();

    const cliente1 = {
      nome: `Cliente Um ${timestamp}`,
      cpf: `${timestamp}`.slice(-11),
      email: `cliente1${timestamp}@email.com`,
      senha: "Teste@123",
    };

    const cliente2 = {
      nome: `Cliente Dois ${timestamp}`,
      cpf: `${timestamp + 1}`.slice(-11),
      email: `cliente2${timestamp}@email.com`,
      senha: "Teste@123",
    };

    // ==================================================
    // PRIMEIRO CLIENTE
    // ==================================================

    cy.get("#nome").type(cliente1.nome);
    cy.get("#genero").select("Masculino");
    cy.get("#nascimento").type("2000-01-01");
    cy.get("#cpf").type(cliente1.cpf);

    cy.get("#tipo-telefone").select("Celular");
    cy.get("#ddd-telefone").type("11");
    cy.get("#numero-telefone").type("999999999");

    cy.get("#email").type(cliente1.email);
    cy.get("#senha").type(cliente1.senha);
    cy.get("#confirmar-senha").type(cliente1.senha);

    cy.get("#cob-tipo-residencia").select("Casa");
    cy.get("#cob-tipo-logradouro").select("Rua");
    cy.get("#cob-logradouro").type("Rua Teste");
    cy.get("#cob-numero").type("100");
    cy.get("#cob-bairro").type("Centro");
    cy.get("#cob-cep").type("12345678");
    cy.get("#cob-cidade").type("São Paulo");
    cy.get("#cob-estado").type("SP");

    cy.get(".ent-apelido").first().type("Casa");
    cy.get(".ent-tipo-residencia").first().select("Casa");
    cy.get(".ent-tipo-logradouro").first().select("Rua");
    cy.get(".ent-logradouro").first().type("Rua Teste");
    cy.get(".ent-numero").first().type("100");
    cy.get(".ent-bairro").first().type("Centro");
    cy.get(".ent-cep").first().type("12345678");
    cy.get(".ent-cidade").first().type("São Paulo");
    cy.get(".ent-estado").first().type("SP");

    cy.get(".btn-salvar-link").click();

    cy.contains("Cliente cadastrado com sucesso!", {
      timeout: 10000,
    }).should("be.visible");

    // ==================================================
    // SEGUNDO CLIENTE
    // ==================================================

    cy.visit("/cadastro");

    cy.get("#nome").type(cliente2.nome);
    cy.get("#genero").select("Masculino");
    cy.get("#nascimento").type("2000-01-01");
    cy.get("#cpf").type(cliente2.cpf);

    cy.get("#tipo-telefone").select("Celular");
    cy.get("#ddd-telefone").type("11");
    cy.get("#numero-telefone").type("988888888");

    cy.get("#email").type(cliente2.email);
    cy.get("#senha").type(cliente2.senha);
    cy.get("#confirmar-senha").type(cliente2.senha);

    cy.get("#cob-tipo-residencia").select("Casa");
    cy.get("#cob-tipo-logradouro").select("Rua");
    cy.get("#cob-logradouro").type("Rua Teste");
    cy.get("#cob-numero").type("200");
    cy.get("#cob-bairro").type("Centro");
    cy.get("#cob-cep").type("12345678");
    cy.get("#cob-cidade").type("São Paulo");
    cy.get("#cob-estado").type("SP");

    cy.get(".ent-apelido").first().type("Casa");
    cy.get(".ent-tipo-residencia").first().select("Casa");
    cy.get(".ent-tipo-logradouro").first().select("Rua");
    cy.get(".ent-logradouro").first().type("Rua Teste");
    cy.get(".ent-numero").first().type("200");
    cy.get(".ent-bairro").first().type("Centro");
    cy.get(".ent-cep").first().type("12345678");
    cy.get(".ent-cidade").first().type("São Paulo");
    cy.get(".ent-estado").first().type("SP");

    cy.get(".btn-salvar-link").click();

    cy.contains("Cliente cadastrado com sucesso!", {
      timeout: 10000,
    }).should("be.visible");

    // ==================================================
    // VERIFICA OS CÓDIGOS
    // ==================================================

    cy.request("GET", "/api/clientes").then((response) => {
      const clienteCadastrado1 = response.body.find(
        (item) => item.email === cliente1.email,
      );

      const clienteCadastrado2 = response.body.find(
        (item) => item.email === cliente2.email,
      );

      expect(clienteCadastrado1).to.exist;
      expect(clienteCadastrado2).to.exist;

      // Cada cliente deve possuir um código
      expect(clienteCadastrado1.codigo).to.exist;
      expect(clienteCadastrado2.codigo).to.exist;

      // Os códigos devem ser diferentes
      expect(clienteCadastrado1.codigo).to.not.equal(clienteCadastrado2.codigo);
    });
  });

  describe("Cadastro de Cliente - Unicidade", () => {

  it("CT10 - Não deve cadastrar dois clientes com o mesmo CPF", () => {
    cy.criarClienteViaApi().then((clienteExistente) => {

      cy.visit("/cadastro");

      cy.get("#nome").type("Cliente CPF Duplicado");
      cy.get("#genero").select("masculino");
      cy.get("#nascimento").type("2000-05-15");
      cy.get("#cpf").type(clienteExistente.cpf); // mesmo CPF já cadastrado
      cy.get("#tipo-telefone").select("celular");
      cy.get("#ddd-telefone").type("11");
      cy.get("#numero-telefone").type("911111111");
      cy.get("#email").type(`cpfduplicado${Date.now()}@example.com`);
      cy.get("#senha").type("Teste@123");
      cy.get("#confirmar-senha").type("Teste@123");

      cy.get("#cob-tipo-residencia").select("casa");
      cy.get("#cob-tipo-logradouro").select("rua");
      cy.get("#cob-logradouro").type("Rua Teste");
      cy.get("#cob-numero").type("123");
      cy.get("#cob-bairro").type("Centro");
      cy.get("#cob-cep").type("08700000");
      cy.get("#cob-cidade").type("Mogi das Cruzes");
      cy.get("#cob-estado").type("SP");

      cy.get(".ent-apelido").type("Casa");
      cy.get(".ent-tipo-residencia").select("casa");
      cy.get(".ent-tipo-logradouro").select("rua");
      cy.get(".ent-logradouro").type("Rua Entrega");
      cy.get(".ent-numero").type("456");
      cy.get(".ent-bairro").type("Centro");
      cy.get(".ent-cep").type("08700000");
      cy.get(".ent-cidade").type("Mogi das Cruzes");
      cy.get(".ent-estado").type("SP");

      cy.intercept("POST", "**/api/clientes").as("criarCliente");

      cy.get(".btn-salvar-link").click();

      cy.wait("@criarCliente").then((interception) => {
        expect(interception.response.statusCode).to.equal(409);
        expect(interception.response.body.erro).to.equal("Este CPF já está cadastrado");
      });
    });
  });

    it("CT11 - Não deve cadastrar dois clientes com o mesmo email", () => {
      cy.criarClienteViaApi().then((clienteExistente) => {

        cy.visit("/cadastro");

        const cpfNovo = `${Date.now()}`.slice(-11);

        cy.get("#nome").type("Cliente Email Duplicado");
        cy.get("#genero").select("masculino");
        cy.get("#nascimento").type("2000-05-15");
        cy.get("#cpf").type(cpfNovo);
        cy.get("#tipo-telefone").select("celular");
        cy.get("#ddd-telefone").type("11");
        cy.get("#numero-telefone").type("922222222");
        cy.get("#email").type(clienteExistente.email); // mesmo email já cadastrado
        cy.get("#senha").type("Teste@123");
        cy.get("#confirmar-senha").type("Teste@123");

        cy.get("#cob-tipo-residencia").select("casa");
        cy.get("#cob-tipo-logradouro").select("rua");
        cy.get("#cob-logradouro").type("Rua Teste");
        cy.get("#cob-numero").type("123");
        cy.get("#cob-bairro").type("Centro");
        cy.get("#cob-cep").type("08700000");
        cy.get("#cob-cidade").type("Mogi das Cruzes");
        cy.get("#cob-estado").type("SP");

        cy.get(".ent-apelido").type("Casa");
        cy.get(".ent-tipo-residencia").select("casa");
        cy.get(".ent-tipo-logradouro").select("rua");
        cy.get(".ent-logradouro").type("Rua Entrega");
        cy.get(".ent-numero").type("456");
        cy.get(".ent-bairro").type("Centro");
        cy.get(".ent-cep").type("08700000");
        cy.get(".ent-cidade").type("Mogi das Cruzes");
        cy.get(".ent-estado").type("SP");

        cy.intercept("POST", "**/api/clientes").as("criarCliente");

        cy.get(".btn-salvar-link").click();

        cy.wait("@criarCliente").then((interception) => {
          expect(interception.response.statusCode).to.equal(409);
          expect(interception.response.body.erro).to.equal("Este email já está cadastrado");
        });
      });
    });

  });
});
