/**
 * bookingDomain.js — Lógica Pura de Dominio para Reservas-Calendario (Spec 002)
 * Gestión del pool de propiedades, reglas BNB por noches, disponibilidad,
 * mapa de calor anual tipo GitHub, WhatsApp manual y validación de respaldos.
 * 100% determinista, libre de DOM/storage y compatible con file:// y Node.js.
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BookingDomain = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PROPERTY_TYPES = Object.freeze(['apartamento', 'casa', 'local']);
  const BOOKING_STATUSES = Object.freeze(['comprometido', 'ocupado', 'cancelada']);
  const BOOKING_MODALITIES = Object.freeze(['dias', 'semanas', 'meses']);
  const DAY_MS = 24 * 60 * 60 * 1000;

  let idCounter = 0;

  function generarId(prefix) {
    idCounter = (idCounter + 1) % 100000;
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    }
    const rand = Math.random().toString(36).slice(2, 8);
    return `${prefix}_${Date.now().toString(36)}_${idCounter}_${rand}`;
  }

  /**
   * Normaliza texto eliminando diacríticos/acentos y espacios extremos para búsquedas en español.
   * @param {string} value
   * @returns {string}
   */
  function normalizarTexto(value) {
    if (typeof value !== 'string') return '';
    return value
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  // =========================================================================
  // UTILIDADES DE FECHAS CALENDARIO UTC (INMUNES A DST)
  // =========================================================================

  /**
   * Verifica si una cadena corresponde a una fecha calendario válida YYYY-MM-DD (incluye bisiestos).
   * @param {string} fechaStr
   * @returns {boolean}
   */
  function esFechaISOValida(fechaStr) {
    if (typeof fechaStr !== 'string') return false;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaStr.trim());
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return false;
    const d = new Date(Date.UTC(year, month - 1, day));
    return (
      d.getUTCFullYear() === year &&
      d.getUTCMonth() === month - 1 &&
      d.getUTCDate() === day
    );
  }

  function isoAUtcMs(fechaStr) {
    const [y, m, d] = fechaStr.trim().split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  }

  function utcMsAIso(ms) {
    const d = new Date(ms);
    const y = String(d.getUTCFullYear()).padStart(4, '0');
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  /**
   * Suma (o resta) una cantidad exacta de días calendario sobre una fecha YYYY-MM-DD.
   * @param {string} fechaStr
   * @param {number} dias
   * @returns {string}
   */
  function sumarDiasISO(fechaStr, dias) {
    if (!esFechaISOValida(fechaStr)) {
      throw new Error(`Fecha ISO inválida: ${fechaStr}`);
    }
    return utcMsAIso(isoAUtcMs(fechaStr) + Math.trunc(dias) * DAY_MS);
  }

  /**
   * Calcula la cantidad de noches entre checkIn y checkOut bajo el modelo BNB [checkIn, checkOut).
   * @param {string} checkIn
   * @param {string} checkOut
   * @returns {number}
   */
  function calcularNoches(checkIn, checkOut) {
    if (!esFechaISOValida(checkIn) || !esFechaISOValida(checkOut)) return NaN;
    return Math.round((isoAUtcMs(checkOut) - isoAUtcMs(checkIn)) / DAY_MS);
  }

  /**
   * Calcula la fecha de check-out sugerida sumando N días (por defecto 7) a un check-in válido (Spec 004).
   * @param {string} checkInISO
   * @param {number} [dias=7]
   * @returns {string}
   */
  function calcularCheckOutPorDefecto(checkInISO, dias = 7) {
    if (!esFechaISOValida(checkInISO)) return '';
    const offset = Number.isFinite(Number(dias)) && Number(dias) >= 1 ? Math.trunc(Number(dias)) : 7;
    return sumarDiasISO(checkInISO, offset);
  }

  /**
   * Retorna el listado deduplicado y ordenado de ciudades correspondientes a un Estado (o a todos),
   * combinando el catálogo oficial de Venezuela con ciudades personalizadas registradas en propiedades.
   * @param {string} estadoGeo
   * @param {Array<object>} [propiedades]
   * @param {object|null} [catalog]
   * @returns {string[]}
   */
  function obtenerOpcionesCiudadesPorEstado(estadoGeo, propiedades = [], catalog = null) {
    const isAll = !estadoGeo || estadoGeo === 'todos';
    const normTarget = isAll ? '' : normalizarTexto(estadoGeo);
    const mapByNorm = new Map();

    const addCity = (cityName) => {
      if (typeof cityName !== 'string') return;
      const clean = cityName.trim();
      if (!clean) return;
      const norm = normalizarTexto(clean);
      if (!mapByNorm.has(norm)) mapByNorm.set(norm, clean);
    };

    if (catalog) {
      if (isAll && typeof catalog.obtenerTodasLasCiudades === 'function') {
        for (const item of catalog.obtenerTodasLasCiudades()) {
          addCity(item && item.ciudad);
        }
      } else if (!isAll && typeof catalog.obtenerCiudadesPorEstado === 'function') {
        for (const c of catalog.obtenerCiudadesPorEstado(estadoGeo)) {
          addCity(c);
        }
      }
    }

    if (Array.isArray(propiedades)) {
      for (const p of propiedades) {
        if (!p || !p.ciudad) continue;
        if (isAll || normalizarTexto(obtenerEstadoGeoPropiedad(p)) === normTarget) {
          addCity(p.ciudad);
        }
      }
    }

    return Array.from(mapByNorm.values()).sort((a, b) => a.localeCompare(b, 'es-VE', { sensitivity: 'base' }));
  }

  // =========================================================================
  // GESTIÓN DEL POOL DE PROPIEDADES (RF-1 a RF-5)
  // =========================================================================

  function parsearNumeroOpcional(val, defaultVal = 0) {
    if (val === undefined || val === null || val === '') return defaultVal;
    const num = Number(val);
    return Number.isFinite(num) ? num : NaN;
  }

  function obtenerEstadoGeoPropiedad(datos) {
    if (!datos || typeof datos !== 'object') return '';
    const raw = typeof datos.estado === 'string' && datos.estado.trim()
      ? datos.estado.trim()
      : (typeof datos.region === 'string' ? datos.region.trim() : '');
    return raw;
  }

  function normalizarPropiedadGeografia(prop) {
    if (!prop || typeof prop !== 'object') return prop;
    const estadoGeo = obtenerEstadoGeoPropiedad(prop);
    return {
      ...prop,
      estado: estadoGeo,
      region: estadoGeo
    };
  }

  function formatearMonedaUSD(valor) {
    const num = Number(valor) || 0;
    const hasDecimals = Math.abs(num % 1) > 0.001;
    const formatted = num.toLocaleString('es-VE', {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2
    });
    return `$${formatted} USD`;
  }

  /**
   * Valida los datos de una propiedad contra las reglas de negocio RF-1, RF-2 y Spec 003 (Venezuela).
   * @param {object} datos
   * @param {Array<object>} [propiedadesExistentes]
   * @param {string|null} [excludeId]
   * @returns {{ valido: boolean, errores: string[] }}
   */
  function validarPropiedad(datos, propiedadesExistentes = [], excludeId = null) {
    const errores = [];
    if (!datos || typeof datos !== 'object') {
      return { valido: false, errores: ['Datos de propiedad inválidos.'] };
    }

    const nombre = typeof datos.nombre === 'string' ? datos.nombre.trim() : '';
    const tipo = typeof datos.tipo === 'string' ? datos.tipo.trim().toLowerCase() : '';
    const ciudad = typeof datos.ciudad === 'string' ? datos.ciudad.trim() : '';
    const estadoGeo = obtenerEstadoGeoPropiedad(datos);

    if (!nombre) errores.push('El nombre o código de la propiedad es obligatorio.');
    if (!PROPERTY_TYPES.includes(tipo)) {
      errores.push('El tipo de propiedad debe ser Apartamento, Casa o Local.');
    }
    if (!ciudad) errores.push('La ciudad es obligatoria.');
    if (!estadoGeo) errores.push('El Estado es obligatorio.');

    const capacidad = parsearNumeroOpcional(datos.capacidad, 1);
    if (!Number.isInteger(capacidad) || capacidad < 1) {
      errores.push('La capacidad debe ser un número entero mayor o igual a 1.');
    }

    const tarifaDia = parsearNumeroOpcional(datos.tarifaDia, 0);
    const tarifaSemana = parsearNumeroOpcional(datos.tarifaSemana, 0);
    const tarifaMes = parsearNumeroOpcional(datos.tarifaMes, 0);
    if (Number.isNaN(tarifaDia) || tarifaDia < 0) errores.push('La tarifa por día no puede ser negativa.');
    if (Number.isNaN(tarifaSemana) || tarifaSemana < 0) errores.push('La tarifa por semana no puede ser negativa.');
    if (Number.isNaN(tarifaMes) || tarifaMes < 0) errores.push('La tarifa por mes no puede ser negativa.');

    if (nombre && Array.isArray(propiedadesExistentes)) {
      const normNombre = normalizarTexto(nombre);
      const duplicada = propiedadesExistentes.find(p =>
        p &&
        p.activa !== false &&
        p.id !== excludeId &&
        normalizarTexto(p.nombre) === normNombre
      );
      if (duplicada) {
        errores.push(`Ya existe una propiedad activa con el nombre "${nombre}".`);
      }
    }

    return { valido: errores.length === 0, errores };
  }

  /**
   * Crea una nueva propiedad activa tras validar sus datos.
   * @param {object} datos
   * @param {Array<object>} [propiedadesExistentes]
   * @param {string} [nowISO]
   * @returns {{ ok: boolean, errores?: string[], propiedad?: object, propiedades?: Array<object> }}
   */
  function crearPropiedad(datos, propiedadesExistentes = [], nowISO = new Date().toISOString()) {
    const val = validarPropiedad(datos, propiedadesExistentes, null);
    if (!val.valido) {
      return { ok: false, errores: val.errores };
    }

    const estadoGeo = obtenerEstadoGeoPropiedad(datos);
    const propiedad = {
      id: generarId('prop'),
      nombre: datos.nombre.trim(),
      tipo: datos.tipo.trim().toLowerCase(),
      ciudad: datos.ciudad.trim(),
      estado: estadoGeo,
      region: estadoGeo,
      direccion: typeof datos.direccion === 'string' ? datos.direccion.trim() : '',
      capacidad: parsearNumeroOpcional(datos.capacidad, 1),
      tarifaDia: parsearNumeroOpcional(datos.tarifaDia, 0),
      tarifaSemana: parsearNumeroOpcional(datos.tarifaSemana, 0),
      tarifaMes: parsearNumeroOpcional(datos.tarifaMes, 0),
      notas: typeof datos.notas === 'string' ? datos.notas.trim() : '',
      activa: true,
      createdAt: nowISO,
      updatedAt: nowISO
    };

    return {
      ok: true,
      propiedad,
      propiedades: [...propiedadesExistentes, propiedad]
    };
  }

  /**
   * Actualiza los datos de una propiedad preservando su ID, estado activa y createdAt.
   * @param {Array<object>} propiedades
   * @param {string} id
   * @param {object} cambios
   * @param {string} [nowISO]
   */
  function actualizarPropiedad(propiedades = [], id, cambios, nowISO = new Date().toISOString()) {
    const idx = propiedades.findIndex(p => p && p.id === id);
    if (idx === -1) {
      return { ok: false, errores: ['Propiedad no encontrada.'] };
    }

    const actual = propiedades[idx];
    const candidato = { ...actual, ...cambios };
    const val = validarPropiedad(candidato, propiedades, id);
    if (!val.valido) {
      return { ok: false, errores: val.errores };
    }

    const estadoGeo = obtenerEstadoGeoPropiedad(candidato);
    const actualizada = {
      ...actual,
      nombre: candidato.nombre.trim(),
      tipo: candidato.tipo.trim().toLowerCase(),
      ciudad: candidato.ciudad.trim(),
      estado: estadoGeo,
      region: estadoGeo,
      direccion: typeof candidato.direccion === 'string' ? candidato.direccion.trim() : '',
      capacidad: parsearNumeroOpcional(candidato.capacidad, 1),
      tarifaDia: parsearNumeroOpcional(candidato.tarifaDia, 0),
      tarifaSemana: parsearNumeroOpcional(candidato.tarifaSemana, 0),
      tarifaMes: parsearNumeroOpcional(candidato.tarifaMes, 0),
      notas: typeof candidato.notas === 'string' ? candidato.notas.trim() : '',
      id: actual.id,
      activa: actual.activa !== false,
      createdAt: actual.createdAt,
      updatedAt: nowISO
    };

    const nuevas = propiedades.slice();
    nuevas[idx] = actualizada;
    return { ok: true, propiedad: actualizada, propiedades: nuevas };
  }

  /**
   * Determina si una propiedad puede eliminarse destructivamente (RF-4: solo si no tiene reservas).
   * @param {string} propiedadId
   * @param {Array<object>} [reservaciones]
   * @returns {boolean}
   */
  function puedeEliminarPropiedad(propiedadId, reservaciones = []) {
    if (!propiedadId || !Array.isArray(reservaciones)) return true;
    return !reservaciones.some(r => r && r.propiedadId === propiedadId);
  }

  /**
   * Archiva (activa=false) o reactiva (activa=true) una propiedad.
   * @param {Array<object>} propiedades
   * @param {string} id
   * @param {boolean} activa
   * @param {string} [nowISO]
   */
  function cambiarEstadoArchivoPropiedad(propiedades = [], id, activa, nowISO = new Date().toISOString()) {
    const idx = propiedades.findIndex(p => p && p.id === id);
    if (idx === -1) {
      return { ok: false, errores: ['Propiedad no encontrada.'] };
    }

    const actual = propiedades[idx];
    const reactivando = Boolean(activa);
    if (reactivando && actual.activa === false) {
      const dup = propiedades.find(p =>
        p && p.id !== id && p.activa !== false && normalizarTexto(p.nombre) === normalizarTexto(actual.nombre)
      );
      if (dup) {
        return {
          ok: false,
          errores: [`Ya existe otra propiedad activa llamada "${actual.nombre}". Renombra antes de reactivar.`]
        };
      }
    }

    const actualizada = { ...actual, activa: reactivando, updatedAt: nowISO };
    const nuevas = propiedades.slice();
    nuevas[idx] = actualizada;
    return { ok: true, propiedad: actualizada, propiedades: nuevas };
  }

  /**
   * Filtra el listado del pool de propiedades por estado, tipo, ubicación y texto (RF-5).
   * @param {Array<object>} propiedades
   * @param {object} [filtros]
   * @returns {Array<object>}
   */
  function filtrarPropiedades(propiedades = [], filtros = {}) {
    if (!Array.isArray(propiedades)) return [];
    const estado = filtros.estado || 'activas';
    const tipo = filtros.tipo && filtros.tipo !== 'todos' ? normalizarTexto(filtros.tipo) : '';
    const estadoGeoFiltro = filtros.estadoGeo && filtros.estadoGeo !== 'todos' ? normalizarTexto(filtros.estadoGeo) : '';
    const ubicacion = normalizarTexto(filtros.ubicacion || '');
    const texto = normalizarTexto(filtros.texto || '');

    return propiedades.filter(p => {
      if (!p) return false;
      const esActiva = p.activa !== false;
      if (estado === 'activas' && !esActiva) return false;
      if (estado === 'archivadas' && esActiva) return false;

      if (tipo && normalizarTexto(p.tipo) !== tipo) return false;

      const estProp = normalizarTexto(obtenerEstadoGeoPropiedad(p));
      if (estadoGeoFiltro && estProp !== estadoGeoFiltro) return false;

      if (ubicacion) {
        const hayCiudad = normalizarTexto(p.ciudad).includes(ubicacion);
        const hayEstado = estProp.includes(ubicacion);
        if (!hayCiudad && !hayEstado) return false;
      }

      if (texto) {
        const blob = normalizarTexto(`${p.nombre} ${p.ciudad} ${obtenerEstadoGeoPropiedad(p)} ${p.direccion || ''} ${p.notas || ''}`);
        if (!blob.includes(texto)) return false;
      }

      return true;
    });
  }

  // =========================================================================
  // RESERVACIONES BNB, SOLAPAMIENTOS, DISPONIBILIDAD Y ALERTAS (RF-13 a RF-21)
  // =========================================================================

  /**
   * Detecta solapamiento bajo el modelo BNB de intervalos semiabiertos [checkIn, checkOut).
   * El día de check-out queda libre para un nuevo check-in el mismo día.
   * @param {string} checkInA
   * @param {string} checkOutA
   * @param {string} checkInB
   * @param {string} checkOutB
   * @returns {boolean}
   */
  function haySolapamientoBNB(checkInA, checkOutA, checkInB, checkOutB) {
    if (!esFechaISOValida(checkInA) || !esFechaISOValida(checkOutA) ||
        !esFechaISOValida(checkInB) || !esFechaISOValida(checkOutB)) {
      return false;
    }
    return checkInA < checkOutB && checkInB < checkOutA;
  }

  /**
   * Retorna todas las reservaciones vigentes ('ocupado' o 'comprometido') de una propiedad
   * que se solapan con [checkIn, checkOut).
   */
  function detectarConflictosReserva(propiedadId, checkIn, checkOut, reservaciones = [], excludeReservaId = null) {
    if (!propiedadId || !Array.isArray(reservaciones)) return [];
    return reservaciones.filter(r =>
      r &&
      r.propiedadId === propiedadId &&
      r.id !== excludeReservaId &&
      r.estado !== 'cancelada' &&
      haySolapamientoBNB(checkIn, checkOut, r.checkIn, r.checkOut)
    );
  }

  /**
   * Calcula un monto referencial sugerido según noches y modalidad/tarifas de la propiedad.
   */
  function calcularMontoReferencial(propiedad, noches, modalidad = 'dias') {
    if (!propiedad || !Number.isFinite(noches) || noches <= 0) return 0;
    const tDia = Number(propiedad.tarifaDia) || 0;
    const tSem = Number(propiedad.tarifaSemana) || 0;
    const tMes = Number(propiedad.tarifaMes) || 0;

    if (modalidad === 'meses' && tMes > 0) {
      return Math.round((noches / 30) * tMes);
    }
    if (modalidad === 'semanas' && tSem > 0) {
      return Math.round((noches / 7) * tSem);
    }
    return Math.round(noches * tDia);
  }

  /**
   * Valida una reservación (nueva o editada) contra reglas BNB y bloqueo estricto de solapamiento.
   */
  function validarReservacion(datos, propiedades = [], reservaciones = [], excludeReservaId = null) {
    const errores = [];
    let conflictos = [];

    if (!datos || typeof datos !== 'object') {
      return { valido: false, errores: ['Datos de reservación inválidos.'], conflictos };
    }

    const prop = Array.isArray(propiedades) ? propiedades.find(p => p && p.id === datos.propiedadId) : null;
    if (!prop) {
      errores.push('Debes seleccionar una propiedad válida.');
    } else if (!excludeReservaId && prop.activa === false) {
      errores.push(`La propiedad "${prop.nombre}" está archivada y no admite nuevas reservaciones.`);
    }

    const checkIn = typeof datos.checkIn === 'string' ? datos.checkIn.trim() : '';
    const checkOut = typeof datos.checkOut === 'string' ? datos.checkOut.trim() : '';

    if (!esFechaISOValida(checkIn)) errores.push('La fecha de check-in es obligatoria y debe ser válida.');
    if (!esFechaISOValida(checkOut)) errores.push('La fecha de check-out es obligatoria y debe ser válida.');

    if (esFechaISOValida(checkIn) && esFechaISOValida(checkOut)) {
      const noches = calcularNoches(checkIn, checkOut);
      if (noches < 1) {
        errores.push('La fecha de check-out debe ser posterior a la fecha de check-in (mínimo 1 noche).');
      }
    }

    const estado = typeof datos.estado === 'string' ? datos.estado.trim().toLowerCase() : '';
    if (estado !== 'comprometido' && estado !== 'ocupado') {
      errores.push('El estado de la reservación debe ser Comprometido u Ocupado.');
    }

    const clienteNombre = typeof datos.clienteNombre === 'string' ? datos.clienteNombre.trim() : '';
    if (!clienteNombre) {
      errores.push('El nombre del cliente es obligatorio.');
    }

    const modalidad = typeof datos.modalidad === 'string' ? datos.modalidad.trim().toLowerCase() : '';
    if (!BOOKING_MODALITIES.includes(modalidad)) {
      errores.push('La modalidad debe ser Días, Semanas o Meses.');
    }

    const montoEstimado = parsearNumeroOpcional(datos.montoEstimado, 0);
    const abono = parsearNumeroOpcional(datos.abono, 0);
    if (Number.isNaN(montoEstimado) || montoEstimado < 0) {
      errores.push('El monto estimado no puede ser negativo.');
    }
    if (Number.isNaN(abono) || abono < 0) {
      errores.push('El abono no puede ser negativo.');
    }

    const fechaLimite = typeof datos.fechaLimiteConfirmacion === 'string' ? datos.fechaLimiteConfirmacion.trim() : '';
    if (fechaLimite && !esFechaISOValida(fechaLimite)) {
      errores.push('La fecha límite de confirmación no tiene un formato válido.');
    }

    if (prop && esFechaISOValida(checkIn) && esFechaISOValida(checkOut) && calcularNoches(checkIn, checkOut) >= 1) {
      conflictos = detectarConflictosReserva(prop.id, checkIn, checkOut, reservaciones, excludeReservaId);
      if (conflictos.length > 0) {
        const resumen = conflictos
          .map(c => `${c.clienteNombre} (${c.checkIn} a ${c.checkOut}, ${c.estado === 'ocupado' ? 'Ocupado' : 'Comprometido'})`)
          .join('; ');
        errores.push(`Las fechas seleccionadas chocan con reservación existente: ${resumen}.`);
      }
    }

    return { valido: errores.length === 0, errores, conflictos };
  }

  function crearReservacion(datos, propiedades = [], reservaciones = [], nowISO = new Date().toISOString()) {
    const val = validarReservacion(datos, propiedades, reservaciones, null);
    if (!val.valido) {
      return { ok: false, errores: val.errores, conflictos: val.conflictos };
    }

    const estado = datos.estado.trim().toLowerCase();
    const reservacion = {
      id: generarId('res'),
      propiedadId: datos.propiedadId,
      checkIn: datos.checkIn.trim(),
      checkOut: datos.checkOut.trim(),
      estado,
      clienteNombre: datos.clienteNombre.trim(),
      clienteTelefono: typeof datos.clienteTelefono === 'string' ? datos.clienteTelefono.trim() : '',
      modalidad: datos.modalidad.trim().toLowerCase(),
      montoEstimado: parsearNumeroOpcional(datos.montoEstimado, 0),
      abono: parsearNumeroOpcional(datos.abono, 0),
      fechaLimiteConfirmacion: estado === 'comprometido' && typeof datos.fechaLimiteConfirmacion === 'string'
        ? datos.fechaLimiteConfirmacion.trim()
        : '',
      observaciones: typeof datos.observaciones === 'string' ? datos.observaciones.trim() : '',
      createdAt: nowISO,
      updatedAt: nowISO
    };

    return {
      ok: true,
      reservacion,
      reservaciones: [...reservaciones, reservacion]
    };
  }

  function actualizarReservacion(reservaciones = [], propiedades = [], id, cambios, nowISO = new Date().toISOString()) {
    const idx = reservaciones.findIndex(r => r && r.id === id);
    if (idx === -1) {
      return { ok: false, errores: ['Reservación no encontrada.'], conflictos: [] };
    }

    const actual = reservaciones[idx];
    if (actual.estado === 'cancelada') {
      return { ok: false, errores: ['No se puede editar una reservación cancelada.'], conflictos: [] };
    }

    const candidato = { ...actual, ...cambios };
    const val = validarReservacion(candidato, propiedades, reservaciones, id);
    if (!val.valido) {
      return { ok: false, errores: val.errores, conflictos: val.conflictos };
    }

    const estado = candidato.estado.trim().toLowerCase();
    const actualizada = {
      ...actual,
      propiedadId: candidato.propiedadId,
      checkIn: candidato.checkIn.trim(),
      checkOut: candidato.checkOut.trim(),
      estado,
      clienteNombre: candidato.clienteNombre.trim(),
      clienteTelefono: typeof candidato.clienteTelefono === 'string' ? candidato.clienteTelefono.trim() : '',
      modalidad: candidato.modalidad.trim().toLowerCase(),
      montoEstimado: parsearNumeroOpcional(candidato.montoEstimado, 0),
      abono: parsearNumeroOpcional(candidato.abono, 0),
      fechaLimiteConfirmacion: estado === 'comprometido' && typeof candidato.fechaLimiteConfirmacion === 'string'
        ? candidato.fechaLimiteConfirmacion.trim()
        : '',
      observaciones: typeof candidato.observaciones === 'string' ? candidato.observaciones.trim() : '',
      id: actual.id,
      createdAt: actual.createdAt,
      updatedAt: nowISO
    };

    const nuevas = reservaciones.slice();
    nuevas[idx] = actualizada;
    return { ok: true, reservacion: actualizada, reservaciones: nuevas };
  }

  function confirmarPagoReservacion(reservaciones = [], id, detalles = {}, nowISO = new Date().toISOString()) {
    const idx = reservaciones.findIndex(r => r && r.id === id);
    if (idx === -1) {
      return { ok: false, errores: ['Reservación no encontrada.'] };
    }
    const actual = reservaciones[idx];
    if (actual.estado === 'cancelada') {
      return { ok: false, errores: ['No se puede confirmar una reservación cancelada.'] };
    }

    const abono = detalles.abono !== undefined ? parsearNumeroOpcional(detalles.abono, actual.abono) : actual.abono;
    const montoEstimado = detalles.montoEstimado !== undefined
      ? parsearNumeroOpcional(detalles.montoEstimado, actual.montoEstimado)
      : actual.montoEstimado;

    if (Number.isNaN(abono) || abono < 0 || Number.isNaN(montoEstimado) || montoEstimado < 0) {
      return { ok: false, errores: ['Los montos de pago no pueden ser negativos.'] };
    }

    const actualizada = {
      ...actual,
      estado: 'ocupado',
      abono,
      montoEstimado,
      fechaLimiteConfirmacion: '',
      observaciones: detalles.observaciones !== undefined ? String(detalles.observaciones).trim() : actual.observaciones,
      updatedAt: nowISO
    };

    const nuevas = reservaciones.slice();
    nuevas[idx] = actualizada;
    return { ok: true, reservacion: actualizada, reservaciones: nuevas };
  }

  function cancelarReservacion(reservaciones = [], id, nowISO = new Date().toISOString()) {
    const idx = reservaciones.findIndex(r => r && r.id === id);
    if (idx === -1) {
      return { ok: false, errores: ['Reservación no encontrada.'] };
    }
    const actual = reservaciones[idx];
    const actualizada = {
      ...actual,
      estado: 'cancelada',
      updatedAt: nowISO
    };
    const nuevas = reservaciones.slice();
    nuevas[idx] = actualizada;
    return { ok: true, reservacion: actualizada, reservaciones: nuevas };
  }

  /**
   * Consulta propiedades activas 100% libres en el rango [checkIn, checkOut) (RF-13, RF-14).
   */
  function consultarDisponibilidad(propiedades = [], reservaciones = [], filtros = {}) {
    const checkIn = typeof filtros.checkIn === 'string' ? filtros.checkIn.trim() : '';
    const checkOut = typeof filtros.checkOut === 'string' ? filtros.checkOut.trim() : '';

    if (!esFechaISOValida(checkIn) || !esFechaISOValida(checkOut)) {
      return { ok: false, errores: ['Debes ingresar fechas válidas de check-in y check-out.'], disponibles: [] };
    }

    const noches = calcularNoches(checkIn, checkOut);
    if (noches < 1) {
      return { ok: false, errores: ['La fecha de check-out debe ser posterior al check-in (mínimo 1 noche).'], disponibles: [] };
    }

    const capacidadMinima = parsearNumeroOpcional(filtros.capacidadMinima, 0);
    const candidatas = filtrarPropiedades(propiedades, {
      estado: 'activas',
      tipo: filtros.tipo || 'todos',
      estadoGeo: filtros.estadoGeo || 'todos',
      ubicacion: filtros.ubicacion || ''
    }).filter(p => (Number(p.capacidad) || 1) >= capacidadMinima);

    const disponibles = candidatas.filter(p =>
      detectarConflictosReserva(p.id, checkIn, checkOut, reservaciones, null).length === 0
    );

    return { ok: true, noches, disponibles };
  }

  /**
   * Retorna reservaciones en estado 'comprometido' cuya fecha límite ya venció (<= hoyISO) (RF-21).
   */
  function obtenerComprometidasVencidas(reservaciones = [], propiedades = [], hoyISO) {
    if (!Array.isArray(reservaciones) || !esFechaISOValida(hoyISO)) return [];
    const propMap = new Map((propiedades || []).filter(Boolean).map(p => [p.id, p]));

    return reservaciones
      .filter(r =>
        r &&
        r.estado === 'comprometido' &&
        esFechaISOValida(r.fechaLimiteConfirmacion) &&
        r.fechaLimiteConfirmacion <= hoyISO
      )
      .map(r => ({
        reservacion: r,
        propiedad: propMap.get(r.propiedadId) || null
      }))
      .sort((a, b) => a.reservacion.fechaLimiteConfirmacion.localeCompare(b.reservacion.fechaLimiteConfirmacion));
  }

  // =========================================================================
  // MAPA DE CALOR ANUAL TIPO GITHUB (RF-6 a RF-12)
  // =========================================================================

  const MESES_CORTOS = Object.freeze([
    'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
    'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'
  ]);

  function esAnioBisiesto(anio) {
    return (anio % 4 === 0 && anio % 100 !== 0) || (anio % 400 === 0);
  }

  /**
   * Construye la matriz anual tipo GitHub (semanas x 7 filas Lun..Dom) con estados y resumen.
   * Soporta modo 'consolidado' (pool completo filtrado) e 'individual' (una propiedad).
   */
  function construirMapaCalorAnual(params = {}) {
    const anio = Number(params.anio) || new Date().getUTCFullYear();
    const modo = params.modo === 'individual' ? 'individual' : 'consolidado';
    const propiedades = Array.isArray(params.propiedades) ? params.propiedades : [];
    const reservaciones = Array.isArray(params.reservaciones) ? params.reservaciones : [];
    const filtros = params.filtros || {};
    const hoyISO = esFechaISOValida(params.hoyISO) ? params.hoyISO : utcMsAIso(Date.now());

    let propiedadesObjetivo = [];
    if (modo === 'individual') {
      const target = propiedades.find(p => p && p.id === params.propiedadId);
      if (target) propiedadesObjetivo = [target];
    } else {
      propiedadesObjetivo = filtrarPropiedades(propiedades, {
        estado: 'activas',
        tipo: filtros.tipo || 'todos',
        estadoGeo: filtros.estadoGeo || 'todos',
        ubicacion: filtros.ubicacion || ''
      });
    }

    const objetivoIds = new Set(propiedadesObjetivo.map(p => p.id));
    const propById = new Map(propiedadesObjetivo.map(p => [p.id, p]));

    const inicioAnio = `${String(anio).padStart(4, '0')}-01-01`;
    const inicioSiguiente = `${String(anio + 1).padStart(4, '0')}-01-01`;
    const totalDias = esAnioBisiesto(anio) ? 366 : 365;

    // Indexar reservas activas por noche dentro del año [inicioAnio, inicioSiguiente)
    const reservasPorFecha = Object.create(null);
    for (const r of reservaciones) {
      if (!r || r.estado === 'cancelada' || !objetivoIds.has(r.propiedadId)) continue;
      if (!esFechaISOValida(r.checkIn) || !esFechaISOValida(r.checkOut)) continue;
      if (!haySolapamientoBNB(r.checkIn, r.checkOut, inicioAnio, inicioSiguiente)) continue;

      const desde = r.checkIn > inicioAnio ? r.checkIn : inicioAnio;
      const hasta = r.checkOut < inicioSiguiente ? r.checkOut : inicioSiguiente;
      let cursor = desde;
      while (cursor < hasta) {
        if (!reservasPorFecha[cursor]) reservasPorFecha[cursor] = [];
        reservasPorFecha[cursor].push(r);
        cursor = sumarDiasISO(cursor, 1);
      }
    }

    // Construir semanas estilo GitHub (fila 0 = Lunes .. fila 6 = Domingo)
    const primerDiaJs = new Date(isoAUtcMs(inicioAnio)).getUTCDay(); // 0=Dom..6=Sab
    const offsetLunes = (primerDiaJs + 6) % 7;

    const semanas = [];
    let semanaActual = new Array(7).fill(null);
    let colIdx = 0;
    const meses = [];
    let mesAnterior = -1;

    const diasPorFecha = Object.create(null);
    let nochesOcupadas = 0;
    let nochesComprometidas = 0;
    const totalPropiedades = propiedadesObjetivo.length;

    let fechaCursor = inicioAnio;
    for (let i = 0; i < totalDias; i++) {
      const slot = (offsetLunes + i) % 7;
      if (i > 0 && slot === 0) {
        semanas.push(semanaActual);
        semanaActual = new Array(7).fill(null);
        colIdx += 1;
      }

      const mesNum = Number(fechaCursor.slice(5, 7)) - 1;
      if (mesNum !== mesAnterior) {
        meses.push({ mes: mesNum, label: MESES_CORTOS[mesNum], colIndex: colIdx });
        mesAnterior = mesNum;
      }

      const reservasDia = reservasPorFecha[fechaCursor] || [];
      const ocupadas = [];
      const comprometidas = [];
      const propsConReserva = new Set();
      let tieneComprometidaVencida = false;

      for (const r of reservasDia) {
        propsConReserva.add(r.propiedadId);
        const prop = propById.get(r.propiedadId) || null;
        if (r.estado === 'ocupado') {
          ocupadas.push({ reservacion: r, propiedad: prop });
        } else if (r.estado === 'comprometido') {
          const vencida = Boolean(esFechaISOValida(r.fechaLimiteConfirmacion) && r.fechaLimiteConfirmacion <= hoyISO);
          if (vencida) tieneComprometidaVencida = true;
          comprometidas.push({ reservacion: r, propiedad: prop, vencida });
        }
      }

      const desocupadas = propiedadesObjetivo.filter(p => !propsConReserva.has(p.id));
      nochesOcupadas += ocupadas.length;
      nochesComprometidas += comprometidas.length;

      let estado = 'desocupado';
      let nivel = 0;
      let porcentaje = 0;

      if (modo === 'individual') {
        if (ocupadas.length > 0) {
          estado = 'ocupado';
          nivel = 4;
          porcentaje = 100;
        } else if (comprometidas.length > 0) {
          estado = 'comprometido';
          nivel = 2;
          porcentaje = 100;
        }
      } else if (totalPropiedades > 0) {
        const cubiertas = ocupadas.length + comprometidas.length;
        porcentaje = Math.round((cubiertas / totalPropiedades) * 100);
        if (cubiertas === 0) {
          nivel = 0;
          estado = 'desocupado';
        } else if (porcentaje <= 33) {
          nivel = 1;
          estado = ocupadas.length > 0 ? 'ocupado' : 'comprometido';
        } else if (porcentaje <= 66) {
          nivel = 2;
          estado = ocupadas.length > 0 ? 'ocupado' : 'comprometido';
        } else if (porcentaje < 100) {
          nivel = 3;
          estado = ocupadas.length > 0 ? 'ocupado' : 'comprometido';
        } else {
          nivel = 4;
          estado = ocupadas.length > 0 ? 'ocupado' : 'comprometido';
        }
      }

      const celda = {
        fecha: fechaCursor,
        diaSemana: slot,
        estado,
        nivel,
        porcentaje,
        ocupadas,
        comprometidas,
        desocupadas,
        tieneComprometidas: comprometidas.length > 0,
        tieneComprometidaVencida,
        esHoy: fechaCursor === hoyISO
      };

      semanaActual[slot] = celda;
      diasPorFecha[fechaCursor] = celda;
      fechaCursor = sumarDiasISO(fechaCursor, 1);
    }

    semanas.push(semanaActual);

    const capacidadTotalNoches = totalPropiedades * totalDias;
    const porcentajeOcupacion = capacidadTotalNoches > 0
      ? Math.round((nochesOcupadas / capacidadTotalNoches) * 1000) / 10
      : 0;

    return {
      anio,
      modo,
      totalDias,
      semanas,
      meses,
      diasPorFecha,
      resumen: {
        porcentajeOcupacion,
        nochesOcupadas,
        nochesComprometidas,
        propiedadesConsideradas: totalPropiedades
      }
    };
  }

  // =========================================================================
  // COMUNICACIÓN MANUAL WHATSAPP Y RESPALDO PORTÁTIL (RF-23 y RF-24)
  // =========================================================================

  /**
   * Genera enlace manual de WhatsApp con resumen precargado de una reservación (RF-23).
   */
  function generarEnlaceWhatsAppReserva(reserva, propiedad) {
    if (!reserva || typeof reserva !== 'object') {
      return { ok: false, error: 'Reservación inválida.' };
    }
    const digits = String(reserva.clienteTelefono || '').replace(/[^0-9]/g, '');
    if (digits.length < 8) {
      return {
        ok: false,
        error: 'Registra un número de teléfono válido (al menos 8 dígitos) en la reservación para enviar por WhatsApp.'
      };
    }

    const noches = calcularNoches(reserva.checkIn, reserva.checkOut);
    const propNombre = propiedad ? propiedad.nombre : 'Propiedad asignada';
    const propEstado = propiedad ? obtenerEstadoGeoPropiedad(propiedad) : '';
    const propUbicacion = propiedad ? `${propiedad.ciudad}${propEstado ? `, ${propEstado}` : ''}` : '';
    const estadoLabel = reserva.estado === 'ocupado'
      ? 'Confirmada / Pagada (Ocupado)'
      : reserva.estado === 'comprometido'
        ? 'Pendiente de confirmación (Comprometido)'
        : 'Cancelada';
    const modLabel = reserva.modalidad === 'meses' ? 'Meses' : reserva.modalidad === 'semanas' ? 'Semanas' : 'Días';

    const lineas = [
      `Hola ${reserva.clienteNombre}, te comparto el resumen de tu reservación:`,
      '',
      `Propiedad: ${propNombre}${propUbicacion ? ` (${propUbicacion})` : ''}`,
      `Check-in: ${reserva.checkIn}`,
      `Check-out: ${reserva.checkOut} (${noches} ${noches === 1 ? 'noche' : 'noches'})`,
      `Modalidad: ${modLabel}`,
      `Estado: ${estadoLabel}`
    ];

    if (Number(reserva.montoEstimado) > 0) {
      lineas.push(`Monto estimado: ${formatearMonedaUSD(reserva.montoEstimado)}`);
    }
    if (Number(reserva.abono) > 0) {
      lineas.push(`Abono registrado: ${formatearMonedaUSD(reserva.abono)}`);
    }
    if (reserva.estado === 'comprometido' && reserva.fechaLimiteConfirmacion) {
      lineas.push(`Fecha límite de confirmación: ${reserva.fechaLimiteConfirmacion}`);
    }
    lineas.push('', '¡Muchas gracias!');

    return {
      ok: true,
      url: `https://wa.me/${digits}?text=${encodeURIComponent(lineas.join('\n'))}`
    };
  }

  /**
   * Construye el objeto estructurado de respaldo portátil (RF-24).
   */
  function exportarRespaldoDatos(propiedades = [], reservaciones = [], nowISO = new Date().toISOString()) {
    return {
      app: 'Reservas-Calendario',
      schemaVersion: 1,
      exportedAt: nowISO,
      properties: Array.isArray(propiedades) ? propiedades : [],
      bookings: Array.isArray(reservaciones) ? reservaciones : []
    };
  }

  /**
   * Valida integridad estructural de un respaldo antes de restaurar (RF-24).
   */
  function validarRespaldoDatos(rawData) {
    let parsed = rawData;
    if (typeof rawData === 'string') {
      try {
        parsed = JSON.parse(rawData);
      } catch (e) {
        return { valido: false, error: 'El archivo seleccionado no contiene un formato JSON válido.' };
      }
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { valido: false, error: 'Estructura de respaldo inválida.' };
    }

    if (parsed.app !== 'Reservas-Calendario') {
      return { valido: false, error: 'El respaldo no corresponde a la aplicación Reservas-Calendario.' };
    }

    if (!Array.isArray(parsed.properties) || !Array.isArray(parsed.bookings)) {
      return { valido: false, error: 'El respaldo está incompleto: faltan los listados de propiedades o reservaciones.' };
    }

    for (const p of parsed.properties) {
      if (!p || typeof p !== 'object' || !p.id || !p.nombre || !PROPERTY_TYPES.includes(p.tipo)) {
        return { valido: false, error: 'El respaldo contiene una propiedad dañada o con campos obligatorios faltantes.' };
      }
    }

    for (const r of parsed.bookings) {
      if (!r || typeof r !== 'object' || !r.id || !r.propiedadId ||
          !esFechaISOValida(r.checkIn) || !esFechaISOValida(r.checkOut) ||
          !BOOKING_STATUSES.includes(r.estado)) {
        return { valido: false, error: 'El respaldo contiene una reservación dañada o con fechas/estado inválidos.' };
      }
    }

    return {
      valido: true,
      exportedAt: parsed.exportedAt || '',
      properties: parsed.properties.map(normalizarPropiedadGeografia),
      bookings: parsed.bookings
    };
  }

  return Object.freeze({
    PROPERTY_TYPES,
    BOOKING_STATUSES,
    BOOKING_MODALITIES,
    MESES_CORTOS,
    normalizarTexto,
    obtenerEstadoGeoPropiedad,
    normalizarPropiedadGeografia,
    formatearMonedaUSD,
    esFechaISOValida,
    sumarDiasISO,
    calcularNoches,
    calcularCheckOutPorDefecto,
    obtenerOpcionesCiudadesPorEstado,
    validarPropiedad,
    crearPropiedad,
    actualizarPropiedad,
    puedeEliminarPropiedad,
    cambiarEstadoArchivoPropiedad,
    filtrarPropiedades,
    haySolapamientoBNB,
    detectarConflictosReserva,
    calcularMontoReferencial,
    validarReservacion,
    crearReservacion,
    actualizarReservacion,
    confirmarPagoReservacion,
    cancelarReservacion,
    consultarDisponibilidad,
    obtenerComprometidasVencidas,
    construirMapaCalorAnual,
    generarEnlaceWhatsAppReserva,
    exportarRespaldoDatos,
    validarRespaldoDatos
  });
}));
