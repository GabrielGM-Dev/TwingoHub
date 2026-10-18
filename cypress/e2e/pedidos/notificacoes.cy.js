// Tela de notificações do cliente (RN0046), ACONTECENDO NA TELA.
// O CT02 termina devolvendo os itens ao estoque. Rode com VALIDACAO_PAGAMENTO_MS=-1 no .env.

describe("Notificações do Cliente", () => {
  it("CT01 - Cliente sem notificações vê a tela vazia, com uma mensagem clara", () => {
    cy.criarClienteViaApi().then((cliente) => {
      cy.visitarComId("/notificacoes", cliente.id);

      cy.get("#sem-notificacoes").should("be.visible").and("contain", "não tem notificações");
      cy.get(".notificacao-item").should("not.exist");
      cy.pausa();
    });
  });

  it("CT02 - RN0046 - Cada troca autorizada gera uma notificação, e a mais recente aparece primeiro", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.estoqueDoProduto(p1.id).then((estoqueInicial) => {
        // 2 unidades do mesmo item, trocadas em duas solicitações separadas (uma por unidade)
        cy.criarPedidoParaTeste({ itens: [{ produto: p1, quantidade: 2 }] }).then(({ cliente, pedidoId, itensPedido }) => {
          cy.levarPedidoAteEntregue(pedidoId);

          const corpo = { clienteId: cliente.id, itens: [itensPedido[0].id], motivo: "Produto com defeito" };

          cy.request("POST", `/api/pedidos/${pedidoId}/trocas`, corpo).then(({ body: primeira }) => {
            cy.request("POST", `/api/pedidos/${pedidoId}/trocas`, corpo).then(({ body: segunda }) => {
              const trocaA = primeira.trocaIds[0];
              const trocaB = segunda.trocaIds[0];

              // Antes de qualquer autorização, a tela está vazia
              cy.visitarComId("/notificacoes", cliente.id);
              cy.get("#sem-notificacoes").should("be.visible");
              cy.pausa();

              // O admin autoriza as duas, uma depois da outra
              cy.request("PATCH", `/api/admin/trocas/${trocaA}/autorizar`).its("status").should("eq", 200);
              cy.request("PATCH", `/api/admin/trocas/${trocaB}/autorizar`).its("status").should("eq", 200);

              // O cliente vê as duas notificações, a mais recente (troca B) primeiro
              cy.visitarComId("/notificacoes", cliente.id);
              cy.get("#total-notificacoes").should("contain", "2 notificações");
              cy.get(".notificacao-item").should("have.length", 2);
              cy.get(".notificacao-item").first().should("contain", `#${trocaB}`).and("contain", "foi autorizada");
              cy.get(".notificacao-item").last().should("contain", `#${trocaA}`).and("contain", "foi autorizada");
              cy.pausa();

              // Limpeza: confirma o recebimento das duas devolvendo ao estoque
              [trocaA, trocaB].forEach((trocaId) => {
                cy.request("PATCH", `/api/admin/trocas/${trocaId}/confirmar-recebimento`, { retornaEstoque: true }).its("status").should("eq", 200);
              });

              cy.estoqueDoProduto(p1.id).should("eq", estoqueInicial);
            });
          });
        });
      });
    });
  });
});