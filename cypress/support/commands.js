// ***********************************************
// This example commands.js shows you how to
// create various custom commands and overwrite
// existing commands.
//
// For more comprehensive examples of custom
// commands please read more here:
// https://on.cypress.io/custom-commands
// ***********************************************
//
//
// -- This is a parent command --
// Cypress.Commands.add('login', (email, password) => { ... })
//
//
// -- This is a child command --
// Cypress.Commands.add('drag', { prevSubject: 'element'}, (subject, options) => { ... })
//
//
// -- This is a dual command --
// Cypress.Commands.add('dismiss', { prevSubject: 'optional'}, (subject, options) => { ... })
//
//
// -- This will overwrite an existing command --
// Cypress.Commands.overwrite('visit', (originalFn, url, options) => { ... })

// ===================================================================
// cy.criarClienteViaApi(overrides)
//
// Cadastra um cliente diretamente pela API (POST /api/clientes) em vez
// de preencher o formulário de cadastro na tela. O formulário em si já
// é testado a fundo em cadastroClientes.cy.js, então os testes de
// editar/listar/inativar só precisam de UM cliente válido existente —
// não precisam repetir todos os campos de cadastro.
//
// Retorna (encadeável com .then) o objeto do cliente enviado, acrescido
// de "id" e "codigo", que são obtidos consultando GET /api/clientes
// logo em seguida (o POST não devolve o id criado).
// ===================================================================
Cypress.Commands.add("criarClienteViaApi", (overrides = {}) => {
  const timestamp = Date.now() + Math.floor(Math.random() * 1000);

  const clientePadrao = {
    nome: `Cliente Teste ${timestamp}`,
    genero: "masculino",
    dataNascimento: "2000-01-01",
    cpf: `${timestamp}`.slice(-11),
    telefone: "(11) 999999999",
    email: `cliente${timestamp}@email.com`,
    senha: "Teste@123",
    confirmarSenha: "Teste@123",
    cobranca: {
      tipoResidencia: "Casa",
      tipoLogradouro: "Rua",
      logradouro: "Rua Teste",
      numero: "100",
      bairro: "Centro",
      cep: "12345678",
      cidade: "São Paulo",
      estado: "SP",
      pais: "Brasil",
      observacoes: "",
    },
    entregas: [
      {
        apelido: "Casa",
        tipoResidencia: "Casa",
        tipoLogradouro: "Rua",
        logradouro: "Rua Teste",
        numero: "100",
        bairro: "Centro",
        cep: "12345678",
        cidade: "São Paulo",
        estado: "SP",
        pais: "Brasil",
        observacoes: "",
      },
    ],
    cartoes: [],
  };

  const cliente = { ...clientePadrao, ...overrides };

  return cy.request("POST", "/api/clientes", cliente).then(() => {
    return cy.request("GET", "/api/clientes").then((resposta) => {
      const criado = resposta.body.find((item) => item.email === cliente.email);

      expect(criado, "cliente recém-criado deve aparecer em GET /api/clientes").to
        .exist;

      return { ...cliente, id: criado.id, codigo: criado.codigo };
    });
  });
});

// COLE NO FINAL de cypress/support/commands.js (junto do criarClienteViaApi).
// Usa só a API e a tela: não precisa de cy.task nem de mexer no cypress.config.js.

const arredondarCentavos = (valor) => Math.round(valor * 100) / 100;

// Abre uma página que usa o loja.js (carrinho e detalhes do produto).
// O cliente vai em vários nomes de parâmetro porque, na tela de detalhes, "id" é o id do PRODUTO.
// Depois confere se a tela está mesmo usando o cliente do teste; se não estiver, o erro diz onde olhar.
Cypress.Commands.add("visitarLoja", (caminho, clienteId, extras = {}) => {
  const parametros = new URLSearchParams(extras);
  parametros.set("clienteId", clienteId);
  parametros.set("cliente", clienteId);
  if (!parametros.has("id")) parametros.set("id", clienteId);

  cy.visit(`${caminho}?${parametros.toString()}`);

  cy.window().then((win) => {
    expect(typeof win.obterClienteId, "a página carrega o loja.js").to.eq("function");
    expect(
      String(win.obterClienteId()),
      "cliente usado pela tela (confira obterClienteId() no loja.js)",
    ).to.eq(String(clienteId));
  });
});

// Páginas que recebem o cliente em ?id= (pagamento, perfil, pedidos)
Cypress.Commands.add("visitarComId", (caminho, clienteId) => {
  cy.visit(`${caminho}?id=${clienteId}`);
});

// Dois produtos ativos com estoque confortável, do próprio catálogo. Devolve [{...produto, preco}]
Cypress.Commands.add("produtosParaCompra", () => {
  return cy.request("/api/produtos").then(({ body }) => {
    const aptos = body
      .filter((p) => p.ativo && Number(p.quantidade_estoque) >= 10)
      .map((p) => ({ ...p, preco: Number(p.valor_venda) }));

    expect(aptos.length, "o banco precisa ter 2 produtos ativos com estoque >= 10").to.be.at.least(2);

    return aptos.slice(0, 2);
  });
});

// Cliente com N cartões (0 a 2). Devolve { cliente, enderecoId, enderecos, cartoes } com os ids reais do banco
Cypress.Commands.add("prepararClienteDeCompra", ({ cartoes = 1, entregas } = {}) => {
  const modelosCartao = [
    { numeroFinal4: "4321", bandeira: "Visa" },
    { numeroFinal4: "8890", bandeira: "Mastercard" },
  ];

  const overrides = {
    cartoes: Array.from({ length: cartoes }, (_, i) => ({
      ...modelosCartao[i],
      nomeImpresso: "CLIENTE TESTE",
      validadeMes: "05",
      validadeAno: "2029",
      preferencial: i === 0,
    })),
  };
  if (entregas) overrides.entregas = entregas;

  return cy.criarClienteViaApi(overrides).then((cliente) => {
    return cy.request(`/api/perfil/${cliente.id}`).then(({ body }) => ({
      cliente,
      enderecoId: body.enderecos[0].id,
      enderecos: body.enderecos,
      cartoes: body.cartoes,
    }));
  });
});

// Cupom promocional novo, com código único (POST /api/cupons). Devolve o código.
let contadorCupons = 0;
Cypress.Commands.add("criarCupomViaApi", (valor) => {
  contadorCupons += 1;
  const codigo = `TESTE-${Date.now()}-${contadorCupons}`;

  return cy.request("POST", "/api/cupons", { codigo, valor }).then(() => codigo);
});

Cypress.Commands.add("adicionarAoCarrinhoViaApi", (clienteId, produtoId, quantidade) => {
  return cy.request("POST", `/api/carrinho/${clienteId}/itens`, { produtoId, quantidade });
});

// Esvazia o carrinho para os itens de um teste não ficarem reservando estoque nos próximos
Cypress.Commands.add("limparCarrinhoViaApi", (clienteId) => {
  cy.request(`/api/carrinho/${clienteId}`).then(({ body }) => {
    body.itens.forEach((item) => {
      cy.request("DELETE", `/api/carrinho/${clienteId}/itens/${item.produtoId}`);
    });
  });
});

// Subtotal, frete e valor da compra, pela mesma rota de frete que a tela de pagamento usa.
// itens: [{ produto, quantidade }]
Cypress.Commands.add("calcularCompraViaApi", (enderecoId, itens) => {
  const corpo = itens.map(({ produto, quantidade }) => ({
    produtoId: produto.id,
    quantidade,
    precoUnitario: produto.preco,
  }));

  return cy
    .request("POST", "/api/frete/calcular", { itens: corpo, enderecoEntregaId: enderecoId })
    .then(({ body }) => {
      const subtotal = arredondarCentavos(
        itens.reduce((soma, { produto, quantidade }) => soma + produto.preco * quantidade, 0),
      );
      const frete = Number(body.frete);

      return { subtotal, frete, valorCompra: arredondarCentavos(subtotal + frete) };
    });
});

// Caminho real do cliente: itens no carrinho -> tela do carrinho -> "Finalizar compra" -> tela de pagamento.
// Passar pelo carrinho é o que grava os itens para o checkout (o carrinho.js espelha o carrinho do banco).
Cypress.Commands.add("abrirPagamentoComItens", (clienteId, itens) => {
  itens.forEach(({ produto, quantidade }) => {
    cy.adicionarAoCarrinhoViaApi(clienteId, produto.id, quantidade);
  });

  cy.intercept("POST", "**/api/frete/calcular").as("calcularFrete");

  cy.visitarLoja("/carrinho", clienteId);
  cy.get(".item-carrinho").should("have.length", itens.length);
  cy.get("#btn-finalizar").click();

  cy.url().should("include", "/pagamento");
  cy.wait("@calcularFrete");
  cy.get("#select-endereco-entrega option").should("have.length.greaterThan", 0);
});

// COLE NO FINAL de cypress/support/commands.js (depois dos comandos de vendas).
// Comandos da etapa de status do pedido, troca e cancelamento. Só usam a API.
//
// IMPORTANTE: estes comandos esperam o pedido parado em EM PROCESSAMENTO até o teste mandar validar.
// Por isso, rode o servidor com a validação automática desligada: VALIDACAO_PAGAMENTO_MS=-1 no .env.

// Estoque real do produto (coluna quantidade_estoque)
Cypress.Commands.add("estoqueDoProduto", (produtoId) => {
  return cy.request(`/api/produtos/${produtoId}`).then(({ body }) => Number(body.quantidade_estoque));
});

Cypress.Commands.add("statusDoPedido", (pedidoId) => {
  return cy.request(`/api/pedidos/${pedidoId}`).then(({ body }) => body.status);
});

// Cliente novo, com 1 cartão, e um pedido EM_PROCESSAMENTO pago só com esse cartão.
// itens: [{ produto, quantidade }].  numeroFinal4 "0000" faz a operadora simulada recusar (RN0037).
// Devolve { cliente, enderecoId, valorCompra, pedidoId, itensPedido, statusInicial }
// (itensPedido já traz o id de cada item, necessário para solicitar troca)
Cypress.Commands.add("criarPedidoParaTeste", ({ itens, numeroFinal4 = "4321" }) => {
  const cartao = {
    numeroFinal4,
    nomeImpresso: "CLIENTE TESTE",
    bandeira: "Visa",
    validadeMes: "05",
    validadeAno: "2029",
    preferencial: true,
  };

  return cy.criarClienteViaApi({ cartoes: [cartao] }).then((cliente) => {
    return cy.request(`/api/perfil/${cliente.id}`).then(({ body: perfil }) => {
      const enderecoId = perfil.enderecos[0].id;
      const cartaoId = perfil.cartoes[0].id;

      return cy.calcularCompraViaApi(enderecoId, itens).then(({ valorCompra }) => {
        const corpo = {
          clienteId: cliente.id,
          enderecoEntregaId: enderecoId,
          itens: itens.map(({ produto, quantidade }) => ({
            produtoId: produto.id,
            nomeProduto: produto.nome,
            quantidade,
            precoUnitario: produto.preco,
          })),
          pagamentos: [{ tipo: "cartao", cartaoId, numeroFinal4, valor: valorCompra }],
        };

        return cy.request("POST", "/api/pedidos", corpo).then(({ body }) => {
          return cy.request(`/api/pedidos/${body.pedidoId}`).then(({ body: pedido }) => ({
            cliente,
            enderecoId,
            valorCompra,
            pedidoId: body.pedidoId,
            itensPedido: pedido.itens,
            statusInicial: pedido.status,
          }));
        });
      });
    });
  });
});

// Ações do admin e do cliente sobre o pedido
Cypress.Commands.add("validarPagamento", (pedidoId) => {
  return cy.request("POST", `/api/admin/pedidos/${pedidoId}/validar-pagamento`);
});

Cypress.Commands.add("despacharPedido", (pedidoId) => {
  return cy.request("PATCH", `/api/admin/pedidos/${pedidoId}/despachar`);
});

Cypress.Commands.add("cancelarPedido", (pedidoId, clienteId) => {
  return cy.request("PATCH", `/api/pedidos/${pedidoId}/cancelar`, { clienteId });
});

// EM_PROCESSAMENTO -> APROVADA -> EM_TRANSPORTE -> ENTREGUE (RN0038, RF0039, RF0040)
Cypress.Commands.add("levarPedidoAteEntregue", (pedidoId) => {
  cy.request("POST", `/api/admin/pedidos/${pedidoId}/validar-pagamento`).its("body.status").should("eq", "APROVADA");
  cy.request("PATCH", `/api/admin/pedidos/${pedidoId}/despachar`).its("body.status").should("eq", "EM_TRANSPORTE");
  cy.request("PATCH", `/api/admin/pedidos/${pedidoId}/entregar`).its("body.status").should("eq", "ENTREGUE");
});

// Requisição que PODE falhar: devolve a resposta (status e body) sem derrubar o teste.
// Usada para provar que o servidor recusa o que as regras não permitem.
Cypress.Commands.add("tentar", (metodo, url, corpo) => {
  return cy.request({ method: metodo, url, body: corpo, failOnStatusCode: false });
});

// COLE NO FINAL de cypress/support/commands.js (depois dos comandos de pedidos).
// Comandos para os testes ACONTECEREM NA TELA: o professor vê o admin e o cliente clicando.
// A preparação (cliente, pedido) continua pela API, por velocidade; as ações testadas são feitas na interface.

// Pausa curta para a plateia acompanhar o que acontece.
// Para mudar o tempo, edite PAUSA_PADRAO_MS aqui embaixo (0 = rodar sem pausas).
const PAUSA_PADRAO_MS = 700;

// O Cypress 16 removeu Cypress.env() (passou a existir Cypress.expose()). Esta leitura funciona nas duas versões
// e, se nenhuma das duas estiver disponível, cai no padrão em vez de derrubar o teste.
function lerConfiguracaoDoCypress(nome) {
  try {
    if (typeof Cypress.expose === "function") return Cypress.expose(nome);
    if (typeof Cypress.env === "function") return Cypress.env(nome);
  } catch (erro) {
    // configuração indisponível nesta versão do Cypress: usa o padrão
  }
  return undefined;
}

Cypress.Commands.add("pausa", (ms) => {
  const configurado = lerConfiguracaoDoCypress("PAUSA_MS");
  const tempo = ms ?? (configurado !== undefined ? Number(configurado) : PAUSA_PADRAO_MS);

  if (tempo > 0) cy.wait(tempo);
});

// Mostra, na tela de Produtos do admin, o estoque de um produto (e confere o número).
Cypress.Commands.add("conferirEstoqueNaTela", (produto, quantidade) => {
  cy.visit("/admin/produtos");
  cy.get("#filtro-nome").clear().type(produto.nome);
  cy.get("#btn-filtrar-produtos").click();

  cy.contains("#corpo-tabela-produtos tr", produto.nome)
    .find(".estoque-badge")
    .should("have.text", `${quantidade} un.`);

  cy.pausa();
});

// Abre, na tela de Pedidos do admin, o pedido do cliente do teste (o nome do cliente é único em cada teste).
Cypress.Commands.add("abrirPedidoNoAdmin", (cliente) => {
  cy.visit("/admin/pedidos");

  cy.contains("#corpo-tabela-pedidos tr", cliente.nome).within(() => {
    cy.contains("button", "ver").click();
  });

  cy.get("#modal-overlay").should("have.class", "aberto");
  cy.pausa();
});

// Clica em um botão do modal do admin e espera a resposta do servidor.
// metodo: "POST" | "PATCH";  trechoDaUrl: por exemplo "/validar-pagamento", "/despachar", "/entregar"
Cypress.Commands.add("executarAcaoDoAdmin", (rotulo, metodo, trechoDaUrl) => {
  cy.intercept(metodo, `**${trechoDaUrl}`).as("acaoDoAdmin");
  cy.contains("#modal-overlay button", rotulo).click();

  return cy.wait("@acaoDoAdmin").then((interceptacao) => {
    cy.pausa();
    return cy.wrap(interceptacao);
  });
});

// O cliente cancela a compra pela tela Meus Pedidos (o navegador pede confirmação, e o teste aceita).
Cypress.Commands.add("cancelarPeloCliente", (cliente) => {
  cy.visitarComId("/pedidos-cliente", cliente.id);

  cy.intercept("PATCH", "**/api/pedidos/*/cancelar").as("cancelarPedido");
  cy.on("window:confirm", () => true);

  cy.get(".btn-cancelar-pedido").should("be.visible").click();
  cy.wait("@cancelarPedido").its("response.statusCode").should("eq", 200);

  cy.get(".pedido-card").should("contain", "Cancelada");
  cy.pausa();
});

// ---------- Limpezas por API (para o estoque voltar ao que era) ----------

// Conclui uma troca devolvendo (ou não) os itens ao estoque: autoriza e confirma o recebimento.
Cypress.Commands.add("concluirTrocaViaApi", (trocaId, retornaEstoque = true) => {
  cy.request("PATCH", `/api/admin/trocas/${trocaId}/autorizar`).its("status").should("eq", 200);
  cy.request("PATCH", `/api/admin/trocas/${trocaId}/confirmar-recebimento`, { retornaEstoque }).its("status").should("eq", 200);
});

// Pedido ENTREGUE -> troca da compra inteira concluída devolvendo ao estoque.
Cypress.Commands.add("devolverPedidoEntregue", (pedidoId, cliente, itensPedido) => {
  cy.request("POST", `/api/pedidos/${pedidoId}/trocas`, {
    clienteId: cliente.id,
    itens: itensPedido.map((item) => item.id),
    motivo: "Limpeza do teste",
  }).then(({ body }) => {
    cy.concluirTrocaViaApi(body.trocaIds[0], true);
  });
});