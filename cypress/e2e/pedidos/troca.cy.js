// Regras de troca (RF0041, RF0043, RF0044, RN0041, RN0043), ACONTECENDO NA TELA:
// o cliente pede a troca em Meus Pedidos e o admin trata em Trocas.
// A jornada completa, do pedido ao cupom, está em trocaTela.cy.js.
// Rode com VALIDACAO_PAGAMENTO_MS=-1 no .env.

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
        cy.pausa();

        // O servidor também recusa a solicitação
        cy.tentar("POST", `/api/pedidos/${pedidoId}/trocas`, corpo(cliente.id)).then((r) => esperarErro(r, 409, "ENTREGUES"));

        // O admin aprova o pedido pela tela: APROVADA ainda não aceita troca
        cy.abrirPedidoNoAdmin(cliente);
        cy.executarAcaoDoAdmin("Validar pagamento", "POST", "/validar-pagamento");

        cy.visitarComId("/pedidos-cliente", cliente.id);
        cy.get(".pedido-card").should("contain", "Aprovada");
        cy.get(".btn-solicitar-troca").should("not.exist");
        cy.pausa();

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

  it("CT02 - RF0041/RN0041/RF0043 - Troca de itens: o cliente pede um item por vez, o pedido continua ENTREGUE e o admin vê as solicitações", () => {
    cy.produtosParaCompra().then(([p1, p2]) => {
      cy.criarPedidoParaTeste({
        itens: [
          { produto: p1, quantidade: 1 },
          { produto: p2, quantidade: 1 },
        ],
      }).then(({ cliente, pedidoId }) => {
        cy.levarPedidoAteEntregue(pedidoId);

        // O cliente pede a troca de UM item (o primeiro)
        cy.visitarComId("/pedidos-cliente", cliente.id);
        cy.get(".pedido-card").should("contain", "Entregue");
        cy.get(".btn-solicitar-troca").click();

        cy.get("#modal-troca").should("have.class", "aberto");
        cy.get('#modal-troca-itens input[type="checkbox"]').first().check();
        cy.get("#motivo-troca").select("Produto com defeito");
        cy.pausa();

        cy.intercept("POST", "**/api/pedidos/*/trocas").as("solicitarTroca");
        cy.contains("#modal-troca button", "Confirmar solicitação").click();
        cy.wait("@solicitarTroca").then(({ response }) => {
          expect(response.statusCode).to.eq(201);
          expect(response.body.compraInteira).to.eq(false);
        });

        // O pedido continua ENTREGUE, o item ganha a etiqueta e o outro item ainda pode ser trocado
        cy.get(".pedido-card").should("contain", "Entregue");
        cy.get(".pedido-card .tag-troca-item").should("have.length", 1);
        cy.get(".btn-solicitar-troca").should("be.visible");
        cy.get("#lista-trocas").should("contain", "Em troca").and("contain", p1.nome);
        cy.pausa();

        // RF0043: o admin vê a solicitação na tela de Trocas
        cy.visit("/admin/trocas");
        cy.contains("#corpo-tabela-trocas tr", cliente.nome).should("contain", p1.nome).and("contain", "Em troca");
        cy.pausa();

        // O cliente pede a troca do outro item
        cy.visitarComId("/pedidos-cliente", cliente.id);
        cy.get(".btn-solicitar-troca").click();
        cy.get('#modal-troca-itens input[type="checkbox"]').not(":disabled").check();
        cy.get("#motivo-troca").select("Peça incompatível com o veículo");

        cy.contains("#modal-troca button", "Confirmar solicitação").click();
        cy.wait("@solicitarTroca").then(({ response }) => {
          expect(response.statusCode).to.eq(201);
          expect(response.body.compraInteira).to.eq(false);
        });

        // Os dois itens têm troca: some o botão, e a lista do cliente mostra as duas solicitações
        cy.get(".pedido-card .tag-troca-item").should("have.length", 2);
        cy.get(".btn-solicitar-troca").should("not.exist");
        cy.get("#lista-trocas .linha-troca").should("have.length", 2);
        cy.pausa();

        // Limpeza: conclui as duas devolvendo ao estoque
        cy.request(`/api/trocas/cliente/${cliente.id}`).then(({ body }) => {
          body.forEach((troca) => cy.concluirTrocaViaApi(troca.id, true));
        });
      });
    });
  });

  it("CT03 - RF0044 - Se o admin NÃO marcar que os itens retornam, o estoque não volta, mas o cupom de troca é gerado", () => {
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
          cy.pausa();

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
            cy.pausa();

            // O cupom está disponível no perfil do cliente
            cy.visitarComId("/perfil", cliente.id);
            cy.get("#lista-cupons").should("contain", codigoDoCupom).and("contain", "Disponível");
            cy.pausa();
          });

          // O item vendido continua baixado do estoque
          cy.conferirEstoqueNaTela(p1, estoqueInicial - 1);
        });
      });
    });
  });

  it("CT04 - RN0041 - Cada unidade do mesmo item é escolhida e trocada individualmente", () => {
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
          cy.pausa();

          cy.intercept("POST", "**/api/pedidos/*/trocas").as("solicitarTroca");
          cy.contains("#modal-troca button", "Confirmar solicitação").click();
          cy.wait("@solicitarTroca").then(({ response }) => {
            expect(response.statusCode).to.eq(201);
            expect(response.body.compraInteira).to.eq(false);
            expect(response.body.trocaIds).to.have.length(1);
          });

          // O pedido continua ENTREGUE, a etiqueta mostra 1 unidade em troca e ainda dá para trocar as outras 2
          cy.get(".pedido-card").should("contain", "Entregue");
          cy.get(".pedido-card .tag-troca-item").should("have.length", 1).and("contain", "1×");
          cy.get(".btn-solicitar-troca").should("be.visible").click();
          cy.get('#modal-troca-itens input[type="checkbox"]').should("have.length", 3);
          cy.get('#modal-troca-itens input[type="checkbox"]:disabled').should("have.length", 1);
          cy.pausa();

          // Agora escolhe as outras duas, de uma vez: cada uma vira uma solicitação (não é a compra inteira)
          cy.get('#modal-troca-itens input[type="checkbox"]').not(":disabled").check();
          cy.get("#motivo-troca").select("Recebi item diferente do pedido");

          cy.contains("#modal-troca button", "Confirmar solicitação").click();
          cy.wait("@solicitarTroca").then(({ response }) => {
            expect(response.statusCode).to.eq(201);
            expect(response.body.compraInteira).to.eq(false);
            expect(response.body.trocaIds).to.have.length(2);
          });

          // As 3 unidades têm troca: some o botão, e a lista do cliente mostra 3 solicitações de 1 unidade
          cy.get(".pedido-card .tag-troca-item").should("contain", "3×");
          cy.get(".btn-solicitar-troca").should("not.exist");
          cy.get("#lista-trocas .linha-troca").should("have.length", 3);
          cy.pausa();

          // O admin vê 3 solicitações separadas, uma por unidade
          cy.visit("/admin/trocas");
          cy.get("#corpo-tabela-trocas tr").filter(`:contains("${cliente.nome}")`).should("have.length", 3);
          cy.pausa();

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