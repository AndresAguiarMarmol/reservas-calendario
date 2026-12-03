'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const BookingDomain = require('../assets/js/bookingDomain.js');

const NOW_ISO = '2026-12-03T12:00:00.000Z';

function buildFixture() {
  const p1 = BookingDomain.crearPropiedad({
    nombre: 'Depto Viña 101',
    tipo: 'apartamento',
    ciudad: 'Viña del Mar',
    region: 'Valparaíso',
    capacidad: 4,
    tarifaDia: 65000
  }, [], NOW_ISO).propiedad;

  const p2 = BookingDomain.crearPropiedad({
    nombre: 'Casa Pucón Sur',
    tipo: 'casa',
    ciudad: 'Pucón',
    region: 'La Araucanía',
    capacidad: 6,
    tarifaDia: 120000
  }, [p1], NOW_ISO).propiedad;

  const r1 = BookingDomain.crearReservacion({
    propiedadId: p1.id,
    checkIn: '2026-12-28',
    checkOut: '2027-01-05',
    estado: 'ocupado',
    clienteNombre: 'Elena Ríos',
    clienteTelefono: '+56 9 8765 4321',
    modalidad: 'semanas',
    montoEstimado: 450000,
    abono: 450000
  }, [p1, p2], [], NOW_ISO);

  const r2 = BookingDomain.crearReservacion({
    propiedadId: p2.id,
    checkIn: '2026-12-30',
    checkOut: '2027-01-02',
    estado: 'comprometido',
    clienteNombre: 'Diego Mora',
    clienteTelefono: '',
    modalidad: 'dias',
    montoEstimado: 360000,
    abono: 50000,
    fechaLimiteConfirmacion: '2026-12-20'
  }, [p1, p2], r1.reservaciones, NOW_ISO);

  return {
    propiedades: [p1, p2],
    reservaciones: r2.reservaciones,
    p1,
    p2,
    resOcupada: r1.reservacion,
    resComprometida: r2.reservacion
  };
}

test('RF-6, RF-7, RF-8 y RF-10: mapa de calor individual maneja año normal (365d), bisiesto (366d), cruce de año y compromisos vencidos', () => {
  const { propiedades, reservaciones, p1, p2 } = buildFixture();

  // Año 2026 individual para p1 (cruce de año: dic 28,29,30,31 = 4 noches en 2026)
  const map2026 = BookingDomain.construirMapaCalorAnual({
    anio: 2026,
    modo: 'individual',
    propiedadId: p1.id,
    propiedades,
    reservaciones,
    hoyISO: '2026-12-25'
  });

  assert.equal(map2026.totalDias, 365);
  assert.equal(map2026.resumen.nochesOcupadas, 4);
  assert.equal(map2026.resumen.nochesComprometidas, 0);
  assert.equal(map2026.resumen.propiedadesConsideradas, 1);

  const dic27 = map2026.diasPorFecha['2026-12-27'];
  const dic28 = map2026.diasPorFecha['2026-12-28'];
  const dic31 = map2026.diasPorFecha['2026-12-31'];
  assert.equal(dic27.estado, 'desocupado');
  assert.equal(dic28.estado, 'ocupado');
  assert.equal(dic31.estado, 'ocupado');

  // Año 2027 individual para p1: ene 1..4 ocupados, ene 5 libre (check-out BNB)
  const map2027 = BookingDomain.construirMapaCalorAnual({
    anio: 2027,
    modo: 'individual',
    propiedadId: p1.id,
    propiedades,
    reservaciones,
    hoyISO: '2026-12-25'
  });
  assert.equal(map2027.resumen.nochesOcupadas, 4);
  assert.equal(map2027.diasPorFecha['2027-01-01'].estado, 'ocupado');
  assert.equal(map2027.diasPorFecha['2027-01-04'].estado, 'ocupado');
  assert.equal(map2027.diasPorFecha['2027-01-05'].estado, 'desocupado');

  // Comprometido vencido en p2 (fechaLimite 2026-12-20 <= hoyISO 2026-12-25)
  const mapP2 = BookingDomain.construirMapaCalorAnual({
    anio: 2026,
    modo: 'individual',
    propiedadId: p2.id,
    propiedades,
    reservaciones,
    hoyISO: '2026-12-25'
  });
  assert.equal(mapP2.diasPorFecha['2026-12-30'].estado, 'comprometido');
  assert.equal(mapP2.diasPorFecha['2026-12-30'].tieneComprometidaVencida, true);

  // Año bisiesto 2028 -> 366 días incluyendo 29 de febrero
  const map2028 = BookingDomain.construirMapaCalorAnual({
    anio: 2028,
    modo: 'individual',
    propiedadId: p1.id,
    propiedades,
    reservaciones,
    hoyISO: '2028-02-01'
  });
  assert.equal(map2028.totalDias, 366);
  assert.ok(map2028.diasPorFecha['2028-02-29']);
});

test('RF-9, RF-10 y RF-12: mapa consolidado calcula intensidad 0%-100%, desglose diario y tolera pool vacío sin NaN', () => {
  const { propiedades, reservaciones } = buildFixture();

  const consol = BookingDomain.construirMapaCalorAnual({
    anio: 2026,
    modo: 'consolidado',
    propiedades,
    reservaciones,
    hoyISO: '2026-12-25'
  });

  assert.equal(consol.resumen.propiedadesConsideradas, 2);

  // 2026-12-27: 0/2 ocupadas -> nivel 0
  const d27 = consol.diasPorFecha['2026-12-27'];
  assert.equal(d27.nivel, 0);
  assert.equal(d27.desocupadas.length, 2);

  // 2026-12-28: 1/2 ocupada (50%) -> nivel 2
  const d28 = consol.diasPorFecha['2026-12-28'];
  assert.equal(d28.ocupadas.length, 1);
  assert.equal(d28.desocupadas.length, 1);
  assert.equal(d28.nivel, 2);

  // 2026-12-30: 1 ocupada + 1 comprometida = 2/2 (100%) -> nivel 4 y marca tieneComprometidas
  const d30 = consol.diasPorFecha['2026-12-30'];
  assert.equal(d30.ocupadas.length, 1);
  assert.equal(d30.comprometidas.length, 1);
  assert.equal(d30.desocupadas.length, 0);
  assert.equal(d30.nivel, 4);
  assert.equal(d30.tieneComprometidas, true);
  assert.equal(d30.tieneComprometidaVencida, true);

  // Pool vacío -> 0% sin NaN
  const emptyMap = BookingDomain.construirMapaCalorAnual({
    anio: 2026,
    modo: 'consolidado',
    propiedades: [],
    reservaciones: [],
    hoyISO: '2026-12-25'
  });
  assert.equal(emptyMap.resumen.porcentajeOcupacion, 0);
  assert.equal(Number.isNaN(emptyMap.resumen.porcentajeOcupacion), false);
});

test('RF-23: generarEnlaceWhatsAppReserva crea enlace precargado y rechaza reservas sin teléfono válido', () => {
  const { p1, p2, resOcupada, resComprometida } = buildFixture();

  const okLink = BookingDomain.generarEnlaceWhatsAppReserva(resOcupada, p1);
  assert.equal(okLink.ok, true);
  assert.ok(okLink.url.startsWith('https://wa.me/56987654321?text='));
  const text = decodeURIComponent(okLink.url.split('text=')[1]);
  assert.ok(text.includes('Elena Ríos'));
  assert.ok(text.includes('Depto Viña 101'));
  assert.ok(text.includes('2026-12-28'));
  assert.ok(text.includes('2027-01-05'));
  assert.ok(text.includes('USD'), 'El resumen WhatsApp debe indicar moneda USD (RF-8)');

  const noPhone = BookingDomain.generarEnlaceWhatsAppReserva(resComprometida, p2);
  assert.equal(noPhone.ok, false);
  assert.match(noPhone.error, /teléfono/i);
});

test('RF-24 y Spec 003 RF-10: validarRespaldoDatos migra transparentemente region heredada a estado', () => {
  const legacyBackup = JSON.stringify({
    app: 'Reservas-Calendario',
    schemaVersion: 1,
    exportedAt: NOW_ISO,
    properties: [{ id: 'prop_old', nombre: 'Casa Caracas', tipo: 'casa', ciudad: 'Caracas', region: 'Distrito Capital', activa: true }],
    bookings: []
  });
  const res = BookingDomain.validarRespaldoDatos(legacyBackup);
  assert.equal(res.valido, true);
  assert.equal(res.properties[0].estado, 'Distrito Capital');
});

test('RF-24: exportarRespaldoDatos y validarRespaldoDatos aceptan respaldos válidos y rechazan archivos dañados o incompletos', () => {
  const { propiedades, reservaciones } = buildFixture();

  const backupObj = BookingDomain.exportarRespaldoDatos(propiedades, reservaciones, NOW_ISO);
  assert.equal(backupObj.app, 'Reservas-Calendario');
  assert.equal(backupObj.schemaVersion, 1);
  assert.equal(backupObj.properties.length, 2);
  assert.equal(backupObj.bookings.length, 2);

  const valid = BookingDomain.validarRespaldoDatos(JSON.stringify(backupObj));
  assert.equal(valid.valido, true);
  assert.equal(valid.properties.length, 2);
  assert.equal(valid.bookings.length, 2);

  // Inválidos
  assert.equal(BookingDomain.validarRespaldoDatos('no es json').valido, false);
  assert.equal(BookingDomain.validarRespaldoDatos(JSON.stringify({ app: 'OtraApp' })).valido, false);
  assert.equal(BookingDomain.validarRespaldoDatos(JSON.stringify({ app: 'Reservas-Calendario', properties: 'bad', bookings: [] })).valido, false);
});
