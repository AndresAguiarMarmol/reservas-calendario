'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const BookingDomain = require('../assets/js/bookingDomain.js');
const BookingStorage = require('../assets/js/bookingStorage.js');

const NOW_ISO = '2026-12-03T12:00:00.000Z';

function createMockStorage(initial = {}, shouldThrow = false) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      if (shouldThrow) throw new Error('StorageBlocked');
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      if (shouldThrow) throw new Error('StorageBlocked');
      store.set(key, String(value));
    },
    removeItem(key) {
      if (shouldThrow) throw new Error('StorageBlocked');
      store.delete(key);
    }
  };
}

test('RF-22 y RNF-5: cargarDatos y guardarDatos persisten propiedades/reservas y se recuperan de JSON corrupto o storage bloqueado', () => {
  const st = createMockStorage();
  const empty = BookingStorage.cargarDatos(st);
  assert.deepEqual(empty.properties, []);
  assert.deepEqual(empty.bookings, []);

  const prop = BookingDomain.crearPropiedad({
    nombre: 'Depto 10',
    tipo: 'apartamento',
    ciudad: 'Santiago',
    region: 'Metropolitana',
    capacidad: 3
  }, [], NOW_ISO).propiedad;

  const res = BookingDomain.crearReservacion({
    propiedadId: prop.id,
    checkIn: '2026-12-10',
    checkOut: '2026-12-12',
    estado: 'ocupado',
    clienteNombre: 'Lucía Pérez',
    modalidad: 'dias'
  }, [prop], [], NOW_ISO).reservacion;

  assert.equal(BookingStorage.guardarDatos(st, [prop], [res]), true);
  const loaded = BookingStorage.cargarDatos(st);
  assert.equal(loaded.properties.length, 1);
  assert.equal(loaded.bookings.length, 1);
  assert.equal(loaded.properties[0].id, prop.id);
  assert.equal(loaded.bookings[0].id, res.id);

  // JSON corrupto no rompe el arranque
  const corruptSt = createMockStorage({
    [BookingStorage.STORAGE_KEYS.PROPERTIES]: '{corrupto',
    [BookingStorage.STORAGE_KEYS.BOOKINGS]: 'not-an-array'
  });
  const recovered = BookingStorage.cargarDatos(corruptSt);
  assert.deepEqual(recovered.properties, []);
  assert.deepEqual(recovered.bookings, []);

  // Storage bloqueado no lanza excepción
  const blockedSt = createMockStorage({}, true);
  assert.deepEqual(BookingStorage.cargarDatos(blockedSt), { properties: [], bookings: [] });
  assert.equal(BookingStorage.guardarDatos(blockedSt, [prop], [res]), false);
});

test('RF-24: restaurarRespaldo valida integridad y preserva datos vigentes si el respaldo está dañado', () => {
  const st = createMockStorage();
  const propOriginal = BookingDomain.crearPropiedad({
    nombre: 'Casa Original',
    tipo: 'casa',
    ciudad: 'La Serena',
    region: 'Coquimbo',
    capacidad: 5
  }, [], NOW_ISO).propiedad;

  BookingStorage.guardarDatos(st, [propOriginal], []);

  // Intento con archivo dañado -> rechaza y conserva Casa Original intacta
  const badRestore = BookingStorage.restaurarRespaldo(st, '{"app":"Otro"}');
  assert.equal(badRestore.ok, false);
  const afterBad = BookingStorage.cargarDatos(st);
  assert.equal(afterBad.properties.length, 1);
  assert.equal(afterBad.properties[0].nombre, 'Casa Original');

  // Restauración con respaldo válido -> reemplaza limpiamente
  const propNueva = BookingDomain.crearPropiedad({
    nombre: 'Local Restaurado',
    tipo: 'local',
    ciudad: 'Valdivia',
    region: 'Los Ríos',
    capacidad: 12
  }, [], NOW_ISO).propiedad;
  const backupJson = JSON.stringify(BookingDomain.exportarRespaldoDatos([propNueva], [], NOW_ISO));

  const okRestore = BookingStorage.restaurarRespaldo(st, backupJson);
  assert.equal(okRestore.ok, true);
  const afterOk = BookingStorage.cargarDatos(st);
  assert.equal(afterOk.properties.length, 1);
  assert.equal(afterOk.properties[0].nombre, 'Local Restaurado');
});
