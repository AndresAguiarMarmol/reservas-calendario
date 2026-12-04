/**
 * reportsDomain.js — Motor Puro de Reportes Básicos de Gestión (Spec 005)
 * KPIs ejecutivos (Ocupación, Ingresos USD, Cobranza, ADR, RevPAR, Cancelaciones),
 * rankings por propiedad y Estado de Venezuela, cuentas por cobrar, agenda check-in/out y CSV UTF-8.
 * 100% determinista, offline y compatible con file:// y Node.js.
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], function () { return factory(root); });
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.ReportsDomain = factory(root);
  }
}(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  function getBookingDomain() {
    if (root && root.BookingDomain) return root.BookingDomain;
    if (typeof module === 'object' && module.exports && typeof require === 'function') {
      return require('./bookingDomain.js');
    }
    throw new Error('BookingDomain no disponible.');
  }

  function round2(num) {
    return Math.round((Number(num) || 0) * 100) / 100;
  }

  function round1(num) {
    return Math.round((Number(num) || 0) * 10) / 10;
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function ultimoDiaMesISO(year, month1To12) {
    const lastDay = new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
    return `${String(year).padStart(4, '0')}-${pad2(month1To12)}-${pad2(lastDay)}`;
  }

  /**
   * Calcula un rango de fechas inclusivo { desde, hasta } para accesos rápidos (RF-1).
   * @param {'este_mes'|'mes_anterior'|'anio_actual'|'proximos_30'} preset
   * @param {string} hoyISO
   * @returns {{ desde: string, hasta: string }}
   */
  function obtenerRangoPredefinido(preset, hoyISO) {
    const Domain = getBookingDomain();
    const base = Domain.esFechaISOValida(hoyISO) ? hoyISO : new Date().toISOString().slice(0, 10);
    const [y, m] = base.split('-').map(Number);

    if (preset === 'mes_anterior') {
      const prevYear = m === 1 ? y - 1 : y;
      const prevMonth = m === 1 ? 12 : m - 1;
      return {
        desde: `${String(prevYear).padStart(4, '0')}-${pad2(prevMonth)}-01`,
        hasta: ultimoDiaMesISO(prevYear, prevMonth)
      };
    }

    if (preset === 'anio_actual') {
      return {
        desde: `${String(y).padStart(4, '0')}-01-01`,
        hasta: `${String(y).padStart(4, '0')}-12-31`
      };
    }

    if (preset === 'proximos_30') {
      return {
        desde: base,
        hasta: Domain.sumarDiasISO(base, 29)
      };
    }

    // Default: este_mes
    return {
      desde: `${String(y).padStart(4, '0')}-${pad2(m)}-01`,
      hasta: ultimoDiaMesISO(y, m)
    };
  }

  /**
   * Calcula las noches e ingresos prorrateados de una reservación dentro de [desdeISO, hastaISO] (RF-3).
   */
  function calcularInterseccionReservaPeriodo(reserva, desdeISO, hastaISO) {
    const Domain = getBookingDomain();
    if (!reserva || !Domain.esFechaISOValida(reserva.checkIn) || !Domain.esFechaISOValida(reserva.checkOut)) {
      return { nochesTotales: 0, nochesEnPeriodo: 0, factorProrrateo: 0, montoProrrateado: 0 };
    }

    const finExclusivo = Domain.sumarDiasISO(hastaISO, 1);
    const nochesTotales = Domain.calcularNoches(reserva.checkIn, reserva.checkOut);
    if (!Number.isFinite(nochesTotales) || nochesTotales <= 0) {
      return { nochesTotales: 0, nochesEnPeriodo: 0, factorProrrateo: 0, montoProrrateado: 0 };
    }

    if (!Domain.haySolapamientoBNB(reserva.checkIn, reserva.checkOut, desdeISO, finExclusivo)) {
      return { nochesTotales, nochesEnPeriodo: 0, factorProrrateo: 0, montoProrrateado: 0 };
    }

    const inicioInter = reserva.checkIn > desdeISO ? reserva.checkIn : desdeISO;
    const finInter = reserva.checkOut < finExclusivo ? reserva.checkOut : finExclusivo;
    const nochesEnPeriodo = Math.max(0, Domain.calcularNoches(inicioInter, finInter));
    const factorProrrateo = nochesEnPeriodo / nochesTotales;
    const montoTotal = Math.max(0, Number(reserva.montoEstimado) || 0);
    const montoProrrateado = round2(montoTotal * factorProrrateo);

    return { nochesTotales, nochesEnPeriodo, factorProrrateo, montoProrrateado };
  }

  /**
   * Genera todos los reportes de gestión para el período y filtros seleccionados (RF-2 a RF-8).
   */
  function generarReportesGestion(params = {}) {
    const Domain = getBookingDomain();
    const properties = Array.isArray(params.properties) ? params.properties : [];
    const bookings = Array.isArray(params.bookings) ? params.bookings : [];
    const desde = typeof params.desde === 'string' ? params.desde.trim() : '';
    const hasta = typeof params.hasta === 'string' ? params.hasta.trim() : '';
    const filtros = params.filtros || {};
    const hoyISO = Domain.esFechaISOValida(params.hoyISO) ? params.hoyISO : new Date().toISOString().slice(0, 10);

    if (!Domain.esFechaISOValida(desde) || !Domain.esFechaISOValida(hasta)) {
      return { ok: false, error: 'Debes seleccionar fechas válidas de inicio (Desde) y término (Hasta).' };
    }
    if (hasta < desde) {
      return { ok: false, error: 'La fecha "Hasta" debe ser igual o posterior a la fecha "Desde".' };
    }

    const finExclusivo = Domain.sumarDiasISO(hasta, 1);
    const totalDiasPeriodo = Domain.calcularNoches(desde, finExclusivo);

    const propiedadesFiltradasTodas = Domain.filtrarPropiedades(properties, {
      estado: 'todas',
      tipo: filtros.tipo || 'todos',
      estadoGeo: filtros.estadoGeo || 'todos',
      ubicacion: filtros.ubicacion || ''
    });

    const propById = new Map(propiedadesFiltradasTodas.map(p => [p.id, p]));
    const propiedadesActivas = propiedadesFiltradasTodas.filter(p => p.activa !== false);

    // Acumuladores por propiedad
    const propStatsMap = new Map();
    for (const p of propiedadesFiltradasTodas) {
      propStatsMap.set(p.id, {
        propiedad: p,
        nochesOcupadas: 0,
        nochesComprometidas: 0,
        ingresosConfirmados: 0,
        ingresosComprometidos: 0,
        saldoPendiente: 0,
        totalReservas: 0,
        tieneActividadEnPeriodo: false
      });
    }

    let nochesOcupadas = 0;
    let nochesComprometidas = 0;
    let ingresosConfirmados = 0;
    let ingresosComprometidos = 0;
    let saldoPorCobrar = 0;
    let totalReservasVigentes = 0;
    let totalCanceladas = 0;

    const cuentasPorCobrar = [];
    const agendaMovimientos = [];

    for (const r of bookings) {
      if (!r || !propById.has(r.propiedadId)) continue;
      if (!Domain.esFechaISOValida(r.checkIn) || !Domain.esFechaISOValida(r.checkOut)) continue;

      const inter = calcularInterseccionReservaPeriodo(r, desde, hasta);
      const prop = propById.get(r.propiedadId);

      // Canceladas que intersectan el período
      if (r.estado === 'cancelada') {
        if (inter.nochesEnPeriodo > 0) totalCanceladas += 1;
        continue;
      }

      // Agenda de Check-ins y Check-outs dentro de [desde, hasta] (RF-7)
      if (r.checkIn >= desde && r.checkIn <= hasta) {
        agendaMovimientos.push({
          fecha: r.checkIn,
          tipoMovimiento: 'checkin',
          reservacion: r,
          propiedad: prop
        });
      }
      if (r.checkOut >= desde && r.checkOut <= hasta) {
        agendaMovimientos.push({
          fecha: r.checkOut,
          tipoMovimiento: 'checkout',
          reservacion: r,
          propiedad: prop
        });
      }

      if (inter.nochesEnPeriodo <= 0) continue;

      const stat = propStatsMap.get(r.propiedadId);
      stat.tieneActividadEnPeriodo = true;
      stat.totalReservas += 1;
      totalReservasVigentes += 1;

      const montoEst = Math.max(0, Number(r.montoEstimado) || 0);
      const abono = Math.max(0, Number(r.abono) || 0);
      const saldo = round2(Math.max(0, montoEst - abono));

      if (r.estado === 'ocupado') {
        nochesOcupadas += inter.nochesEnPeriodo;
        ingresosConfirmados = round2(ingresosConfirmados + inter.montoProrrateado);
        stat.nochesOcupadas += inter.nochesEnPeriodo;
        stat.ingresosConfirmados = round2(stat.ingresosConfirmados + inter.montoProrrateado);
      } else if (r.estado === 'comprometido') {
        nochesComprometidas += inter.nochesEnPeriodo;
        ingresosComprometidos = round2(ingresosComprometidos + inter.montoProrrateado);
        stat.nochesComprometidas += inter.nochesEnPeriodo;
        stat.ingresosComprometidos = round2(stat.ingresosComprometidos + inter.montoProrrateado);
      }

      if (saldo > 0) {
        saldoPorCobrar = round2(saldoPorCobrar + saldo);
        stat.saldoPendiente = round2(stat.saldoPendiente + saldo);
      }

      if (saldo > 0 || r.estado === 'comprometido') {
        const vencida = r.estado === 'comprometido' &&
          Domain.esFechaISOValida(r.fechaLimiteConfirmacion) &&
          r.fechaLimiteConfirmacion <= hoyISO;
        cuentasPorCobrar.push({
          reservacion: r,
          propiedad: prop,
          montoEstimado: montoEst,
          abono,
          saldoPendiente: saldo,
          vencida
        });
      }
    }

    // Construir Reporte 2: Por Propiedad (activas + archivadas con actividad histórica en período)
    const porPropiedad = Array.from(propStatsMap.values())
      .filter(s => s.propiedad.activa !== false || s.tieneActividadEnPeriodo)
      .map(s => {
        const tasaOcupacion = totalDiasPeriodo > 0 ? round1((s.nochesOcupadas / totalDiasPeriodo) * 100) : 0;
        const adr = s.nochesOcupadas > 0 ? round2(s.ingresosConfirmados / s.nochesOcupadas) : 0;
        return {
          propiedad: s.propiedad,
          nochesOcupadas: s.nochesOcupadas,
          nochesComprometidas: s.nochesComprometidas,
          tasaOcupacion,
          ingresosConfirmados: s.ingresosConfirmados,
          ingresosComprometidos: s.ingresosComprometidos,
          saldoPendiente: s.saldoPendiente,
          adr,
          totalReservas: s.totalReservas
        };
      })
      .sort((a, b) =>
        (b.ingresosConfirmados - a.ingresosConfirmados) ||
        (b.tasaOcupacion - a.tasaOcupacion) ||
        a.propiedad.nombre.localeCompare(b.propiedad.nombre, 'es-VE')
      );

    // Construir Reporte 3: Por Estado de Venezuela
    const estadoMap = new Map();
    for (const item of porPropiedad) {
      const estName = Domain.obtenerEstadoGeoPropiedad(item.propiedad) || 'Sin Estado';
      if (!estadoMap.has(estName)) {
        estadoMap.set(estName, {
          estado: estName,
          propiedadesCount: 0,
          propiedadesActivasCount: 0,
          ciudadesSet: new Set(),
          nochesOcupadas: 0,
          nochesComprometidas: 0,
          ingresosConfirmados: 0,
          ingresosComprometidos: 0,
          saldoPendiente: 0
        });
      }
      const g = estadoMap.get(estName);
      g.propiedadesCount += 1;
      if (item.propiedad.activa !== false) g.propiedadesActivasCount += 1;
      if (item.propiedad.ciudad) g.ciudadesSet.add(item.propiedad.ciudad);
      g.nochesOcupadas += item.nochesOcupadas;
      g.nochesComprometidas += item.nochesComprometidas;
      g.ingresosConfirmados = round2(g.ingresosConfirmados + item.ingresosConfirmados);
      g.ingresosComprometidos = round2(g.ingresosComprometidos + item.ingresosComprometidos);
      g.saldoPendiente = round2(g.saldoPendiente + item.saldoPendiente);
    }

    const porEstado = Array.from(estadoMap.values())
      .map(g => {
        const capNoches = (g.propiedadesActivasCount || g.propiedadesCount) * totalDiasPeriodo;
        return {
          estado: g.estado,
          propiedadesCount: g.propiedadesCount,
          ciudadesCount: g.ciudadesSet.size,
          nochesOcupadas: g.nochesOcupadas,
          nochesComprometidas: g.nochesComprometidas,
          tasaOcupacion: capNoches > 0 ? round1((g.nochesOcupadas / capNoches) * 100) : 0,
          ingresosConfirmados: g.ingresosConfirmados,
          ingresosComprometidos: g.ingresosComprometidos,
          saldoPendiente: g.saldoPendiente
        };
      })
      .sort((a, b) =>
        (b.ingresosConfirmados - a.ingresosConfirmados) ||
        (b.nochesOcupadas - a.nochesOcupadas) ||
        a.estado.localeCompare(b.estado, 'es-VE')
      );

    // Ordenar Cuentas por Cobrar: vencidas primero, luego mayor saldo, luego check-in más próximo
    cuentasPorCobrar.sort((a, b) =>
      (Number(b.vencida) - Number(a.vencida)) ||
      (b.saldoPendiente - a.saldoPendiente) ||
      a.reservacion.checkIn.localeCompare(b.reservacion.checkIn)
    );

    // Ordenar Agenda: fecha asc, en la misma fecha check-out ANTES que check-in
    agendaMovimientos.sort((a, b) => {
      const cmpFecha = a.fecha.localeCompare(b.fecha);
      if (cmpFecha !== 0) return cmpFecha;
      if (a.tipoMovimiento !== b.tipoMovimiento) {
        return a.tipoMovimiento === 'checkout' ? -1 : 1;
      }
      return (a.propiedad.nombre || '').localeCompare(b.propiedad.nombre || '', 'es-VE');
    });

    // KPIs globales (RF-2, RF-8)
    const nochesDisponibles = propiedadesActivas.length * totalDiasPeriodo;
    const tasaOcupacion = nochesDisponibles > 0 ? round1((nochesOcupadas / nochesDisponibles) * 100) : 0;
    const adr = nochesOcupadas > 0 ? round2(ingresosConfirmados / nochesOcupadas) : 0;
    const revpar = nochesDisponibles > 0 ? round2(ingresosConfirmados / nochesDisponibles) : 0;
    const totalEventosReserva = totalReservasVigentes + totalCanceladas;
    const tasaCancelacion = totalEventosReserva > 0 ? round1((totalCanceladas / totalEventosReserva) * 100) : 0;

    return {
      ok: true,
      periodo: {
        desde,
        hasta,
        totalDiasPeriodo,
        propiedadesConsideradas: propiedadesActivas.length
      },
      kpis: {
        tasaOcupacion,
        nochesDisponibles,
        nochesOcupadas,
        nochesComprometidas,
        ingresosConfirmados,
        ingresosComprometidos,
        saldoPorCobrar,
        adr,
        revpar,
        totalReservasVigentes,
        totalCanceladas,
        tasaCancelacion
      },
      porPropiedad,
      porEstado,
      cuentasPorCobrar,
      agendaMovimientos
    };
  }

  /**
   * Genera una cadena CSV compatible con Excel Windows (UTF-8 BOM + escape RFC 4180) (RF-9).
   * @param {Array<{ key: string, label: string }>} columnas
   * @param {Array<object>} filas
   * @returns {string}
   */
  function generarCsvReporte(columnas = [], filas = []) {
    const escapeCell = (val) => {
      const str = val === null || val === undefined ? '' : String(val);
      if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const header = columnas.map(c => escapeCell(c.label)).join(',');
    const body = filas.map(row =>
      columnas.map(c => escapeCell(row ? row[c.key] : '')).join(',')
    );

    return '\uFEFF' + [header, ...body].join('\r\n') + '\r\n';
  }

  return Object.freeze({
    obtenerRangoPredefinido,
    calcularInterseccionReservaPeriodo,
    generarReportesGestion,
    generarCsvReporte
  });
}));
