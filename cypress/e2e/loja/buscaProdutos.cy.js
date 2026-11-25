// Barra de busca do topo ("Buscar peças..."): funciona em todas as páginas da loja que a exibem
// e leva para /categoria?busca=termo. Usa um produto que já existe no banco.

describe("Barra de busca da loja", () => {
  let produto = null;
  let termo = "";

  before(() => {
    cy.request("/api/produtos").then(({ body }) => {
      expect(body.length, "produtos ativos").to.be.greaterThan(0);
      produto = body[0];
      // Primeira palavra do nome, em maiúsculas, para provar que a busca ignora caixa
      termo = produto.nome.split(" ")[0].toUpperCase();
    });
  });

  const conferirResultado = () => {
    cy.location("pathname").should("eq", "/categoria");
    cy.location("search").should("contain", "busca=");
    cy.get("#titulo-categoria").should("contain", termo);
    cy.get("#etiqueta-busca").should("be.visible").and("contain", termo);
    cy.get(".busca-input").should("have.value", termo);
    cy.request(`/api/produtos?busca=${encodeURIComponent(termo)}`).then(({ body }) => {
      cy.get("#grid-produtos .produto-card").should("have.length", body.length);
      cy.get("#grid-produtos").should("contain", produto.nome);
    });
  };

  ["/home", "/carrinho", "/categoria"].forEach((pagina) => {
    it(`CT01 - Deve buscar com Enter a partir de ${pagina}`, () => {
      cy.visit(pagina);
      cy.get(".busca-input").clear().type(`${termo}{enter}`);
      conferirResultado();
    });
  });

  it("CT02 - Deve buscar clicando na lupa a partir do detalhe do produto", () => {
    cy.visit(`/produto-detalhes?id=${produto.id}`);
    cy.get(".busca-input").clear().type(termo);
    cy.get(".busca-btn").click();
    conferirResultado();
  });

  it("CT03 - Busca pelo topo na página de categoria deve procurar na loja inteira", () => {
    cy.request("/api/categorias").then(({ body }) => {
      const categoria = body[0];
      cy.visit(`/categoria?categorias=${categoria.id}&preco=0-50`);
      cy.get(".busca-input").clear().type(`${termo}{enter}`);
      cy.get('#lista-categorias input[name="categoria"]:checked').should("have.length", 0);
      cy.get('input[name="faixa-preco"][value=""]').should("be.checked");
      conferirResultado();
    });
  });

  it("CT04 - O x da etiqueta remove só a busca e mantém a faixa de preço", () => {
    cy.visit(`/categoria?busca=${encodeURIComponent(termo)}&preco=50-150`);
    cy.get("#btn-remover-busca").click();
    cy.get("#etiqueta-busca").should("not.be.visible");
    cy.get(".busca-input").should("have.value", "");
    cy.get('input[name="faixa-preco"][value="50-150"]').should("be.checked");
    cy.location("search").should("not.contain", "busca=");
  });

  it("CT05 - Termo sem resultado deve mostrar mensagem", () => {
    cy.visit("/categoria?busca=zzzprodutoinexistente");
    cy.get("#grid-produtos .produto-card").should("have.length", 0);
    cy.get("#sem-produtos").should("be.visible").and("contain", "zzzprodutoinexistente");
  });

  it("CT06 - Busca vazia não deve sair da página", () => {
    cy.visit("/home");
    cy.get(".busca-input").clear().type("   {enter}");
    cy.location("pathname").should("eq", "/home");
  });
});
