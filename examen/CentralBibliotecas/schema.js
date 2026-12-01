const {
  GraphQLObjectType, GraphQLString, GraphQLInt, GraphQLBoolean,
  GraphQLSchema, GraphQLList, GraphQLNonNull
} = require('graphql');
const { Op } = require('sequelize');
const { Libro, Ejemplar, Prestamo, fecha } = require('./database');

const EjemplarType = new GraphQLObjectType({
  name: 'Ejemplar',
  fields: {
    codigo: { type: GraphQLString },
    disponible: { type: GraphQLBoolean }
  }
});

const LibroType = new GraphQLObjectType({
  name: 'Libro',
  fields: {
    id: { type: GraphQLInt },
    titulo: { type: GraphQLString },
    autor: { type: GraphQLString },
    ejemplares: {
      type: new GraphQLList(EjemplarType),
      resolve: (libro) => Ejemplar.findAll({ where: { libro_id: libro.id, disponible: true }, order: [['codigo', 'ASC']] })
    },
    disponibles: {
      type: GraphQLInt,
      resolve: (libro) => Ejemplar.count({ where: { libro_id: libro.id, disponible: true } })
    }
  }
});

const PrestamoType = new GraphQLObjectType({
  name: 'Prestamo',
  fields: {
    codigo: { type: GraphQLString },
    ru: { type: GraphQLString },
    nombre: { type: GraphQLString },
    codigo_ejemplar: { type: GraphQLString },
    titulo: {
      type: GraphQLString,
      resolve: async (p) => {
        const ejemplar = await Ejemplar.findOne({ where: { codigo: p.codigo_ejemplar }, include: { model: Libro, as: 'libro' } });
        return ejemplar ? ejemplar.libro.titulo : '';
      }
    },
    fecha_prestamo: { type: GraphQLString },
    fecha_limite: { type: GraphQLString },
    estado: { type: GraphQLString },
    vencido: {
      type: GraphQLBoolean,
      resolve: (p) => p.estado === 'prestado' && p.fecha_limite < fecha(0)
    }
  }
});

const RootQuery = new GraphQLObjectType({
  name: 'RootQueryType',
  fields: {
    libros: {
      type: new GraphQLList(LibroType),
      args: { texto: { type: GraphQLString } },
      resolve(parent, args) {
        const texto = (args.texto || '').trim();
        if (!texto) return Libro.findAll({ order: [['titulo', 'ASC']] });
        return Libro.findAll({
          where: { [Op.or]: [{ titulo: { [Op.like]: '%' + texto + '%' } }, { autor: { [Op.like]: '%' + texto + '%' } }] },
          order: [['titulo', 'ASC']]
        });
      }
    },
    prestamos: {
      type: new GraphQLList(PrestamoType),
      args: { ru: { type: new GraphQLNonNull(GraphQLString) } },
      resolve(parent, args) {
        return Prestamo.findAll({ where: { ru: args.ru, estado: 'prestado' }, order: [['fecha_limite', 'ASC']] });
      }
    }
  }
});

module.exports = new GraphQLSchema({ query: RootQuery });
