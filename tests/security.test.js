'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const SecurityManager = require('../assets/js/security.js');

test('Spec 003 RF-3: sha256 puro coincide con node:crypto para ASCII, vacío y UTF-8 (base del licenciamiento offline)', () => {
  const samples = [
    '',
    'abc',
    'Reservas-Calendario Venezuela 2026',
    'Anzoátegui, Mérida, Bolívar y 🔒',
    'a'.repeat(120)
  ];

  for (const text of samples) {
    const expected = crypto.createHash('sha256').update(text, 'utf8').digest('hex');
    assert.equal(SecurityManager.sha256(text), expected, `Hash distinto para: ${text}`);
  }
});

test('Spec 003 RF-1 y RF-3: security.js no contiene lógica ni clave de contraseña inicial', () => {
  assert.equal(SecurityManager.ADMIN_PASSWORD_HASH, undefined);
  assert.equal(SecurityManager.validarClaveAcceso, undefined);
  assert.equal(SecurityManager.estaAutenticado, undefined);
});

test('Anti-Tamper: esElementoEditable permite campos de texto y bloquea elementos no editables', () => {
  assert.equal(SecurityManager.esElementoEditable({ tagName: 'INPUT' }), true);
  assert.equal(SecurityManager.esElementoEditable({ tagName: 'textarea' }), true);
  assert.equal(SecurityManager.esElementoEditable({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(SecurityManager.esElementoEditable({ tagName: 'DIV', isContentEditable: false }), false);
  assert.equal(SecurityManager.esElementoEditable({ tagName: 'BUTTON' }), false);
  assert.equal(SecurityManager.esElementoEditable(null), false);
});

test('Anti-Tamper: esAtajoInspeccionBloqueado detecta F12, Ctrl/Cmd+Shift+I/J/C y Ctrl/Cmd+U/S sin bloquear atajos normales', () => {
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

test('Anti-Tamper: instalarProteccionesAntiTamper registra listeners, congela config y emite advertencia', () => {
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

  assert.ok(consoleLogs.length >= 1);
  assert.equal(Object.isFrozen(baseConfig), true);

  let prevented = false;
  listeners.contextmenu({ target: { tagName: 'DIV' }, preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(blockedMessages.length, 1);

  let preventedInput = false;
  listeners.contextmenu({ target: { tagName: 'INPUT' }, preventDefault() { preventedInput = true; } });
  assert.equal(preventedInput, false);
  assert.equal(blockedMessages.length, 1);

  let preventedKey = false;
  listeners.keydown({ key: 'F12', preventDefault() { preventedKey = true; } });
  assert.equal(preventedKey, true);
  assert.equal(blockedMessages.length, 2);
});
