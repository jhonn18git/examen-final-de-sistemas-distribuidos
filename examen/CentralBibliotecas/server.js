const express = require('express');
const cors = require('cors');
const { graphqlHTTP } = require('express-graphql');
const schema = require('./schema');
const rest = require('./rest');
const { sequelize, datosIniciales } = require('./database');

const app = express();
const PUERTO = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname + '/public'));
app.use('/api', rest);
app.use('/graphql', graphqlHTTP({ schema, graphiql: true }));

async function iniciar() {
  await sequelize.authenticate();
  await sequelize.sync();
  await datosIniciales();
  app.listen(PUERTO, () => {
    console.log(`Central de Bibliotecas: REST    http://localhost:${PUERTO}/api/prestamo  (login en /api/login)`);
    console.log(`                        GraphQL http://localhost:${PUERTO}/graphql`);
    console.log(`                        Web     http://localhost:${PUERTO}/estudiante.html`);
  });
}

iniciar().catch(err => console.error('No pude conectar a la base de datos:', err.message));
