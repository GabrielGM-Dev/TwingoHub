const arredondar = (valor) => Math.round(valor * 100) / 100;
const formatarBRL = (valor) =>
  Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

describe("Carrinho de Compra", () => {
  let clienteId = null;

  // Itens que ficam no carrinho reservam estoque para os outros testes: limpa ao final de cada um
  afterEach(() => {
    if (clienteId) {
      cy.limparCarrinhoViaApi(clienteId);
      clienteId = null;
    }
  });

  it("CT01 - RF0031/RF0032 - Deve incluir mais de um item pela tela do produto, escolhendo a quantidade na adição", () => {
    cy.produtosParaCompra().then(([p1, p2]) => {
      cy.criarClienteViaApi().then((cliente) => {
        clienteId = cliente.id;

        cy.intercept("POST", "**/api/carrinho/*/itens").as("adicionarItem");

        cy.visitarLoja("/produto-detalhes", cliente.id, { id: p1.id });
        cy.get("#nome-produto").should("contain", p1.nome);
        cy.get("#btn-adicionar").should("not.be.disabled");
        cy.get("#qtd-produto").clear().type("2");
        cy.get("#btn-adicionar").click();
        cy.wait("@adicionarItem").its("response.statusCode").should("eq", 201);

        cy.visitarLoja("/produto-detalhes", cliente.id, { id: p2.id });
        cy.get("#nome-produto").should("contain", p2.nome);
        cy.get("#btn-adicionar").should("not.be.disabled");
        cy.get("#qtd-produto").clear().type("1");
        cy.get("#btn-adicionar").click();
        cy.wait("@adicionarItem").its("response.statusCode").should("eq", 201);

        cy.visitarLoja("/carrinho", cliente.id);
        cy.get(".item-carrinho").should("have.length", 2);

        cy.get(".item-carrinho")
          .eq(0)
          .should("contain", p1.nome)
          .find(".item-quantidade input")
          .should("have.value", "2");
        cy.get(".item-carrinho")
          .eq(1)
          .should("contain", p2.nome)
          .find(".item-quantidade input")
          .should("have.value", "1");

        cy.get("#resumo-subtotal").should(
          "contain",
          formatarBRL(arredondar(p1.preco * 2 + p2.preco)),
        );
      });
    });
  });

  it("CT02 - RF0032 - Deve alterar a quantidade de um item na visualização do carrinho", () => {
    cy.produtosParaCompra().then(([p1, p2]) => {
      cy.criarClienteViaApi().then((cliente) => {
        clienteId = cliente.id;

        cy.adicionarAoCarrinhoViaApi(cliente.id, p1.id, 1);
        cy.adicionarAoCarrinhoViaApi(cliente.id, p2.id, 1);

        cy.intercept("PUT", "**/api/carrinho/*/itens/*").as("alterarQuantidade");

        cy.visitarLoja("/carrinho", cliente.id);
        cy.get(".item-carrinho").should("have.length", 2);

        // O campo dispara a alteração quando perde o foco (evento change)
        cy.get(".item-carrinho").eq(0).find(".item-quantidade input").clear().type("3").blur();

        cy.wait("@alterarQuantidade").its("response.statusCode").should("eq", 200);

        cy.get("#resumo-subtotal").should(
          "contain",
          formatarBRL(arredondar(p1.preco * 3 + p2.preco)),
        );

        cy.request(`/api/carrinho/${cliente.id}`).then(({ body }) => {
          expect(body.itens[0].quantidade).to.eq(3);
          expect(body.itens[1].quantidade).to.eq(1);
        });
      });
    });
  });

  it("CT03 - RF0031 - Deve excluir um item do carrinho", () => {
    cy.produtosParaCompra().then(([p1, p2]) => {
      cy.criarClienteViaApi().then((cliente) => {
        clienteId = cliente.id;

        cy.adicionarAoCarrinhoViaApi(cliente.id, p1.id, 1);
        cy.adicionarAoCarrinhoViaApi(cliente.id, p2.id, 1);

        cy.intercept("DELETE", "**/api/carrinho/*/itens/*").as("removerItem");

        cy.visitarLoja("/carrinho", cliente.id);
        cy.get(".item-carrinho").should("have.length", 2);

        cy.get(".item-carrinho").eq(0).find(".item-remover").click();
        cy.wait("@removerItem").its("response.statusCode").should("eq", 200);

        cy.get(".item-carrinho").should("have.length", 1);
        cy.get(".item-carrinho").eq(0).should("contain", p2.nome);
        cy.get("#resumo-subtotal").should("contain", formatarBRL(p2.preco));
      });
    });
  });

  it("CT04 - RN0031 - Não deve permitir quantidade superior à disponível em estoque (adição e alteração)", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.criarClienteViaApi().then((cliente) => {
        clienteId = cliente.id;

        const acimaDoEstoque = Number(p1.quantidade_estoque) + 1;

        cy.request({
          method: "POST",
          url: `/api/carrinho/${cliente.id}/itens`,
          body: { produtoId: p1.id, quantidade: acimaDoEstoque },
          failOnStatusCode: false,
        }).then((resposta) => {
          expect(resposta.status).to.eq(409);
          expect(resposta.body.erro).to.include("Quantidade indisponível");
        });

        cy.adicionarAoCarrinhoViaApi(cliente.id, p1.id, 1);

        cy.request({
          method: "PUT",
          url: `/api/carrinho/${cliente.id}/itens/${p1.id}`,
          body: { quantidade: acimaDoEstoque },
          failOnStatusCode: false,
        }).then((resposta) => {
          expect(resposta.status).to.eq(409);
          expect(resposta.body.erro).to.include("Quantidade indisponível");
        });

        cy.request(`/api/carrinho/${cliente.id}`).then(({ body }) => {
          expect(body.itens[0].quantidade).to.eq(1);
        });
      });
    });
  });

  it("CT05 - RN0031 - Não deve permitir adicionar um item indisponível (sem estoque)", () => {
    // Produto com estoque 0 do próprio seed (o Filtro de Óleo)
    cy.request("/api/produtos?estoque=zerado").then(({ body }) => {
      expect(body.length, "precisa existir um produto ativo com estoque 0 no banco").to.be.greaterThan(0);
      const semEstoque = body[0];

      cy.criarClienteViaApi().then((cliente) => {
        clienteId = cliente.id;

        cy.request({
          method: "POST",
          url: `/api/carrinho/${cliente.id}/itens`,
          body: { produtoId: semEstoque.id, quantidade: 1 },
          failOnStatusCode: false,
        }).then((resposta) => {
          expect(resposta.status).to.eq(409);
          expect(resposta.body.erro).to.include("indisponível");
        });

        cy.visitarLoja("/produto-detalhes", cliente.id, { id: semEstoque.id });
        cy.get("#nome-produto").should("contain", semEstoque.nome);
        cy.get("#btn-adicionar").should("be.disabled");
      });
    });
  });
});