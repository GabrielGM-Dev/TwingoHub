<<<<<<< HEAD
# TwingoHub

E-commerce de **peças de reposição para o Renault Twingo da década de 90**.
Projeto acadêmico da disciplina **Laboratório de Engenharia de Software**, baseado nas regras de um e-commerce de livros (documento DRS_LES_2_2026) adaptadas para peças automotivas.

![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![Cypress](https://img.shields.io/badge/Testes-Cypress-17202C?logo=cypress&logoColor=white)

# Sumário

- [Funcionalidades](#-funcionalidades)
- [Tecnologias](#-tecnologias)
- [Arquitetura](#-arquitetura)
- [Como rodar](#-como-rodar)
- [Variáveis de ambiente](#-variáveis-de-ambiente)
- [Banco de dados](#-banco-de-dados)
- [Telas e login de teste](#-telas-e-login-de-teste)
- [Chatbot](#-chatbot)
- [Testes](#-testes)
- [Estrutura de pastas](#-estrutura-de-pastas)
- [Limitações conhecidas](#-limitações-conhecidas)
- [Autores](#-autores)

# Funcionalidades

**Cliente**
- Cadastro e perfil, com endereço de cobrança, endereços de entrega e cartões
- Loja com busca e filtros (categoria, preço e estoque) e página de detalhe da peça
- Carrinho com reserva de estoque por 30 minutos e aviso de expiração
- Frete calculado por região e quantidade de itens
- Pagamento com um ou mais cartões e cupons (promocional e de troca)
- Acompanhamento de pedidos, cancelamento e solicitação de troca
- Notificações de troca e **chatbot** com recomendações personalizadas

**Administrador**
- Gestão de clientes (listar, editar, inativar) e de produtos
- Gestão de pedidos: validar pagamento, despachar e confirmar entrega
- Troca: autorizar e confirmar o recebimento, com geração de cupom de troca e retorno opcional ao estoque
- Cupons promocionais
- **Dashboard** de vendas por categoria, com seleção de período por dia (1 a 24 meses) e exportação para Excel
- Registro (log) de todas as operações de escrita

# Tecnologias

| Camada | Tecnologia |
|---|---|
| Back-end | Node.js, Express 5 |
| Banco de dados | MySQL (mysql2, sem ORM) |
| Front-end | HTML, CSS e JavaScript puro |
| Segurança | bcrypt (hash de senha), dotenv |
| IA | Google Gemini (`@google/genai`) + recomendador próprio |
| Gráficos | Chart.js |
| Testes | Cypress (E2E) |
| Desenvolvimento | nodemon |

# Arquitetura

MVC em camadas:

```
navegador → routes/ → controller/ → model/ (SQL) → MySQL
                          └→ service/ (chatbot: Gemini + recomendador)
```

## Como rodar

### Pré-requisitos

- [Node.js](https://nodejs.org) 20 ou superior
- MySQL 8 (ou MariaDB compatível) e, de preferência, o MySQL Workbench
- Chave da API do Gemini, apenas para o chatbot ([Google AI Studio](https://aistudio.google.com))

### Passo a passo

```bash
# 1. Clonar e instalar
git clone https://github.com/GabrielGM-Dev/TwingoHub.git
cd TwingoHub
npm install

# 2. Criar o banco: execute os scripts SQL na ordem (veja "Banco de dados")

# 3. Criar o arquivo .env na raiz (veja "Variáveis de ambiente")

# 4. (Opcional) Treinar o recomendador do chatbot
node scripts/treinarModelo.js

# 5. Subir o servidor
npm run dev
```

Acesse **http://localhost:3500/home**.

> Inicie sempre a partir da pasta raiz do projeto: o arquivo `modelo_recomendacao.json` é procurado na pasta de onde o servidor é executado.

# Variáveis de ambiente

Crie um arquivo `.env` na raiz (ele já está no `.gitignore`; **nunca** envie para o GitHub):

```env
# Servidor
PORT=3500

# Banco de dados (obrigatório)
DB_HOST=localhost
DB_USER=seu_usuario
DB_PASSWORD=sua_senha
DB_NAME=twingohub
DB_PORT=3306

# Chatbot
GEMINI_API_KEY=sua_chave
GEMINI_MODEL=gemini-flash-latest
GEMINI_MODEL_RESERVA=
GEMINI_TIMEOUT_MS=25000
GEMINI_THINKING_LEVEL=low
CHATBOT_DEBUG=0

# Regras de negócio
CARRINHO_PRAZO_MINUTOS=30
VALIDACAO_PAGAMENTO_MS=8000
```

| Variável | Descrição | Padrão |
|---|---|---|
| `PORT` | Porta do servidor | `3500` |
| `DB_*` | Conexão com o MySQL | — |
| `GEMINI_API_KEY` | Chave do Gemini (sem ela, só o chatbot fica indisponível) | — |
| `GEMINI_MODEL` | Modelo principal. Liste os válidos com `node scripts/listarModelos.js` | `gemini-flash-latest` |
| `GEMINI_MODEL_RESERVA` | Modelo usado se o principal falhar | — |
| `GEMINI_API_VERSION` | Versão da API do Gemini | `v1beta` |
| `GEMINI_TIMEOUT_MS` | Tempo limite de cada tentativa ao Gemini | `25000` |
| `GEMINI_THINKING_LEVEL` | Nível de raciocínio (`minimal` é mais rápido) | `low` |
| `MODELO_RECOMENDACAO` | Caminho do modelo treinado | `modelo_recomendacao.json` |
| `CHATBOT_DEBUG` | `1` mostra detalhes do chatbot no console | `0` |
| `CARRINHO_PRAZO_MINUTOS` | Prazo do carrinho | `30` |
| `VALIDACAO_PAGAMENTO_MS` | Atraso da validação automática do pagamento (negativo desliga) | `8000` |

# Banco de dados

Banco `twingohub` (utf8mb4) com 18 tabelas:

| Grupo | Tabelas |
|---|---|
| Clientes | `clientes`, `endereco_cobranca`, `enderecos_entrega`, `cartoes` |
| Catálogo | `categorias`, `produtos`, `produto_categoria` |
| Compras | `itens_carrinho`, `pedidos`, `itens_pedido`, `pagamentos`, `cupons` |
| Trocas | `trocas`, `notificacoes` |
| Auditoria | `logs` |
| Chatbot | `chat_preferencia`, `chat_mensagem`, `chat_feedback` |

Execute os scripts da pasta `sql/` **inteiros e nesta ordem**:

| Ordem | Script | O que faz |
|---|---|---|
| 1 | `01_criar_banco_e_tabelas.sql` | Cria o banco e as tabelas |
| 2 | `02_carga_base.sql` | Categorias, 12 peças, 8 clientes, cartões e cupons |
| 3 | `03_carga_pedidos_dashboard.sql` | Pedidos de exemplo (dashboard, status e trocas) |
| 4 | `04_chatbot_tabelas_e_massa.sql` | Massa de teste do chatbot |
| 5 | `05_chatbot_massa_treino.sql` | Histórico extra para treinar o recomendador |

Os scripts podem ser executados mais de uma vez sem duplicar dados. No MySQL Workbench, use o raio **sem selecionar nada** (ou `Ctrl+Shift+Enter`).

# Telas e login de teste

O login é **simulado** (não consulta o banco):

| Perfil | Usuário | Senha | Destino |
|---|---|---|---|
| Cliente | `1` | `1` | `/home` |
| Administrador | `2` | `2` | `/admin/dashboard` |

Os demais clientes da carga (ids 3 a 8) usam a senha `Teste@123` no banco.

| Cliente | Administrador |
|---|---|
| `/home` loja e filtros | `/admin/dashboard` gráfico de vendas |
| `/cadastro` cadastro | `/admin/clientes` gestão de clientes |
| `/categoria` por categoria | `/admin/produtos` gestão de produtos |
| `/produto-detalhes` detalhe da peça | `/admin/pedidos` validar, despachar e entregar |
| `/carrinho` e `/pagamento` | `/admin/trocas` autorizar e receber trocas |
| `/pedidos-cliente` meus pedidos | `/admin/cupons` cupons promocionais |
| `/perfil` e `/notificacoes` | |

O chatbot é um widget presente em todas as páginas. A API REST fica sob `/api/...` e há uma coleção de requisições na pasta `postman/`.

# Chatbot

O assistente combina duas partes:

1. **Gemini**, com um prompt que restringe o assunto ao e-commerce e usa o contexto do cliente: preferências, histórico de compras entregues, catálogo relevante e exemplos que ele mesmo avaliou como "Útil" ou "Não útil".
2. **Recomendador próprio**, treinado com o histórico de compras de todos os clientes (similaridade entre itens e categorias, popularidade e feedback). O treino gera o arquivo `modelo_recomendacao.json`.

Scripts de apoio:

```bash
node scripts/listarModelos.js     # modelos do Gemini disponíveis para a sua chave
node scripts/testarGemini.js      # testa a conexão com o Gemini
node scripts/treinarModelo.js     # treina o recomendador
node scripts/exportarDataset.js   # exporta as avaliações (dataset .jsonl)
```

> O plano gratuito do Gemini pode ter instabilidade (erros de tempo ou "alta demanda"). Isso não indica falha do sistema; ajuste `GEMINI_TIMEOUT_MS` e `GEMINI_MODEL_RESERVA` se necessário.

# Testes

Testes E2E com Cypress em `cypress/e2e/` (clientes, loja, pedidos, dashboard e chatbot).

```bash
npm run dev                  # em um terminal: servidor na porta 3500
npx cypress open             # em outro: modo interativo
npx cypress run              # ou modo terminal
```

Requisitos: servidor rodando, scripts SQL 01 a 05 executados e um banco **de desenvolvimento** (os testes criam clientes e pedidos). Os testes do chatbot dependem do Gemini.

# Estrutura de pastas

```
app.js            ponto de entrada (Express)
config/           conexão com o banco e configurações do carrinho/frete
routes/           URLs das páginas e da API
controller/       validação e resposta das requisições
model/            consultas SQL e regras de negócio
service/          chatbot (Gemini, prompt e recomendador)
utils/            frete, autorização, meses e respostas
view/             páginas HTML
public/           css, js (um arquivo por tela) e imagens
scripts/          utilitários de linha de comando
sql/              scripts do banco (criação e carga)
cypress/          testes E2E
postman/          coleção de requisições da API
```

# Limitações conhecidas

Projeto acadêmico, **não pronto para produção**:

- Login simulado (usuários fixos `1` e `2`); o perfil de administrador é informado pela URL (`?perfil=administrador`)
- Várias rotas recebem o id do cliente na requisição, sem validar quem está logado
- Operadora de cartão simulada (cartão terminado em `0000` é recusado); nenhum pagamento real
- Sem HTTPS, limite de requisições ou proteção CSRF

Para publicar de verdade, seria necessário implementar autenticação real e tratar os pontos acima.

## 👥 Autores

- **Alice Santos de Camargo**
- **Gabriel Gonçalves Maria**

Projeto desenvolvido para a disciplina Laboratório de Engenharia de Software.
=======
>>>>>>> d48e30bd9f35640e9bb2f5663d8e04f918def2fa
