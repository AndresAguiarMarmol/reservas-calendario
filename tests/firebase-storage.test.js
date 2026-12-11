'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const HTML_PATH = path.join(ROOT, 'index.html');
const CONFIG_PATH = path.join(ROOT, 'assets', 'js', 'firebaseConfig.js');
const SERVICE_PATH = path.join(ROOT, 'assets', 'js', 'firebaseService.js');
const RULES_PATH = path.join(ROOT, 'firestore.rules');

const BookingDomain = require('../assets/js/bookingDomain.js');
const BookingStorage = require('../assets/js/bookingStorage.js');
const FirebaseService = require('../assets/js/firebaseService.js');

const NOW_ISO = '2026-12-11T12:00:00.000Z';

function createMockStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    }
  };
}

function createMockFirestore(initialCols = {}) {
  const cols = new Map();
  const listeners = new Map();
  const batchCommits = [];

  for (const [colName, docsObj] of Object.entries(initialCols)) {
    const map = new Map();
    for (const [docId, data] of Object.entries(docsObj || {})) {
      map.set(docId, JSON.parse(JSON.stringify(data)));
    }
    cols.set(colName, map);
  }

  function ensureCol(name) {
    if (!cols.has(name)) cols.set(name, new Map());
    return cols.get(name);
  }

  function buildQuerySnapshot(colName, hasPendingWrites = false) {
    const map = ensureCol(colName);
    const docs = Array.from(map.entries()).map(([id, data]) => ({
      id,
      data: () => JSON.parse(JSON.stringify(data))
    }));
    return {
      empty: docs.length === 0,
      size: docs.length,
      metadata: { hasPendingWrites },
      forEach(cb) {
        docs.forEach(cb);
      }
    };
  }

  function emitSnapshot(colName, hasPendingWrites = false) {
    const cbs = listeners.get(colName) || [];
    const snap = buildQuerySnapshot(colName, hasPendingWrites);
    cbs.forEach((cb) => cb(snap));
  }

  const db = {
    collection(colName) {
      ensureCol(colName);
      return {
        doc(docId) {
          return { colName, docId };
        },
        async get() {
          return buildQuerySnapshot(colName, false);
        },
        onSnapshot(onNext) {
          if (!listeners.has(colName)) listeners.set(colName, []);
          listeners.get(colName).push(onNext);
          queueMicrotask(() => onNext(buildQuerySnapshot(colName, false)));
          return () => {
            const arr = listeners.get(colName) || [];
            const idx = arr.indexOf(onNext);
            if (idx >= 0) arr.splice(idx, 1);
          };
        }
      };
    },
    batch() {
      const ops = [];
      return {
        set(ref, data) {
          ops.push({ type: 'set', colName: ref.colName, docId: ref.docId, data: JSON.parse(JSON.stringify(data)) });
        },
        delete(ref) {
          ops.push({ type: 'delete', colName: ref.colName, docId: ref.docId });
        },
        async commit() {
          batchCommits.push(ops.slice());
          for (const op of ops) {
            const map = ensureCol(op.colName);
            if (op.type === 'set') {
              map.set(op.docId, op.data);
            } else if (op.type === 'delete') {
              map.delete(op.docId);
            }
          }
        }
      };
    },
    async enablePersistence() {
      return true;
    },
    _cols: cols,
    _batchCommits: batchCommits,
    _emitRemote(colName, docsObj, hasPendingWrites = false) {
      const map = new Map();
      for (const [docId, data] of Object.entries(docsObj || {})) {
        map.set(docId, JSON.parse(JSON.stringify(data)));
      }
      cols.set(colName, map);
      emitSnapshot(colName, hasPendingWrites);
    }
  };

  return db;
}

test('Spec 007 RF-1 y RNF-1: existen archivos de proyecto Firebase, firebaseConfig.js, firebaseService.js y firestore.rules válidas', () => {
  assert.ok(fs.existsSync(CONFIG_PATH), 'Debe existir assets/js/firebaseConfig.js');
  assert.ok(fs.existsSync(SERVICE_PATH), 'Debe existir assets/js/firebaseService.js');
  assert.ok(fs.existsSync(RULES_PATH), 'Debe existir firestore.rules');
  assert.ok(fs.existsSync(path.join(ROOT, 'firebase.json')), 'Debe existir firebase.json');
  assert.ok(fs.existsSync(path.join(ROOT, '.firebaserc')), 'Debe existir .firebaserc');

  const cfg = require('../assets/js/firebaseConfig.js');
  assert.equal(cfg.projectId, 'reservas-calendario-ve');
  assert.ok(cfg.apiKey && cfg.apiKey.length > 10, 'firebaseConfig.js debe incluir apiKey válida');
  assert.ok(cfg.appId && cfg.appId.length > 10, 'firebaseConfig.js debe incluir appId válido');

  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  assert.ok(rules.includes('reservas_properties'), 'firestore.rules debe proteger reservas_properties');
  assert.ok(rules.includes('reservas_bookings'), 'firestore.rules debe proteger reservas_bookings');
  assert.ok(rules.includes('allow read, write: if false'), 'firestore.rules debe denegar rutas no declaradas por defecto');
});

test('Spec 007 RF-3: calcularOperacionesDiff y sanitizeDocument calculan deltas exactos y limpian undefined', () => {
  const cleaned = FirebaseService.sanitizeDocument({
    id: 'prop_1',
    nombre: 'Apto Ávila',
    notas: undefined,
    tarifaDia: 60
  });
  assert.equal('notas' in cleaned, false, 'sanitizeDocument debe eliminar campos undefined');
  assert.equal(cleaned.tarifaDia, 60);

  const prev = new Map([
    ['p1', { id: 'p1', nombre: 'Apto 1', tarifaDia: 50 }],
    ['p2', { id: 'p2', nombre: 'Apto 2', tarifaDia: 80 }]
  ]);

  // Sin cambios -> 0 escrituras
  const noDiff = FirebaseService.calcularOperacionesDiff(prev, [
    { id: 'p1', nombre: 'Apto 1', tarifaDia: 50 },
    { id: 'p2', nombre: 'Apto 2', tarifaDia: 80 }
  ]);
  assert.equal(noDiff.upserts.length, 0);
  assert.equal(noDiff.deletes.length, 0);

  // 1 actualizado, 1 nuevo, 1 eliminado
  const diff = FirebaseService.calcularOperacionesDiff(prev, [
    { id: 'p1', nombre: 'Apto 1 Editado', tarifaDia: 55 },
    { id: 'p3', nombre: 'Casa Nueva', tarifaDia: 120 }
  ]);
  assert.equal(diff.upserts.length, 2);
  assert.deepEqual(diff.deletes, ['p2']);
});

test('Spec 007 RF-3: commitOperationsInChunks particiona lotes > 450 operaciones en múltiples WriteBatch atómicos', async () => {
  const mockDb = createMockFirestore();
  const upserts = [];
  for (let i = 1; i <= 520; i++) {
    upserts.push({ id: `res_${i}`, clienteNombre: `Cliente ${i}` });
  }

  const total = await FirebaseService.commitOperationsInChunks(
    mockDb,
    FirebaseService.COLLECTIONS.BOOKINGS,
    { upserts, deletes: [] },
    450
  );

  assert.equal(total, 520);
  assert.equal(mockDb._batchCommits.length, 2, '520 operaciones deben partirse en 2 lotes (450 + 70)');
  assert.equal(mockDb._batchCommits[0].length, 450);
  assert.equal(mockDb._batchCommits[1].length, 70);
  assert.equal(mockDb._cols.get('reservas_bookings').size, 520);
});

test('Spec 007 RF-4 y RF-5: First-Sync Guard sube datos locales si Firestore está vacío y sincroniza remoto → local sin bucle', async () => {
  FirebaseService.resetForTests();
  const propLocal = BookingDomain.crearPropiedad({
    nombre: 'Apto Altamira 1A',
    tipo: 'apartamento',
    ciudad: 'Caracas',
    estado: 'Distrito Capital',
    capacidad: 4,
    tarifaDia: 75
  }, [], NOW_ISO).propiedad;

  const localSt = createMockStorage();
  BookingStorage.guardarDatos(localSt, [propLocal], [], { skipRemote: true });

  // Caso A: Firestore vacío + datos locales existentes -> sube datos locales en lugar de borrarlos
  const emptyDb = createMockFirestore();
  let remoteRefreshCount = 0;

  const ok = await FirebaseService.init({
    firestoreDb: emptyDb,
    storage: localSt,
    bookingStorage: BookingStorage,
    onRemoteChange: () => { remoteRefreshCount += 1; }
  });
  assert.equal(ok, true);
  assert.equal(FirebaseService.getSyncStatus(), 'connected');
  assert.equal(emptyDb._cols.get('reservas_properties').size, 1, 'Debe migrar la propiedad local hacia Firestore vacío');
  assert.equal(emptyDb._cols.get('reservas_properties').get(propLocal.id).nombre, 'Apto Altamira 1A');

  // Caso B: Llega una actualización remota (otro dispositivo) -> actualiza localStorage y dispara refresh sin reescribir a Firestore
  const commitsBeforeRemote = emptyDb._batchCommits.length;
  const propRemota = {
    ...propLocal,
    nombre: 'Apto Altamira 1A (Actualizado en Nube)',
    region: 'Distrito Capital'
  };
  emptyDb._emitRemote('reservas_properties', { [propRemota.id]: propRemota }, false);

  await new Promise((r) => setTimeout(r, 15));
  const afterRemote = BookingStorage.cargarDatos(localSt);
  assert.equal(afterRemote.properties[0].nombre, 'Apto Altamira 1A (Actualizado en Nube)');
  assert.ok(remoteRefreshCount >= 1, 'Debe notificar a la UI para refrescar la vista');
  assert.equal(emptyDb._batchCommits.length, commitsBeforeRemote, 'El cambio remoto no debe disparar escritura recursiva');

  // Caso C: Escritura local mediante BookingStorage.guardarDatos -> persiste local y sincroniza a Firestore
  const propNueva = BookingDomain.crearPropiedad({
    nombre: 'Casa Lechería Sur',
    tipo: 'casa',
    ciudad: 'Lechería',
    estado: 'Anzoátegui',
    capacidad: 6,
    tarifaDia: 140
  }, afterRemote.properties, NOW_ISO).propiedad;

  const saved = BookingStorage.guardarDatos(localSt, [propRemota, propNueva], [], { firebaseService: FirebaseService });
  assert.equal(saved, true);
  await FirebaseService.flushPendingSync();
  assert.equal(emptyDb._cols.get('reservas_properties').size, 2, 'Firestore debe contener ambas propiedades tras guardarDatos');

  // Caso D: restaurarRespaldo reemplaza tanto localStorage como Firestore (eliminando registros obsoletos)
  const propBackup = BookingDomain.crearPropiedad({
    nombre: 'Local Respaldo Único',
    tipo: 'local',
    ciudad: 'Valencia',
    estado: 'Carabobo',
    capacidad: 10,
    tarifaDia: 95
  }, [], NOW_ISO).propiedad;
  const backupStr = JSON.stringify(BookingDomain.exportarRespaldoDatos([propBackup], [], NOW_ISO));

  const restored = BookingStorage.restaurarRespaldo(localSt, backupStr, { firebaseService: FirebaseService });
  assert.equal(restored.ok, true);
  await FirebaseService.flushPendingSync();
  assert.equal(emptyDb._cols.get('reservas_properties').size, 1, 'Restaurar respaldo debe reemplazar completamente Firestore');
  assert.equal(emptyDb._cols.get('reservas_properties').get(propBackup.id).nombre, 'Local Respaldo Único');

  FirebaseService.resetForTests();
});

test('Spec 007 RF-2 y RF-6: index.html incluye SDK Firebase Compat, firebaseConfig, firebaseService en orden e indicador #cloudSyncStatus', () => {
  const html = fs.readFileSync(HTML_PATH, 'utf8');

  assert.ok(html.includes('id="cloudSyncStatus"'), 'index.html debe incluir indicador discreto #cloudSyncStatus en .brand-topbar');
  assert.ok(html.includes('firebase-app-compat.js'), 'index.html debe cargar firebase-app-compat.js');
  assert.ok(html.includes('firebase-firestore-compat.js'), 'index.html debe cargar firebase-firestore-compat.js');

  const idxConfig = html.indexOf('assets/js/firebaseConfig.js');
  const idxService = html.indexOf('assets/js/firebaseService.js');
  const idxStorage = html.indexOf('assets/js/bookingStorage.js');
  const idxUI = html.indexOf('assets/js/bookingUI.js');

  assert.ok(idxConfig !== -1 && idxService !== -1, 'index.html debe cargar firebaseConfig.js y firebaseService.js');
  assert.ok(idxConfig < idxService && idxService < idxStorage && idxStorage < idxUI, 'Orden de carga Firebase -> BookingStorage -> BookingUI inválido');
});
