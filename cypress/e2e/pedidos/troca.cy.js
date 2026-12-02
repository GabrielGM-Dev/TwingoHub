function criarPedido(produto, quantidade) {
  return cy
    .prepararClienteDeCompra({ cartoes: 1 })
    .then(({ cliente, enderecoId, cartoes }) => {
      const itens = [{ produto, quantidade }];

      return cy
        .calcularCompraViaApi(enderecoId, itens)
        .then(({ valorCompra }) => {
          return cy
            .request("POST", "/api/pedidos", {
              clienteId: cliente.id,
              enderecoEntregaId: enderecoId,
              itens: [
                {
                  produtoId: produto.id,
                  nomeProduto: produto.nome,
                  quantidade,
                  precoUnitario: produto.preco,
                },
              ],
              pagamentos: [
                {
                  tipo: "cartao",
                  cartaoId: cartoes[0].id,
                  numeroFinal4: "4321",
                  valor: valorCompra,
                },
              ],
            })
            .then(({ body }) => ({ cliente, pedidoId: body.pedidoId }));
        });
    });
}

function criarPedidoEntregue(produto, quantidade) {
  return criarPedido(produto, quantidade).then(({ cliente, pedidoId }) => {
    cy.request("POST", `/api/admin/pedidos/${pedidoId}/validar-pagamento`);
    cy.request("PATCH", `/api/admin/pedidos/${pedidoId}/despachar`);
    cy.request("PATCH", `/api/admin/pedidos/${pedidoId}/entregar`);

    return cy.wrap({ cliente, pedidoId });
  });
}

describe("Troca de Pedido", () => {
  it("CT01 - RN0043 - Não deve permitir troca de pedido que ainda não foi entregue", () => {
    cy.produtosParaCompra().then(([p1]) => {
      criarPedido(p1, 1).then(({ cliente, pedidoId }) => {
        cy.visit(`/pedidos-cliente?id=${cliente.id}`);
        cy.get(".pedido-card").should("contain", "Em Processamento");
        cy.get(".btn-solicitar-troca").should("not.exist");
        cy.wait(1000);

        cy.request(`/api/pedidos/${pedidoId}`).then(({ body: pedido }) => {
          cy.request({
            method: "POST",
            url: `/api/pedidos/${pedidoId}/trocas`,
            body: {
              clienteId: cliente.id,
              itens: [pedido.itens[0].id],
              motivo: "Produto com defeito",
            },
            failOnStatusCode: false,
          }).then((resposta) => {
            expect(resposta.status).to.eq(409);
            expect(resposta.body.erro).to.include("ENTREGUES");
          });
        });
      });
    });
  });

  it("CT02 - RN0041 - Deve trocar uma unidade de cada vez, mesmo sendo o mesmo item", () => {
    cy.produtosParaCompra().then(([p1]) => {
      criarPedidoEntregue(p1, 3).then(({ cliente }) => {
        cy.visit(`/pedidos-cliente?id=${cliente.id}`);
        cy.get(".pedido-card").should("contain", "Entregue");
        cy.get(".btn-solicitar-troca").click();
        cy.get('#modal-troca-itens input[type="checkbox"]').should(
          "have.length",
          3,
        );

        cy.get('#modal-troca-itens input[type="checkbox"]').first().check();
        cy.get("#motivo-troca").select("Produto com defeito");
        cy.contains("#modal-troca button", "Confirmar solicitação").click();

        cy.get(".pedido-card").should("contain", "Entregue");
        cy.get(".tag-troca-item").should("contain", "1×");
        cy.get(".btn-solicitar-troca").should("be.visible");
        cy.get("#lista-trocas .linha-troca").should("have.length", 1);
        cy.wait(1000);
      });
    });
  });

  it("CT03 - RF0041/RF0042/RF0044/RF0045/RN0046 - Deve solicitar, autorizar e receber a troca, avisar o cliente e gerar o cupom", () => {
    cy.produtosParaCompra().then(([p1]) => {
      criarPedidoEntregue(p1, 1).then(({ cliente }) => {
        cy.request(`/api/produtos/${p1.id}`)
          .its("body.quantidade_estoque")
          .then(Number)
          .as("estoqueAposVenda");

        cy.visit(`/pedidos-cliente?id=${cliente.id}`);
        cy.get(".btn-solicitar-troca").click();
        cy.get('#modal-troca-itens input[type="checkbox"]').check();
        cy.get("#motivo-troca").select("Produto com defeito");
        cy.contains("#modal-troca button", "Confirmar solicitação").click();
        cy.get(".pedido-card").should("contain", "Em Troca");
        cy.wait(1000);

        cy.visit("/admin/trocas");
        cy.contains("#corpo-tabela-trocas tr", cliente.nome)
          .contains("button", "ver")
          .click();
        cy.contains("#acao-autorizar button", "Autorizar troca").click();
        cy.get("#modal-status-atual").should("contain", "Troca autorizada");
        cy.wait(1000);

        cy.visit(`/notificacoes?id=${cliente.id}`);
        cy.get(".notificacao-item")
          .should("have.length", 1)
          .and("contain", "foi autorizada");
        cy.wait(1000);

        cy.visit("/admin/trocas");
        cy.contains("#corpo-tabela-trocas tr", cliente.nome)
          .contains("button", "ver")
          .click();
        cy.get("#retorna-estoque").check();
        cy.contains("#acao-confirmar button", "Confirmar recebimento").click();
        cy.get("#resumo-finalizado").should("contain", "Cupom de troca");
        cy.wait(1000);

        cy.visit(`/perfil?id=${cliente.id}`);
        cy.get("#lista-cupons").should("contain", "Disponível");

        cy.visit(`/pedidos-cliente?id=${cliente.id}`);
        cy.get(".pedido-card").should("contain", "Trocado");

        cy.get("@estoqueAposVenda").then((estoqueAposVenda) => {
          cy.request(`/api/produtos/${p1.id}`)
            .its("body.quantidade_estoque")
            .then(Number)
            .should("eq", estoqueAposVenda + 1);
        });
      });
    });
  });

  it("CT04 - RF0044/RN0036 - Deve pagar uma nova compra com o cupom de troca gerado, emitindo um novo cupom com a diferença", () => {
    cy.produtosParaCompra().then(([p1]) => {
      criarPedidoEntregue(p1, 2).then(({ cliente, pedidoId }) => {
        cy.request(`/api/pedidos/${pedidoId}`).then(({ body: pedido }) => {
          const itemId = pedido.itens[0].id;

          cy.request("POST", `/api/pedidos/${pedidoId}/trocas`, {
            clienteId: cliente.id,
            itens: [itemId, itemId],
            motivo: "Produto com defeito",
          }).then(({ body }) => {
            const trocaId = body.trocaIds[0];

            cy.request("PATCH", `/api/admin/trocas/${trocaId}/autorizar`);
            cy.request(
              "PATCH",
              `/api/admin/trocas/${trocaId}/confirmar-recebimento`,
              { retornaEstoque: true },
            ).then(({ body: recebimento }) => {
              const cupomTroca = recebimento.cupom;

              cy.abrirPagamentoComItens(cliente.id, [
                { produto: p1, quantidade: 1 },
              ]);
              cy.get("#input-cupom").type(cupomTroca.codigo);
              cy.contains("button", "Aplicar").click();
              cy.get(".tag-cupom-aplicado").should(
                "contain",
                cupomTroca.codigo,
              );
              cy.wait(1000);

              cy.intercept("POST", "**/api/pedidos").as("criarPedido");
              cy.get(".btn-finalizar-pagamento").click();

              cy.wait("@criarPedido").then(({ response }) => {
                expect(response.statusCode).to.eq(201);
                expect(
                  Number(response.body.cupomTrocaGerado.valor),
                ).to.be.greaterThan(0);
              });

              cy.request({
                url: `/api/cupons/${cupomTroca.codigo}?clienteId=${cliente.id}`,
                failOnStatusCode: false,
              })
                .its("status")
                .should("eq", 400);
            });
          });
        });
      });
    });
  });
});
