const express = require('express');
const { Bibliotecario, Ejemplar, Prestamo, fecha } = require('./database');
const { crearToken, cifrar, soloBibliotecarios } = require('./jwt');

const router = express.Router();
const MAX_PRESTAMOS = 3;
const DIAS_PRESTAMO = 3;

router.post('/login', async (req, res) => {
  const { usuario, password } = req.body || {};
  const b = await Bibliotecario.findOne({ where: { usuario: usuario || '' } });
  if (!b || b.password !== cifrar(password || '')) {
    return res.status(401).json({ mensaje: 'Usuario o password incorrectos' });
  }
  const token = crearToken({ usuario: b.usuario, nombre: b.nombre });
  res.json({ token, type: 'bearer', nombre: b.nombre });
});

router.get('/prestamo', soloBibliotecarios, async (req, res) => {
  const where = {};
  if (req.query.ru) where.ru = req.query.ru;
  if (req.query.estado) where.estado = req.query.estado;
  const lista = await Prestamo.findAll({ where, order: [['id', 'ASC']] });
  res.json(lista);
});

router.get('/prestamo/:codigo', soloBibliotecarios, async (req, res) => {
  const p = await Prestamo.findOne({ where: { codigo: req.params.codigo } });
  if (!p) return res.status(404).json({ mensaje: 'No existe el prestamo ' + req.params.codigo });
  res.json(p);
});

router.post('/prestamo', soloBibliotecarios, async (req, res) => {
  const { ru, nombre, codigo_ejemplar } = req.body || {};
  if (!ru || !nombre || !codigo_ejemplar) {
    return res.status(422).json({ mensaje: 'ru, nombre y codigo_ejemplar son obligatorios' });
  }

  const ejemplar = await Ejemplar.findOne({ where: { codigo: codigo_ejemplar } });
  if (!ejemplar) return res.status(404).json({ mensaje: 'El ejemplar ' + codigo_ejemplar + ' no existe' });
  if (!ejemplar.disponible) return res.status(409).json({ mensaje: 'El ejemplar ' + codigo_ejemplar + ' ya esta prestado' });

  const activos = await Prestamo.findAll({ where: { ru, estado: 'prestado' } });
  if (activos.length >= MAX_PRESTAMOS) {
    return res.status(409).json({ mensaje: 'El estudiante ya tiene ' + MAX_PRESTAMOS + ' prestamos activos' });
  }
  const hoy = fecha(0);
  const vencido = activos.find(p => p.fecha_limite < hoy);
  if (vencido) {
    return res.status(409).json({ mensaje: 'El estudiante tiene el prestamo ' + vencido.codigo + ' vencido sin devolver' });
  }

  const p = await Prestamo.create({
    codigo: 'TMP' + Date.now(),
    ru,
    nombre,
    codigo_ejemplar,
    fecha_prestamo: hoy,
    fecha_limite: fecha(DIAS_PRESTAMO),
    estado: 'prestado',
    bibliotecario: req.bibliotecario.usuario
  });
  p.codigo = 'P-' + String(p.id).padStart(4, '0');
  await p.save();
  ejemplar.disponible = false;
  await ejemplar.save();
  res.status(201).json(p);
});

router.put('/prestamo/:codigo', soloBibliotecarios, async (req, res) => {
  const p = await Prestamo.findOne({ where: { codigo: req.params.codigo } });
  if (!p) return res.status(404).json({ mensaje: 'No existe el prestamo ' + req.params.codigo });
  if (p.estado == 'devuelto') return res.status(409).json({ mensaje: 'El prestamo ' + p.codigo + ' ya fue devuelto' });

  p.estado = 'devuelto';
  p.fecha_devolucion = fecha(0);
  await p.save();
  await Ejemplar.update({ disponible: true }, { where: { codigo: p.codigo_ejemplar } });
  res.json(p);
});

module.exports = router;
