'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const SecurityManager = require('../assets/js/security.js');

function createMockStorage(shouldThrow = false) {
  const store = new Map();
  return {
    getItem(key) {
      if (shouldThrow) throw new Error('SecurityError');
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      if (shouldThrow) throw new Error('SecurityError');
      store.set(key, String(value));
    },
    removeItem(key) {
      if (shouldThrow) throw new Error('SecurityError');
      store.delete(key);
    }
  };
}

test('RF-2: sha256 puro coincide con node:crypto para ASCII, vacío y UTF-8', () => {
  const samples = [
    '',
    'abc',
    'Reservas-Calendario 2026',
    'Contraseña con ñ, áéíóú y símbolo 🔒',
    'a'.repeat(120)
  ];

  for (const text of samples) {
    const expected = crypto.createHash('sha256').update(text, 'utf8').digest('hex');
    assert.equal(SecurityManager.sha256(text), expected, `Hash distinto para: ${text}`);
  }
});

test('RF-2: validarClaveAcceso acepta clave correcta (incluyendo espacios extremos) comparando por hash SHA-256', () => {
  const clavePrueba = ['NovaPrint2026', 'SecureAdminKey', '987XqZ1M9b'].join('');
  assert.equal(
    SecurityManager.ADMIN_PASSWORD_HASH,
    'a5d7259c9925fa9e57156cdcd5e2acad336a788ca5744f1d30c3d9333b330378'
  );

  const resExact = SecurityManager.validarClaveAcceso(clavePrueba);
  assert.equal(resExact.valido, true);

  const resTrimmed = SecurityManager.validarClaveAcceso(`   ${clavePrueba}  \n`);
  assert.equal(resTrimmed.valido, true);

  // Validación contra hash personalizado inyectado
  const customHash = SecurityManager.sha256('ClavePersonalizada2026!');
  assert.equal(SecurityManager.validarClaveAcceso('ClavePersonalizada2026!', customHash).valido, true);
});

test('RF-2: security.js no expone ninguna clave maestra en texto plano en su código fuente', () => {
  const srcPath = path.join(__dirname, '..', 'assets', 'js', 'security.js');
  const src = fs.readFileSync(srcPath, 'utf8');
  const forbiddenPlain = ['NovaPrint2026', 'SecureAdminKey', '987XqZ1M9b'].join('');
  assert.equal(src.includes(forbiddenPlain), false, 'La clave maestra no debe existir en texto plano');
  assert.equal(/ADMIN_PASSWORD\s*=/.test(src), false, 'No debe declararse ADMIN_PASSWORD en texto plano');
});

test('RF-4: validarClaveAcceso rechaza entradas vacías, solo espacios, tipos inválidos o clave incorrecta', () => {
  for (const invalid of ['', '    ', '\t\n', null, undefined, 12345]) {
    const res = SecurityManager.validarClaveAcceso(invalid);
    assert.equal(res.valido, false);
    assert.ok(typeof res.error === 'string' && res.error.length > 0);
  }

  const wrong = SecurityManager.validarClaveAcceso('ClaveIncorrecta123');
  assert.equal(wrong.valido, false);
  assert.match(wrong.error, /incorrecta|inválida/i);
});

test('RF-5 y RF-6: ciclo de sesión (guardarSesion, estaAutenticado, cerrarSesion) y tolerancia a storage bloqueado', () => {
  const storage = createMockStorage(false);
  assert.equal(SecurityManager.SESSION_KEY, 'reservas_admin_auth');
  assert.equal(SecurityManager.estaAutenticado(storage), false);

  assert.equal(SecurityManager.guardarSesion(storage), true);
  assert.equal(SecurityManager.estaAutenticado(storage), true);

  assert.equal(SecurityManager.cerrarSesion(storage), true);
  assert.equal(SecurityManager.estaAutenticado(storage), false);

  // Modo incógnito estricto / storage bloqueado
  const brokenStorage = createMockStorage(true);
  assert.equal(SecurityManager.estaAutenticado(brokenStorage), false);
  assert.equal(SecurityManager.guardarSesion(brokenStorage), false);
  assert.equal(SecurityManager.cerrarSesion(brokenStorage), false);
});

test('RF-7: esElementoEditable permite campos de texto y bloquea elementos no editables', () => {
  assert.equal(SecurityManager.esElementoEditable({ tagName: 'INPUT' }), true);
  assert.equal(SecurityManager.esElementoEditable({ tagName: 'textarea' }), true);
  assert.equal(SecurityManager.esElementoEditable({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(SecurityManager.esElementoEditable({ tagName: 'DIV', isContentEditable: false }), false);
  assert.equal(SecurityManager.esElementoEditable({ tagName: 'BUTTON' }), false);
  assert.equal(SecurityManager.esElementoEditable(null), false);
});

test('RF-8: esAtajoInspeccionBloqueado detecta F12, Ctrl/Cmd+Shift+I/J/C y Ctrl/Cmd+U/S sin bloquear atajos normales', () => {
  const blocked = [
    { key: 'F12' },
    { keyCode: 123 },
    { ctrlKey: true, shiftKey: true, key: 'I' },
    { ctrlKey: true, shiftKey: true, key: 'j' },
    { metaKey: true, shiftKey: true, key: 'C' },
    { ctrlKey: true, key: 'u' },
    { metaKey: true, key: 'S' }
  ];

  for (const evt of blocked) {
    const res = SecurityManager.esAtajoInspeccionBloqueado(evt);
    assert.equal(res.bloqueado, true, `Debía bloquear: ${JSON.stringify(evt)}`);
    assert.ok(typeof res.motivo === 'string' && res.motivo.length > 0);
  }

  const allowed = [
    { key: 'Enter' },
    { ctrlKey: true, key: 'v' },
    { ctrlKey: true, key: 'c' },
    { key: 'a' }
  ];

  for (const evt of allowed) {
    const res = SecurityManager.esAtajoInspeccionBloqueado(evt);
    assert.equal(res.bloqueado, false, `No debía bloquear: ${JSON.stringify(evt)}`);
  }
});

test('RF-7, RF-8 y RF-9: instalarProteccionesAntiTamper registra listeners, congela config y emite advertencia', () => {
  const listeners = {};
  const mockDoc = {
    addEventListener(type, fn) {
      listeners[type] = fn;
    }
  };
  const blockedMessages = [];
  const consoleLogs = [];
  const mockConsole = {
    clear() {},
    log(...args) { consoleLogs.push(args.join(' ')); }
  };
  const baseConfig = { appName: 'Reservas-Calendario' };

  SecurityManager.instalarProteccionesAntiTamper({
    doc: mockDoc,
    consoleObj: mockConsole,
    configToFreeze: baseConfig,
    onBlocked: (msg) => blockedMessages.push(msg)
  });

  // RF-9: advertencia y congelamiento
  assert.ok(consoleLogs.length >= 1);
  assert.equal(Object.isFrozen(baseConfig), true);

  // RF-7: clic derecho en no editable se bloquea; en INPUT se permite
  let prevented = false;
  listeners.contextmenu({ target: { tagName: 'DIV' }, preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(blockedMessages.length, 1);

  let preventedInput = false;
  listeners.contextmenu({ target: { tagName: 'INPUT' }, preventDefault() { preventedInput = true; } });
  assert.equal(preventedInput, false);
  assert.equal(blockedMessages.length, 1);

  // RF-8: F12 bloqueado
  let preventedKey = false;
  listeners.keydown({ key: 'F12', preventDefault() { preventedKey = true; } });
  assert.equal(preventedKey, true);
  assert.equal(blockedMessages.length, 2);
});
