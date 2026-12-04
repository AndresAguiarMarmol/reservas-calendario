'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const BookingDomain = require('../assets/js/bookingDomain.js');
const ReportsDomain = require('../assets/js/reportsDomain.js');

const NOW_ISO = '2026-12-04T12:00:00.000Z';

function buildReportFixture() {
  const p1 = BookingDomain.crearPropiedad({
    nombre: 'Apto Lechería 402',
    tipo: 'apartamento',
    estado: 'Anzoátegui',
    ciudad: 'Lechería',
    capacidad: 4,
    tarifaDia: 100
  }, [], NOW_ISO).propiedad;

  const p2 = BookingDomain.crearPropiedad({
    nombre: 'Casa Margarita Sol',
    tipo: 'casa',
    estado: 'Nueva Esparta',
    ciudad: 'Porlamar',
    capacidad: 6,
    tarifaDia: 120
  }, [p1], NOW_ISO).propiedad;

  // Reserva 1: Ocupada 100% en diciembre (5 noches, $500 pagados)
  const r1 = BookingDomain.crearReservacion({
    propiedadId: p1.id,
    checkIn: '2026-12-05',
    checkOut: '2026-12-10',
    estado: 'ocupado',
    clienteNombre: 'Carlos Méndez',
    clienteTelefono: '+58 412 1112233',
    modalidad: 'dias',
    montoEstimado: 500,
    abono: 500
  }, [p1, p2], [], NOW_ISO);

  // Reserva 2: Ocupada cruzando fin de año (28 dic -> 2 ene = 5 noches totales; 4 noches en dic = $400 prorrateados)
  const r2 = BookingDomain.crearReservacion({
    propiedadId: p1.id,
    checkIn: '2026-12-28',
    checkOut: '2027-01-02',
    estado: 'ocupado',
    clienteNombre: 'Elena Ríos',
    clienteTelefono: '+58 414 2223344',
    modalidad: 'dias',
    montoEstimado: 500,
    abono: 300 // Saldo pendiente $200
  }, [p1, p2], r1.reservaciones, NOW_ISO);

  // Reserva 3: Comprometida en p2 con fecha límite vencida (10->15 dic = 5 noches, $600, abono $150)
  const r3 = BookingDomain.crearReservacion({
    propiedadId: p2.id,
    checkIn: '2026-12-10',
    checkOut: '2026-12-15',
    estado: 'comprometido',
    clienteNombre: 'Diego Mora',
    clienteTelefono: '+58 424 3334455',
    modalidad: 'dias',
    montoEstimado: 600,
    abono: 150,
    fechaLimiteConfirmacion: '2026-12-02'
  }, [p1, p2], r2.reservaciones, NOW_ISO);

  // Reserva 4: Cancelada en diciembre (no suma a ocupación ni ingresos, sí a tasa de cancelación)
  const r4Created = BookingDomain.crearReservacion({
    propiedadId: p2.id,
    checkIn: '2026-12-01',
    checkOut: '2026-12-03',
    estado: 'comprometido',
    clienteNombre: 'Ana Cancelada',
    modalidad: 'dias',
    montoEstimado: 240,
    abono: 0
  }, [p1, p2], r3.reservaciones, NOW_ISO);
  const r4Canceled = BookingDomain.cancelarReservacion(r4Created.reservaciones, r4Created.reservacion.id, NOW_ISO);

  return {
    properties: [p1, p2],
    bookings: r4Canceled.reservaciones,
    p1,
    p2
  };
}

test('Spec 005 RF-1: obtenerRangoPredefinido calcula rangos deterministas para este mes, mes anterior, año actual y próximos 30 días', () => {
  assert.deepEqual(ReportsDomain.obtenerRangoPredefinido('este_mes', '2026-12-04'), {
    desde: '2026-12-01',
    hasta: '2026-12-31'
  });
  assert.deepEqual(ReportsDomain.obtenerRangoPredefinido('mes_anterior', '2026-01-15'), {
    desde: '2025-12-01',
    hasta: '2025-12-31'
  });
  assert.deepEqual(ReportsDomain.obtenerRangoPredefinido('anio_actual', '2028-06-10'), {
    desde: '2028-01-01',
    hasta: '2028-12-31'
  });
  assert.deepEqual(ReportsDomain.obtenerRangoPredefinido('proximos_30', '2026-12-04'), {
    desde: '2026-12-04',
    hasta: '2027-01-02'
  });
});

test('Spec 005 RF-2 y RF-3: prorrateo BNB por noches, KPIs ejecutivos (Ocupación, Ingresos, Cobranza, ADR, RevPAR, Cancelaciones)', () => {
  const { properties, bookings } = buildReportFixture();

  const rep = ReportsDomain.generarReportesGestion({
    properties,
    bookings,
    desde: '2026-12-01',
    hasta: '2026-12-31',
    hoyISO: '2026-12-04'
  });

  assert.equal(rep.ok, true);
  assert.equal(rep.periodo.totalDiasPeriodo, 31);
  assert.equal(rep.kpis.nochesDisponibles, 62); // 2 props x 31 días
  assert.equal(rep.kpis.nochesOcupadas, 9);     // 5 + 4 prorrateadas
  assert.equal(rep.kpis.nochesComprometidas, 5);
  assert.equal(rep.kpis.ingresosConfirmados, 900); // $500 + $400 prorrateados
  assert.equal(rep.kpis.ingresosComprometidos, 600);
  assert.equal(rep.kpis.saldoPorCobrar, 650);   // ($500-$300) + ($600-$150) = $200 + $450
  assert.equal(rep.kpis.adr, 100);              // $900 / 9 noches
  assert.equal(rep.kpis.revpar, 14.52);         // $900 / 62 noches = 14.516 -> 14.52
  assert.equal(rep.kpis.tasaOcupacion, 14.5);   // 9 / 62 * 100 = 14.516 -> 14.5
  assert.equal(rep.kpis.totalReservasVigentes, 3);
  assert.equal(rep.kpis.totalCanceladas, 1);
  assert.equal(rep.kpis.tasaCancelacion, 25);   // 1 / 4 = 25%
});

test('Spec 005 RF-4, RF-5, RF-6 y RF-7: rankings por propiedad y Estado, cuentas por cobrar priorizando vencidas y agenda cronológica', () => {
  const { properties, bookings, p1 } = buildReportFixture();

  const rep = ReportsDomain.generarReportesGestion({
    properties,
    bookings,
    desde: '2026-12-01',
    hasta: '2026-12-31',
    hoyISO: '2026-12-04'
  });

  // Ranking por propiedad: p1 primero ($900 > $0 confirmados)
  assert.equal(rep.porPropiedad.length, 2);
  assert.equal(rep.porPropiedad[0].propiedad.id, p1.id);
  assert.equal(rep.porPropiedad[0].ingresosConfirmados, 900);
  assert.equal(rep.porPropiedad[0].nochesOcupadas, 9);

  // Desempeño por Estado de Venezuela
  assert.equal(rep.porEstado.length, 2);
  assert.equal(rep.porEstado[0].estado, 'Anzoátegui');
  assert.equal(rep.porEstado[0].ingresosConfirmados, 900);

  // Cuentas por cobrar: 2 reservas (Diego Mora vencida primero, luego Elena Ríos con saldo $200)
  assert.equal(rep.cuentasPorCobrar.length, 2);
  assert.equal(rep.cuentasPorCobrar[0].reservacion.clienteNombre, 'Diego Mora');
  assert.equal(rep.cuentasPorCobrar[0].vencida, true);
  assert.equal(rep.cuentasPorCobrar[0].saldoPendiente, 450);
  assert.equal(rep.cuentasPorCobrar[1].saldoPendiente, 200);

  // Agenda operativa en diciembre:
  // 05 dic check-in Carlos, 10 dic check-out Carlos + check-in Diego (check-out primero!), 15 dic check-out Diego, 28 dic check-in Elena
  // (El check-out de Elena es 2027-01-02 -> fuera de diciembre)
  assert.equal(rep.agendaMovimientos.length, 5);
  assert.equal(rep.agendaMovimientos[0].fecha, '2026-12-05');
  assert.equal(rep.agendaMovimientos[0].tipoMovimiento, 'checkin');
  assert.equal(rep.agendaMovimientos[1].fecha, '2026-12-10');
  assert.equal(rep.agendaMovimientos[1].tipoMovimiento, 'checkout');
  assert.equal(rep.agendaMovimientos[2].fecha, '2026-12-10');
  assert.equal(rep.agendaMovimientos[2].tipoMovimiento, 'checkin');
  assert.equal(rep.agendaMovimientos[4].fecha, '2026-12-28');
});

test('Spec 005 RF-8 y RF-9: tolerancia a pool vacío/rango inválido y exportación CSV UTF-8 BOM RFC 4180', () => {
  const invalidRange = ReportsDomain.generarReportesGestion({
    properties: [],
    bookings: [],
    desde: '2026-12-31',
    hasta: '2026-12-01',
    hoyISO: '2026-12-04'
  });
  assert.equal(invalidRange.ok, false);

  const emptyRep = ReportsDomain.generarReportesGestion({
    properties: [],
    bookings: [],
    desde: '2026-12-01',
    hasta: '2026-12-31',
    hoyISO: '2026-12-04'
  });
  assert.equal(emptyRep.ok, true);
  assert.equal(emptyRep.kpis.tasaOcupacion, 0);
  assert.equal(emptyRep.kpis.adr, 0);
  assert.equal(emptyRep.kpis.revpar, 0);
  assert.equal(Number.isNaN(emptyRep.kpis.tasaCancelacion), false);

  const csv = ReportsDomain.generarCsvReporte(
    [{ key: 'propiedad', label: 'Propiedad' }, { key: 'estado', label: 'Estado' }, { key: 'monto', label: 'Ingresos USD' }],
    [{ propiedad: 'Apto "Mar", 4B', estado: 'Anzoátegui', monto: 900 }]
  );
  assert.equal(csv.startsWith('\uFEFF'), true, 'Debe iniciar con BOM UTF-8 para Excel');
  assert.ok(csv.includes('Propiedad,Estado,Ingresos USD'));
  assert.ok(csv.includes('"Apto ""Mar"", 4B",Anzoátegui,900'));
});
