// JORNADA COMPLETA, ponta a ponta, sempre mostrando a tela. Este é o teste para a apresentação:
//   admin aprova, despacha e entrega o pedido (RN0038, RF0039, RF0040)
//   -> cliente solicita a troca (RF0041, RN0041, RN0043)
//   -> admin autoriza (RF0042, RN0046) e confirma o recebimento (RF0044, RN0042, RF0045, RF0054)
//   -> cliente vê o aviso, o status Trocado e o cupom de troca no perfil.
// No fim, o estoque volta ao que era. Rode com VALIDACAO_PAGAMENTO_MS=-1 no .env.

function esperarErro(resposta, status, trecho) {
  expect(resposta.status).to.eq(status);
  expect(resposta.body.erro).to.include(trecho);
}

describe("Jornada Completa da Troca", () => {
  it("CT01 - Do pedido aprovado ao cupom de troca: admin e cliente, tudo pela interface", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.estoqueDoProduto(p1.id).then((estoqueInicial) => {
        cy.criarPedidoParaTeste({ itens: [{ produto: p1, quantidade: 1 }] }).then(({ cliente, pedidoId }) => {
          const valorFormatado = p1.preco.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

          // ---------- 1. O admin aprova o pedido (RN0038) ----------
          cy.abrirPedidoNoAdmin(cliente);
          cy.executarAcaoDoAdmin("Validar pagamento", "POST", "/validar-pagamento")
            .its("response.body.status")
            .should("eq", "APROVADA");
          cy.get("#modal-status-atual").should("contain", "Aprovada");

          // O cliente vê Aprovada e ainda pode cancelar
          cy.visitarComId("/pedidos-cliente", cliente.id);
          cy.get(".pedido-card").should("contain", "Aprovada");
          cy.get(".btn-cancelar-pedido").should("be.visible");
          cy.pausa();

          // ---------- 2. O admin despacha (RF0039): daqui em diante não se cancela mais ----------
          cy.abrirPedidoNoAdmin(cliente);
          cy.executarAcaoDoAdmin("Em transporte", "PATCH", "/despachar");

          cy.visitarComId("/pedidos-cliente", cliente.id);
          cy.get(".pedido-card").should("contain", "Em Transporte");
          cy.get(".btn-cancelar-pedido").should("not.exist");
          cy.get(".btn-solicitar-troca").should("not.exist");
          cy.tentar("PATCH", `/api/pedidos/${pedidoId}/cancelar`, { clienteId: cliente.id }).then((r) => esperarErro(r, 409, "cancelar"));
          cy.pausa();

          // ---------- 3. O admin confirma a entrega (RF0040) ----------
          cy.abrirPedidoNoAdmin(cliente);
          cy.executarAcaoDoAdmin("Confirmar entrega", "PATCH", "/entregar");
          cy.get("#modal-status-atual").should("contain", "Entregue");

          // ---------- 4. O cliente solicita a troca (RF0041, RN0043) ----------
          cy.visitarComId("/pedidos-cliente", cliente.id);
          cy.get(".pedido-card").should("contain", "Entregue");
          cy.get(".btn-solicitar-troca").should("be.visible").click();

          cy.get("#modal-troca").should("have.class", "aberto");
          cy.get('#modal-troca-itens input[type="checkbox"]').check();
          cy.get("#motivo-troca").select("Produto com defeito");
          cy.get("#obs-troca").type("Teste automatizado");
          cy.pausa();

          cy.intercept("POST", "**/api/pedidos/*/trocas").as("solicitarTroca");
          cy.contains("#modal-troca button", "Confirmar solicitação").click();
          cy.wait("@solicitarTroca").then(({ response }) => {
            expect(response.statusCode).to.eq(201);
            // RN0041: todos os itens selecionados = troca da compra inteira
            expect(response.body.compraInteira).to.eq(true);
          });

          cy.get(".pedido-card").should("contain", "Em Troca");
          cy.get("#lista-trocas").should("contain", "Em troca");
          cy.get(".btn-solicitar-troca").should("not.exist");
          cy.pausa();

          // ---------- 5. O admin autoriza a troca (RF0042) ----------
          cy.visit("/admin/trocas");
          cy.contains("#corpo-tabela-trocas tr", cliente.nome).within(() => {
            cy.contains("button", "ver").click();
          });
          cy.get("#modal-overlay").should("have.class", "aberto");

          // Ordem do fluxo: antes de autorizar não existe a ação de confirmar o recebimento
          cy.get("#acao-autorizar").should("be.visible");
          cy.get("#acao-confirmar").should("not.be.visible");

          cy.intercept("PATCH", "**/api/admin/trocas/*/autorizar").as("autorizar");
          cy.contains("#acao-autorizar button", "Autorizar troca").click();
          cy.wait("@autorizar").its("response.statusCode").should("eq", 200);

          cy.get("#modal-status-atual").should("contain", "Troca autorizada");
          cy.get("#modal-resultado").should("contain", "cliente foi notificado");
          cy.get("#acao-confirmar").should("be.visible");
          cy.pausa();

          // ---------- 6. O cliente vê o aviso na tela de Notificações (RN0046) ----------
          cy.visitarComId("/notificacoes", cliente.id);
          cy.get(".notificacao-item").should("have.length", 1).and("contain", "foi autorizada");
          cy.pausa();

          // E o pedido aparece como Troca Autorizada em Meus Pedidos
          cy.visitarComId("/pedidos-cliente", cliente.id);
          cy.get(".pedido-card").should("contain", "Troca Autorizada");
          cy.pausa();

          // ---------- 7. O admin confirma o recebimento e informa que os itens voltam ao estoque (RF0044) ----------
          cy.visit("/admin/trocas");
          cy.contains("#corpo-tabela-trocas tr", cliente.nome).within(() => {
            cy.contains("button", "ver").click();
          });
          cy.get("#retorna-estoque").check();
          cy.pausa();

          cy.intercept("PATCH", "**/api/admin/trocas/*/confirmar-recebimento").as("confirmar");
          cy.contains("#acao-confirmar button", "Confirmar recebimento").click();

          cy.wait("@confirmar").then(({ response }) => {
            expect(response.statusCode).to.eq(200);
            expect(response.body.status).to.eq("TROCADO");
            expect(response.body.retornouAoEstoque).to.eq(true);

            const codigoDoCupom = response.body.cupom.codigo;

            // RF0045: a tela do admin mostra o cupom gerado
            cy.get("#resumo-finalizado").should("contain", codigoDoCupom);
            cy.pausa();

            // ---------- 8. O cliente vê o status Trocado e o cupom disponível (RN0042, RF0045) ----------
            cy.visitarComId("/pedidos-cliente", cliente.id);
            cy.get(".pedido-card").should("contain", "Trocado");
            cy.get("#lista-trocas").should("contain", codigoDoCupom);
            cy.pausa();

            cy.visitarComId("/perfil", cliente.id);
            cy.get("#lista-cupons")
              .should("contain", codigoDoCupom)
              .and("contain", "Disponível")
              .and("contain", valorFormatado);
            cy.pausa();
          });

          // O recebimento não se repete
          cy.request(`/api/trocas/cliente/${cliente.id}`).then(({ body }) => {
            cy.tentar("PATCH", `/api/admin/trocas/${body[0].id}/confirmar-recebimento`, { retornaEstoque: true }).then((r) => esperarErro(r, 409, "AUTORIZADA"));
          });

          // ---------- 9. RF0054: o item voltou ao estoque ----------
          cy.conferirEstoqueNaTela(p1, estoqueInicial);
        });
      });
    });
  });
});