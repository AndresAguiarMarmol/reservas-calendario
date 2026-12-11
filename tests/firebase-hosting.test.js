'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const FIREBASE_JSON_PATH = path.join(ROOT, 'firebase.json');
const PACKAGE_JSON_PATH = path.join(ROOT, 'package.json');

test('Spec 008 RF-1, RF-2 y RF-3: firebase.json configura hosting seguro sin exponer archivos internos ni alterar firestore', () => {
  const cfg = JSON.parse(fs.readFileSync(FIREBASE_JSON_PATH, 'utf8'));

  // Preserva configuración de Firestore intacta
  assert.ok(cfg.firestore, 'Debe preservarse la sección firestore en firebase.json');
  assert.equal(cfg.firestore.rules, 'firestore.rules');
  assert.equal(cfg.firestore.location, 'us-east1');

  // Configuración Hosting
  assert.ok(cfg.hosting && typeof cfg.hosting === 'object', 'firebase.json debe declarar sección hosting');
  assert.equal(cfg.hosting.public, '.', 'hosting.public debe apuntar a la raíz "."');
  assert.equal(cfg.hosting.cleanUrls, true, 'hosting.cleanUrls debe estar habilitado');
  assert.equal(cfg.hosting.trailingSlash, false, 'hosting.trailingSlash debe ser false');

  // Lista ignore obligatoria para evitar publicar archivos de desarrollo o datos demo
  assert.ok(Array.isArray(cfg.hosting.ignore), 'hosting.ignore debe ser un arreglo');
  const requiredIgnores = [
    'firebase.json',
    '.firebaserc',
    'firestore.rules',
    'firestore.indexes.json',
    'package.json',
    'AGENTS.md',
    'memory.md',
    'tests/**',
    'specs/**',
    'docs/**',
    'scripts/**',
    'data/**',
    '.git/**',
    '.agents/**',
    '.firebase/**',
    '**/.*/**',
    '**/.*',
    '**/node_modules/**'
  ];
  for (const pattern of requiredIgnores) {
    assert.ok(
      cfg.hosting.ignore.includes(pattern),
      `hosting.ignore debe excluir explícitamente "${pattern}"`
    );
  }

  // Cabeceras HTTP de caché y seguridad
  assert.ok(Array.isArray(cfg.hosting.headers) && cfg.hosting.headers.length >= 2, 'hosting.headers debe definir caché y seguridad');
  const allHeaders = cfg.hosting.headers.flatMap((h) => h.headers || []);
  const headerMap = new Map(allHeaders.map((h) => [h.key.toLowerCase(), h.value]));
  assert.ok(headerMap.has('cache-control'), 'Debe definir cabecera Cache-Control');
  assert.equal(headerMap.get('x-content-type-options'), 'nosniff');
  assert.equal(headerMap.get('x-frame-options'), 'SAMEORIGIN');
  assert.ok(headerMap.has('referrer-policy'), 'Debe definir Referrer-Policy');
});

test('Spec 008 RF-4: package.json incluye script deploy:hosting apuntando a reservas-calendario-ve', () => {
  const pkg = JSON.parse(fs.readFileSync(PACKAGE_JSON_PATH, 'utf8'));
  assert.ok(pkg.scripts && typeof pkg.scripts['deploy:hosting'] === 'string', 'Falta script deploy:hosting en package.json');
  assert.ok(pkg.scripts['deploy:hosting'].includes('deploy --only hosting'), 'deploy:hosting debe invocar deploy --only hosting');
  assert.ok(pkg.scripts['deploy:hosting'].includes('reservas-calendario-ve'), 'deploy:hosting debe apuntar al proyecto reservas-calendario-ve');
});
