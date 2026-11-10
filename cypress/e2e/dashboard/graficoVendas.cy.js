const MESES = ["Jan/26", "Fev/26", "Mar/26", "Abr/26", "Mai/26", "Jun/26"];
const ESPERADO = [
  [200, 400, 500, 0, 100, 200], 
  [250, 0, 500, 250, 0, 750], 
  [0, 200, 50, 100, 300, 0], 
];

function mesTexto(indice) {
  return `${Math.floor(indice / 12)}-${String((indice % 12) + 1).padStart(2, "0")}`;
}

function indiceDoMesAtual() {
  const hoje = new Date();
  return hoje.getFullYear() * 12 + hoje.getMonth();
}

function abrirDashboard() {
  cy.visit("/admin/dashboard?perfil=administrador");
  cy.get(".cat-checkbox").should("have.length.at.least", 3);
  cy.get("#tempo-consulta").should("contain", "ms");
}

function selecionarCategorias(posicoes) {
  cy.get(".cat-checkbox").uncheck();
  posicoes.forEach((posicao) => cy.get(".cat-checkbox").eq(posicao).check());
}

function consultar(inicio, fim) {
  
  cy.document().then((doc) => {
    const antiga = doc.getElementById("grafico-congelado");
    if (antiga) antiga.remove();
  });
  cy.get("#data-inicio").invoke("val", inicio);
  cy.get("#data-fim").invoke("val", fim);
  cy.contains("button", "Gerar gráfico").click();
}

function totalDoMesAtual() {
  const atual = indiceDoMesAtual();

  return cy.request(`/api/admin/vendas/categorias?perfil=administrador`).then(({ body: categorias }) => {
    const ids = categorias.map((categoria) => categoria.id).join(",");

    return cy
      .request(
        `/api/admin/vendas/historico?perfil=administrador&inicio=${mesTexto(atual - 1)}&fim=${mesTexto(atual)}&categorias=${ids}`,
      )
      .then(({ body }) => {
        const ultimoMes = body.meses.length - 1;
        return body.categorias.reduce((soma, categoria) => soma + categoria.valores[ultimoMes], 0);
      });
  });
}

function criarPedido(produto, quantidade) {
  return cy.prepararClienteDeCompra({ cartoes: 1 }).then(({ cliente, enderecoId, cartoes }) => {
    const itens = [{ produto, quantidade }];

    return cy.calcularCompraViaApi(enderecoId, itens).then(({ valorCompra }) => {
      return cy
        .request("POST", "/api/pedidos", {
          clienteId: cliente.id,
          enderecoEntregaId: enderecoId,
          itens: [{ produtoId: produto.id, nomeProduto: produto.nome, quantidade, precoUnitario: produto.preco }],
          pagamentos: [{ tipo: "cartao", cartaoId: cartoes[0].id, numeroFinal4: "4321", valor: valorCompra }],
        })
        .then(({ body }) => ({ cliente, pedidoId: body.pedidoId }));
    });
  });
}


const PAUSA_VISUAL_MS = 0;
const ESPERA_ANIMACAO_MS = 0;
const TIRAR_FOTO = !Cypress.config("isInteractive");
function congelarGrafico() {
  
  cy.window().then((win) => {
    const grafico = win.Chart.getChart("grafico-pedidos");
    grafico.stop();
    grafico.update("none");
  });
  if (ESPERA_ANIMACAO_MS > 0) cy.wait(ESPERA_ANIMACAO_MS);

  cy.get("#grafico-pedidos").then(($canvas) => {
    const canvas = $canvas[0];
    const doc = canvas.ownerDocument;
    const pai = canvas.parentElement;
    pai.style.position = "relative";

    let imagem = doc.getElementById("grafico-congelado");
    if (!imagem) {
      imagem = doc.createElement("img");
      imagem.id = "grafico-congelado";
      imagem.alt = "Gráfico de vendas por categoria";
      pai.appendChild(imagem);
    }
    imagem.src = canvas.toDataURL("image/png");
    imagem.style.cssText =
      `position:absolute; pointer-events:none; left:${canvas.offsetLeft}px; top:${canvas.offsetTop}px;` +
      `width:${canvas.offsetWidth}px; height:${canvas.offsetHeight}px;`;
  });

  cy.get("#grafico-congelado").should("be.visible");
}

function mostrarGrafico(nomeDaFoto) {
  cy.get("#grafico-pedidos").scrollIntoView({ offset: { top: -260, left: 0 } });
  congelarGrafico();
  if (nomeDaFoto && TIRAR_FOTO) cy.get("#area-grafico").screenshot(nomeDaFoto, { overwrite: true, padding: 8 });
  if (PAUSA_VISUAL_MS > 0) cy.wait(PAUSA_VISUAL_MS);
}

describe("Gráfico de Vendas por Categoria", () => {
  beforeEach(() => {
    cy.viewport(1440, 900);
  });

  it("CT01 - RF0055 - Deve consultar uma categoria no período, com o total mensal igual à soma das vendas ENTREGUE", () => {
    abrirDashboard();
    selecionarCategorias([0]);
    consultar("2026-01", "2026-06");

    cy.window().should((win) => {
      const dados = win.Chart.getChart("grafico-pedidos").data;

      expect(Array.from(dados.labels)).to.deep.eq(MESES);
      expect(dados.datasets).to.have.length(1);
      expect(Array.from(dados.datasets[0].data)).to.deep.eq(ESPERADO[0]);
    });
    mostrarGrafico("CT01-uma-categoria");
  });

  it("CT02 - RF0055 - Deve comparar três categorias no mesmo período", () => {
    abrirDashboard();
    selecionarCategorias([0, 1, 2]);
    consultar("2026-01", "2026-06");

    cy.window().should((win) => {
      const dados = win.Chart.getChart("grafico-pedidos").data;

      expect(dados.datasets).to.have.length(3);
      expect(Array.from(dados.datasets[0].data)).to.deep.eq(ESPERADO[0]);
      expect(Array.from(dados.datasets[1].data)).to.deep.eq(ESPERADO[1]);
      expect(Array.from(dados.datasets[2].data)).to.deep.eq(ESPERADO[2]);

      const nomes = dados.datasets.map((linha) => linha.label);
      expect(new Set(nomes).size).to.eq(3);
    });

    cy.get(".cat-checkbox:checked").should("have.length", 3);
    cy.window().should((win) => {
      expect(win.Chart.getChart("grafico-pedidos").legend.legendItems).to.have.length(3);
    });
    mostrarGrafico("CT02-tres-categorias");
  });

  it("CT03 - RNF0043 - Deve apresentar o resultado em gráfico de linhas, com os valores em reais agrupados por mês", () => {
    abrirDashboard();
    selecionarCategorias([0, 1]);
    consultar("2026-01", "2026-06");

    cy.get("#grafico-pedidos").should("be.visible");

    cy.window().should((win) => {
      const grafico = win.Chart.getChart("grafico-pedidos");

      expect(grafico.config.type).to.eq("line");
      expect(Array.from(grafico.data.labels)).to.deep.eq(MESES);
      expect(grafico.options.plugins.legend.position).to.eq("bottom");

      const rotuloDoEixo = grafico.options.scales.y.ticks.callback(1500);
      expect(rotuloDoEixo.replace(/\u00a0/g, " ")).to.eq("R$ 1.500,00");

      const dica = grafico.options.plugins.tooltip.callbacks.label({ dataset: { label: "Motor" }, parsed: { y: 250 } });
      expect(dica.replace(/\u00a0/g, " ")).to.eq("Motor: R$ 250,00");
    });
    mostrarGrafico("CT03-grafico-de-linhas");
  });

  it("CT04 - RF0055 - Deve mostrar um novo resultado ao alterar a data de início ou a de fim", () => {
    abrirDashboard();
    selecionarCategorias([0]);

    consultar("2026-01", "2026-06");
    cy.window().should((win) => {
      const dados = win.Chart.getChart("grafico-pedidos").data;
      expect(Array.from(dados.labels)).to.deep.eq(MESES);
      expect(Array.from(dados.datasets[0].data)).to.deep.eq([200, 400, 500, 0, 100, 200]);
    });

    consultar("2026-03", "2026-06");
    cy.window().should((win) => {
      const dados = win.Chart.getChart("grafico-pedidos").data;
      expect(Array.from(dados.labels)).to.deep.eq(["Mar/26", "Abr/26", "Mai/26", "Jun/26"]);
      expect(Array.from(dados.datasets[0].data)).to.deep.eq([500, 0, 100, 200]);
    });

    consultar("2026-03", "2026-04");
    cy.window().should((win) => {
      const dados = win.Chart.getChart("grafico-pedidos").data;
      expect(Array.from(dados.labels)).to.deep.eq(["Mar/26", "Abr/26"]);
      expect(Array.from(dados.datasets[0].data)).to.deep.eq([500, 0]);
    });
    mostrarGrafico("CT04-mar-a-abr");
  });

  it("CT05 - Não deve contabilizar no gráfico uma compra com status diferente de ENTREGUE", () => {
    cy.produtosParaCompra().then(([p1]) => {
      totalDoMesAtual().then((antes) => {
        criarPedido(p1, 2).then(({ pedidoId }) => {
          totalDoMesAtual().should("eq", antes);

          cy.request("POST", `/api/admin/pedidos/${pedidoId}/validar-pagamento`);
          totalDoMesAtual().should("eq", antes);

          cy.request("PATCH", `/api/admin/pedidos/${pedidoId}/despachar`);
          totalDoMesAtual().should("eq", antes);
        });
      });
    });
  });

  it("CT06 - Deve refletir na consulta seguinte a compra que passa a ENTREGUE dentro do período", () => {
    cy.produtosParaCompra().then(([p1]) => {
      totalDoMesAtual().then((antes) => {
        criarPedido(p1, 2).then(({ pedidoId }) => {
          cy.request("POST", `/api/admin/pedidos/${pedidoId}/validar-pagamento`);
          cy.request("PATCH", `/api/admin/pedidos/${pedidoId}/despachar`);

          totalDoMesAtual().should("eq", antes);

          cy.request("PATCH", `/api/admin/pedidos/${pedidoId}/entregar`);

          totalDoMesAtual().then((depois) => {
            expect(depois, "total do mês depois da entrega").to.be.greaterThan(antes);

            cy.visit(`/admin/dashboard?perfil=administrador`);
            cy.get(".cat-checkbox").should("have.length.at.least", 3).check();
            cy.get("#tempo-consulta").should("contain", "ms");
            cy.contains("button", "Gerar gráfico").click();

            cy.window().should((win) => {
              const linhas = win.Chart.getChart("grafico-pedidos").data.datasets;
              const somaDoUltimoMes = linhas.reduce((soma, linha) => soma + Number(linha.data[linha.data.length - 1]), 0);

              expect(somaDoUltimoMes).to.be.closeTo(depois, 0.01);
            });
            mostrarGrafico("CT06-pedido-entregue");
          });
        });
      });
    });
  });

  it("CT07 - Deve permitir o gráfico ao administrador e negar a quem não é administrador", () => {
    const categorias = "/api/admin/vendas/categorias";

    cy.request({ url: categorias, failOnStatusCode: false }).its("status").should("eq", 401);
    cy.request({ url: `${categorias}?perfil=cliente`, failOnStatusCode: false }).its("status").should("eq", 403);
    cy.request(`${categorias}?perfil=administrador`).its("status").should("eq", 200);

    cy.visit("/login");
    cy.get("#Email").type("1");
    cy.get("#Senha").type("1");
    cy.get("#form-login").submit();
    cy.url().should("include", "/home");

    cy.visit("/admin/dashboard");
    cy.get("#acesso-negado").should("be.visible").and("contain", "administrador");
    cy.get("#area-grafico").should("not.be.visible");
    cy.get("#grafico-pedidos").should("not.be.visible");

    cy.visit("/login");
    cy.get("#Email").type("2");
    cy.get("#Senha").type("2");
    cy.get("#form-login").submit();
    cy.url().should("include", "/admin/dashboard");

    cy.get("#acesso-negado").should("not.be.visible");
    cy.get("#area-grafico").should("be.visible");
    cy.contains("h2", "Vendas por categoria").should("be.visible");
    cy.get("#grafico-pedidos").should("be.visible");
    mostrarGrafico("CT07-administrador");
  });

  it("CT08 - RNF0011 - Deve responder a consulta em até 1 segundo, mesmo com 24 meses e todas as categorias", () => {
    const atual = indiceDoMesAtual();

    cy.request(`/api/admin/vendas/categorias?perfil=administrador`).then(({ body: categorias }) => {
      const ids = categorias.map((categoria) => categoria.id).join(",");

      cy.request(
        `/api/admin/vendas/historico?perfil=administrador&inicio=${mesTexto(atual - 24)}&fim=${mesTexto(atual)}&categorias=${ids}`,
      ).then(
        (resposta) => {
          expect(resposta.status).to.eq(200);
          expect(resposta.body.meses).to.have.length(25);
          expect(resposta.duration, "tempo da consulta em ms").to.be.lessThan(1000);
        },
      );
    });

    cy.visit(`/admin/dashboard?perfil=administrador`);
    cy.get(".cat-checkbox").should("have.length.at.least", 3).check();
    cy.get("#tempo-consulta").should("contain", "ms");
    cy.get("#data-inicio").invoke("val", mesTexto(atual - 24));
    cy.get("#data-fim").invoke("val", mesTexto(atual));
    cy.contains("button", "Gerar gráfico").click();

    cy.get("#tempo-consulta")
      .should("contain", "Consulta concluída em")
      .invoke("text")
      .then((texto) => {
        const milissegundos = Number(texto.match(/\d+/)[0]);
        expect(milissegundos, "tempo mostrado na tela").to.be.lessThan(1000);
      });
    mostrarGrafico("CT08-24-meses");
  });

  it("CT09 - RF0058 - Deve exportar para planilha os dados do gráfico (período, categoria e valor de vendas)", () => {
    abrirDashboard();
    selecionarCategorias([0, 1]);
    consultar("2026-01", "2026-06");

    cy.window().should((win) => {
      const dados = win.Chart.getChart("grafico-pedidos").data;

      expect(Array.from(dados.labels)).to.deep.eq(MESES);
      expect(dados.datasets).to.have.length(2);
    });

    cy.window().then((win) => {
      cy.stub(win.XLSX, "writeFile").as("gravarPlanilha");
    });
    cy.contains("button", "Exportar para Excel").click();
    cy.get("@gravarPlanilha").should("have.been.calledOnce");

    cy.window().then((win) => {
      const [pasta, nomeDoArquivo] = win.XLSX.writeFile.firstCall.args;
      const linhas = win.XLSX.utils.sheet_to_json(pasta.Sheets[pasta.SheetNames[0]], { header: 1 });
      const categorias = win.Chart.getChart("grafico-pedidos").data.datasets;

      expect(nomeDoArquivo).to.eq("vendas-por-categoria_2026-01_a_2026-06.xlsx");
      expect(linhas[0]).to.deep.eq(["Período", "Categoria", "Valor de vendas (R$)"]);
      expect(linhas).to.have.length(1 + 6 * 2);

      MESES.forEach((mes, m) => {
        categorias.forEach((categoria, c) => {
          expect(linhas[1 + m * 2 + c]).to.deep.eq([mes, categoria.label, ESPERADO[c][m]]);
        });
      });
    });
    mostrarGrafico("CT09-exportar");
  });
});