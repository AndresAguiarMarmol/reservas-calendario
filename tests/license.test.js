'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const LicenseManager = require('../assets/js/license.js');

const DAY_MS = 24 * 60 * 60 * 1000;
const BASE_NOW = Date.UTC(2026, 11, 2, 12, 0, 0); // 2026-12-02T12:00:00Z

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

test('RF-10 y RF-11: generarDeviceId e inicializarDispositivoYTrial persisten ID y fecha de inicio de prueba', () => {
  const devId = LicenseManager.generarDeviceId();
  assert.match(devId, /^dev_[a-z0-9_]{12,}$/i);

  const storage = createMockStorage();
  const first = LicenseManager.inicializarDispositivoYTrial(storage, BASE_NOW);
  assert.match(first.deviceId, /^dev_/);
  assert.equal(first.trialStartDate, BASE_NOW);
  assert.equal(storage.getItem(LicenseManager.STORAGE_KEYS.DEVICE_ID), first.deviceId);
  assert.equal(storage.getItem(LicenseManager.STORAGE_KEYS.TRIAL_START), String(BASE_NOW));

  // Segunda ejecución conserva los mismos valores
  const second = LicenseManager.inicializarDispositivoYTrial(storage, BASE_NOW + 3 * DAY_MS);
  assert.equal(second.deviceId, first.deviceId);
  assert.equal(second.trialStartDate, BASE_NOW);

  // Recuperación defensiva si trialStartDate está corrupto o storage falla
  const corruptedStorage = createMockStorage({
    [LicenseManager.STORAGE_KEYS.DEVICE_ID]: 'dev_abc1234567890',
    [LicenseManager.STORAGE_KEYS.TRIAL_START]: 'fecha-corrupta'
  });
  const recovered = LicenseManager.inicializarDispositivoYTrial(corruptedStorage, BASE_NOW);
  assert.equal(recovered.deviceId, 'dev_abc1234567890');
  assert.equal(recovered.trialStartDate, BASE_NOW);

  const brokenStorage = createMockStorage({}, true);
  const fallback = LicenseManager.inicializarDispositivoYTrial(brokenStorage, BASE_NOW);
  assert.match(fallback.deviceId, /^dev_/);
  assert.equal(fallback.trialStartDate, BASE_NOW);
});

test('RF-12 y RF-13: obtenerEstadoLicencia evalúa correctamente los 7 días de prueba y la expiración exacta', () => {
  // Día 0 -> 7 días restantes
  const day0 = LicenseManager.obtenerEstadoLicencia({
    deviceId: 'dev_test01',
    trialStartDate: BASE_NOW,
    now: BASE_NOW
  });
  assert.equal(day0.activo, true);
  assert.equal(day0.esTrial, true);
  assert.equal(day0.licenciado, false);
  assert.equal(day0.expirado, false);
  assert.equal(day0.diasRestantes, 7);

  // Día 5 -> 2 días restantes
  const day5 = LicenseManager.obtenerEstadoLicencia({
    deviceId: 'dev_test01',
    trialStartDate: BASE_NOW,
    now: BASE_NOW + 5 * DAY_MS
  });
  assert.equal(day5.activo, true);
  assert.equal(day5.diasRestantes, 2);

  // Borde exacto 7 días (0 ms restantes) -> expirado
  const exact7 = LicenseManager.obtenerEstadoLicencia({
    deviceId: 'dev_test01',
    trialStartDate: BASE_NOW,
    now: BASE_NOW + 7 * DAY_MS
  });
  assert.equal(exact7.activo, false);
  assert.equal(exact7.expirado, true);
  assert.equal(exact7.diasRestantes, 0);

  // Día 10 -> expirado
  const day10 = LicenseManager.obtenerEstadoLicencia({
    deviceId: 'dev_test01',
    trialStartDate: BASE_NOW,
    now: BASE_NOW + 10 * DAY_MS
  });
  assert.equal(day10.activo, false);
  assert.equal(day10.expirado, true);
});

test('RF-14: generarCadenaSolicitud y generarEnlaceWhatsApp generan formato REQ y enlace correcto para Reservas-Calendario', () => {
  const req = LicenseManager.generarCadenaSolicitud('  DEV_ABC123  ', '  Cliente@Dominio.CL ');
  assert.equal(req, 'REQ|dev_abc123|cliente@dominio.cl');

  const urlFromReq = LicenseManager.generarEnlaceWhatsApp(req);
  assert.ok(urlFromReq.startsWith('https://wa.me/56933395447?text='));
  const decoded = decodeURIComponent(urlFromReq.split('text=')[1]);
  assert.ok(decoded.includes('Reservas-Calendario'));
  assert.ok(decoded.includes(req));

  const urlFromPair = LicenseManager.generarEnlaceWhatsApp('dev_xyz987', 'hola@test.cl');
  const decodedPair = decodeURIComponent(urlFromPair.split('text=')[1]);
  assert.ok(decodedPair.includes('REQ|dev_xyz987|hola@test.cl'));
});

test('RF-15, RF-16 y RNF-2: generación y validación offline de tokens temporales, vitalicios y compatibles con Administrador de Licencias', async () => {
  const deviceId = 'dev_1122334455667788';
  const email = 'operador@reservas.cl';

  // Token temporal 365 días
  const tokenTemporal = await LicenseManager.generarTokenLicencia(deviceId, email, 365, LicenseManager.LICENSE_SALT, BASE_NOW);
  const resTemporal = await LicenseManager.validarTokenLicencia(tokenTemporal, deviceId, LicenseManager.LICENSE_SALT, BASE_NOW);
  assert.equal(resTemporal.valido, true);
  assert.equal(resTemporal.payload.deviceId, deviceId);
  assert.equal(resTemporal.payload.email, email);
  assert.equal(resTemporal.payload.isPerpetual, false);

  // Token pegado con comillas, espacios y saltos de línea + deviceId en mayúsculas
  const dirtyToken = `  "${tokenTemporal.slice(0, 20)}\n  ${tokenTemporal.slice(20)}"  `;
  const resDirty = await LicenseManager.validarTokenLicencia(dirtyToken, deviceId.toUpperCase(), LicenseManager.LICENSE_SALT, BASE_NOW);
  assert.equal(resDirty.valido, true);

  // Token vitalicio (exp = -1)
  const tokenPerpetuo = await LicenseManager.generarTokenLicencia(deviceId, email, -1, LicenseManager.LICENSE_SALT, BASE_NOW);
  const resPerpetuo = await LicenseManager.validarTokenLicencia(tokenPerpetuo, deviceId, LicenseManager.LICENSE_SALT, BASE_NOW + 3000 * DAY_MS);
  assert.equal(resPerpetuo.valido, true);
  assert.equal(resPerpetuo.payload.isPerpetual, true);
  assert.equal(resPerpetuo.payload.expirationDate, 'Perpetua');

  // Compatibilidad con emisor externo usando delimitador ':' y sal Halterofilia
  const expExternal = BASE_NOW + 90 * DAY_MS;
  const sigColon = crypto
    .createHash('sha256')
    .update(`${deviceId}:${email}:${expExternal}:${LicenseManager.LICENSE_SALT}`, 'utf8')
    .digest('hex');
  const externalToken = Buffer.from(JSON.stringify({
    deviceId,
    email,
    exp: expExternal,
    signature: sigColon
  }), 'utf8').toString('base64');

  const resExternal = await LicenseManager.validarTokenLicencia(externalToken, deviceId, LicenseManager.LICENSE_SALT, BASE_NOW);
  assert.equal(resExternal.valido, true);
});

test('RF-17: validarTokenLicencia rechaza tokens vacíos, Base64 corrupto, JSON incompleto, otro dispositivo, expirados y firma alterada', async () => {
  const deviceId = 'dev_owner_001';
  const email = 'user@reservas.cl';

  // Vacío / nulo
  assert.equal((await LicenseManager.validarTokenLicencia('', deviceId, LicenseManager.LICENSE_SALT, BASE_NOW)).valido, false);
  assert.equal((await LicenseManager.validarTokenLicencia(null, deviceId, LicenseManager.LICENSE_SALT, BASE_NOW)).valido, false);

  // Base64 / JSON inválido
  const badJson = Buffer.from('esto no es json', 'utf8').toString('base64');
  const resBadJson = await LicenseManager.validarTokenLicencia(badJson, deviceId, LicenseManager.LICENSE_SALT, BASE_NOW);
  assert.equal(resBadJson.valido, false);
  assert.match(resBadJson.error, /JSON/i);

  // Campos faltantes
  const incomplete = Buffer.from(JSON.stringify({ deviceId }), 'utf8').toString('base64');
  const resIncomplete = await LicenseManager.validarTokenLicencia(incomplete, deviceId, LicenseManager.LICENSE_SALT, BASE_NOW);
  assert.equal(resIncomplete.valido, false);
  assert.match(resIncomplete.error, /obligatorios/i);

  // Otro dispositivo
  const tokenOther = await LicenseManager.generarTokenLicencia('dev_otro_999', email, 30, LicenseManager.LICENSE_SALT, BASE_NOW);
  const resOther = await LicenseManager.validarTokenLicencia(tokenOther, deviceId, LicenseManager.LICENSE_SALT, BASE_NOW);
  assert.equal(resOther.valido, false);
  assert.match(resOther.error, /otro dispositivo/i);

  // Token expirado
  const token30d = await LicenseManager.generarTokenLicencia(deviceId, email, 30, LicenseManager.LICENSE_SALT, BASE_NOW);
  const resExpired = await LicenseManager.validarTokenLicencia(token30d, deviceId, LicenseManager.LICENSE_SALT, BASE_NOW + 31 * DAY_MS);
  assert.equal(resExpired.valido, false);
  assert.match(resExpired.error, /expiró/i);

  // Firma alterada
  const rawPayload = JSON.parse(Buffer.from(token30d, 'base64').toString('utf8'));
  rawPayload.signature = '0'.repeat(64);
  const tamperedToken = Buffer.from(JSON.stringify(rawPayload), 'utf8').toString('base64');
  const resTampered = await LicenseManager.validarTokenLicencia(tamperedToken, deviceId, LicenseManager.LICENSE_SALT, BASE_NOW);
  assert.equal(resTampered.valido, false);
  assert.match(resTampered.error, /Firma criptográfica inválida/i);
});

test('RF-18 y RF-19: vencimiento de licencia temporal revoca estado activo y generarHtmlBadgeLicencia renderiza estados responsivos', () => {
  const exp = BASE_NOW + 30 * DAY_MS;
  const activeLic = LicenseManager.obtenerEstadoLicencia({
    deviceId: 'dev_01',
    trialStartDate: BASE_NOW - 10 * DAY_MS,
    licensePayload: { deviceId: 'dev_01', email: 'a@b.cl', exp, isPerpetual: false },
    now: BASE_NOW + 10 * DAY_MS
  });
  assert.equal(activeLic.activo, true);
  assert.equal(activeLic.licenciado, true);
  assert.equal(activeLic.diasRestantes, 20);

  // Al llegar a fecha de vencimiento (con trial ya vencido) revoca acceso
  const expiredLic = LicenseManager.obtenerEstadoLicencia({
    deviceId: 'dev_01',
    trialStartDate: BASE_NOW - 10 * DAY_MS,
    licensePayload: { deviceId: 'dev_01', email: 'a@b.cl', exp, isPerpetual: false },
    now: exp
  });
  assert.equal(expiredLic.activo, false);
  assert.equal(expiredLic.licenciado, false);
  assert.equal(expiredLic.expirado, true);

  // Badge HTML siempre visible en móvil (sin hidden en el contenedor principal)
  const htmlActive = LicenseManager.generarHtmlBadgeLicencia(activeLic);
  assert.ok(htmlActive.includes('Licencia Activa'));
  assert.equal(htmlActive.includes('hidden sm:flex'), false);

  const htmlExpired = LicenseManager.generarHtmlBadgeLicencia(expiredLic);
  assert.ok(htmlExpired.includes('Trial Vencido') || htmlExpired.includes('Expirado'));
});
