'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const BookingDomain = require('../assets/js/bookingDomain.js');

const NOW_ISO = '2026-12-03T12:00:00.000Z';

test('Utilidades de fechas UTC: valida bisiestos, suma días a través de cambio de año y calcula noches BNB', () => {
  assert.equal(BookingDomain.esFechaISOValida('2026-12-03'), true);
  assert.equal(BookingDomain.esFechaISOValida('2028-02-29'), true);
  assert.equal(BookingDomain.esFechaISOValida('2026-02-29'), false);
  assert.equal(BookingDomain.esFechaISOValida('2026-13-01'), false);
  assert.equal(BookingDomain.esFechaISOValida('03-12-2026'), false);
  assert.equal(BookingDomain.esFechaISOValida(''), false);

  assert.equal(BookingDomain.sumarDiasISO('2026-12-30', 3), '2027-01-02');
  assert.equal(BookingDomain.sumarDiasISO('2028-02-28', 1), '2028-02-29');
  assert.equal(BookingDomain.sumarDiasISO('2028-02-29', 1), '2028-03-01');

  assert.equal(BookingDomain.calcularNoches('2026-03-10', '2026-03-15'), 5);
  assert.equal(BookingDomain.calcularNoches('2026-03-10', '2026-03-11'), 1);
  assert.equal(BookingDomain.calcularNoches('2026-03-10', '2026-03-10'), 0);
  assert.equal(BookingDomain.calcularNoches('2026-03-15', '2026-03-10'), -5);
  assert.equal(BookingDomain.calcularNoches('2026-12-28', '2027-01-05'), 8);
});

test('RF-1: crearPropiedad registra apartamento, casa o local con todos los campos y estado Activa por defecto', () => {
  const res = BookingDomain.crearPropiedad({
    nombre: 'Depto Costanera 402',
    tipo: 'apartamento',
    ciudad: 'Viña del Mar',
    region: 'Valparaíso',
    direccion: 'Av. Perú 402',
    capacidad: 4,
    tarifaDia: 65000,
    tarifaSemana: 400000,
    tarifaMes: 1300000,
    notas: 'Vista al mar, estacionamiento incluido'
  }, [], NOW_ISO);

  assert.equal(res.ok, true);
  assert.match(res.propiedad.id, /^prop_/);
  assert.equal(res.propiedad.nombre, 'Depto Costanera 402');
  assert.equal(res.propiedad.tipo, 'apartamento');
  assert.equal(res.propiedad.ciudad, 'Viña del Mar');
  assert.equal(res.propiedad.region, 'Valparaíso');
  assert.equal(res.propiedad.capacidad, 4);
  assert.equal(res.propiedad.tarifaDia, 65000);
  assert.equal(res.propiedad.tarifaSemana, 400000);
  assert.equal(res.propiedad.tarifaMes, 1300000);
  assert.equal(res.propiedad.activa, true);
  assert.equal(res.propiedad.createdAt, NOW_ISO);

  // Creación con solo obligatorios asigna defaults seguros
  const minRes = BookingDomain.crearPropiedad({
    nombre: 'Local Centro 12',
    tipo: 'local',
    ciudad: 'Santiago',
    region: 'Metropolitana'
  }, [res.propiedad], NOW_ISO);
  assert.equal(minRes.ok, true);
  assert.equal(minRes.propiedad.capacidad, 1);
  assert.equal(minRes.propiedad.tarifaDia, 0);
});

test('RF-2: validarPropiedad rechaza campos obligatorios vacíos, tipo inválido, capacidad < 1, tarifas negativas y nombres duplicados activos', () => {
  const existente = BookingDomain.crearPropiedad({
    nombre: 'Casa Lago Villarrica',
    tipo: 'casa',
    ciudad: 'Pucón',
    region: 'La Araucanía',
    capacidad: 6
  }, [], NOW_ISO).propiedad;

  const missing = BookingDomain.validarPropiedad({ nombre: '', tipo: 'casa', ciudad: '', region: '' }, [existente]);
  assert.equal(missing.valido, false);
  assert.ok(missing.errores.length >= 3);

  const badTipo = BookingDomain.validarPropiedad({
    nombre: 'Bodega Norte',
    tipo: 'bodega',
    ciudad: 'Antofagasta',
    region: 'Antofagasta'
  }, [existente]);
  assert.equal(badTipo.valido, false);

  const badCap = BookingDomain.validarPropiedad({
    nombre: 'Depto 1',
    tipo: 'apartamento',
    ciudad: 'Concepción',
    region: 'Biobío',
    capacidad: 0,
    tarifaDia: -1000
  }, [existente]);
  assert.equal(badCap.valido, false);
  assert.ok(badCap.errores.length >= 2);

  // Duplicado insensible a mayúsculas/espacios entre propiedades activas
  const dup = BookingDomain.validarPropiedad({
    nombre: '  casa lago villarrica ',
    tipo: 'casa',
    ciudad: 'Pucón',
    region: 'La Araucanía'
  }, [existente]);
  assert.equal(dup.valido, false);
  assert.match(dup.errores.join(' '), /ya existe/i);

  // Al editar la misma propiedad (excludeId) no debe marcar duplicado consigo misma
  const selfEdit = BookingDomain.validarPropiedad({
    nombre: 'Casa Lago Villarrica',
    tipo: 'casa',
    ciudad: 'Pucón',
    region: 'La Araucanía'
  }, [existente], existente.id);
  assert.equal(selfEdit.valido, true);
});

test('RF-3 y RF-4: actualizarPropiedad preserva ID, puedeEliminarPropiedad protege historial y cambiarEstadoArchivoPropiedad archiva/reactiva', () => {
  const p1 = BookingDomain.crearPropiedad({
    nombre: 'Depto Providencia 201',
    tipo: 'apartamento',
    ciudad: 'Providencia',
    region: 'Metropolitana',
    capacidad: 3
  }, [], NOW_ISO).propiedad;

  const upd = BookingDomain.actualizarPropiedad([p1], p1.id, {
    nombre: 'Depto Providencia 201 Remodelado',
    tipo: 'apartamento',
    ciudad: 'Providencia',
    region: 'Metropolitana',
    capacidad: 4,
    tarifaDia: 70000
  }, '2026-12-04T10:00:00.000Z');
  assert.equal(upd.ok, true);
  assert.equal(upd.propiedad.id, p1.id);
  assert.equal(upd.propiedad.capacidad, 4);
  assert.equal(upd.propiedad.createdAt, NOW_ISO);
  // Inmutabilidad del arreglo original
  assert.equal(p1.capacidad, 3);

  // Sin reservas -> puede eliminarse
  assert.equal(BookingDomain.puedeEliminarPropiedad(p1.id, []), true);

  // Con reservas (incluso canceladas/históricas) -> NO puede eliminarse
  const reservas = [{ id: 'res_1', propiedadId: p1.id, estado: 'ocupado' }];
  assert.equal(BookingDomain.puedeEliminarPropiedad(p1.id, reservas), false);

  // Archivar y reactivar
  const archived = BookingDomain.cambiarEstadoArchivoPropiedad(upd.propiedades, p1.id, false, '2026-12-05T10:00:00.000Z');
  assert.equal(archived.ok, true);
  assert.equal(archived.propiedad.activa, false);

  const reactivated = BookingDomain.cambiarEstadoArchivoPropiedad(archived.propiedades, p1.id, true, '2026-12-06T10:00:00.000Z');
  assert.equal(reactivated.ok, true);
  assert.equal(reactivated.propiedad.activa, true);
});

test('RF-5: filtrarPropiedades combina estado, tipo, ciudad/región (sin distinguir acentos) y texto libre', () => {
  const p1 = BookingDomain.crearPropiedad({
    nombre: 'Depto Reñaca Mar',
    tipo: 'apartamento',
    ciudad: 'Viña del Mar',
    region: 'Valparaíso',
    capacidad: 4
  }, [], NOW_ISO).propiedad;

  const p2 = BookingDomain.crearPropiedad({
    nombre: 'Local Comercial Sur',
    tipo: 'local',
    ciudad: 'Temuco',
    region: 'La Araucanía',
    capacidad: 10
  }, [p1], NOW_ISO).propiedad;

  const p3Raw = BookingDomain.crearPropiedad({
    nombre: 'Casa Antigua',
    tipo: 'casa',
    ciudad: 'Valparaíso',
    region: 'Valparaíso',
    capacidad: 5
  }, [p1, p2], NOW_ISO).propiedad;
  const p3 = { ...p3Raw, activa: false };

  const all = [p1, p2, p3];

  assert.equal(BookingDomain.filtrarPropiedades(all, { estado: 'activas' }).length, 2);
  assert.equal(BookingDomain.filtrarPropiedades(all, { estado: 'archivadas' }).length, 1);
  assert.equal(BookingDomain.filtrarPropiedades(all, { estado: 'todas' }).length, 3);
  assert.equal(BookingDomain.filtrarPropiedades(all, { estado: 'activas', tipo: 'local' }).length, 1);
  assert.equal(BookingDomain.filtrarPropiedades(all, { estado: 'todas', ubicacion: 'valparaiso' }).length, 2);
  assert.equal(BookingDomain.filtrarPropiedades(all, { estado: 'activas', texto: 'renaca' }).length, 1);
});

test('Spec 003 RF-5, RF-6, RF-7 y RF-10: propiedades en Venezuela usan campo estado, filtran por estadoGeo y migran region heredada', () => {
  const pVe = BookingDomain.crearPropiedad({
    nombre: 'Apto El Morro 3B',
    tipo: 'apartamento',
    ciudad: 'Lechería',
    estado: 'Anzoátegui',
    capacidad: 4,
    tarifaDia: 75
  }, [], NOW_ISO);

  assert.equal(pVe.ok, true);
  assert.equal(pVe.propiedad.estado, 'Anzoátegui');
  assert.equal(pVe.propiedad.ciudad, 'Lechería');

  // Retrocompatibilidad: si llega 'region' de una versión anterior, se mapea a 'estado'
  const pLegacy = BookingDomain.crearPropiedad({
    nombre: 'Posada Mérida Centro',
    tipo: 'casa',
    ciudad: 'Mérida',
    region: 'Mérida',
    capacidad: 6
  }, [pVe.propiedad], NOW_ISO);
  assert.equal(pLegacy.ok, true);
  assert.equal(pLegacy.propiedad.estado, 'Mérida');

  // Filtro por estadoGeo (sin acentos) y ciudad
  const list = [pVe.propiedad, pLegacy.propiedad];
  assert.equal(BookingDomain.filtrarPropiedades(list, { estado: 'activas', estadoGeo: 'anzoategui' }).length, 1);
  assert.equal(BookingDomain.filtrarPropiedades(list, { estado: 'activas', estadoGeo: 'Mérida', ubicacion: 'merida' }).length, 1);
});
