'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const HTML_PATH = path.join(ROOT, 'index.html');
const CSS_PATH = path.join(ROOT, 'assets', 'css', 'custom.css');

const SecurityManager = require('../assets/js/security.js');
const LicenseManager = require('../assets/js/license.js');
const AppController = require('../assets/js/app.js');

const DAY_MS = 24 * 60 * 60 * 1000;
const BASE_NOW = Date.UTC(2026, 11, 2, 12, 0, 0);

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

test('RF-1, RF-4 y RF-19: index.html contiene estructura semántica limpia de Reservas-Calendario sin restos de CV Web', () => {
  const html = fs.readFileSync(HTML_PATH, 'utf8');

  assert.match(html, /<title>.*Reservas-Calendario.*<\/title>/i);
  assert.equal(html.includes('PROFILE_DATA'), false, 'No deben quedar referencias a PROFILE_DATA');
  assert.equal(html.includes('Curriculum & Portfolio'), false, 'No deben quedar textos heredados de CV Web');
  assert.equal(html.includes('assets/js/data.js'), false, 'No debe cargar scripts eliminados de CV Web');

  assert.match(html, /<header[\s>]/i);
  assert.match(html, /<main[\s>]/i);
  assert.match(html, /<footer[\s>]/i);

  const idxSec = html.indexOf('assets/js/security.js');
  const idxLic = html.indexOf('assets/js/license.js');
  const idxApp = html.indexOf('assets/js/app.js');
  assert.ok(idxSec !== -1 && idxLic !== -1 && idxApp !== -1, 'Debe cargar security.js, license.js y app.js');
  assert.ok(idxSec < idxLic && idxLic < idxApp, 'El orden de carga debe ser security.js -> license.js -> app.js');
});

test('RF-1, RF-3, RF-4, RF-6 y RF-12 a RF-19: index.html declara todos los IDs de acceso, licenciamiento, shell y footer', () => {
  const html = fs.readFileSync(HTML_PATH, 'utf8');

  const requiredIds = [
    'authGate',
    'authLoginForm',
    'authPasswordInput',
    'togglePasswordBtn',
    'authLoginError',
    'appShell',
    'licenseStatusBadge',
    'themeToggleBtn',
    'logoutBtn',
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
    'licenseLogoutBtn',
    'footerCredits',
    'toastContainer'
  ];

  for (const id of requiredIds) {
    assert.ok(
      html.includes(`id="${id}"`),
      `Falta el elemento obligatorio id="${id}" en index.html`
    );
  }

  assert.ok(html.includes('Análisis/Diseño de Andres Aguiar V'));
  assert.ok(html.includes('+56933395447'));
  assert.ok(html.includes('https://wa.me/56933395447'));
});

test('RNF-3 y RNF-4: assets/css/custom.css define variables :root, soporte de tema oscuro, focus-visible y reglas responsivas', () => {
  const css = fs.readFileSync(CSS_PATH, 'utf8');

  assert.ok(css.includes(':root'), 'custom.css debe definir variables CSS en :root');
  assert.ok(css.includes('--bg-primary'), 'Debe definir --bg-primary');
  assert.ok(css.includes('--accent-color'), 'Debe definir --accent-color');
  assert.ok(css.includes('focus-visible'), 'Debe incluir estilos accesibles :focus-visible');
  assert.ok(css.includes('.dark') || css.includes('color-scheme'), 'Debe soportar tema claro/oscuro');
  assert.ok(css.includes('.footer-credits'), 'Debe estilar .footer-credits');
  assert.ok(css.includes('toast'), 'Debe incluir estilos para notificaciones toast');
});

test('RF-1, RF-3, RF-4, RF-5 y RF-6: flujo de autenticación, persistencia de sesión y cierre de sesión en AppController', async () => {
  const sessionSt = createMockStorage();
  const localSt = createMockStorage();

  // Arranque sin sesión -> pantalla auth
  const initial = await AppController.evaluarEstadoAplicacion({
    sessionStorage: sessionSt,
    localStorage: localSt,
    now: BASE_NOW
  });
  assert.equal(initial.vista, 'auth');
  assert.equal(initial.autenticado, false);

  // Clave incorrecta -> permanece bloqueado
  const badLogin = await AppController.procesarInicioSesion('clave-mala', {
    sessionStorage: sessionSt,
    localStorage: localSt,
    now: BASE_NOW
  });
  assert.equal(badLogin.ok, false);
  assert.equal(SecurityManager.estaAutenticado(sessionSt), false);

  // Clave correcta -> inicia sesión y entra en trial de 7 días
  const masterKey = ['NovaPrint2026', 'SecureAdminKey', '987XqZ1M9b'].join('');
  const okLogin = await AppController.procesarInicioSesion(masterKey, {
    sessionStorage: sessionSt,
    localStorage: localSt,
    now: BASE_NOW
  });
  assert.equal(okLogin.ok, true);
  assert.equal(okLogin.estado.vista, 'app');
  assert.equal(okLogin.estado.licencia.esTrial, true);
  assert.equal(okLogin.estado.licencia.diasRestantes, 7);

  // Recarga con sesión activa conserva el acceso (RF-5)
  const reloaded = await AppController.evaluarEstadoAplicacion({
    sessionStorage: sessionSt,
    localStorage: localSt,
    now: BASE_NOW + 2 * DAY_MS
  });
  assert.equal(reloaded.vista, 'app');
  assert.equal(reloaded.licencia.diasRestantes, 5);

  // Cerrar sesión revoca acceso de inmediato (RF-6)
  const loggedOut = await AppController.procesarCierreSesion({
    sessionStorage: sessionSt,
    localStorage: localSt,
    now: BASE_NOW + 2 * DAY_MS
  });
  assert.equal(loggedOut.vista, 'auth');
  assert.equal(SecurityManager.estaAutenticado(sessionSt), false);
});

test('RF-13, RF-15, RF-16, RF-17, RF-18 y RNF-5: bloqueo al vencer trial, purga de token corrupto y desbloqueo con token válido', async () => {
  const sessionSt = createMockStorage({ [SecurityManager.SESSION_KEY]: 'true' });
  const localSt = createMockStorage({
    [LicenseManager.STORAGE_KEYS.DEVICE_ID]: 'dev_flow_123456',
    [LicenseManager.STORAGE_KEYS.TRIAL_START]: String(BASE_NOW),
    // Token corrupto/manipulado en localStorage debe ser purgado y NO dar acceso
    [LicenseManager.STORAGE_KEYS.LICENSE_TOKEN]: 'token_invalido_corrupto',
    [LicenseManager.STORAGE_KEYS.LICENSE_PAYLOAD]: JSON.stringify({ deviceId: 'dev_flow_123456', exp: -1, isPerpetual: true })
  });

  // Tras 8 días con token corrupto -> purga licencia inválida y bloquea (vista: 'license_blocked')
  const blocked = await AppController.evaluarEstadoAplicacion({
    sessionStorage: sessionSt,
    localStorage: localSt,
    now: BASE_NOW + 8 * DAY_MS
  });
  assert.equal(blocked.vista, 'license_blocked');
  assert.equal(blocked.licencia.expirado, true);
  assert.equal(localSt.getItem(LicenseManager.STORAGE_KEYS.LICENSE_TOKEN), null);

  // Intento de activación con token inválido -> rechazado y sigue bloqueado (RF-17)
  const badActivation = await AppController.procesarActivacionLicencia('no-es-valido', {
    sessionStorage: sessionSt,
    localStorage: localSt,
    now: BASE_NOW + 8 * DAY_MS
  });
  assert.equal(badActivation.ok, false);
  assert.ok(badActivation.error.length > 0);

  // Activación con token válido de 30 días -> desbloquea app (RF-15, RF-16)
  const validToken = await LicenseManager.generarTokenLicencia(
    'dev_flow_123456',
    'admin@reservas.cl',
    30,
    LicenseManager.LICENSE_SALT,
    BASE_NOW + 8 * DAY_MS
  );
  const okActivation = await AppController.procesarActivacionLicencia(validToken, {
    sessionStorage: sessionSt,
    localStorage: localSt,
    now: BASE_NOW + 8 * DAY_MS
  });
  assert.equal(okActivation.ok, true);
  assert.equal(okActivation.estado.vista, 'app');
  assert.equal(okActivation.estado.licencia.licenciado, true);

  // Cuando la licencia temporal de 30 días vence -> vuelve a bloquear automáticamente (RF-18)
  const afterExpiry = await AppController.evaluarEstadoAplicacion({
    sessionStorage: sessionSt,
    localStorage: localSt,
    now: BASE_NOW + 40 * DAY_MS
  });
  assert.equal(afterExpiry.vista, 'license_blocked');
  assert.equal(afterExpiry.licencia.expirado, true);
});

test('RF-19: calcularSiguienteTema sigue alternancia de 2 estados respetando preferencia del sistema', () => {
  // Sistema light, sin valor guardado -> cambia a dark y guarda 'dark'
  const step1 = AppController.calcularSiguienteTema(null, false);
  assert.equal(step1.rendered, 'dark');
  assert.equal(step1.stored, 'dark');
  assert.equal(step1.metaContent, 'dark');

  // Estando en dark (sistema light) -> vuelve a light y limpia almacenamiento (vuelve a sistema)
  const step2 = AppController.calcularSiguienteTema('dark', false);
  assert.equal(step2.rendered, 'light');
  assert.equal(step2.stored, null);
  assert.equal(step2.metaContent, 'light dark');
});
