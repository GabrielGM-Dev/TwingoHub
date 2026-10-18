// Troca de pedido, notificação e cupom de troca. O cliente e o admin agem pelas telas.
//
// Antes de rodar:
//  - .env com VALIDACAO_PAGAMENTO_MS=-1 (desliga a validação automática; senão o pedido muda de status sozinho)
//  - estoque dos produtos grandes bem alto, porque aprovar pedido baixa estoque:
//    UPDATE produtos SET quantidade_estoque = 1000 WHERE nome LIKE '%Pastilha%' OR nome LIKE '%Correia%';

// Cria, pela API, um cliente com 1 cartão e um pedido pago com esse cartão. O pedido nasce EM PROCESSAMENTO.
function criarPedido(produto, quantidade) {
  const cartao = {
    numeroFinal4: "4321",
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
            pagamentos: [{ tipo: "cartao", cartaoId: perfil.cartoes[0].id, numeroFinal4: "4321", valor: valorCompra }],
          })
          .then(({ body }) => ({ cliente, pedidoId: body.pedidoId }));
      });
    });
  });
}

// Mesmo pedido, já aprovado, despachado e entregue (como o admin faria), pronto para pedir troca.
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
        // A tela não oferece o botão de troca (o que aparece é o de cancelar)
        cy.visit(`/pedidos-cliente?id=${cliente.id}`);
        cy.get(".pedido-card").should("contain", "Em Processamento");
        cy.get(".btn-solicitar-troca").should("not.exist");
        cy.wait(1000);

        // E o servidor também recusa a solicitação
        cy.request(`/api/pedidos/${pedidoId}`).then(({ body: pedido }) => {
          cy.request({
            method: "POST",
            url: `/api/pedidos/${pedidoId}/trocas`,
            body: { clienteId: cliente.id, itens: [pedido.itens[0].id], motivo: "Produto com defeito" },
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
      // 3 unidades do mesmo produto
      criarPedidoEntregue(p1, 3).then(({ cliente }) => {
        cy.visit(`/pedidos-cliente?id=${cliente.id}`);
        cy.get(".pedido-card").should("contain", "Entregue");
        cy.get(".btn-solicitar-troca").click();

        // Uma caixa de seleção para cada unidade
        cy.get('#modal-troca-itens input[type="checkbox"]').should("have.length", 3);

        // O cliente escolhe só uma unidade
        cy.get('#modal-troca-itens input[type="checkbox"]').first().check();
        cy.get("#motivo-troca").select("Produto com defeito");
        cy.contains("#modal-troca button", "Confirmar solicitação").click();

        // O pedido continua Entregue, 1 unidade ficou em troca e ainda dá para trocar as outras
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
        // O cliente solicita a troca pela tela (todos os itens selecionados = compra inteira)
        cy.visit(`/pedidos-cliente?id=${cliente.id}`);
        cy.get(".btn-solicitar-troca").click();
        cy.get('#modal-troca-itens input[type="checkbox"]').check();
        cy.get("#motivo-troca").select("Produto com defeito");
        cy.contains("#modal-troca button", "Confirmar solicitação").click();
        cy.get(".pedido-card").should("contain", "Em Troca");
        cy.wait(1000);

        // O admin autoriza a troca
        cy.visit("/admin/trocas");
        cy.contains("#corpo-tabela-trocas tr", cliente.nome).contains("button", "ver").click();
        cy.contains("#acao-autorizar button", "Autorizar troca").click();
        cy.get("#modal-status-atual").should("contain", "Troca autorizada");
        cy.wait(1000);

        // RN0046: o cliente recebe a notificação
        cy.visit(`/notificacoes?id=${cliente.id}`);
        cy.get(".notificacao-item").should("have.length", 1).and("contain", "foi autorizada");
        cy.wait(1000);

        // RF0044: o admin confirma o recebimento e informa que os itens voltam ao estoque
        cy.visit("/admin/trocas");
        cy.contains("#corpo-tabela-trocas tr", cliente.nome).contains("button", "ver").click();
        cy.get("#retorna-estoque").check();
        cy.contains("#acao-confirmar button", "Confirmar recebimento").click();
        cy.get("#resumo-finalizado").should("contain", "Cupom de troca");
        cy.wait(1000);

        // RF0045: o cliente vê o cupom de troca disponível no perfil
        cy.visit(`/perfil?id=${cliente.id}`);
        cy.get("#lista-cupons").should("contain", "Disponível");

        // E o pedido aparece como Trocado
        cy.visit(`/pedidos-cliente?id=${cliente.id}`);
        cy.get(".pedido-card").should("contain", "Trocado");
      });
    });
  });
});