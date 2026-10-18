
function criarPedido(produto, quantidade, finalDoCartao = "4321") {
  const cartao = {
    numeroFinal4: finalDoCartao,
    nomeImpresso: "CLIENTE TESTE",
    bandeira: "Visa",
    validadeMes: "05",
    validadeAno: "2029",
    preferencial: true,
  };

  return cy.criarClienteViaApi({ cartoes: [cartao] }).then((cliente) => {
    return cy.request(`/api/perfil/${cliente.id}`).then(({ body: perfil }) => {
      const itens = [{ produto, quantidade }];

      return cy.calcularCompraViaApi(perfil.enderecos[0].id, itens).then(({ valorCompra }) => {
        return cy
          .request("POST", "/api/pedidos", {
            clienteId: cliente.id,
            enderecoEntregaId: perfil.enderecos[0].id,
            itens: [{ produtoId: produto.id, nomeProduto: produto.nome, quantidade, precoUnitario: produto.preco }],
            pagamentos: [{ tipo: "cartao", cartaoId: perfil.cartoes[0].id, numeroFinal4: finalDoCartao, valor: valorCompra }],
          })
          .then(({ body }) => ({ cliente, pedidoId: body.pedidoId }));
      });
    });
  });
}

describe("Status do Pedido", () => {
  it("CT01 - RN0038/RN0028 - Deve aprovar o pedido com pagamento válido e só então baixar o estoque", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.request(`/api/produtos/${p1.id}`).its("body.quantidade_estoque").then(Number).then((estoqueInicial) => {
        criarPedido(p1, 2).then(({ cliente }) => {
  
          cy.visit(`/pedidos-cliente?id=${cliente.id}`);
          cy.get(".pedido-card").should("contain", "Em Processamento");
          cy.wait(1000);

          cy.request(`/api/produtos/${p1.id}`).its("body.quantidade_estoque").then(Number).should("eq", estoqueInicial);

  
          cy.visit("/admin/pedidos");
          cy.contains("#corpo-tabela-pedidos tr", cliente.nome).contains("button", "ver").click();
          cy.contains("#modal-overlay button", "Validar pagamento").click();
          cy.get("#modal-status-atual").should("contain", "Aprovada");
          cy.wait(1000);


          cy.request(`/api/produtos/${p1.id}`).its("body.quantidade_estoque").then(Number).should("eq", estoqueInicial - 2);
        });
      });
    });
  });

  it("CT02 - RN0037/RN0038 - Deve reprovar o pedido quando a operadora recusa o cartão, sem baixar o estoque", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.request(`/api/produtos/${p1.id}`).its("body.quantidade_estoque").then(Number).then((estoqueInicial) => {
        
        criarPedido(p1, 1, "0000").then(({ cliente }) => {
          cy.visit("/admin/pedidos");
          cy.contains("#corpo-tabela-pedidos tr", cliente.nome).contains("button", "ver").click();
          cy.contains("#modal-overlay button", "Validar pagamento").click();

          cy.get("#modal-status-atual").should("contain", "Reprovada");
          cy.get("#modal-motivo").should("contain", "recusado");
          cy.wait(1000);

          cy.visit(`/pedidos-cliente?id=${cliente.id}`);
          cy.get(".pedido-card").should("contain", "Reprovada").and("contain", "Motivo");

          cy.request(`/api/produtos/${p1.id}`).its("body.quantidade_estoque").then(Number).should("eq", estoqueInicial);
        });
      });
    });
  });

  it("CT03 - RF0039/RF0040 - Deve despachar e entregar o pedido aprovado pela tela do admin", () => {
    cy.produtosParaCompra().then(([p1]) => {
      criarPedido(p1, 1).then(({ cliente, pedidoId }) => {
        cy.request("POST", `/api/admin/pedidos/${pedidoId}/validar-pagamento`);

        cy.visit("/admin/pedidos");
        cy.contains("#corpo-tabela-pedidos tr", cliente.nome).contains("button", "ver").click();

        cy.contains("#modal-overlay button", "Em transporte").click();
        cy.get("#modal-status-atual").should("contain", "Em transporte");
        cy.wait(1000);

        cy.contains("#modal-overlay button", "Confirmar entrega").click();
        cy.get("#modal-status-atual").should("contain", "Entregue");
        cy.wait(1000);

        cy.visit(`/pedidos-cliente?id=${cliente.id}`);
        cy.get(".pedido-card").should("contain", "Entregue");
      });
    });
  });

  it("CT04 - Deve permitir que o cliente cancele um pedido EM PROCESSAMENTO, sem mexer no estoque", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.request(`/api/produtos/${p1.id}`).its("body.quantidade_estoque").then(Number).then((estoqueInicial) => {
        criarPedido(p1, 1).then(({ cliente }) => {
          cy.visit(`/pedidos-cliente?id=${cliente.id}`);
          cy.get(".pedido-card").should("contain", "Em Processamento");

          cy.get(".btn-cancelar-pedido").click();

          cy.get(".pedido-card").should("contain", "Cancelada").and("contain", "Cancelado pelo cliente");
          cy.get(".btn-cancelar-pedido").should("not.exist");
          cy.wait(1000);

          cy.request(`/api/produtos/${p1.id}`).its("body.quantidade_estoque").then(Number).should("eq", estoqueInicial);
        });
      });
    });
  });

  it("CT05 - Deve devolver os itens ao estoque quando o cliente cancela um pedido APROVADA", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.request(`/api/produtos/${p1.id}`).its("body.quantidade_estoque").then(Number).then((estoqueInicial) => {
        criarPedido(p1, 2).then(({ cliente, pedidoId }) => {
          cy.request("POST", `/api/admin/pedidos/${pedidoId}/validar-pagamento`);
          cy.request(`/api/produtos/${p1.id}`).its("body.quantidade_estoque").then(Number).should("eq", estoqueInicial - 2);

          cy.visit(`/pedidos-cliente?id=${cliente.id}`);
          cy.get(".pedido-card").should("contain", "Aprovada");
          cy.get(".btn-cancelar-pedido").click();
          cy.get(".pedido-card").should("contain", "Cancelada");
          cy.wait(1000);

          cy.request(`/api/produtos/${p1.id}`).its("body.quantidade_estoque").then(Number).should("eq", estoqueInicial);
        });
      });
    });
  });
});