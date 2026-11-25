// Filtro por categoria da loja (/categoria). Usa as categorias e produtos que já existem no banco,
// comparando a tela com o que a API devolve para o mesmo filtro.

const nomesNaTela = () =>
  cy.get("#grid-produtos .produto-card h3").then(($h3) => [...$h3].map((h) => h.textContent.trim()).sort());

const nomesDaApi = (query) =>
  cy.request(`/api/produtos?${query}`).then(({ body }) => body.map((p) => p.nome).sort());

describe("Filtro de produtos por categoria", () => {
  let categorias = [];

  before(() => {
    cy.request("/api/categorias").then(({ body }) => {
      // Só usa categorias que têm produto ativo, senão a tela fica vazia e o teste não prova nada
      categorias = body.filter((c) => Number(c.total_produtos) > 0);
      expect(categorias.length, "categorias com produtos ativos").to.be.greaterThan(1);
    });
  });

  it("CT01 - Deve listar as categorias do banco no filtro lateral e no menu do topo", () => {
    cy.visit("/categoria");
    categorias.forEach((c) => {
      cy.get(`#lista-categorias input[name="categoria"][value="${c.id}"]`).should("exist");
      cy.get(".dropdown-conteudo a").should("contain", c.nome);
    });
  });

  it("CT02 - Deve mostrar apenas os produtos da categoria marcada", () => {
    const [categoria] = categorias;
    cy.intercept("GET", "**/api/produtos?*").as("produtos");

    cy.visit("/categoria");
    cy.wait("@produtos");
    cy.get(`#lista-categorias input[value="${categoria.id}"]`).check();
    cy.wait("@produtos");

    cy.get("#titulo-categoria").should("have.text", categoria.nome);
    cy.location("search").should("contain", `categorias=${categoria.id}`);
    nomesDaApi(`categorias=${categoria.id}`).then((esperados) => {
      expect(esperados.length).to.eq(Number(categoria.total_produtos));
      nomesNaTela().should("deep.equal", esperados);
    });
  });

  it("CT03 - Com duas categorias marcadas deve mostrar produtos de qualquer uma delas", () => {
    const [a, b] = categorias;
    cy.visit(`/categoria?categorias=${a.id},${b.id}`);

    cy.get(`#lista-categorias input[value="${a.id}"]`).should("be.checked");
    cy.get(`#lista-categorias input[value="${b.id}"]`).should("be.checked");
    nomesDaApi(`categorias=${a.id},${b.id}`).then((esperados) => {
      cy.get("#grid-produtos .produto-card").should("have.length", esperados.length);
      nomesNaTela().should("deep.equal", esperados);
    });
  });

  it("CT04 - Link por nome e endereço antigo /motor devem abrir a categoria já filtrada", () => {
    const categoria = categorias[0];
    cy.visit(`/categoria?nome=${encodeURIComponent(categoria.nome)}`);
    cy.get(`#lista-categorias input[value="${categoria.id}"]`).should("be.checked");
    cy.get("#titulo-categoria").should("have.text", categoria.nome);

    cy.visit("/motor");
    cy.location("pathname").should("eq", "/categoria");
    cy.location("search").should("contain", "nome=Motor");
  });

  it("CT05 - Limpar filtros deve voltar a mostrar todos os produtos ativos", () => {
    const [categoria] = categorias;
    cy.visit(`/categoria?categorias=${categoria.id}&preco=0-50`);
    cy.get("#btn-limpar-filtro").click();

    cy.get('#lista-categorias input[name="categoria"]:checked').should("have.length", 0);
    cy.get('input[name="faixa-preco"][value=""]').should("be.checked");
    cy.get("#titulo-categoria").should("have.text", "Todos os produtos");
    nomesDaApi("").then((esperados) => {
      cy.get("#grid-produtos .produto-card").should("have.length", esperados.length);
    });
  });

  it("CT06 - Faixas de preço não devem se sobrepor (o máximo de cada faixa fica de fora)", () => {
    cy.intercept("GET", "/api/produtos?*").as("produtos");

    cy.visit("/categoria?preco=0-50");
    cy.wait("@produtos").its("request.url").should((url) => {
      const query = new URL(url).searchParams;
      expect(query.get("precoMin")).to.eq("0");
      expect(query.get("precoMax")).to.eq("49.99");
    });

    cy.get('input[name="faixa-preco"][value="50-150"]').check();
    cy.wait("@produtos").its("request.url").should((url) => {
      const query = new URL(url).searchParams;
      expect(query.get("precoMin")).to.eq("50");
      expect(query.get("precoMax")).to.eq("149.99");
    });

    cy.get('input[name="faixa-preco"][value="150-"]').check();
    cy.wait("@produtos").its("request.url").should((url) => {
      const query = new URL(url).searchParams;
      expect(query.get("precoMin")).to.eq("150");
      expect(query.get("precoMax")).to.eq(null);
    });
  });
});
