// Status do pedido (RN0037, RN0038, RN0028, RF0039, RF0040) e cancelamento, ACONTECENDO NA TELA:
// o admin valida o pagamento e avança o pedido na tela de Pedidos, o cliente cancela em Meus Pedidos,
// e o estoque aparece mudando na tela de Produtos do admin.
// Cada teste termina com o estoque como estava. Rode com VALIDACAO_PAGAMENTO_MS=-1 no .env.

function esperarErro(resposta, status, trecho) {
  expect(resposta.status).to.eq(status);
  expect(resposta.body.erro).to.include(trecho);
}

describe("Status do Pedido", () => {
  it("CT01 - RN0038/RN0028 - Pagamento válido aprova o pedido, e a baixa em estoque só acontece na aprovação", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.estoqueDoProduto(p1.id).then((estoqueInicial) => {
        cy.criarPedidoParaTeste({ itens: [{ produto: p1, quantidade: 2 }] }).then(({ cliente, pedidoId }) => {
          // RF0038: o cliente vê o pedido recém-criado EM PROCESSAMENTO
          cy.visitarComId("/pedidos-cliente", cliente.id);
          cy.get(".pedido-card").should("have.length", 1).and("contain", "Em Processamento");
          cy.pausa();

          // RN0028: ainda não houve baixa em estoque
          cy.conferirEstoqueNaTela(p1, estoqueInicial);

          // O admin valida o pagamento na tela de Pedidos
          cy.abrirPedidoNoAdmin(cliente);
          cy.get("#modal-status-atual").should("contain", "Em processamento");

          cy.executarAcaoDoAdmin("Validar pagamento", "POST", "/validar-pagamento")
            .its("response.body.status")
            .should("eq", "APROVADA");

          cy.get("#modal-resultado").should("contain", "Pagamento aprovado");
          cy.get("#modal-status-atual").should("contain", "Aprovada");
          cy.pausa();

          // Agora, e só agora, o estoque baixa (2 unidades)
          cy.conferirEstoqueNaTela(p1, estoqueInicial - 2);

          // Limpeza: cancelar devolve o estoque (a regra é mostrada na tela no CT04)
          cy.cancelarPedido(pedidoId, cliente.id).its("status").should("eq", 200);
        });
      });
    });
  });

  it("CT02 - RN0037/RN0038 - Cartão recusado pela operadora reprova o pedido, e o item continua em estoque", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.estoqueDoProduto(p1.id).then((estoqueInicial) => {
        // Cartão terminado em 0000: a operadora simulada recusa
        cy.criarPedidoParaTeste({ itens: [{ produto: p1, quantidade: 1 }], numeroFinal4: "0000" }).then(({ cliente }) => {
          cy.abrirPedidoNoAdmin(cliente);

          cy.executarAcaoDoAdmin("Validar pagamento", "POST", "/validar-pagamento")
            .its("response.body.status")
            .should("eq", "REPROVADA");

          cy.get("#modal-resultado").should("contain", "reprovado").and("contain", "recusado");
          cy.get("#modal-status-atual").should("contain", "Reprovada");
          cy.get("#modal-motivo-linha").should("be.visible");
          cy.get("#modal-motivo").should("contain", "recusado");

          // Pedido reprovado não tem mais nenhuma ação para o admin
          cy.get("#acao-nenhuma").should("be.visible");
          cy.pausa();

          // O cliente vê o pedido reprovado e o motivo
          cy.visitarComId("/pedidos-cliente", cliente.id);
          cy.get(".pedido-card").should("contain", "Reprovada").and("contain", "Motivo: Cartão recusado");
          cy.pausa();

          // RN0028: compra não aprovada mantém os itens em estoque
          cy.conferirEstoqueNaTela(p1, estoqueInicial);
        });
      });
    });
  });

  it("CT03 - RF0039/RF0040 - O admin leva o pedido de APROVADA a ENTREGUE, uma etapa por vez, sem pular nenhuma", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.criarPedidoParaTeste({ itens: [{ produto: p1, quantidade: 1 }] }).then(({ cliente, pedidoId, itensPedido }) => {
        cy.abrirPedidoNoAdmin(cliente);

        // EM PROCESSAMENTO: a tela só oferece validar o pagamento...
        cy.get("#acao-validar").should("be.visible");
        cy.get("#acao-despachar").should("not.be.visible");
        cy.get("#acao-entregar").should("not.be.visible");

        // ...e o servidor também recusa pular etapas
        cy.tentar("PATCH", `/api/admin/pedidos/${pedidoId}/despachar`).then((r) => esperarErro(r, 409, "APROVADOS"));
        cy.tentar("PATCH", `/api/admin/pedidos/${pedidoId}/entregar`).then((r) => esperarErro(r, 409, "EM TRANSPORTE"));

        cy.executarAcaoDoAdmin("Validar pagamento", "POST", "/validar-pagamento");

        // APROVADA: agora só se oferece despachar
        cy.get("#modal-status-atual").should("contain", "Aprovada");
        cy.get("#acao-despachar").should("be.visible");
        cy.get("#acao-validar").should("not.be.visible");
        cy.get("#acao-entregar").should("not.be.visible");
        cy.tentar("PATCH", `/api/admin/pedidos/${pedidoId}/entregar`).then((r) => esperarErro(r, 409, "EM TRANSPORTE"));

        // RF0039 e RN0039
        cy.executarAcaoDoAdmin("Em transporte", "PATCH", "/despachar")
          .its("response.body.status")
          .should("eq", "EM_TRANSPORTE");

        cy.get("#modal-status-atual").should("contain", "Em transporte");
        cy.get("#acao-entregar").should("be.visible");
        cy.get("#acao-despachar").should("not.be.visible");

        // RF0040 e RN0040
        cy.executarAcaoDoAdmin("Confirmar entrega", "PATCH", "/entregar")
          .its("response.body.status")
          .should("eq", "ENTREGUE");

        cy.get("#modal-status-atual").should("contain", "Entregue");
        cy.get("#modal-resultado").should("contain", "solicitar troca");
        cy.get("#acao-nenhuma").should("be.visible");

        // O cliente vê o pedido entregue
        cy.visitarComId("/pedidos-cliente", cliente.id);
        cy.get(".pedido-card").should("contain", "Entregue");
        cy.pausa();

        // Limpeza: devolve os itens ao estoque (o fluxo completo da troca é mostrado em trocaTela.cy.js)
        cy.devolverPedidoEntregue(pedidoId, cliente, itensPedido);
      });
    });
  });

  it("CT04 - Cancelar compra: só o dono cancela, e o cancelamento em EM PROCESSAMENTO não mexe no estoque", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.estoqueDoProduto(p1.id).then((estoqueInicial) => {
        cy.criarPedidoParaTeste({ itens: [{ produto: p1, quantidade: 1 }] }).then(({ cliente, pedidoId }) => {
          // Outro cliente não consegue cancelar o pedido alheio
          cy.criarClienteViaApi().then((outro) => {
            cy.tentar("PATCH", `/api/pedidos/${pedidoId}/cancelar`, { clienteId: outro.id }).then((r) => esperarErro(r, 403, "não pertence"));
          });

          // O dono cancela pela tela
          cy.cancelarPeloCliente(cliente);
          cy.get(".pedido-card").should("contain", "Motivo: Cancelado pelo cliente");
          cy.get(".btn-cancelar-pedido").should("not.exist");

          // Nada tinha sido baixado, então o estoque não muda
          cy.conferirEstoqueNaTela(p1, estoqueInicial);

          // No admin, o pedido cancelado não tem mais ação
          cy.abrirPedidoNoAdmin(cliente);
          cy.get("#modal-status-atual").should("contain", "Cancelada");
          cy.get("#acao-nenhuma").should("be.visible");
        });
      });
    });
  });

  it("CT05 - Cancelar um pedido APROVADA devolve os itens ao estoque (RN0028)", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.estoqueDoProduto(p1.id).then((estoqueInicial) => {
        cy.criarPedidoParaTeste({ itens: [{ produto: p1, quantidade: 2 }] }).then(({ cliente }) => {
          // O admin aprova o pedido
          cy.abrirPedidoNoAdmin(cliente);
          cy.executarAcaoDoAdmin("Validar pagamento", "POST", "/validar-pagamento")
            .its("response.body.status")
            .should("eq", "APROVADA");

          // O estoque baixou
          cy.conferirEstoqueNaTela(p1, estoqueInicial - 2);

          // O cliente cancela: o pedido ainda não foi despachado
          cy.cancelarPeloCliente(cliente);

          // E o estoque voltou
          cy.conferirEstoqueNaTela(p1, estoqueInicial);
        });
      });
    });
  });
});