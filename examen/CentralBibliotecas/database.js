const { Sequelize } = require('sequelize');
const { cifrar } = require('./jwt');

const sequelize = new Sequelize('bd_biblioteca', 'root', '', {
  host: 'localhost',
  dialect: 'mysql',
  logging: false
});

const Bibliotecario = sequelize.define('Bibliotecario', {
  usuario: { type: Sequelize.STRING(30), allowNull: false, unique: true },
  password: { type: Sequelize.STRING, allowNull: false },
  nombre: { type: Sequelize.STRING, allowNull: false }
}, { tableName: 'bibliotecarios', timestamps: false });

const Libro = sequelize.define('Libro', {
  titulo: { type: Sequelize.STRING, allowNull: false },
  autor: { type: Sequelize.STRING, allowNull: false }
}, { tableName: 'libros', timestamps: false });

const Ejemplar = sequelize.define('Ejemplar', {
  codigo: { type: Sequelize.STRING(10), allowNull: false, unique: true },
  libro_id: { type: Sequelize.INTEGER, allowNull: false },
  disponible: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true }
}, { tableName: 'ejemplares', timestamps: false });

const Prestamo = sequelize.define('Prestamo', {
  codigo: { type: Sequelize.STRING(15), allowNull: false, unique: true },
  ru: { type: Sequelize.STRING(15), allowNull: false },
  nombre: { type: Sequelize.STRING, allowNull: false },
  codigo_ejemplar: { type: Sequelize.STRING(10), allowNull: false },
  fecha_prestamo: { type: Sequelize.DATEONLY, allowNull: false },
  fecha_limite: { type: Sequelize.DATEONLY, allowNull: false },
  fecha_devolucion: { type: Sequelize.DATEONLY, allowNull: true },
  estado: { type: Sequelize.STRING, allowNull: false, defaultValue: 'prestado' },
  bibliotecario: { type: Sequelize.STRING(30), allowNull: true }
}, { tableName: 'prestamos', timestamps: false });

Libro.hasMany(Ejemplar, { foreignKey: 'libro_id', as: 'ejemplares' });
Ejemplar.belongsTo(Libro, { foreignKey: 'libro_id', as: 'libro' });

function fecha(dias) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

async function datosIniciales() {
  if (await Bibliotecario.count() == 0) {
    await Bibliotecario.bulkCreate([
      { usuario: 'admin', password: cifrar('123456'), nombre: 'Maria Lopez' },
      { usuario: 'juan', password: cifrar('123456'), nombre: 'Juan Perez' }
    ]);
  }
  if (await Libro.count() > 0) return;
  const libros = await Libro.bulkCreate([
    { titulo: 'Sistemas Distribuidos', autor: 'George Coulouris' },
    { titulo: 'Redes de Computadoras', autor: 'Andrew Tanenbaum' },
    { titulo: 'Sistemas Operativos Modernos', autor: 'Andrew Tanenbaum' },
    { titulo: 'Ingenieria del Software', autor: 'Ian Sommerville' },
    { titulo: 'Fundamentos de Bases de Datos', autor: 'Abraham Silberschatz' }
  ]);
  const ejemplares = [];
  let n = 1;
  for (const libro of libros) {
    for (let i = 0; i < 2; i++) {
      ejemplares.push({ codigo: 'EJ-' + String(n).padStart(3, '0'), libro_id: libro.id, disponible: true });
      n++;
    }
  }
  ejemplares[9].disponible = false;
  await Ejemplar.bulkCreate(ejemplares);
  await Prestamo.create({
    codigo: 'P-0001', ru: '1005', nombre: 'JORGE QUISPE MAMANI', codigo_ejemplar: 'EJ-010',
    fecha_prestamo: fecha(-8), fecha_limite: fecha(-5), estado: 'prestado', bibliotecario: 'admin'
  });
}

module.exports = { sequelize, Bibliotecario, Libro, Ejemplar, Prestamo, datosIniciales, fecha };
