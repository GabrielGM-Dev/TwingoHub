const arredondar = (valor) => Math.round(valor * 100) / 100;
const formatarBRL = (valor) =>
  Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function freteEsperado({ quantidadeItens, subtotal, estado }) {
  if (subtotal >= 300) return 0;

  let frete = 15;
  if (quantidadeItens > 2) frete += (quantidadeItens - 2) * 5;
  if (String(estado).toUpperCase() !== "SP") frete += 10;

  return frete;
}

function enderecoEntrega(apelido, cidade, estado) {
  return {
    apelido,
    tipoResidencia: "casa",
    tipoLogradouro: "rua",
    logradouro: "Rua Teste",
    numero: "100",
    bairro: "Centro",
    cep: "12345678",
    cidade,
    estado,
    pais: "Brasil",
    observacoes: "",
  };
}

function pagarComCartao(cartaoId, valor) {
  cy.get(`.checkbox-cartao[value="${cartaoId}"]`).check();
  cy.get(`.valor-cartao[data-cartao-id="${cartaoId}"]`)
    .clear()
    .type(valor.toFixed(2));
}

function finalizarCompra() {
  cy.intercept("POST", "**/api/pedidos").as("criarPedido");
  cy.get(".btn-finalizar-pagamento").click();
  return cy.wait("@criarPedido");
}

describe("Compra e Pagamento", () => {
  let clienteId = null;

  afterEach(() => {
    if (clienteId) {
      cy.limparCarrinhoViaApi(clienteId);
      clienteId = null;
    }
  });

  it("CT01 - RF0033/RF0036/RF0038 - Deve concluir a compra com endereço e cartão já cadastrados e registrar o pedido como EM PROCESSAMENTO", () => {
    cy.produtosParaCompra().then(([p1, p2]) => {
      cy.prepararClienteDeCompra({ cartoes: 1 }).then(
        ({ cliente, enderecoId, cartoes }) => {
          clienteId = cliente.id;

          const itens = [
            { produto: p1, quantidade: 2 },
            { produto: p2, quantidade: 1 },
          ];

          cy.abrirPagamentoComItens(cliente.id, itens);

          cy.calcularCompraViaApi(enderecoId, itens).then(
            ({ subtotal, frete, valorCompra }) => {
              cy.get("#resumo-subtotal").should(
                "contain",
                formatarBRL(subtotal),
              );
              cy.get("#resumo-frete").should("contain", formatarBRL(frete));
              cy.get("#resumo-total").should(
                "contain",
                formatarBRL(valorCompra),
              );

              pagarComCartao(cartoes[0].id, valorCompra);

              finalizarCompra().then(({ response }) => {
                expect(response.statusCode).to.eq(201);
                expect(response.body.status).to.eq("EM_PROCESSAMENTO");
                const pedidoId = response.body.pedidoId;

                cy.url().should("include", `/confirmacao?pedidoId=${pedidoId}`);
                cy.get("#confirmacao-status").should(
                  "contain",
                  "Em Processamento",
                );
                cy.get("#confirmacao-numero-pedido").should(
                  "contain",
                  `#${pedidoId}`,
                );

                cy.request(`/api/pedidos/${pedidoId}`).then(({ body }) => {
                  expect(body.status).to.eq("EM_PROCESSAMENTO");
                  expect(body.endereco_entrega_id).to.eq(enderecoId);
                  expect(body.itens).to.have.length(2);
                  expect(Number(body.frete)).to.be.closeTo(frete, 0.01);
                  expect(Number(body.total)).to.be.closeTo(valorCompra, 0.01);
                  expect(body.pagamentos).to.have.length(1);
                  expect(body.pagamentos[0].tipo).to.eq("cartao");
                });

                cy.request(`/api/carrinho/${cliente.id}`).then(({ body }) => {
                  expect(body.itens).to.have.length(0);
                });

                cy.visitarComId("/pedidos-cliente", cliente.id);
                cy.get(".pedido-card")
                  .should("have.length", 1)
                  .and("contain", `#${pedidoId}`)
                  .and("contain", "Em Processamento");
              });
            },
          );
        },
      );
    });
  });

  it("CT02 - RF0035/RF0036 - Deve concluir a compra com novo endereço e novo cartão cadastrados durante o processo e incorporá-los ao perfil", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.prepararClienteDeCompra({ cartoes: 0 }).then(({ cliente }) => {
        clienteId = cliente.id;

        const itens = [{ produto: p1, quantidade: 2 }];

        cy.abrirPagamentoComItens(cliente.id, itens);

        cy.intercept("POST", "**/api/perfil/*/endereco").as("novoEndereco");

        cy.get("#novo-end-apelido").type("Trabalho");
        cy.get("#novo-end-tipo-residencia").select("apartamento");
        cy.get("#novo-end-tipo-logradouro").select("avenida");
        cy.get("#novo-end-logradouro").type("Paulista");
        cy.get("#novo-end-numero").type("900");
        cy.get("#novo-end-bairro").type("Bela Vista");
        cy.get("#novo-end-cep").type("01310-100");
        cy.get("#novo-end-cidade").type("Rio de Janeiro");
        cy.get("#novo-end-estado").type("RJ");
        cy.contains("button", "Adicionar endereço").click();

        cy.wait("@novoEndereco").then(({ response }) => {
          expect(response.statusCode).to.eq(200);
          const novoEnderecoId = response.body.id;

          cy.wait("@calcularFrete");
          cy.get("#select-endereco-entrega")
            .find(":selected")
            .should("contain", "Trabalho");

          cy.intercept("POST", "**/api/perfil/*/cartao").as("novoCartao");

          cy.get("#novo-cartao-numero").type("5555444433332222");
          cy.get("#novo-cartao-nome").type("CLIENTE NOVO");
          cy.get("#novo-cartao-bandeira").select("Mastercard");
          cy.contains("button", "Adicionar cartão").click();

          cy.wait("@novoCartao").its("response.statusCode").should("eq", 200);

          cy.get(".checkbox-cartao").should("have.length", 1).check();

          cy.calcularCompraViaApi(novoEnderecoId, itens).then(
            ({ valorCompra }) => {
              cy.get("#resumo-total").should(
                "contain",
                formatarBRL(valorCompra),
              );
              cy.get(".valor-cartao").clear().type(valorCompra.toFixed(2));

              finalizarCompra().then(({ response: respostaPedido }) => {
                expect(respostaPedido.statusCode).to.eq(201);
                expect(respostaPedido.body.status).to.eq("EM_PROCESSAMENTO");

                cy.request(`/api/pedidos/${respostaPedido.body.pedidoId}`).then(
                  ({ body }) => {
                    expect(body.endereco_entrega_id).to.eq(novoEnderecoId);
                  },
                );

                cy.request(`/api/perfil/${cliente.id}`).then(({ body }) => {
                  expect(body.enderecos).to.have.length(2);
                  expect(body.enderecos.map((e) => e.apelido)).to.include(
                    "Trabalho",
                  );
                  expect(body.cartoes).to.have.length(1);
                  expect(body.cartoes[0].numero_final4).to.eq("2222");
                  expect(body.cartoes[0].bandeira).to.eq("Mastercard");
                });
              });
            },
          );
        });
      });
    });
  });

  it("CT03 - RN0023 - Não deve cadastrar, durante a compra, um endereço com campo obrigatório em branco", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.prepararClienteDeCompra({ cartoes: 1 }).then(({ cliente }) => {
        clienteId = cliente.id;

        cy.abrirPagamentoComItens(cliente.id, [{ produto: p1, quantidade: 1 }]);

        cy.intercept("POST", "**/api/perfil/*/endereco").as("novoEndereco");

        cy.get("#novo-end-apelido").type("Incompleto");
        cy.get("#novo-end-logradouro").type("Rua X");

        cy.contains("button", "Adicionar endereço").click();

        cy.wait(500);
        cy.get("@novoEndereco.all").should("have.length", 0);
        cy.request(`/api/perfil/${cliente.id}`)
          .its("body.enderecos")
          .should("have.length", 1);
      });
    });
  });

  it("CT04 - RN0024 - Não deve cadastrar, durante a compra, um cartão sem todos os dados obrigatórios", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.prepararClienteDeCompra({ cartoes: 1 }).then(({ cliente }) => {
        clienteId = cliente.id;

        cy.abrirPagamentoComItens(cliente.id, [{ produto: p1, quantidade: 1 }]);

        cy.intercept("POST", "**/api/perfil/*/cartao").as("novoCartao");

        cy.get("#novo-cartao-numero").type("4111111111111111");
        cy.get("#novo-cartao-nome").type("CLIENTE TESTE");

        cy.contains("button", "Adicionar cartão").click();

        cy.wait(500);
        cy.get("@novoCartao.all").should("have.length", 0);
        cy.request(`/api/perfil/${cliente.id}`)
          .its("body.cartoes")
          .should("have.length", 1);
      });
    });
  });

  it("CT05 - RN0034 - Deve pagar com mais de um cartão de crédito, respeitando o valor mínimo de R$ 10,00 em cada um", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.prepararClienteDeCompra({ cartoes: 2 }).then(
        ({ cliente, enderecoId, cartoes }) => {
          clienteId = cliente.id;

          const itens = [{ produto: p1, quantidade: 2 }];

          cy.abrirPagamentoComItens(cliente.id, itens);

          cy.calcularCompraViaApi(enderecoId, itens).then(({ valorCompra }) => {
            cy.get("#resumo-total").should("contain", formatarBRL(valorCompra));

            const segundoCartao = 50;
            const primeiroCartao = arredondar(valorCompra - segundoCartao);

            pagarComCartao(cartoes[0].id, primeiroCartao);
            pagarComCartao(cartoes[1].id, segundoCartao);

            finalizarCompra().then(({ response }) => {
              expect(response.statusCode).to.eq(201);

              cy.request(`/api/pedidos/${response.body.pedidoId}`).then(
                ({ body }) => {
                  expect(body.status).to.eq("EM_PROCESSAMENTO");
                  expect(body.pagamentos).to.have.length(2);

                  body.pagamentos.forEach((pagamento) => {
                    expect(pagamento.tipo).to.eq("cartao");
                    expect(Number(pagamento.valor)).to.be.at.least(10);
                  });

                  const somaPagamentos = body.pagamentos.reduce(
                    (soma, p) => soma + Number(p.valor),
                    0,
                  );
                  expect(somaPagamentos).to.be.closeTo(valorCompra, 0.01);
                },
              );
            });
          });
        },
      );
    });
  });

  it("CT06 - RN0034 - Não deve aceitar um cartão com valor abaixo de R$ 10,00 quando não há cupom", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.prepararClienteDeCompra({ cartoes: 2 }).then(
        ({ cliente, enderecoId, cartoes }) => {
          clienteId = cliente.id;

          const itens = [{ produto: p1, quantidade: 2 }];

          cy.abrirPagamentoComItens(cliente.id, itens);

          cy.calcularCompraViaApi(enderecoId, itens).then(({ valorCompra }) => {
            cy.get("#resumo-total").should("contain", formatarBRL(valorCompra));

            const segundoCartao = 5;
            const primeiroCartao = arredondar(valorCompra - segundoCartao);

            pagarComCartao(cartoes[0].id, primeiroCartao);
            pagarComCartao(cartoes[1].id, segundoCartao);

            finalizarCompra().then(({ response }) => {
              expect(response.statusCode).to.eq(400);
              expect(response.body.erro).to.eq(
                "O valor mínimo por cartão é de R$ 10,00",
              );
            });

            cy.get("#erro-pagamento").should(
              "contain",
              "valor mínimo por cartão",
            );
            cy.url().should("include", "/pagamento");

            cy.request(`/api/pedidos/cliente/${cliente.id}`)
              .its("body")
              .should("have.length", 0);
          });
        },
      );
    });
  });

  it("CT07 - RN0035 - Deve permitir valor inferior a R$ 10,00 no cartão quando há cupom cobrindo o restante", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.prepararClienteDeCompra({ cartoes: 1 }).then(
        ({ cliente, enderecoId, cartoes }) => {
          clienteId = cliente.id;

          const itens = [{ produto: p1, quantidade: 1 }];

          cy.abrirPagamentoComItens(cliente.id, itens);

          cy.calcularCompraViaApi(enderecoId, itens).then(({ valorCompra }) => {
            cy.get("#resumo-total").should("contain", formatarBRL(valorCompra));

            const restanteNoCartao = 5;
            const valorDoCupom = arredondar(valorCompra - restanteNoCartao);

            cy.criarCupomViaApi(valorDoCupom).then((codigoCupom) => {
              cy.get("#input-cupom").type(codigoCupom);
              cy.contains("button", "Aplicar").click();

              cy.get(".tag-cupom-aplicado")
                .should("have.length", 1)
                .and("contain", codigoCupom);
              cy.get("#resumo-desconto").should(
                "contain",
                formatarBRL(valorDoCupom),
              );
              cy.get("#resumo-total").should(
                "contain",
                formatarBRL(restanteNoCartao),
              );

              pagarComCartao(cartoes[0].id, restanteNoCartao);

              finalizarCompra().then(({ response }) => {
                expect(response.statusCode).to.eq(201);
                expect(response.body.status).to.eq("EM_PROCESSAMENTO");

                cy.request(`/api/pedidos/${response.body.pedidoId}`).then(
                  ({ body }) => {
                    expect(Number(body.desconto)).to.be.closeTo(
                      valorDoCupom,
                      0.01,
                    );
                    expect(Number(body.total)).to.be.closeTo(
                      restanteNoCartao,
                      0.01,
                    );

                    const tipos = body.pagamentos.map((p) => p.tipo).sort();
                    expect(tipos).to.deep.eq(["cartao", "cupom_promocional"]);

                    const pagamentoCartao = body.pagamentos.find(
                      (p) => p.tipo === "cartao",
                    );
                    expect(Number(pagamentoCartao.valor)).to.eq(
                      restanteNoCartao,
                    );
                  },
                );
                cy.request({
                  url: `/api/cupons/${codigoCupom}?clienteId=${cliente.id}`,
                  failOnStatusCode: false,
                }).then((resposta) => {
                  expect(resposta.status).to.eq(400);
                  expect(resposta.body.erro).to.include("já foi utilizado");
                });
              });
            });
          });
        },
      );
    });
  });

  it("CT08 - RN0033 - Não deve permitir mais de um cupom promocional na mesma compra", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.prepararClienteDeCompra({ cartoes: 1 }).then(({ cliente }) => {
        clienteId = cliente.id;

        cy.abrirPagamentoComItens(cliente.id, [{ produto: p1, quantidade: 1 }]);

        cy.criarCupomViaApi(10).then((primeiro) => {
          cy.criarCupomViaApi(10).then((segundo) => {
            cy.get("#input-cupom").type(primeiro);
            cy.contains("button", "Aplicar").click();
            cy.get(".tag-cupom-aplicado").should("have.length", 1);

            cy.get("#input-cupom").type(segundo);
            cy.contains("button", "Aplicar").click();

            cy.get("#erro-cupom").should(
              "contain",
              "Apenas um cupom promocional",
            );
            cy.get(".tag-cupom-aplicado")
              .should("have.length", 1)
              .and("contain", primeiro);
          });
        });
      });
    });
  });

  it("CT09 - RN0036 - Deve gerar um cupom de troca com a diferença quando os cupons superam o valor da compra", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.prepararClienteDeCompra({ cartoes: 0 }).then(
        ({ cliente, enderecoId }) => {
          clienteId = cliente.id;

          const itens = [{ produto: p1, quantidade: 1 }];
          const excedente = 20;

          cy.abrirPagamentoComItens(cliente.id, itens);

          cy.calcularCompraViaApi(enderecoId, itens).then(({ valorCompra }) => {
            cy.get("#resumo-total").should("contain", formatarBRL(valorCompra));

            cy.criarCupomViaApi(arredondar(valorCompra + excedente)).then(
              (codigoCupom) => {
                cy.get("#input-cupom").type(codigoCupom);
                cy.contains("button", "Aplicar").click();
                cy.get("#resumo-excedente")
                  .should("be.visible")
                  .and("contain", "cupom de troca");
                cy.get("#resumo-total").should("contain", formatarBRL(0));
                finalizarCompra().then(({ response }) => {
                  expect(response.statusCode).to.eq(201);
                  expect(response.body.status).to.eq("EM_PROCESSAMENTO");

                  const cupomTroca = response.body.cupomTrocaGerado;
                  expect(cupomTroca, "cupom de troca gerado").to.exist;
                  expect(Number(cupomTroca.valor)).to.be.closeTo(
                    excedente,
                    0.01,
                  );

                  cy.url().should("include", "/confirmacao");
                  cy.get("#confirmacao-cupom-troca")
                    .should("be.visible")
                    .and("contain", cupomTroca.codigo);

                  cy.request(
                    `/api/cupons/${cupomTroca.codigo}?clienteId=${cliente.id}`,
                  ).then(({ body }) => {
                    expect(body.tipo).to.eq("troca");
                    expect(Number(body.valor)).to.be.closeTo(excedente, 0.01);
                  });

                  cy.request({
                    url: `/api/cupons/${codigoCupom}?clienteId=${cliente.id}`,
                    failOnStatusCode: false,
                  })
                    .its("status")
                    .should("eq", 400);
                });
              },
            );
          });
        },
      );
    });
  });

  it("CT10 - RN0036 - Não deve permitir cupom desnecessário e não deve consumir os cupons quando a compra é recusada", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.prepararClienteDeCompra({ cartoes: 0 }).then(
        ({ cliente, enderecoId }) => {
          clienteId = cliente.id;

          const itens = [{ produto: p1, quantidade: 1 }];
          const corpoItens = [
            {
              produtoId: p1.id,
              nomeProduto: p1.nome,
              quantidade: 1,
              precoUnitario: p1.preco,
            },
          ];

          cy.calcularCompraViaApi(enderecoId, itens).then(({ valorCompra }) => {
            cy.criarCupomViaApi(arredondar(valorCompra + 10)).then(
              (primeiro) => {
                cy.request("POST", "/api/pedidos", {
                  clienteId: cliente.id,
                  enderecoEntregaId: enderecoId,
                  itens: corpoItens,
                  pagamentos: [
                    { tipo: "cupom_promocional", codigoCupom: primeiro },
                  ],
                }).then(({ body }) => {
                  const troca = body.cupomTrocaGerado.codigo;

                  cy.criarCupomViaApi(arredondar(valorCompra + 50)).then(
                    (grande) => {
                      cy.request({
                        method: "POST",
                        url: "/api/pedidos",
                        failOnStatusCode: false,
                        body: {
                          clienteId: cliente.id,
                          enderecoEntregaId: enderecoId,
                          itens: corpoItens,
                          pagamentos: [
                            { tipo: "cupom_promocional", codigoCupom: grande },
                            { tipo: "cupom_troca", codigoCupom: troca },
                          ],
                        },
                      }).then((resposta) => {
                        expect(resposta.status).to.eq(400);
                        expect(resposta.body.erro).to.include(
                          "Não é necessário usar todos os cupons",
                        );
                      });

                      cy.request(
                        `/api/cupons/${grande}?clienteId=${cliente.id}`,
                      )
                        .its("status")
                        .should("eq", 200);
                      cy.request(`/api/cupons/${troca}?clienteId=${cliente.id}`)
                        .its("status")
                        .should("eq", 200);

                      cy.request(`/api/pedidos/cliente/${cliente.id}`)
                        .its("body")
                        .should("have.length", 1);
                    },
                  );
                });
              },
            );
          });
        },
      );
    });
  });

  it("CT11 - RF0034 - Deve calcular o frete pelo critério adotado (itens, estado do endereço e frete grátis a partir de R$ 300,00)", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.prepararClienteDeCompra({
        cartoes: 0,
        entregas: [
          enderecoEntrega("Casa SP", "São Paulo", "SP"),
          enderecoEntrega("Casa RJ", "Rio de Janeiro", "RJ"),
        ],
      }).then(({ cliente, enderecos }) => {
        clienteId = cliente.id;

        const casos = [
          { descricao: "1 unidade (R$ 50,00)", quantidade: 1, preco: 50 },
          { descricao: "4 unidades (R$ 200,00)", quantidade: 4, preco: 50 },
          {
            descricao: "subtotal de R$ 300,00 (frete grátis)",
            quantidade: 1,
            preco: 300,
          },
        ];

        casos.forEach((caso) => {
          enderecos.forEach((endereco) => {
            cy.request("POST", "/api/frete/calcular", {
              itens: [
                {
                  produtoId: p1.id,
                  quantidade: caso.quantidade,
                  precoUnitario: caso.preco,
                },
              ],
              enderecoEntregaId: endereco.id,
            }).then(({ body }) => {
              const esperado = freteEsperado({
                quantidadeItens: caso.quantidade,
                subtotal: caso.quantidade * caso.preco,
                estado: endereco.estado,
              });

              expect(
                Number(body.frete),
                `${caso.descricao} para ${endereco.estado}`,
              ).to.eq(esperado);
            });
          });
        });
      });
    });
  });
});
