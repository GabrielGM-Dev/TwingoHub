require('dotenv').config();

const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3500;

const clienteRoutes = require('./routes/clienteRoutes.js');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// "Pluga" todas as rotas do arquivo de clientes de uma vez só
app.use('/', clienteRoutes);

app.get('/', (req, res) => {
    res.send('Hello World!');
});

app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));