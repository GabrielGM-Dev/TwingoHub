// OPCIONAL e VISUAL. Este arquivo só passa com a validação automática LIGADA, o oposto dos outros.
// Para rodá-lo: no .env coloque VALIDACAO_PAGAMENTO_MS=6000, reinicie o servidor e rode só este arquivo.
// Com VALIDACAO_PAGAMENTO_MS=-1 ele falha de propósito (o pedido nunca sai de EM PROCESSAMENTO).
// Depois volte o .env para -1 antes de rodar as outras suítes.
//
// O que se vê: o cliente abre Meus Pedidos com o pedido EM PROCESSAMENTO e, sem ninguém clicar,
// a própria tela se atualiza e mostra o pedido Aprovado.

describe("Validação Automática do Pagamento", () => {
  it("CT01 - RF0038/RN0037/RN0038 - O pedido nasce EM PROCESSAMENTO e sai sozinho dessa situação, aprovado e com baixa em estoque", () => {
    cy.produtosParaCompra().then(([p1]) => {
      cy.estoqueDoProduto(p1.id).then((estoqueInicial) => {
        cy.criarPedidoParaTeste({ itens: [{ produto: p1, quantidade: 1 }] }).then(({ cliente, statusInicial }) => {
          // RF0038: ao finalizar, EM PROCESSAMENTO
          expect(statusInicial).to.eq("EM_PROCESSAMENTO");

          cy.visitarComId("/pedidos-cliente", cliente.id);
          cy.get(".pedido-card").should("contain", "Em Processamento");
          cy.pausa();

          // RN0038: sem ninguém clicar, a tela se atualiza e mostra a aprovação
          cy.get(".pedido-card", { timeout: 40000 }).should("contain", "Aprovada");
          cy.pausa();

          // RN0028: a baixa em estoque acontece junto com a aprovação
          cy.conferirEstoqueNaTela(p1, estoqueInicial - 1);

          // Limpeza pela tela: o cliente cancela e o estoque volta
          cy.cancelarPeloCliente(cliente);
          cy.conferirEstoqueNaTela(p1, estoqueInicial);
        });
      });
    });
  });
});