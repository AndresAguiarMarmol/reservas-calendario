'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const HTML_PATH = path.join(ROOT, 'index.html');
const CSS_PATH = path.join(ROOT, 'assets', 'css', 'custom.css');

const LicenseManager = require('../assets/js/license.js');
const AppController = require('../assets/js/app.js');

const DAY_MS = 24 * 60 * 60 * 1000;
const BASE_NOW = Date.UTC(2026, 11, 3, 12, 0, 0);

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

test('Spec 003 RF-9: index.html mantiene estructura semántica limpia y firma reglamentaria', () => {
  const html = fs.readFileSync(HTML_PATH, 'utf8');

  assert.match(html, /<title>.*Reservas-Calendario.*<\/title>/i);
  assert.equal(html.includes('PROFILE_DATA'), false);
  assert.match(html, /<header[\s>]/i);
  assert.match(html, /<main[\s>]/i);
  assert.match(html, /<footer[\s>]/i);

  const requiredLicenseAndShellIds = [
    'appShell',
    'licenseStatusBadge',
    'themeToggleBtn',
    'licenseModal',
    'closeLicenseModalBtn',
    'licenseModalStatusBadge',
    'licenseDeviceIdDisplay',
    'licenseEmailInput',
    'licenseReqOutput',
    'copyReqBtn',
    'whatsappLicenseBtn',
    'licenseActivateForm',
    'licenseTokenInput',
    'licenseFeedback',
    'activateLicenseBtn',
    'footerCredits',
    'toastContainer'
  ];

  for (const id of requiredLicenseAndShellIds) {
    assert.ok(html.includes(`id="${id}"`), `Falta id="${id}" en index.html`);
  }

  // Firma de autoría y contacto licenciamiento intactos (RF-9)
  assert.ok(html.includes('Análisis/Diseño de Andres Aguiar V'));
  assert.ok(html.includes('+56933395447'));
  assert.ok(html.includes('https://wa.me/56933395447'));
});

test('RNF-3 y RNF-4: custom.css mantiene variables :root, modo oscuro, focus-visible y footer', () => {
  const css = fs.readFileSync(CSS_PATH, 'utf8');
  assert.ok(css.includes(':root'));
  assert.ok(css.includes('--bg-primary'));
  assert.ok(css.includes('--accent-color'));
  assert.ok(css.includes('focus-visible'));
  assert.ok(css.includes('.dark') || css.includes('color-scheme'));
  assert.ok(css.includes('.footer-credits'));
  assert.ok(css.includes('toast'));
});

test('Spec 003 RF-1 y RF-3: AppController ingresa directamente a vista app sin contraseña durante prueba gratuita de 7 días', async () => {
  const localSt = createMockStorage();

  // Arranque directo sin ninguna sesión de login -> entra a 'app' con trial 7 días
  const initial = await AppController.evaluarEstadoAplicacion({
    localStorage: localSt,
    now: BASE_NOW
  });
  assert.equal(initial.vista, 'app');
  assert.equal(initial.licencia.esTrial, true);
  assert.equal(initial.licencia.diasRestantes, 7);

  // Recarga al día 3 -> sigue entrando directo con 4 días restantes
  const day3 = await AppController.evaluarEstadoAplicacion({
    localStorage: localSt,
    now: BASE_NOW + 3 * DAY_MS
  });
  assert.equal(day3.vista, 'app');
  assert.equal(day3.licencia.diasRestantes, 4);

  // No deben existir funciones de login/logout por contraseña
  assert.equal(AppController.procesarInicioSesion, undefined);
  assert.equal(AppController.procesarCierreSesion, undefined);
});

test('Spec 003 RF-2 y RNF-2: bloqueo estricto al vencer trial, purga de token corrupto y desbloqueo directo con token válido', async () => {
  const localSt = createMockStorage({
    [LicenseManager.STORAGE_KEYS.DEVICE_ID]: 'dev_ve_123456',
    [LicenseManager.STORAGE_KEYS.TRIAL_START]: String(BASE_NOW),
    [LicenseManager.STORAGE_KEYS.LICENSE_TOKEN]: 'token_invalido_corrupto',
    [LicenseManager.STORAGE_KEYS.LICENSE_PAYLOAD]: JSON.stringify({ deviceId: 'dev_ve_123456', exp: -1, isPerpetual: true })
  });

  // Tras 8 días con token corrupto -> purga y bloquea directamente
  const blocked = await AppController.evaluarEstadoAplicacion({
    localStorage: localSt,
    now: BASE_NOW + 8 * DAY_MS
  });
  assert.equal(blocked.vista, 'license_blocked');
  assert.equal(blocked.licencia.expirado, true);
  assert.equal(localSt.getItem(LicenseManager.STORAGE_KEYS.LICENSE_TOKEN), null);

  // Token inválido rechazado
  const badActivation = await AppController.procesarActivacionLicencia('no-es-valido', {
    localStorage: localSt,
    now: BASE_NOW + 8 * DAY_MS
  });
  assert.equal(badActivation.ok, false);

  // Token válido 30 días -> desbloquea app directamente
  const validToken = await LicenseManager.generarTokenLicencia(
    'dev_ve_123456',
    'operador@reservas.ve',
    30,
    LicenseManager.LICENSE_SALT,
    BASE_NOW + 8 * DAY_MS
  );
  const okActivation = await AppController.procesarActivacionLicencia(validToken, {
    localStorage: localSt,
    now: BASE_NOW + 8 * DAY_MS
  });
  assert.equal(okActivation.ok, true);
  assert.equal(okActivation.estado.vista, 'app');
  assert.equal(okActivation.estado.licencia.licenciado, true);

  // Al vencer licencia temporal -> vuelve a bloquear
  const afterExpiry = await AppController.evaluarEstadoAplicacion({
    localStorage: localSt,
    now: BASE_NOW + 40 * DAY_MS
  });
  assert.equal(afterExpiry.vista, 'license_blocked');
});

test('Tema Claro/Oscuro: calcularSiguienteTema sigue alternancia de 2 estados respetando preferencia del sistema', () => {
  const step1 = AppController.calcularSiguienteTema(null, false);
  assert.equal(step1.rendered, 'dark');
  assert.equal(step1.stored, 'dark');
  assert.equal(step1.metaContent, 'dark');

  const step2 = AppController.calcularSiguienteTema('dark', false);
  assert.equal(step2.rendered, 'light');
  assert.equal(step2.stored, null);
  assert.equal(step2.metaContent, 'light dark');
});
