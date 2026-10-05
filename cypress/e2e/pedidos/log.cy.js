// OPCIONAL: só funciona se você adicionar a rota GET /api/logs (veja a mensagem).
// Se preferir não criar a rota, apague este arquivo e mostre "SELECT * FROM logs" no Workbench na apresentação.

describe("Log de Operações (RNF0012)", () => {
  it("CT01 - RNF0012 - Deve registrar log das operações de escrita da compra (pedido e uso de cupom)", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.prepararClienteDeCompra({ cartoes: 0 }).then(({ cliente, enderecoId }) => {
        const itens = [{ produto: p1, quantidade: 1 }];

        cy.calcularCompraViaApi(enderecoId, itens).then(({ valorCompra }) => {
          // Cupom com o valor exato da compra: o pedido é pago só com ele
          cy.criarCupomViaApi(valorCompra).then((codigoCupom) => {
            cy.request("POST", "/api/pedidos", {
              clienteId: cliente.id,
              enderecoEntregaId: enderecoId,
              itens: [
                { produtoId: p1.id, nomeProduto: p1.nome, quantidade: 1, precoUnitario: p1.preco },
              ],
              pagamentos: [{ tipo: "cupom_promocional", codigoCupom }],
            }).then(({ status }) => {
              expect(status).to.eq(201);

              cy.request(`/api/logs?usuario=cliente-${cliente.id}`).then(({ body: logs }) => {
                const acoes = logs.map((log) => log.acao);

                expect(acoes).to.include("CRIAR_PEDIDO");
                expect(acoes).to.include("UTILIZAR_CUPOM");

                // Cada log guarda quem fez, em qual tabela e quando
                logs.forEach((log) => {
                  expect(log.usuario).to.eq(`cliente-${cliente.id}`);
                  expect(log.tabela_afetada).to.be.a("string").and.not.be.empty;
                  expect(log.criado_em).to.be.a("string").and.not.be.empty;
                });
              });
            });
          });
        });
      });
    });
  });
});