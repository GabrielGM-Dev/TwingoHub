require("dotenv").config();

const express = require("express");
const path = require("path");
const app = express();
const PORT = process.env.PORT || 3500;

const clienteRoutes = require("./routes/clienteRoutes");
const adminRoutes = require("./routes/adminRoutes");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.use("/", clienteRoutes);
app.use("/", adminRoutes);

const produtoRoutes = require("./routes/produtoRoutes");
app.use("/", produtoRoutes);

const carrinhoRoutes = require("./routes/carrinhoRoutes");
app.use("/", carrinhoRoutes);

const pedidoRoutes = require("./routes/pedidoRoutes");
app.use("/", pedidoRoutes);

const cupomRoutes = require('./routes/cupomRoutes');
app.use('/', cupomRoutes);

app.use('/', require('./routes/pedidoStatusRoutes'));
app.use('/', require('./routes/trocaRoutes'));

app.use('/', require('./routes/pedidoStatusRoutes'));
app.use('/', require('./routes/trocaRoutes'));
app.use('/', require('./routes/graficoRoutes'));

app.use('/', require('./routes/chatbotRoutes'));

app.get("/", (req, res) => {
  res.send("Hello World!");
});

app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));
require('./model/validacaoAutomatica').retomarPendentes();
