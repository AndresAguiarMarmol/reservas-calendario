/**
 * firebaseService.js — Servicio de Sincronización Offline-First con Firebase Cloud Firestore (Spec 007)
 * Compatible con navegador (Firebase Compat v10 en file:// y GitHub Pages) y Node.js (pruebas TDD con mock).
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], function () { return factory(root); });
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.FirebaseService = factory(root);
  }
}(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  const COLLECTIONS = Object.freeze({
    PROPERTIES: 'reservas_properties',
    BOOKINGS: 'reservas_bookings'
  });

  const MAX_BATCH_OPS = 450;

  let db = null;
  let initialized = false;
  let syncStatus = 'offline'; // 'offline' | 'connecting' | 'syncing' | 'connected' | 'error'
  let isApplyingRemoteUpdate = false;
  let activeStorage = null;
  let activeBookingStorage = null;
  let remoteChangeCb = null;
  let unsubscribers = [];
  let syncChain = Promise.resolve();

  let lastSyncedProps = new Map();
  let lastSyncedBookings = new Map();
  const statusListeners = new Set();

  function notifyStatus(nextStatus, details = null) {
    syncStatus = nextStatus;
    statusListeners.forEach((cb) => {
      try {
        cb(nextStatus, details);
      } catch (e) {}
    });
  }

  function onSyncStatusChange(cb) {
    if (typeof cb !== 'function') return () => {};
    statusListeners.add(cb);
    try {
      cb(syncStatus, null);
    } catch (e) {}
    return () => statusListeners.delete(cb);
  }

  function getSyncStatus() {
    return syncStatus;
  }

  function isReady() {
    return Boolean(initialized && db);
  }

  /**
   * Elimina propiedades undefined (Firestore rechaza undefined) y clona objetos planos.
   * @param {object} doc
   * @returns {object}
   */
  function sanitizeDocument(doc) {
    if (!doc || typeof doc !== 'object') return {};
    const out = {};
    const keys = Object.keys(doc);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const v = doc[k];
      if (v === undefined) continue;
      if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
        out[k] = sanitizeDocument(v);
      } else if (Array.isArray(v)) {
        out[k] = v.filter((item) => item !== undefined);
      } else {
        out[k] = v;
      }
    }
    return out;
  }

  function canonicalString(obj) {
    if (!obj || typeof obj !== 'object') return JSON.stringify(obj);
    const sorted = {};
    const keys = Object.keys(obj).sort();
    for (let i = 0; i < keys.length; i++) {
      sorted[keys[i]] = obj[keys[i]];
    }
    return JSON.stringify(sorted);
  }

  /**
   * Calcula las operaciones mínimas (upserts y deletes) entre un mapa previo y la lista nueva.
   * @param {Map<string, object>} prevMap
   * @param {Array<object>} nextItems
   * @returns {{ upserts: Array<object>, deletes: Array<string> }}
   */
  function calcularOperacionesDiff(prevMap, nextItems) {
    const prev = prevMap instanceof Map ? prevMap : new Map();
    const list = Array.isArray(nextItems) ? nextItems : [];
    const seenIds = new Set();
    const upserts = [];
    const deletes = [];

    for (let i = 0; i < list.length; i++) {
      const raw = list[i];
      if (!raw || typeof raw !== 'object' || !raw.id) continue;
      const clean = sanitizeDocument(raw);
      const id = String(clean.id);
      clean.id = id;
      seenIds.add(id);

      const prevDoc = prev.get(id);
      if (!prevDoc || canonicalString(prevDoc) !== canonicalString(clean)) {
        upserts.push(clean);
      }
    }

    prev.forEach((_, id) => {
      if (!seenIds.has(id)) {
        deletes.push(id);
      }
    });

    return { upserts, deletes };
  }

  /**
   * Aplica upserts y deletes en lotes atómicos WriteBatch (<= 450 operaciones por lote).
   * @param {object} firestoreDb
   * @param {string} colName
   * @param {{ upserts: Array<object>, deletes: Array<string> }} ops
   * @param {number} [maxPerBatch]
   * @returns {Promise<number>}
   */
  async function commitOperationsInChunks(firestoreDb, colName, ops, maxPerBatch = MAX_BATCH_OPS) {
    if (!firestoreDb || !colName || !ops) return 0;
    const upserts = Array.isArray(ops.upserts) ? ops.upserts : [];
    const deletes = Array.isArray(ops.deletes) ? ops.deletes : [];

    const combined = [];
    for (let i = 0; i < upserts.length; i++) {
      combined.push({ type: 'set', id: String(upserts[i].id), data: sanitizeDocument(upserts[i]) });
    }
    for (let i = 0; i < deletes.length; i++) {
      combined.push({ type: 'delete', id: String(deletes[i]) });
    }

    if (combined.length === 0) return 0;

    const chunkSize = Math.max(1, Math.min(maxPerBatch, 500));
    const colRef = firestoreDb.collection(colName);

    for (let offset = 0; offset < combined.length; offset += chunkSize) {
      const slice = combined.slice(offset, offset + chunkSize);
      const batch = firestoreDb.batch();
      for (let j = 0; j < slice.length; j++) {
        const op = slice[j];
        const docRef = colRef.doc(op.id);
        if (op.type === 'set') {
          batch.set(docRef, op.data);
        } else {
          batch.delete(docRef);
        }
      }
      await batch.commit();
    }

    return combined.length;
  }

  function snapshotToArray(querySnap) {
    const items = [];
    if (!querySnap || typeof querySnap.forEach !== 'function') return items;
    querySnap.forEach((docSnap) => {
      const data = typeof docSnap.data === 'function' ? docSnap.data() : null;
      if (data && typeof data === 'object') {
        const clean = sanitizeDocument({ ...data, id: data.id || docSnap.id });
        items.push(clean);
      }
    });
    return items;
  }

  function arrayToMap(items) {
    const map = new Map();
    if (!Array.isArray(items)) return map;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item && typeof item === 'object' && item.id) {
        const clean = sanitizeDocument(item);
        map.set(String(clean.id), clean);
      }
    }
    return map;
  }

  function resolveBookingStorage(custom) {
    if (custom) return custom;
    if (root && root.BookingStorage) return root.BookingStorage;
    if (typeof module === 'object' && module.exports && typeof require === 'function') {
      try { return require('./bookingStorage.js'); } catch (e) { return null; }
    }
    return null;
  }

  function resolveFirebaseConfig(custom) {
    if (custom) return custom;
    if (root && root.RESERVAS_FIREBASE_CONFIG) return root.RESERVAS_FIREBASE_CONFIG;
    if (typeof module === 'object' && module.exports && typeof require === 'function') {
      try { return require('./firebaseConfig.js'); } catch (e) { return null; }
    }
    return null;
  }

  function applyRemoteCollection(colKey, remoteItems) {
    const BookingStorage = resolveBookingStorage(activeBookingStorage);
    if (!BookingStorage || isApplyingRemoteUpdate) return;

    const currentLocal = BookingStorage.cargarDatos(activeStorage);
    const nextProps = colKey === 'properties' ? remoteItems : currentLocal.properties;
    const nextBookings = colKey === 'bookings' ? remoteItems : currentLocal.bookings;

    if (colKey === 'properties') {
      lastSyncedProps = arrayToMap(remoteItems);
    } else {
      lastSyncedBookings = arrayToMap(remoteItems);
    }

    isApplyingRemoteUpdate = true;
    try {
      if (typeof BookingStorage.aplicarDatosRemotos === 'function') {
        BookingStorage.aplicarDatosRemotos(activeStorage, { properties: nextProps, bookings: nextBookings });
      } else {
        BookingStorage.guardarDatos(activeStorage, nextProps, nextBookings, { skipRemote: true });
      }
    } finally {
      isApplyingRemoteUpdate = false;
    }

    if (typeof remoteChangeCb === 'function') {
      try {
        remoteChangeCb({ source: colKey, properties: nextProps, bookings: nextBookings });
      } catch (e) {}
    }
  }

  function attachRealtimeListeners() {
    if (!db) return;

    const attachOne = (colName, colKey) => {
      try {
        const unsub = db.collection(colName).onSnapshot(
          (querySnap) => {
            if (!querySnap) return;
            if (querySnap.metadata && querySnap.metadata.hasPendingWrites) {
              return;
            }
            const items = snapshotToArray(querySnap);
            const prevMap = colKey === 'properties' ? lastSyncedProps : lastSyncedBookings;
            const diff = calcularOperacionesDiff(prevMap, items);
            if (diff.upserts.length === 0 && diff.deletes.length === 0) {
              return;
            }
            applyRemoteCollection(colKey, items);
          },
          (err) => {
            if (typeof console !== 'undefined' && console.warn) {
              console.warn(`[FirebaseService] Error en listener ${colName}:`, err);
            }
            notifyStatus('error', { collection: colName, error: err && err.message ? err.message : String(err) });
          }
        );
        if (typeof unsub === 'function') unsubscribers.push(unsub);
      } catch (err) {
        if (typeof console !== 'undefined' && console.warn) {
          console.warn(`[FirebaseService] No se pudo suscribir a ${colName}:`, err);
        }
      }
    };

    attachOne(COLLECTIONS.PROPERTIES, 'properties');
    attachOne(COLLECTIONS.BOOKINGS, 'bookings');
  }

  /**
   * Inicializa la conexión a Cloud Firestore con First-Sync Guard y listeners en tiempo real.
   * @param {object} [options]
   * @returns {Promise<boolean>}
   */
  async function init(options = {}) {
    if (typeof options.onRemoteChange === 'function') {
      remoteChangeCb = options.onRemoteChange;
    }
    if (typeof options.onStatusChange === 'function') {
      onSyncStatusChange(options.onStatusChange);
    }
    if (options.storage !== undefined) {
      activeStorage = options.storage;
    }
    if (options.bookingStorage) {
      activeBookingStorage = options.bookingStorage;
    }

    if (initialized && db) {
      return true;
    }

    notifyStatus('connecting');

    try {
      if (options.firestoreDb) {
        db = options.firestoreDb;
      } else {
        const firebaseGlobal = options.firebase || (root && root.firebase);
        const config = resolveFirebaseConfig(options.config);
        if (!firebaseGlobal || !config || !config.apiKey || !config.projectId) {
          notifyStatus('offline', { reason: 'SDK_OR_CONFIG_UNAVAILABLE' });
          return false;
        }

        if (!firebaseGlobal.apps || firebaseGlobal.apps.length === 0) {
          firebaseGlobal.initializeApp(config);
        }
        db = firebaseGlobal.firestore();

        if (typeof db.enablePersistence === 'function') {
          db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
        }
      }

      // First-Sync Guard: leer estado remoto inicial antes de abrir snapshots
      const [propsSnap, bookingsSnap] = await Promise.all([
        db.collection(COLLECTIONS.PROPERTIES).get(),
        db.collection(COLLECTIONS.BOOKINGS).get()
      ]);

      const remoteProps = snapshotToArray(propsSnap);
      const remoteBookings = snapshotToArray(bookingsSnap);

      const BookingStorage = resolveBookingStorage(activeBookingStorage);
      const localData = BookingStorage
        ? BookingStorage.cargarDatos(activeStorage)
        : { properties: [], bookings: [] };

      const remoteIsEmpty = remoteProps.length === 0 && remoteBookings.length === 0;
      const localHasData = localData.properties.length > 0 || localData.bookings.length > 0;

      if (remoteIsEmpty && localHasData) {
        // Migración inicial segura: subir datos locales a la nube vacía
        notifyStatus('syncing', { reason: 'INITIAL_MIGRATION' });
        await commitOperationsInChunks(db, COLLECTIONS.PROPERTIES, {
          upserts: localData.properties,
          deletes: []
        });
        await commitOperationsInChunks(db, COLLECTIONS.BOOKINGS, {
          upserts: localData.bookings,
          deletes: []
        });
        lastSyncedProps = arrayToMap(localData.properties);
        lastSyncedBookings = arrayToMap(localData.bookings);
      } else {
        lastSyncedProps = arrayToMap(remoteProps);
        lastSyncedBookings = arrayToMap(remoteBookings);

        if (!remoteIsEmpty && BookingStorage) {
          isApplyingRemoteUpdate = true;
          try {
            if (typeof BookingStorage.aplicarDatosRemotos === 'function') {
              BookingStorage.aplicarDatosRemotos(activeStorage, {
                properties: remoteProps,
                bookings: remoteBookings
              });
            } else {
              BookingStorage.guardarDatos(activeStorage, remoteProps, remoteBookings, { skipRemote: true });
            }
          } finally {
            isApplyingRemoteUpdate = false;
          }
          if (typeof remoteChangeCb === 'function') {
            try {
              remoteChangeCb({ source: 'initial', properties: remoteProps, bookings: remoteBookings });
            } catch (e) {}
          }
        }
      }

      initialized = true;
      attachRealtimeListeners();
      notifyStatus('connected');
      return true;
    } catch (err) {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[FirebaseService] Operando en modo local offline:', err && err.message ? err.message : err);
      }
      initialized = false;
      db = null;
      notifyStatus('offline', { error: err && err.message ? err.message : String(err) });
      return false;
    }
  }

  /**
   * Sincroniza propiedades y reservaciones hacia Firestore en cola serializada (diff o reemplazo total).
   * @param {Array<object>} properties
   * @param {Array<object>} bookings
   * @param {{ forceFullReplace?: boolean }} [options]
   * @returns {Promise<{ ok: boolean, written: number }>}
   */
  function syncAll(properties = [], bookings = [], options = {}) {
    if (!isReady() || isApplyingRemoteUpdate) {
      return Promise.resolve({ ok: false, written: 0 });
    }

    const nextProps = Array.isArray(properties) ? properties.map(sanitizeDocument) : [];
    const nextBookings = Array.isArray(bookings) ? bookings.map(sanitizeDocument) : [];
    const forceFullReplace = Boolean(options && options.forceFullReplace);

    const task = syncChain.then(async () => {
      if (!isReady()) return { ok: false, written: 0 };

      notifyStatus('syncing');
      try {
        let propsBase = lastSyncedProps;
        let bookingsBase = lastSyncedBookings;

        if (forceFullReplace) {
          const [pSnap, bSnap] = await Promise.all([
            db.collection(COLLECTIONS.PROPERTIES).get(),
            db.collection(COLLECTIONS.BOOKINGS).get()
          ]);
          propsBase = arrayToMap(snapshotToArray(pSnap));
          bookingsBase = arrayToMap(snapshotToArray(bSnap));
        }

        const propsDiff = calcularOperacionesDiff(propsBase, nextProps);
        const bookingsDiff = calcularOperacionesDiff(bookingsBase, nextBookings);

        let written = 0;
        if (propsDiff.upserts.length > 0 || propsDiff.deletes.length > 0) {
          written += await commitOperationsInChunks(db, COLLECTIONS.PROPERTIES, propsDiff);
        }
        if (bookingsDiff.upserts.length > 0 || bookingsDiff.deletes.length > 0) {
          written += await commitOperationsInChunks(db, COLLECTIONS.BOOKINGS, bookingsDiff);
        }

        lastSyncedProps = arrayToMap(nextProps);
        lastSyncedBookings = arrayToMap(nextBookings);
        notifyStatus('connected');
        return { ok: true, written };
      } catch (err) {
        if (typeof console !== 'undefined' && console.warn) {
          console.warn('[FirebaseService] Error sincronizando con Firestore:', err && err.message ? err.message : err);
        }
        notifyStatus('error', { error: err && err.message ? err.message : String(err) });
        return { ok: false, written: 0 };
      }
    });

    syncChain = task.catch(() => {});
    return task;
  }

  function flushPendingSync() {
    return syncChain;
  }

  function resetForTests() {
    unsubscribers.forEach((fn) => {
      try { fn(); } catch (e) {}
    });
    unsubscribers = [];
    db = null;
    initialized = false;
    syncStatus = 'offline';
    isApplyingRemoteUpdate = false;
    activeStorage = null;
    activeBookingStorage = null;
    remoteChangeCb = null;
    lastSyncedProps = new Map();
    lastSyncedBookings = new Map();
    statusListeners.clear();
    syncChain = Promise.resolve();
  }

  return Object.freeze({
    COLLECTIONS,
    MAX_BATCH_OPS,
    sanitizeDocument,
    calcularOperacionesDiff,
    commitOperationsInChunks,
    init,
    syncAll,
    flushPendingSync,
    getSyncStatus,
    onSyncStatusChange,
    isReady,
    resetForTests
  });
}));
