// Testes do chatbot (RNF0044). CT03 chama o Gemini de verdade (precisa de GEMINI_API_KEY no .env do servidor);
// os demais não dependem da IA. Usa cy.criarClienteViaApi, que já existe nos testes do projeto.
describe("Chatbot de recomendação (RNF0044)", () => {
  it("CT01 - Salva as preferências do cliente e mostra de novo ao reabrir o chat", () => {
    cy.criarClienteViaApi().then((cliente) => {
      cy.visit(`/chatbot?id=${cliente.id}`);
      cy.get("#chat-saudacao").should("contain", cliente.nome);

      cy.get("#bloco-preferencias summary").click();
      cy.get("#pref-ano").type("1997");
      cy.get("#pref-versao").type("Easy 1.2");
      cy.get("#btn-salvar-pref").click();
      cy.get("#pref-status").should("contain", "Preferências salvas");

      cy.reload();
      cy.get("#bloco-preferencias summary").click();
      cy.get("#pref-ano").should("have.value", "1997");
      cy.get("#pref-versao").should("have.value", "Easy 1.2");
    });
  });

  it("CT02 - Recusa ano de Twingo fora de 1992-2007, mensagem vazia e avaliação inválida", () => {
    cy.criarClienteViaApi().then((cliente) => {
      const opcoes = { failOnStatusCode: false };
      cy.request({ method: "PUT", url: "/api/chatbot/preferencias", body: { clienteId: cliente.id, anoTwingo: 2020 }, ...opcoes })
        .its("status").should("eq", 400);
      cy.request({ method: "POST", url: "/api/chatbot/mensagem", body: { clienteId: cliente.id, mensagem: "   " }, ...opcoes })
        .its("status").should("eq", 400);
      cy.request({ method: "POST", url: "/api/chatbot/feedback", body: { clienteId: cliente.id, mensagemId: 1, avaliacao: "talvez" }, ...opcoes })
        .its("status").should("eq", 400);
      cy.request({ url: "/api/chatbot/contexto?clienteId=99999999", ...opcoes }).its("status").should("eq", 404);
    });
  });

  it("CT03 - Responde uma pergunta (Gemini) e registra o feedback útil e depois não útil", () => {
    cy.criarClienteViaApi().then((cliente) => {
      cy.visit(`/chatbot?id=${cliente.id}`);
      cy.get("#chat-entrada").type("Quais peças você recomenda para o meu Twingo?");
      cy.get("#btn-enviar").click();

      cy.get(".msg-assistente .btn-util", { timeout: 40000 }).last().click();
      cy.get(".msg-assistente .feedback-registrado").last().should("contain", "Feedback registrado");
      cy.get(".msg-assistente .btn-util.ativo").should("have.length", 1);

      cy.get(".msg-assistente .btn-nao-util").last().click();
      cy.get(".msg-assistente .btn-nao-util.ativo").should("have.length", 1);
      cy.get(".msg-assistente .btn-util.ativo").should("not.exist");

      // a avaliação continua depois de reabrir o chat
      cy.reload();
      cy.get(".msg-assistente .btn-nao-util.ativo").should("have.length", 1);
    });
  });

  it("CT04 - Com a IA fora do ar, mostra aviso no chat e a loja continua funcionando", () => {
    cy.criarClienteViaApi().then((cliente) => {
      cy.intercept("POST", "/api/chatbot/mensagem", {
        statusCode: 503,
        body: { erro: "O assistente está indisponível no momento. Você pode continuar navegando e comprando normalmente." },
      });
      cy.visit(`/chatbot?id=${cliente.id}`);
      cy.get("#chat-entrada").type("Oi");
      cy.get("#btn-enviar").click();
      cy.get(".msg-erro").should("contain", "indisponível");
      cy.get("#btn-enviar").should("not.be.disabled");
      // o resto da loja segue funcionando: um produto do catálogo continua sendo consultado
      cy.produtosParaCompra().then(([produto]) => {
        cy.request(`/api/produtos/${produto.id}`).its("status").should("eq", 200);
      });
    });
  });
});