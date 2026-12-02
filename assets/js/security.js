/**
 * security.js — Módulo de Seguridad, Acceso Criptográfico SHA-256 y Anti-Tamper
 * Clonado y desacoplado de Landing Page NovaPrint para Reservas-Calendario (Spec 001).
 * Compatible con navegador (file:// y HTTP/S) y Node.js (pruebas unitarias TDD).
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SecurityManager = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SESSION_KEY = 'reservas_admin_auth';
  const ADMIN_PASSWORD_HASH = 'a5d7259c9925fa9e57156cdcd5e2acad336a788ca5744f1d30c3d9333b330378';

  // Constantes SHA-256 (primeros 32 bits de raíces cúbicas de los primeros 64 primos)
  const SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  const SHA256_INIT = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ];

  /**
   * Convierte una cadena JS a arreglo de bytes UTF-8 sin dependencias externas.
   * @param {string} str
   * @returns {number[]}
   */
  function stringToUtf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let codePoint = str.charCodeAt(i);
      if (codePoint >= 0xd800 && codePoint <= 0xdbff && i + 1 < str.length) {
        const next = str.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          codePoint = ((codePoint - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
          i++;
        }
      }
      if (codePoint < 0x80) {
        bytes.push(codePoint);
      } else if (codePoint < 0x800) {
        bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
      } else if (codePoint < 0x10000) {
        bytes.push(
          0xe0 | (codePoint >> 12),
          0x80 | ((codePoint >> 6) & 0x3f),
          0x80 | (codePoint & 0x3f)
        );
      } else {
        bytes.push(
          0xf0 | (codePoint >> 18),
          0x80 | ((codePoint >> 12) & 0x3f),
          0x80 | ((codePoint >> 6) & 0x3f),
          0x80 | (codePoint & 0x3f)
        );
      }
    }
    return bytes;
  }

  /**
   * Calcula el hash SHA-256 hexadecimal (64 chars) en JS puro con soporte UTF-8.
   * Funciona de manera idéntica en file://, HTTPS y Node.js.
   * @param {string} input
   * @returns {string}
   */
  function sha256(input) {
    const str = input === null || input === undefined ? '' : String(input);
    const bytes = stringToUtf8Bytes(str);
    const bitLen = bytes.length * 8;

    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) {
      bytes.push(0x00);
    }

    const highBits = Math.floor(bitLen / 0x100000000);
    const lowBits = bitLen >>> 0;
    bytes.push(
      (highBits >>> 24) & 0xff, (highBits >>> 16) & 0xff, (highBits >>> 8) & 0xff, highBits & 0xff,
      (lowBits >>> 24) & 0xff, (lowBits >>> 16) & 0xff, (lowBits >>> 8) & 0xff, lowBits & 0xff
    );

    const h = SHA256_INIT.slice();
    const w = new Array(64);

    function rotr(v, n) {
      return (v >>> n) | (v << (32 - n));
    }

    for (let offset = 0; offset < bytes.length; offset += 64) {
      for (let i = 0; i < 16; i++) {
        const j = offset + i * 4;
        w[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
      }
      for (let i = 16; i < 64; i++) {
        const s0 = (rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)) >>> 0;
        const s1 = (rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)) >>> 0;
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }

      let a = h[0], b = h[1], c = h[2], d = h[3];
      let e = h[4], f = h[5], g = h[6], hh = h[7];

      for (let i = 0; i < 64; i++) {
        const S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
        const ch = ((e & f) ^ ((~e) & g)) >>> 0;
        const temp1 = (hh + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        const S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
        const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        const temp2 = (S0 + maj) >>> 0;

        hh = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }

      h[0] = (h[0] + a) >>> 0;
      h[1] = (h[1] + b) >>> 0;
      h[2] = (h[2] + c) >>> 0;
      h[3] = (h[3] + d) >>> 0;
      h[4] = (h[4] + e) >>> 0;
      h[5] = (h[5] + f) >>> 0;
      h[6] = (h[6] + g) >>> 0;
      h[7] = (h[7] + hh) >>> 0;
    }

    return h.map(val => val.toString(16).padStart(8, '0')).join('');
  }

  /**
   * Valida la clave de acceso comparando únicamente su digest SHA-256.
   * @param {string} inputClave
   * @param {string} [expectedHash]
   * @returns {{ valido: boolean, error?: string }}
   */
  function validarClaveAcceso(inputClave, expectedHash = ADMIN_PASSWORD_HASH) {
    if (typeof inputClave !== 'string') {
      return { valido: false, error: 'Debes ingresar una clave de acceso válida.' };
    }
    const clean = inputClave.trim();
    if (!clean) {
      return { valido: false, error: 'La clave de acceso no puede estar vacía.' };
    }
    const computed = sha256(clean);
    if (computed === String(expectedHash || '').trim().toLowerCase()) {
      return { valido: true };
    }
    return { valido: false, error: 'Clave de acceso incorrecta. Verifica e intenta nuevamente.' };
  }

  function resolveSessionStorage(storage) {
    if (storage) return storage;
    try {
      return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
    } catch (e) {
      return null;
    }
  }

  /**
   * Comprueba si existe sesión activa (tolerante a modo incógnito).
   * @param {Storage} [storage]
   * @returns {boolean}
   */
  function estaAutenticado(storage) {
    try {
      const st = resolveSessionStorage(storage);
      return Boolean(st && st.getItem(SESSION_KEY) === 'true');
    } catch (e) {
      return false;
    }
  }

  /**
   * Persiste sesión activa en sessionStorage.
   * @param {Storage} [storage]
   * @returns {boolean}
   */
  function guardarSesion(storage) {
    try {
      const st = resolveSessionStorage(storage);
      if (!st) return false;
      st.setItem(SESSION_KEY, 'true');
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Cierra sesión eliminando el indicador de sessionStorage.
   * @param {Storage} [storage]
   * @returns {boolean}
   */
  function cerrarSesion(storage) {
    try {
      const st = resolveSessionStorage(storage);
      if (!st) return false;
      st.removeItem(SESSION_KEY);
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Determina si el elemento objetivo es editable (permite clic derecho para pegar/copiar).
   * @param {object|null} target
   * @returns {boolean}
   */
  function esElementoEditable(target) {
    if (!target || typeof target !== 'object') return false;
    const tag = typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return true;
    return Boolean(target.isContentEditable);
  }

  /**
   * Evalúa si un evento de teclado corresponde a un atajo bloqueado de inspección o código fuente.
   * @param {object} eventLike
   * @returns {{ bloqueado: boolean, motivo?: string }}
   */
  function esAtajoInspeccionBloqueado(eventLike) {
    if (!eventLike || typeof eventLike !== 'object') {
      return { bloqueado: false };
    }
    const key = typeof eventLike.key === 'string' ? eventLike.key.toLowerCase() : '';
    const keyCode = eventLike.keyCode;
    const hasCtrlOrMeta = Boolean(eventLike.ctrlKey || eventLike.metaKey);
    const hasShift = Boolean(eventLike.shiftKey);

    if (key === 'f12' || keyCode === 123) {
      return { bloqueado: true, motivo: '🔒 Acceso a herramientas de desarrollo restringido' };
    }

    if (hasCtrlOrMeta && hasShift && (key === 'i' || key === 'j' || key === 'c' || keyCode === 73 || keyCode === 74 || keyCode === 67)) {
      return { bloqueado: true, motivo: '🔒 Inspección de código bloqueada por políticas de seguridad' };
    }

    if (hasCtrlOrMeta && !hasShift && (key === 'u' || key === 's' || keyCode === 85 || keyCode === 83)) {
      return { bloqueado: true, motivo: '🔒 Visualización y guardado de código fuente restringidos' };
    }

    return { bloqueado: false };
  }

  /**
   * Instala políticas activas anti-tamper: aviso en consola, bloqueo de clic derecho no editable,
   * bloqueo de atajos de inspección y congelamiento de configuración base.
   * @param {object} [options]
   */
  function instalarProteccionesAntiTamper(options = {}) {
    const doc = options.doc || (typeof document !== 'undefined' ? document : null);
    const consoleObj = options.consoleObj || (typeof console !== 'undefined' ? console : null);
    const onBlocked = typeof options.onBlocked === 'function' ? options.onBlocked : function () {};

    try {
      if (consoleObj && typeof consoleObj.log === 'function') {
        consoleObj.log(
          '%c⛔ ¡ALTO! POLÍTICA DE SEGURIDAD RESERVAS-CALENDARIO ⛔',
          'color: #FFFFFF; font-size: 16px; font-weight: 800; background: #DC2626; padding: 8px 14px; border-radius: 6px;'
        );
        consoleObj.log(
          '%cEsta aplicación cuenta con políticas activas contra ingeniería inversa, inyección de scripts y manipulación no autorizada.',
          'color: #F59E0B; font-size: 11px; font-weight: 600; line-height: 1.4;'
        );
      }
    } catch (e) {}

    if (doc && typeof doc.addEventListener === 'function') {
      doc.addEventListener('contextmenu', function (e) {
        if (esElementoEditable(e && e.target)) return;
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
        onBlocked('🔒 Contenido protegido contra copia e inspección');
        return false;
      });

      doc.addEventListener('keydown', function (e) {
        const res = esAtajoInspeccionBloqueado(e);
        if (res.bloqueado) {
          if (e && typeof e.preventDefault === 'function') e.preventDefault();
          onBlocked(res.motivo);
          return false;
        }
      });
    }

    try {
      if (options.configToFreeze && typeof options.configToFreeze === 'object') {
        Object.freeze(options.configToFreeze);
      }
    } catch (e) {}
  }

  return Object.freeze({
    SESSION_KEY,
    ADMIN_PASSWORD_HASH,
    sha256,
    validarClaveAcceso,
    estaAutenticado,
    guardarSesion,
    cerrarSesion,
    esElementoEditable,
    esAtajoInspeccionBloqueado,
    instalarProteccionesAntiTamper
  });
}));
