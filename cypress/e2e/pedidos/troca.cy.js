function esperarErro(resposta, status, trecho) {
  expect(resposta.status).to.eq(status);
  expect(resposta.body.erro).to.include(trecho);
}

describe("Troca de Pedido", () => {
  it("CT01 - RN0043 - Só pedido ENTREGUE aceita troca: antes disso a tela não oferece o botão e o servidor recusa", () => {
    cy.produtosParaCompra().then(([p1, p2]) => {
      cy.criarPedidoParaTeste({
        itens: [
          { produto: p1, quantidade: 1 },
          { produto: p2, quantidade: 1 },
        ],
      }).then(({ cliente, pedidoId, itensPedido }) => {
        const corpo = (clienteId) => ({ clienteId, itens: [itensPedido[0].id], motivo: "Produto com defeito" });

        // EM PROCESSAMENTO: sem botão de troca (o que aparece é Cancelar compra)
        cy.visitarComId("/pedidos-cliente", cliente.id);
        cy.get(".pedido-card").should("contain", "Em Processamento");
        cy.get(".btn-solicitar-troca").should("not.exist");
        cy.get(".btn-cancelar-pedido").should("be.visible");

        // O servidor também recusa a solicitação
        cy.tentar("POST", `/api/pedidos/${pedidoId}/trocas`, corpo(cliente.id)).then((r) => esperarErro(r, 409, "ENTREGUES"));

        // O admin aprova o pedido pela tela: APROVADA ainda não aceita troca
        cy.abrirPedidoNoAdmin(cliente);
        cy.executarAcaoDoAdmin("Validar pagamento", "POST", "/validar-pagamento");

        cy.visitarComId("/pedidos-cliente", cliente.id);
        cy.get(".pedido-card").should("contain", "Aprovada");
        cy.get(".btn-solicitar-troca").should("not.exist");

        cy.tentar("POST", `/api/pedidos/${pedidoId}/trocas`, corpo(cliente.id)).then((r) => esperarErro(r, 409, "ENTREGUES"));

        // Só o dono do pedido pode solicitar troca
        cy.criarClienteViaApi().then((outro) => {
          cy.tentar("POST", `/api/pedidos/${pedidoId}/trocas`, corpo(outro.id)).then((r) => esperarErro(r, 403, "não pertence"));
        });

        // Limpeza pela tela: o cliente cancela e o estoque volta
        cy.cancelarPeloCliente(cliente);
      });
    });
  });


  it("CT02 - RF0044 - Se o admin NÃO marcar que os itens retornam, o estoque não volta, mas o cupom de troca é gerado", () => {
    // Este teste consome 1 unidade de estoque por execução (é o efeito esperado de "não retorna").
    // Se o estoque do seed acabar, reponha com: UPDATE produtos SET quantidade_estoque = 100 WHERE nome LIKE '%Pastilha%' OR nome LIKE '%Correia%';
    cy.produtosParaCompra().then(([p1]) => {
      cy.estoqueDoProduto(p1.id).then((estoqueInicial) => {
        cy.criarPedidoParaTeste({ itens: [{ produto: p1, quantidade: 1 }] }).then(({ cliente, pedidoId, itensPedido }) => {
          cy.levarPedidoAteEntregue(pedidoId);

          cy.request("POST", `/api/pedidos/${pedidoId}/trocas`, {
            clienteId: cliente.id,
            itens: itensPedido.map((item) => item.id),
            motivo: "Produto com defeito",
          }).its("status").should("eq", 201);

          // O admin autoriza a troca na tela
          cy.visit("/admin/trocas");
          cy.contains("#corpo-tabela-trocas tr", cliente.nome).within(() => {
            cy.contains("button", "ver").click();
          });
          cy.get("#modal-overlay").should("have.class", "aberto");

          cy.intercept("PATCH", "**/api/admin/trocas/*/autorizar").as("autorizar");
          cy.contains("#acao-autorizar button", "Autorizar troca").click();
          cy.wait("@autorizar").its("response.statusCode").should("eq", 200);
          cy.get("#modal-status-atual").should("contain", "Troca autorizada");

          // Confirma o recebimento SEM marcar "Os itens retornam ao estoque"
          cy.get("#retorna-estoque").should("not.be.checked");

          cy.intercept("PATCH", "**/api/admin/trocas/*/confirmar-recebimento").as("confirmar");
          cy.contains("#acao-confirmar button", "Confirmar recebimento").click();

          cy.wait("@confirmar").then(({ response }) => {
            expect(response.statusCode).to.eq(200);
            expect(response.body.retornouAoEstoque).to.eq(false);

            const codigoDoCupom = response.body.cupom.codigo;

            // A tela diz que o cupom foi gerado e que os itens não voltaram
            cy.get("#resumo-finalizado").should("contain", codigoDoCupom).and("contain", "não retornaram");

            // O cupom está disponível no perfil do cliente
            cy.visitarComId("/perfil", cliente.id);
            cy.get("#lista-cupons").should("contain", codigoDoCupom).and("contain", "Disponível");
          });

          // O item vendido continua baixado do estoque
          cy.conferirEstoqueNaTela(p1, estoqueInicial - 1);
          cy.pause();
        });
      });
    });
  });

  it("CT03 - RN0041 - Cada unidade do mesmo item é escolhida e trocada individualmente", () => {
    // 3 unidades do mesmo produto = 3 caixas de seleção, e cada unidade escolhida vira uma solicitação própria.
    cy.produtosParaCompra().then(([p1]) => {
      cy.estoqueDoProduto(p1.id).then((estoqueInicial) => {
        cy.criarPedidoParaTeste({ itens: [{ produto: p1, quantidade: 3 }] }).then(({ cliente, pedidoId }) => {
          cy.levarPedidoAteEntregue(pedidoId);

          cy.visitarComId("/pedidos-cliente", cliente.id);
          cy.get(".pedido-card").should("contain", "3x");
          cy.get(".btn-solicitar-troca").click();

          // Uma linha para cada unidade do item
          cy.get('#modal-troca-itens input[type="checkbox"]').should("have.length", 3);

          // O cliente escolhe UMA unidade e troca só ela
          cy.get('#modal-troca-itens input[type="checkbox"]').first().check();
          cy.get("#motivo-troca").select("Produto com defeito");

          cy.intercept("POST", "**/api/pedidos/*/trocas").as("solicitarTroca");
          cy.contains("#modal-troca button", "Confirmar solicitação").click();
          cy.wait("@solicitarTroca").then(({ response }) => {
            expect(response.statusCode).to.eq(201);
            expect(response.body.compraInteira).to.eq(false);
            expect(response.body.trocaIds).to.have.length(1);
          });

          // O pedido continua ENTREGUE, a etiqueta mostra 1 unidade em troca e ainda dá para trocar as outras 2
          cy.get(".pedido-card").should("contain", "Entregue");
          cy.reload();
          cy.get(".linha-troca").should("have.length", 1);
          cy.get(".btn-solicitar-troca").should("be.visible").click();
          cy.get('.item-selecionavel').should("have.length", 3);
          
          cy.get('#modal-troca-itens input[type="checkbox"]').eq(1).check();
          cy.get('#modal-troca-itens input[type="checkbox"]').eq(2).check();
          
          cy.get("#motivo-troca").select("Recebi item diferente do pedido");

          cy.contains("#modal-troca button", "Confirmar solicitação").click();
          cy.wait("@solicitarTroca").then(({ response }) => {
            expect(response.statusCode).to.eq(201);
            expect(response.body.compraInteira).to.eq(false);
            expect(response.body.trocaIds).to.have.length(2);
          });

          // As 3 unidades têm troca: some o botão, e a lista do cliente mostra 3 solicitações de 1 unidade
          cy.get(".linha-troca").should("have.length", 3);

          // Cada solicitação cobre 1 unidade e vale o preço de 1 unidade
          cy.request(`/api/trocas/cliente/${cliente.id}`).then(({ body }) => {
            expect(body).to.have.length(3);

            body.forEach((troca) => {
              expect(Number(troca.quantidade)).to.eq(1);
              expect(Number(troca.valor)).to.be.closeTo(p1.preco, 0.01);
              cy.concluirTrocaViaApi(troca.id, true);
            });
          });

          // Cada solicitação concluída gera o seu próprio cupom (RF0045), e cada uma devolveu 1 unidade ao estoque
          cy.request(`/api/cupons/cliente/${cliente.id}`).its("body").should("have.length", 3);
          cy.statusDoPedido(pedidoId).should("eq", "ENTREGUE");
          cy.conferirEstoqueNaTela(p1, estoqueInicial);
        });
      });
    });
  });
});