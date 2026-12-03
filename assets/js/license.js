/**
 * license.js — Sistema de Licenciamiento y Seguridad Offline (Zero-Knowledge)
 * Período de Prueba de 7 días, validación criptográfica de tokens y bloqueo estricto offline.
 * Clonado y adaptado de Contabilidad Personal (Spec 053) para Reservas-Calendario (Spec 001).
 * 100% compatible con "Halterofilia Pro - Administrador de Licencias".
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], function () { return factory(root); });
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.LicenseManager = factory(root);
  }
}(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  const STORAGE_KEYS = Object.freeze({
    DEVICE_ID: 'reservas_device_id',
    TRIAL_START: 'reservas_trial_start_date',
    LICENSE_TOKEN: 'reservas_license_token',
    LICENSE_PAYLOAD: 'reservas_license_payload',
    USER_EMAIL: 'reservas_license_email'
  });

  const TRIAL_DAYS = 7;
  const TRIAL_DURATION_MS = TRIAL_DAYS * 24 * 60 * 60 * 1000;
  const LICENSE_SALT = 'Halterofilia-SuperSecret-Salt-2026';
  const CONTACT_PHONE = '+56933395447';
  const APP_DISPLAY_NAME = 'Reservas-Calendario';
  const DEFAULT_EMAIL = 'usuario@reservascalendario.ve';

  function resolveSecuritySha256() {
    if (root && root.SecurityManager && typeof root.SecurityManager.sha256 === 'function') {
      return root.SecurityManager.sha256;
    }
    if (typeof module === 'object' && module.exports && typeof require === 'function') {
      try {
        const sec = require('./security.js');
        if (sec && typeof sec.sha256 === 'function') return sec.sha256;
      } catch (e) {}
    }
    return null;
  }

  function resolveLocalStorage(storage) {
    if (storage) return storage;
    try {
      return typeof localStorage !== 'undefined' ? localStorage : null;
    } catch (e) {
      return null;
    }
  }

  /**
   * Genera un identificador único persistente para el dispositivo.
   * @returns {string} Formato dev_<id>
   */
  function generarDeviceId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `dev_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    }
    const rand = Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 10);
    return `dev_${Date.now().toString(36)}_${rand}`;
  }

  /**
   * Garantiza la existencia persistente de deviceId y trialStartDate.
   * Tolerante a storage bloqueado (incógnito) o valores corruptos.
   * @param {Storage} [storage]
   * @param {number} [now]
   * @returns {{ deviceId: string, trialStartDate: number }}
   */
  function inicializarDispositivoYTrial(storage, now = Date.now()) {
    const st = resolveLocalStorage(storage);
    let deviceId = '';
    let trialStartDate = NaN;

    try {
      if (st) {
        const storedDev = st.getItem(STORAGE_KEYS.DEVICE_ID);
        if (typeof storedDev === 'string' && storedDev.trim().length >= 6) {
          deviceId = storedDev.trim();
        }
        const storedStart = st.getItem(STORAGE_KEYS.TRIAL_START);
        if (storedStart !== null && storedStart !== '') {
          const parsed = Number(storedStart);
          if (Number.isFinite(parsed) && parsed > 0) {
            trialStartDate = parsed;
          }
        }
      }
    } catch (e) {}

    if (!deviceId) {
      deviceId = generarDeviceId();
      try {
        if (st) st.setItem(STORAGE_KEYS.DEVICE_ID, deviceId);
      } catch (e) {}
    }

    if (!Number.isFinite(trialStartDate) || trialStartDate <= 0) {
      trialStartDate = now;
      try {
        if (st) st.setItem(STORAGE_KEYS.TRIAL_START, String(trialStartDate));
      } catch (e) {}
    }

    return { deviceId, trialStartDate };
  }

  /**
   * Lee de forma defensiva el token y payload persistidos.
   * @param {Storage} [storage]
   * @returns {{ token: string|null, payload: object|null }}
   */
  function leerLicenciaPersistida(storage) {
    const st = resolveLocalStorage(storage);
    if (!st) return { token: null, payload: null };

    let token = null;
    let payload = null;
    try {
      token = st.getItem(STORAGE_KEYS.LICENSE_TOKEN) || null;
      const rawPayload = st.getItem(STORAGE_KEYS.LICENSE_PAYLOAD);
      if (rawPayload) {
        const parsed = JSON.parse(rawPayload);
        if (parsed && typeof parsed === 'object') payload = parsed;
      }
    } catch (e) {
      return { token: null, payload: null };
    }
    return { token, payload };
  }

  /**
   * Guarda token y payload validados en localStorage.
   * @param {Storage} [storage]
   * @param {string} token
   * @param {object} payload
   * @returns {boolean}
   */
  function guardarLicenciaPersistida(storage, token, payload) {
    const st = resolveLocalStorage(storage);
    if (!st) return false;
    try {
      st.setItem(STORAGE_KEYS.LICENSE_TOKEN, String(token || '').trim());
      st.setItem(STORAGE_KEYS.LICENSE_PAYLOAD, JSON.stringify(payload));
      if (payload && payload.email) {
        st.setItem(STORAGE_KEYS.USER_EMAIL, payload.email);
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Elimina datos de licencia inválidos o expirados de localStorage.
   * @param {Storage} [storage]
   */
  function limpiarLicenciaPersistida(storage) {
    const st = resolveLocalStorage(storage);
    if (!st) return;
    try {
      st.removeItem(STORAGE_KEYS.LICENSE_TOKEN);
      st.removeItem(STORAGE_KEYS.LICENSE_PAYLOAD);
    } catch (e) {}
  }

  /**
   * Genera la cadena canónica de solicitud de activación.
   * Formato: REQ|<DeviceID>|<correo>
   * @param {string} deviceId
   * @param {string} email
   * @returns {string}
   */
  function generarCadenaSolicitud(deviceId, email) {
    const dId = (deviceId || 'dev_unknown').trim().toLowerCase();
    const mail = (email || DEFAULT_EMAIL).trim().toLowerCase() || DEFAULT_EMAIL;
    return `REQ|${dId}|${mail}`;
  }

  /**
   * Genera el enlace directo a WhatsApp con el mensaje de solicitud precargado.
   * @param {string} cadenaSolicitudOrDeviceId
   * @param {string} [email]
   * @returns {string}
   */
  function generarEnlaceWhatsApp(cadenaSolicitudOrDeviceId, email) {
    let reqString = cadenaSolicitudOrDeviceId;
    if (email !== undefined || (typeof reqString === 'string' && !reqString.startsWith('REQ|'))) {
      reqString = generarCadenaSolicitud(cadenaSolicitudOrDeviceId, email);
    }
    const cleanPhone = CONTACT_PHONE.replace(/[^0-9]/g, '');
    const mensaje = `Hola Andres, solicito la activacion de mi licencia de ${APP_DISPLAY_NAME}:\n\n${reqString}\n\nMuchas gracias!`;
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(mensaje)}`;
  }

  /**
   * Computa el hash SHA-256 de una cadena UTF-8 (100% compatible con file://, HTTPS y Node.js).
   * @param {string} rawStr
   * @returns {Promise<string>}
   */
  async function computarHashSHA256(rawStr) {
    const pureSha256 = resolveSecuritySha256();
    if (pureSha256) {
      return pureSha256(rawStr);
    }

    if (typeof process !== 'undefined' && process.versions && process.versions.node) {
      try {
        const cryptoNode = require('node:crypto');
        return cryptoNode.createHash('sha256').update(rawStr, 'utf8').digest('hex');
      } catch (e) {}
    }

    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoder = new TextEncoder();
      const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(rawStr));
      return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    throw new Error('Motor criptográfico SHA-256 no disponible.');
  }

  /**
   * Computa la firma criptográfica SHA-256 de un payload de licencia.
   * @param {string} deviceId
   * @param {string} email
   * @param {number|string} exp
   * @param {string} [salt]
   * @param {string} [delimiter]
   * @returns {Promise<string>}
   */
  async function computarFirmaLicencia(deviceId, email, exp, salt = LICENSE_SALT, delimiter = '|') {
    const dId = (deviceId || '').trim().toLowerCase();
    const mail = (email || '').trim().toLowerCase();
    const expVal = (exp !== undefined && exp !== null) ? exp.toString().trim() : '-1';
    return await computarHashSHA256(`${dId}${delimiter}${mail}${delimiter}${expVal}${delimiter}${salt}`);
  }

  /**
   * Genera un token de activación Base64 firmado con SHA-256 (compatible con Administrador de Licencias).
   * @param {string} deviceId
   * @param {string} email
   * @param {number} [diasValidez=365]
   * @param {string} [salt]
   * @param {number} [now]
   * @returns {Promise<string>}
   */
  async function generarTokenLicencia(deviceId, email, diasValidez = 365, salt = LICENSE_SALT, now = Date.now()) {
    const dId = (deviceId || '').trim().toLowerCase();
    const mail = (email || '').trim().toLowerCase();
    const exp = (diasValidez === -1 || diasValidez >= 9999) ? -1 : (now + diasValidez * 24 * 60 * 60 * 1000);
    const signature = await computarFirmaLicencia(dId, mail, exp, salt);

    const payload = { deviceId: dId, email: mail, exp, signature };
    const jsonStr = JSON.stringify(payload);
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(jsonStr, 'utf8').toString('base64');
    }
    return btoa(unescape(encodeURIComponent(jsonStr)));
  }

  /**
   * Valida un token de activación Base64 de forma 100% offline.
   * @param {string} tokenBase64
   * @param {string|null} [currentDeviceId]
   * @param {string} [salt]
   * @param {number} [now]
   * @returns {Promise<{ valido: boolean, error?: string, payload?: object }>}
   */
  async function validarTokenLicencia(tokenBase64, currentDeviceId = null, salt = LICENSE_SALT, now = Date.now()) {
    if (!tokenBase64 || typeof tokenBase64 !== 'string') {
      return { valido: false, error: 'Token de activación no proporcionado o formato inválido.' };
    }

    let cleanToken = tokenBase64.trim();
    if ((cleanToken.startsWith('"') && cleanToken.endsWith('"')) ||
        (cleanToken.startsWith("'") && cleanToken.endsWith("'"))) {
      cleanToken = cleanToken.slice(1, -1).trim();
    }
    cleanToken = cleanToken.replace(/\s+/g, '');

    if (!cleanToken) {
      return { valido: false, error: 'El token de activación está vacío.' };
    }

    let jsonStr = '';
    try {
      if (typeof Buffer !== 'undefined') {
        jsonStr = Buffer.from(cleanToken, 'base64').toString('utf8');
      } else {
        jsonStr = decodeURIComponent(escape(atob(cleanToken)));
      }
    } catch (err) {
      return { valido: false, error: 'El formato del token no es una cadena Base64 válida.' };
    }

    let payload;
    try {
      payload = JSON.parse(jsonStr);
    } catch (err) {
      return { valido: false, error: 'El contenido del token no es un JSON estructurado.' };
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { valido: false, error: 'Payload de licencia nulo o incorrecto.' };
    }

    const { deviceId, email, exp, signature } = payload;

    if (!deviceId || !email || exp === undefined || exp === null || !signature) {
      return { valido: false, error: 'El token carece de los campos obligatorios (deviceId, email, exp, signature).' };
    }

    const dId = String(deviceId).trim().toLowerCase();
    const mail = String(email).trim().toLowerCase();
    const curDevId = currentDeviceId ? String(currentDeviceId).trim().toLowerCase() : '';

    if (curDevId && dId !== curDevId) {
      return {
        valido: false,
        error: `Token emitido para otro dispositivo (${deviceId}). Tu Device ID actual es: ${currentDeviceId}.`
      };
    }

    const expNum = typeof exp === 'string' ? parseInt(exp, 10) : exp;
    if (!Number.isFinite(expNum)) {
      return { valido: false, error: 'La fecha de expiración del token no es válida.' };
    }

    const isPerpetual = expNum === -1 || expNum >= (now + 2500 * 24 * 60 * 60 * 1000);
    if (!isPerpetual && expNum <= now) {
      const expDate = new Date(expNum).toLocaleDateString('es-VE');
      return { valido: false, error: `Esta licencia expiró el ${expDate}.` };
    }

    const expVal = exp.toString().trim();
    const rawDevId = String(deviceId).trim();
    const rawEmail = String(email).trim();

    const candidateSignatures = [
      await computarHashSHA256(`${dId}|${mail}|${expVal}|${salt}`),
      await computarHashSHA256(`${rawDevId}|${rawEmail}|${expVal}|${salt}`),
      await computarHashSHA256(`${dId}:${mail}:${expVal}:${salt}`),
      await computarHashSHA256(`${rawDevId}:${rawEmail}:${expVal}:${salt}`)
    ];

    const sigClean = String(signature).trim().toLowerCase();
    const isSignatureValid = candidateSignatures.some(cand => cand.toLowerCase() === sigClean);

    if (!isSignatureValid) {
      return { valido: false, error: 'Firma criptográfica inválida. El token ha sido alterado o es apócrifo.' };
    }

    return {
      valido: true,
      payload: {
        deviceId: dId,
        email: mail,
        exp: expNum,
        isPerpetual,
        expirationDate: isPerpetual ? 'Perpetua' : new Date(expNum).toISOString()
      }
    };
  }

  /**
   * Evalúa el estado actual de licenciamiento y prueba del dispositivo.
   * @param {object} [params]
   * @returns {object}
   */
  function obtenerEstadoLicencia(params = {}) {
    const now = params.now !== undefined ? params.now : Date.now();
    const { trialStartDate, licensePayload } = params;

    if (licensePayload && typeof licensePayload === 'object') {
      const isPerpetual = Boolean(licensePayload.isPerpetual || licensePayload.exp === -1);
      const isStillValid = isPerpetual || (Number.isFinite(licensePayload.exp) && licensePayload.exp > now);

      if (isStillValid) {
        let diasRestantes = -1;
        if (!isPerpetual) {
          diasRestantes = Math.ceil((licensePayload.exp - now) / (24 * 60 * 60 * 1000));
        }
        return {
          activo: true,
          esTrial: false,
          licenciado: true,
          expirado: false,
          isPerpetual,
          diasRestantes,
          label: isPerpetual ? 'Licencia Vitalicia Activa' : `Licencia Activa (${diasRestantes}d)`,
          badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
        };
      }
    }

    const start = Number.isFinite(trialStartDate) ? trialStartDate : now;
    const elapsed = now - start;
    const remainingMs = TRIAL_DURATION_MS - elapsed;
    const diasRestantes = Math.max(0, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
    const trialExpirado = remainingMs <= 0;

    if (!trialExpirado) {
      return {
        activo: true,
        esTrial: true,
        licenciado: false,
        expirado: false,
        isPerpetual: false,
        diasRestantes,
        label: `Trial: ${diasRestantes}d restantes`,
        badgeClass: diasRestantes <= 2
          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
          : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300'
      };
    }

    return {
      activo: false,
      esTrial: true,
      licenciado: false,
      expirado: true,
      isPerpetual: false,
      diasRestantes: 0,
      label: 'Período de Prueba Expirado',
      badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
    };
  }

  /**
   * Genera el HTML responsivo para el indicador de licencia en el header.
   * Visible en móviles desde 375 px y escritorio.
   * @param {object} status
   * @returns {string}
   */
  function generarHtmlBadgeLicencia(status) {
    if (!status) return '';

    if (status.licenciado) {
      const desktopLabel = status.isPerpetual ? 'Licencia Vitalicia' : `Licencia Activa (${status.diasRestantes}d)`;
      return `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shadow-sm flex-shrink-0">
          <span aria-hidden="true">🛡️</span>
          <span class="hidden sm:inline">${desktopLabel}</span>
          <span class="sm:hidden">Licencia Activa</span>
        </span>
      `.trim();
    }

    if (status.expirado) {
      return `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200 dark:border-rose-800 shadow-sm animate-pulse flex-shrink-0">
          <span aria-hidden="true">⚠️</span>
          <span class="hidden sm:inline">Trial Vencido</span>
          <span class="sm:hidden">Expirado</span>
        </span>
      `.trim();
    }

    const dias = status.diasRestantes !== undefined ? status.diasRestantes : TRIAL_DAYS;
    const colorClass = dias <= 2
      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border-amber-200 dark:border-amber-800'
      : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';

    return `
      <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${colorClass} border shadow-sm flex-shrink-0">
        <span aria-hidden="true">⏳</span>
        <span class="hidden sm:inline">Trial: ${dias}d restantes</span>
        <span class="sm:hidden">Trial: ${dias}d</span>
      </span>
    `.trim();
  }

  return Object.freeze({
    STORAGE_KEYS,
    TRIAL_DAYS,
    TRIAL_DURATION_MS,
    LICENSE_SALT,
    CONTACT_PHONE,
    APP_DISPLAY_NAME,
    generarDeviceId,
    inicializarDispositivoYTrial,
    leerLicenciaPersistida,
    guardarLicenciaPersistida,
    limpiarLicenciaPersistida,
    generarCadenaSolicitud,
    generarEnlaceWhatsApp,
    computarHashSHA256,
    computarFirmaLicencia,
    generarTokenLicencia,
    validarTokenLicencia,
    obtenerEstadoLicencia,
    generarHtmlBadgeLicencia
  });
}));
