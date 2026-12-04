'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const BookingDomain = require('../assets/js/bookingDomain.js');

const NOW_ISO = '2026-12-03T12:00:00.000Z';

function buildFixtureProperties() {
  const p1 = BookingDomain.crearPropiedad({
    nombre: 'Depto Costanera 402',
    tipo: 'apartamento',
    ciudad: 'Viña del Mar',
    region: 'Valparaíso',
    capacidad: 4,
    tarifaDia: 60000,
    tarifaSemana: 360000,
    tarifaMes: 1200000
  }, [], NOW_ISO).propiedad;

  const p2 = BookingDomain.crearPropiedad({
    nombre: 'Casa Bosque Pucón',
    tipo: 'casa',
    ciudad: 'Pucón',
    region: 'La Araucanía',
    capacidad: 8,
    tarifaDia: 120000
  }, [p1], NOW_ISO).propiedad;

  const p3Raw = BookingDomain.crearPropiedad({
    nombre: 'Local Centro Archivado',
    tipo: 'local',
    ciudad: 'Viña del Mar',
    region: 'Valparaíso',
    capacidad: 10,
    tarifaDia: 90000
  }, [p1, p2], NOW_ISO).propiedad;
  const p3 = { ...p3Raw, activa: false };

  return [p1, p2, p3];
}

test('RF-17 y RF-18: haySolapamientoBNB permite rotación el mismo día y detecta cruces incluso a través de fin de año', () => {
  // Back-to-back BNB: salida el 15 y entrada el 15 NO se solapan
  assert.equal(BookingDomain.haySolapamientoBNB('2026-03-10', '2026-03-15', '2026-03-15', '2026-03-20'), false);
  assert.equal(BookingDomain.haySolapamientoBNB('2026-03-15', '2026-03-20', '2026-03-10', '2026-03-15'), false);

  // Cruce de 1 noche (14-15) -> SÍ se solapan
  assert.equal(BookingDomain.haySolapamientoBNB('2026-03-10', '2026-03-15', '2026-03-14', '2026-03-20'), true);
  // Reserva contenida dentro de una mensual -> SÍ se solapan
  assert.equal(BookingDomain.haySolapamientoBNB('2026-01-01', '2026-03-01', '2026-02-10', '2026-02-12'), true);
  // Cruce de año (dic -> ene)
  assert.equal(BookingDomain.haySolapamientoBNB('2026-12-28', '2027-01-05', '2027-01-04', '2027-01-10'), true);
  assert.equal(BookingDomain.haySolapamientoBNB('2026-12-28', '2027-01-05', '2027-01-05', '2027-01-10'), false);
});

test('RF-16, RF-17 y RF-18: crearReservacion valida campos, bloquea propiedades archivadas y rechaza solapamientos contra Ocupado o Comprometido', () => {
  const props = buildFixtureProperties();
  const [p1, , p3Archivada] = props;

  // Rechaza checkOut <= checkIn
  const sameDay = BookingDomain.crearReservacion({
    propiedadId: p1.id,
    checkIn: '2026-04-10',
    checkOut: '2026-04-10',
    estado: 'ocupado',
    clienteNombre: 'Ana Pérez',
    modalidad: 'dias'
  }, props, [], NOW_ISO);
  assert.equal(sameDay.ok, false);

  // Rechaza propiedad archivada
  const onArchived = BookingDomain.crearReservacion({
    propiedadId: p3Archivada.id,
    checkIn: '2026-04-10',
    checkOut: '2026-04-12',
    estado: 'ocupado',
    clienteNombre: 'Ana Pérez',
    modalidad: 'dias'
  }, props, [], NOW_ISO);
  assert.equal(onArchived.ok, false);

  // Reserva 1 (Comprometido) 10 -> 15 abril
  const r1Res = BookingDomain.crearReservacion({
    propiedadId: p1.id,
    checkIn: '2026-04-10',
    checkOut: '2026-04-15',
    estado: 'comprometido',
    clienteNombre: 'Carlos Soto',
    clienteTelefono: '+56911112222',
    modalidad: 'dias',
    montoEstimado: 300000,
    abono: 50000,
    fechaLimiteConfirmacion: '2026-04-08',
    observaciones: 'Pendiente transferencia'
  }, props, [], NOW_ISO);
  assert.equal(r1Res.ok, true);
  assert.match(r1Res.reservacion.id, /^res_/);

  // Solapamiento contra Comprometido -> bloqueado con detalle de conflictos
  const overlapComp = BookingDomain.crearReservacion({
    propiedadId: p1.id,
    checkIn: '2026-04-14',
    checkOut: '2026-04-18',
    estado: 'ocupado',
    clienteNombre: 'Luis Vera',
    modalidad: 'dias'
  }, props, r1Res.reservaciones, NOW_ISO);
  assert.equal(overlapComp.ok, false);
  assert.equal(overlapComp.conflictos.length, 1);
  assert.equal(overlapComp.conflictos[0].id, r1Res.reservacion.id);

  // Back-to-back el mismo día de check-out (15 -> 20 abril) -> PERMITIDO
  const r2Res = BookingDomain.crearReservacion({
    propiedadId: p1.id,
    checkIn: '2026-04-15',
    checkOut: '2026-04-20',
    estado: 'ocupado',
    clienteNombre: 'María Lagos',
    modalidad: 'semanas',
    montoEstimado: 360000,
    abono: 360000
  }, props, r1Res.reservaciones, NOW_ISO);
  assert.equal(r2Res.ok, true);
  assert.equal(r2Res.reservaciones.length, 2);
});

test('RF-19 y RF-20: confirmar pago, editar sin falso conflicto propio y cancelar liberando fechas', () => {
  const props = buildFixtureProperties();
  const [p1] = props;

  const r1 = BookingDomain.crearReservacion({
    propiedadId: p1.id,
    checkIn: '2026-05-10',
    checkOut: '2026-05-15',
    estado: 'comprometido',
    clienteNombre: 'Pedro Díaz',
    modalidad: 'dias',
    montoEstimado: 300000,
    abono: 0,
    fechaLimiteConfirmacion: '2026-05-05'
  }, props, [], NOW_ISO);

  // Confirmar pago -> pasa a ocupado
  const confirmed = BookingDomain.confirmarPagoReservacion(r1.reservaciones, r1.reservacion.id, {
    abono: 300000
  }, '2026-05-04T10:00:00.000Z');
  assert.equal(confirmed.ok, true);
  assert.equal(confirmed.reservacion.estado, 'ocupado');
  assert.equal(confirmed.reservacion.abono, 300000);

  // Editar extendiendo fechas propias (10->17) no debe chocar consigo misma
  const edited = BookingDomain.actualizarReservacion(confirmed.reservaciones, props, r1.reservacion.id, {
    checkIn: '2026-05-10',
    checkOut: '2026-05-17'
  }, '2026-05-04T11:00:00.000Z');
  assert.equal(edited.ok, true);
  assert.equal(edited.reservacion.checkOut, '2026-05-17');

  // Cancelar marca estado 'cancelada' y libera inmediatamente las noches para una nueva reserva
  const canceled = BookingDomain.cancelarReservacion(edited.reservaciones, r1.reservacion.id, '2026-05-05T09:00:00.000Z');
  assert.equal(canceled.ok, true);
  assert.equal(canceled.reservacion.estado, 'cancelada');

  const rebooked = BookingDomain.crearReservacion({
    propiedadId: p1.id,
    checkIn: '2026-05-10',
    checkOut: '2026-05-14',
    estado: 'ocupado',
    clienteNombre: 'Sofía Ruiz',
    modalidad: 'dias'
  }, props, canceled.reservaciones, '2026-05-05T10:00:00.000Z');
  assert.equal(rebooked.ok, true);
});

test('RF-13, RF-14, RF-15 y RF-21: consultarDisponibilidad filtra propiedades activas 100% libres y obtenerComprometidasVencidas detecta alertas', () => {
  const props = buildFixtureProperties();
  const [p1, p2] = props;

  const r1 = BookingDomain.crearReservacion({
    propiedadId: p1.id,
    checkIn: '2026-06-10',
    checkOut: '2026-06-15',
    estado: 'comprometido',
    clienteNombre: 'Cliente Pendiente',
    modalidad: 'dias',
    fechaLimiteConfirmacion: '2026-06-05'
  }, props, [], NOW_ISO).reservaciones;

  // Consulta 12->14 junio: p1 ocupada/comprometida, p3 archivada -> solo p2 disponible
  const avail1 = BookingDomain.consultarDisponibilidad(props, r1, {
    checkIn: '2026-06-12',
    checkOut: '2026-06-14'
  });
  assert.equal(avail1.ok, true);
  assert.equal(avail1.noches, 2);
  assert.equal(avail1.disponibles.length, 1);
  assert.equal(avail1.disponibles[0].id, p2.id);

  // Consulta 15->18 junio (rotación BNB): p1 vuelve a estar libre
  const avail2 = BookingDomain.consultarDisponibilidad(props, r1, {
    checkIn: '2026-06-15',
    checkOut: '2026-06-18',
    tipo: 'apartamento',
    ubicacion: 'valparaiso',
    capacidadMinima: 4
  });
  assert.equal(avail2.ok, true);
  assert.equal(avail2.disponibles.length, 1);
  assert.equal(avail2.disponibles[0].id, p1.id);

  // Alertas de comprometidas vencidas (RF-21): antes del límite = 0, en o después del límite = 1
  assert.equal(BookingDomain.obtenerComprometidasVencidas(r1, props, '2026-06-04').length, 0);
  const overdue = BookingDomain.obtenerComprometidasVencidas(r1, props, '2026-06-05');
  assert.equal(overdue.length, 1);
  assert.equal(overdue[0].reservacion.clienteNombre, 'Cliente Pendiente');
  assert.equal(overdue[0].propiedad.id, p1.id);
});

test('Spec 004 RF-1, RF-2, RF-4 y RF-5: calcularCheckOutPorDefecto suma 7 días (cruce año/bisiesto) y obtenerOpcionesCiudadesPorEstado filtra ciudades por Estado', () => {
  const VenezuelaLocations = require('../assets/js/venezuelaLocations.js');

  assert.equal(BookingDomain.calcularCheckOutPorDefecto('2026-12-03'), '2026-12-10');
  assert.equal(BookingDomain.calcularCheckOutPorDefecto('2026-12-28'), '2027-01-04');
  assert.equal(BookingDomain.calcularCheckOutPorDefecto('2028-02-24'), '2028-03-02');
  assert.equal(BookingDomain.calcularCheckOutPorDefecto(''), '');
  assert.equal(BookingDomain.calcularCheckOutPorDefecto('invalida'), '');

  const customProps = [
    { id: 'p_custom', nombre: 'Posada La Azulita', tipo: 'casa', estado: 'Mérida', ciudad: 'La Azulita', activa: true }
  ];

  const meridaCities = BookingDomain.obtenerOpcionesCiudadesPorEstado('Mérida', customProps, VenezuelaLocations);
  assert.ok(meridaCities.includes('Mérida'));
  assert.ok(meridaCities.includes('El Vigía'));
  assert.ok(meridaCities.includes('La Azulita'), 'Debe incluir ciudades personalizadas registradas en ese Estado');
  assert.equal(meridaCities.includes('Porlamar'), false, 'No debe mezclar ciudades de otro Estado');

  const allCities = BookingDomain.obtenerOpcionesCiudadesPorEstado('todos', customProps, VenezuelaLocations);
  assert.ok(allCities.includes('Caracas'));
  assert.ok(allCities.includes('Porlamar'));
  assert.ok(allCities.includes('La Azulita'));
});
