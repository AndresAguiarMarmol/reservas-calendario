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

  function resolveFirebaseService(custom) {
    if (custom) return custom;
    if (root && root.FirebaseService) return root.FirebaseService;
    return null;
  }

  function writeLocalArrays(st, properties, bookings) {
    try {
      st.setItem(STORAGE_KEYS.PROPERTIES, JSON.stringify(Array.isArray(properties) ? properties : []));
      st.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(Array.isArray(bookings) ? bookings : []));
      return true;
    } catch (e) {
      return false;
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
   * Persiste propiedades y reservaciones en localStorage y sincroniza con Cloud Firestore si está activo (RF-22, Spec 007).
   * @param {Storage} [storage]
   * @param {Array<object>} properties
   * @param {Array<object>} bookings
   * @param {{ skipRemote?: boolean, forceFullReplace?: boolean, firebaseService?: object }} [options]
   * @returns {boolean}
   */
  function guardarDatos(storage, properties = [], bookings = [], options = {}) {
    const st = resolveLocalStorage(storage);
    if (!st) return false;

    const safeProps = Array.isArray(properties) ? properties : [];
    const safeBookings = Array.isArray(bookings) ? bookings : [];
    const saved = writeLocalArrays(st, safeProps, safeBookings);
    if (!saved) return false;

    const opts = options && typeof options === 'object' ? options : {};
    if (!opts.skipRemote) {
      const fb = resolveFirebaseService(opts.firebaseService);
      if (fb && typeof fb.isReady === 'function' && fb.isReady() && typeof fb.syncAll === 'function') {
        fb.syncAll(safeProps, safeBookings, { forceFullReplace: Boolean(opts.forceFullReplace) });
      }
    }

    return true;
  }

  /**
   * Aplica datos provenientes de Cloud Firestore al caché local sin disparar escritura remota recursiva (Spec 007).
   * @param {Storage} [storage]
   * @param {{ properties?: Array<object>, bookings?: Array<object> }} remoteData
   * @returns {boolean}
   */
  function aplicarDatosRemotos(storage, remoteData = {}) {
    const st = resolveLocalStorage(storage);
    if (!st) return false;

    const Domain = resolveDomain();
    const rawProps = Array.isArray(remoteData.properties) ? remoteData.properties : [];
    const properties = typeof Domain.normalizarPropiedadGeografia === 'function'
      ? rawProps.map(Domain.normalizarPropiedadGeografia)
      : rawProps;
    const bookings = Array.isArray(remoteData.bookings) ? remoteData.bookings : [];

    return writeLocalArrays(st, properties, bookings);
  }

  /**
   * Valida y restaura un respaldo portátil sin alterar datos vigentes si el archivo falla (RF-24, Spec 007).
   * @param {Storage} [storage]
   * @param {string|object} rawBackup
   * @param {{ firebaseService?: object }} [options]
   * @returns {{ ok: boolean, error?: string, properties?: Array<object>, bookings?: Array<object> }}
   */
  function restaurarRespaldo(storage, rawBackup, options = {}) {
    const Domain = resolveDomain();
    const validation = Domain.validarRespaldoDatos(rawBackup);
    if (!validation.valido) {
      return { ok: false, error: validation.error };
    }

    const opts = options && typeof options === 'object' ? options : {};
    const saved = guardarDatos(storage, validation.properties, validation.bookings, {
      skipRemote: false,
      forceFullReplace: true,
      firebaseService: opts.firebaseService
    });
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
    aplicarDatosRemotos,
    restaurarRespaldo
  });
}));
