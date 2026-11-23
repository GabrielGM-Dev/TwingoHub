// Testes do chatbot (RNF0044) pelo botão flutuante e o overlay. O ?id= na URL escolhe o cliente nos testes.
// CT03 chama o Gemini de verdade (precisa de GEMINI_API_KEY no .env do servidor); os demais não dependem da IA.
// Usa cy.criarClienteViaApi e cy.produtosParaCompra, que já existem nos testes do projeto.
describe("Chatbot de recomendação (RNF0044)", () => {
  it("CT01 - O botão aparece na home e na vitrine e abre e fecha o overlay do chat", () => {
    cy.criarClienteViaApi().then((cliente) => {
      ["/home", "/motor"].forEach((pagina) => {
        cy.visit(`${pagina}?id=${cliente.id}`);
        cy.get("#twchat-overlay").should("not.be.visible");
        cy.get("#twchat-abrir").should("be.visible").click();
        cy.get("#twchat-overlay").should("be.visible");
        cy.get("#twchat-subtitulo").should("contain", cliente.nome);
        cy.get("#twchat-fechar").click();
        cy.get("#twchat-overlay").should("not.be.visible");
      });
    });
  });

  it("CT02 - Salva as preferências do cliente e mostra de novo ao reabrir o chat", () => {
    cy.criarClienteViaApi().then((cliente) => {
      cy.visit(`/home?id=${cliente.id}`);
      cy.get("#twchat-abrir").click();
      cy.get("#twchat-preferencias summary").click();
      cy.get("#twchat-pref-ano").type("1997");
      cy.get("#twchat-pref-versao").type("Easy 1.2");
      cy.get("#twchat-pref-salvar").click();
      cy.get("#twchat-pref-status").should("contain", "Preferências salvas");

      cy.reload();
      cy.get("#twchat-abrir").click();
      cy.get("#twchat-preferencias summary").click();
      cy.get("#twchat-pref-ano").should("have.value", "1997");
      cy.get("#twchat-pref-versao").should("have.value", "Easy 1.2");
    });
  });

  it("CT03 - Responde uma pergunta (Gemini) e registra o feedback útil e depois não útil", () => {
    cy.criarClienteViaApi().then((cliente) => {
      cy.visit(`/home?id=${cliente.id}`);
      cy.get("#twchat-abrir").click();
      cy.get("#twchat-entrada").type("Quais peças você recomenda para o meu Twingo?");
      cy.get("#twchat-enviar").click();

      cy.get(".twchat-msg-assistente .twchat-btn-util", { timeout: 40000 }).last().click();
      cy.get(".twchat-feedback-ok").last().should("contain", "Feedback registrado");
      cy.get(".twchat-btn-util.ativo").should("have.length", 1);

      cy.get(".twchat-msg-assistente .twchat-btn-nao-util").last().click();
      cy.get(".twchat-btn-nao-util.ativo").should("have.length", 1);
      cy.get(".twchat-btn-util.ativo").should("not.exist");

      // a conversa e a avaliação continuam depois de recarregar a página
      cy.reload();
      cy.get("#twchat-abrir").click();
      cy.get(".twchat-btn-nao-util.ativo").should("have.length", 1);
    });
  });

  it("CT04 - Com a IA fora do ar, mostra aviso no chat e a loja continua funcionando", () => {
    cy.criarClienteViaApi().then((cliente) => {
      cy.intercept("POST", "/api/chatbot/mensagem", {
        statusCode: 503,
        body: { erro: "O assistente está indisponível no momento. Você pode continuar navegando e comprando normalmente." },
      });
      cy.visit(`/home?id=${cliente.id}`);
      cy.get("#twchat-abrir").click();
      cy.get("#twchat-entrada").type("Oi");
      cy.get("#twchat-enviar").click();
      cy.get(".twchat-msg-erro").should("contain", "indisponível");
      cy.get("#twchat-enviar").should("not.be.disabled");
      // o resto da loja segue funcionando: um produto do catálogo continua sendo consultado
      cy.produtosParaCompra().then(([produto]) => {
        cy.request(`/api/produtos/${produto.id}`).its("status").should("eq", 200);
      });
    });
  });

  it("CT05 - A API recusa ano de Twingo fora de 1992-2007, mensagem vazia e avaliação inválida", () => {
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
  it("CT06 - O resumo do modelo treinado só responde ao administrador", () => {
    cy.request({ url: "/api/admin/chatbot/modelo", failOnStatusCode: false }).its("status").should("eq", 401);
    cy.request("/api/admin/chatbot/modelo?perfil=administrador").then((resposta) => {
      expect(resposta.status).to.eq(200);
      expect(resposta.body).to.have.property("treinado"); // true depois de rodar: node scripts/treinarModelo.js
    });
  });
});