/**
 * bookingStorage.js — Capa de Persistencia Defensiva y Restauración de Respaldos (Spec 002)
 * Compatible con navegador (localStorage / file://) y Node.js (pruebas TDD).
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], function () { return factory(root); });
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.BookingStorage = factory(root);
  }
}(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  const STORAGE_KEYS = Object.freeze({
    PROPERTIES: 'reservas_properties_data',
    BOOKINGS: 'reservas_bookings_data'
  });

  function resolveDomain() {
    if (root && root.BookingDomain) return root.BookingDomain;
    if (typeof module === 'object' && module.exports && typeof require === 'function') {
      return require('./bookingDomain.js');
    }
    throw new Error('BookingDomain no disponible.');
  }

  function resolveLocalStorage(storage) {
    if (storage) return storage;
    try {
      return typeof localStorage !== 'undefined' ? localStorage : null;
    } catch (e) {
      return null;
    }
  }

  function safeReadArray(storage, key) {
    try {
      const raw = storage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(item => item && typeof item === 'object') : [];
    } catch (e) {
      return [];
    }
  }

  /**
   * Carga propiedades y reservaciones de forma defensiva (RF-22, RNF-5).
   * @param {Storage} [storage]
   * @returns {{ properties: Array<object>, bookings: Array<object> }}
   */
  function cargarDatos(storage) {
    const st = resolveLocalStorage(storage);
    if (!st) return { properties: [], bookings: [] };

    const Domain = resolveDomain();
    const rawProps = safeReadArray(st, STORAGE_KEYS.PROPERTIES);
    const properties = typeof Domain.normalizarPropiedadGeografia === 'function'
      ? rawProps.map(Domain.normalizarPropiedadGeografia)
      : rawProps;

    return {
      properties,
      bookings: safeReadArray(st, STORAGE_KEYS.BOOKINGS)
    };
  }

  /**
   * Persiste propiedades y reservaciones de forma segura en localStorage (RF-22).
   * @param {Storage} [storage]
   * @param {Array<object>} properties
   * @param {Array<object>} bookings
   * @returns {boolean}
   */
  function guardarDatos(storage, properties = [], bookings = []) {
    const st = resolveLocalStorage(storage);
    if (!st) return false;

    try {
      st.setItem(STORAGE_KEYS.PROPERTIES, JSON.stringify(Array.isArray(properties) ? properties : []));
      st.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(Array.isArray(bookings) ? bookings : []));
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Valida y restaura un respaldo portátil sin alterar datos vigentes si el archivo falla (RF-24).
   * @param {Storage} [storage]
   * @param {string|object} rawBackup
   * @returns {{ ok: boolean, error?: string, properties?: Array<object>, bookings?: Array<object> }}
   */
  function restaurarRespaldo(storage, rawBackup) {
    const Domain = resolveDomain();
    const validation = Domain.validarRespaldoDatos(rawBackup);
    if (!validation.valido) {
      return { ok: false, error: validation.error };
    }

    const saved = guardarDatos(storage, validation.properties, validation.bookings);
    if (!saved) {
      return { ok: false, error: 'No se pudo escribir en el almacenamiento local del navegador.' };
    }

    return {
      ok: true,
      properties: validation.properties,
      bookings: validation.bookings
    };
  }

  return Object.freeze({
    STORAGE_KEYS,
    cargarDatos,
    guardarDatos,
    restaurarRespaldo
  });
}));
