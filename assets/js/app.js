/**
 * app.js — Orquestador Principal de Reservas-Calendario (Spec 001 + Spec 002 + Spec 003)
 * Acceso directo gobernado por Licenciamiento Offline + Políticas Anti-Tamper + Tema Claro/Oscuro.
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], function () { return factory(root); });
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.AppController = factory(root);
  }
}(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  const THEME_STORAGE_KEY = 'reservas_theme';
  const APP_CONFIG = {
    appName: 'Reservas-Calendario',
    country: 'Venezuela',
    currency: 'USD',
    themeStorageKey: THEME_STORAGE_KEY
  };

  function getSecurity() {
    if (root && root.SecurityManager) return root.SecurityManager;
    if (typeof module === 'object' && module.exports && typeof require === 'function') {
      return require('./security.js');
    }
    throw new Error('SecurityManager no disponible.');
  }

  function getLicense() {
    if (root && root.LicenseManager) return root.LicenseManager;
    if (typeof module === 'object' && module.exports && typeof require === 'function') {
      return require('./license.js');
    }
    throw new Error('LicenseManager no disponible.');
  }

  function resolveStorage(custom, globalName) {
    if (custom) return custom;
    try {
      return root && root[globalName] ? root[globalName] : null;
    } catch (e) {
      return null;
    }
  }

  /**
   * Evalúa el estado de licenciamiento directamente al iniciar (sin contraseña inicial).
   * Revalida criptográficamente cualquier token persistido y purga payloads corruptos/expirados.
   * @param {object} [opts]
   * @returns {Promise<object>}
   */
  async function evaluarEstadoAplicacion(opts = {}) {
    const License = opts.license || getLicense();
    const localSt = resolveStorage(opts.localStorage, 'localStorage');
    const now = opts.now !== undefined ? opts.now : Date.now();

    const { deviceId, trialStartDate } = License.inicializarDispositivoYTrial(localSt, now);

    let validPayload = null;
    const persisted = License.leerLicenciaPersistida(localSt);
    if (persisted.token) {
      const check = await License.validarTokenLicencia(persisted.token, deviceId, License.LICENSE_SALT, now);
      if (check.valido) {
        validPayload = check.payload;
      } else {
        License.limpiarLicenciaPersistida(localSt);
      }
    } else if (persisted.payload) {
      License.limpiarLicenciaPersistida(localSt);
    }

    const licencia = License.obtenerEstadoLicencia({
      deviceId,
      trialStartDate,
      licensePayload: validPayload,
      now
    });

    const vista = licencia.activo ? 'app' : 'license_blocked';

    return {
      vista,
      deviceId,
      trialStartDate,
      licensePayload: validPayload,
      licencia
    };
  }

  /**
   * Valida y persiste un token Base64 de activación offline.
   * @param {string} tokenBase64
   * @param {object} [opts]
   * @returns {Promise<{ ok: boolean, error?: string, estado?: object }>}
   */
  async function procesarActivacionLicencia(tokenBase64, opts = {}) {
    const License = opts.license || getLicense();
    const localSt = resolveStorage(opts.localStorage, 'localStorage');
    const now = opts.now !== undefined ? opts.now : Date.now();

    const { deviceId } = License.inicializarDispositivoYTrial(localSt, now);
    const check = await License.validarTokenLicencia(tokenBase64, deviceId, License.LICENSE_SALT, now);
    if (!check.valido) {
      return { ok: false, error: check.error };
    }

    License.guardarLicenciaPersistida(localSt, tokenBase64, check.payload);
    const estado = await evaluarEstadoAplicacion(opts);
    return { ok: true, estado };
  }

  /**
   * Calcula la siguiente preferencia de tema (toggle de 2 estados respetando preferencia OS).
   * @param {string|null} storedTheme
   * @param {boolean} systemPrefersDark
   * @returns {{ rendered: 'dark'|'light', stored: 'dark'|'light'|null, metaContent: string }}
   */
  function calcularSiguienteTema(storedTheme, systemPrefersDark) {
    const systemTheme = systemPrefersDark ? 'dark' : 'light';
    const currentRendered = (storedTheme === 'dark' || storedTheme === 'light') ? storedTheme : systemTheme;
    const target = currentRendered === 'dark' ? 'light' : 'dark';

    if (target === systemTheme) {
      return { rendered: target, stored: null, metaContent: 'light dark' };
    }
    return { rendered: target, stored: target, metaContent: target };
  }

  function initBrowserApp() {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const Security = getSecurity();
    const License = getLicense();

    const els = {
      appShell: document.getElementById('appShell'),
      licenseStatusBadge: document.getElementById('licenseStatusBadge'),
      openLicensePanelBtn: document.getElementById('openLicensePanelBtn'),
      themeToggleBtn: document.getElementById('themeToggleBtn'),
      licenseModal: document.getElementById('licenseModal'),
      licenseModalSubtitle: document.getElementById('licenseModalSubtitle'),
      closeLicenseModalBtn: document.getElementById('closeLicenseModalBtn'),
      licenseModalStatusBadge: document.getElementById('licenseModalStatusBadge'),
      licenseDeviceIdDisplay: document.getElementById('licenseDeviceIdDisplay'),
      licenseEmailInput: document.getElementById('licenseEmailInput'),
      licenseReqOutput: document.getElementById('licenseReqOutput'),
      copyReqBtn: document.getElementById('copyReqBtn'),
      whatsappLicenseBtn: document.getElementById('whatsappLicenseBtn'),
      licenseActivateForm: document.getElementById('licenseActivateForm'),
      licenseTokenInput: document.getElementById('licenseTokenInput'),
      licenseFeedback: document.getElementById('licenseFeedback'),
      toastContainer: document.getElementById('toastContainer')
    };

    let currentState = null;
    let isBlockingLicense = false;

    function showToast(message) {
      if (!els.toastContainer || !message) return;
      const item = document.createElement('div');
      item.className = 'toast-item';
      item.textContent = message;
      els.toastContainer.appendChild(item);
      setTimeout(() => {
        if (item.parentNode) item.parentNode.removeChild(item);
      }, 3200);
    }

    // 1. Políticas activas Anti-Tamper y congelamiento de configuración base
    Security.instalarProteccionesAntiTamper({
      doc: document,
      consoleObj: console,
      configToFreeze: APP_CONFIG,
      onBlocked: showToast
    });

    // 2. Tema Claro/Oscuro sincronizado con <meta name="color-scheme"> y clase .dark
    function applyThemeFromStorage() {
      let stored = null;
      try {
        stored = localStorage.getItem(THEME_STORAGE_KEY);
      } catch (e) {}

      const prefersDark = Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
      const rendered = (stored === 'dark' || stored === 'light') ? stored : (prefersDark ? 'dark' : 'light');
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) {
        meta.content = (stored === 'dark' || stored === 'light') ? stored : 'light dark';
      }
      document.documentElement.classList.toggle('dark', rendered === 'dark');
    }

    function toggleTheme() {
      let stored = null;
      try {
        stored = localStorage.getItem(THEME_STORAGE_KEY);
      } catch (e) {}

      const prefersDark = Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
      const next = calcularSiguienteTema(stored, prefersDark);

      try {
        if (next.stored) {
          localStorage.setItem(THEME_STORAGE_KEY, next.stored);
        } else {
          localStorage.removeItem(THEME_STORAGE_KEY);
        }
      } catch (e) {}

      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) meta.content = next.metaContent;
      document.documentElement.classList.toggle('dark', next.rendered === 'dark');
    }

    applyThemeFromStorage();
    window.addEventListener('storage', (e) => {
      if (e.key === THEME_STORAGE_KEY) applyThemeFromStorage();
    });

    // 3. Diálogo nativo de licenciamiento
    function setLicenseFeedback(message, isSuccess) {
      if (!els.licenseFeedback) return;
      if (!message) {
        els.licenseFeedback.classList.add('hidden');
        els.licenseFeedback.textContent = '';
        return;
      }
      els.licenseFeedback.textContent = message;
      els.licenseFeedback.classList.remove(
        'hidden',
        'text-emerald-700', 'dark:text-emerald-300', 'bg-emerald-50', 'dark:bg-emerald-950/50', 'border-emerald-200', 'dark:border-emerald-800',
        'text-rose-700', 'dark:text-rose-300', 'bg-rose-50', 'dark:bg-rose-950/50', 'border-rose-200', 'dark:border-rose-800'
      );
      if (isSuccess) {
        els.licenseFeedback.classList.add(
          'text-emerald-700', 'dark:text-emerald-300', 'bg-emerald-50', 'dark:bg-emerald-950/50', 'border-emerald-200', 'dark:border-emerald-800'
        );
      } else {
        els.licenseFeedback.classList.add(
          'text-rose-700', 'dark:text-rose-300', 'bg-rose-50', 'dark:bg-rose-950/50', 'border-rose-200', 'dark:border-rose-800'
        );
      }
    }

    function updateReqAndWhatsApp(deviceId) {
      const email = els.licenseEmailInput ? els.licenseEmailInput.value.trim() : '';
      const reqStr = License.generarCadenaSolicitud(deviceId, email);
      if (els.licenseReqOutput) els.licenseReqOutput.value = reqStr;
      if (els.whatsappLicenseBtn) els.whatsappLicenseBtn.href = License.generarEnlaceWhatsApp(reqStr);
      try {
        if (email) localStorage.setItem(License.STORAGE_KEYS.USER_EMAIL, email);
      } catch (e) {}
    }

    function populateLicenseModal(state) {
      if (!state) return;
      if (els.licenseDeviceIdDisplay) els.licenseDeviceIdDisplay.textContent = state.deviceId;
      if (els.licenseModalStatusBadge) {
        els.licenseModalStatusBadge.textContent = state.licencia.label;
        els.licenseModalStatusBadge.className = `text-xs font-bold px-2.5 py-1 rounded-full ${state.licencia.badgeClass}`;
      }

      if (els.licenseEmailInput && !els.licenseEmailInput.value.trim()) {
        let savedEmail = '';
        try {
          savedEmail = localStorage.getItem(License.STORAGE_KEYS.USER_EMAIL) || '';
        } catch (e) {}
        if (!savedEmail && state.licensePayload && state.licensePayload.email) {
          savedEmail = state.licensePayload.email;
        }
        els.licenseEmailInput.value = savedEmail;
      }

      updateReqAndWhatsApp(state.deviceId);
    }

    function openLicenseDialog(blocking) {
      if (!els.licenseModal) return;
      isBlockingLicense = Boolean(blocking);
      populateLicenseModal(currentState);
      setLicenseFeedback('', true);

      if (isBlockingLicense) {
        els.licenseModal.setAttribute('closedby', 'none');
        if (els.closeLicenseModalBtn) els.closeLicenseModalBtn.classList.add('hidden');
        if (els.licenseModalSubtitle) {
          els.licenseModalSubtitle.textContent = 'Tu período de prueba o licencia ha expirado. Activa un token válido para continuar.';
        }
      } else {
        els.licenseModal.setAttribute('closedby', 'any');
        if (els.closeLicenseModalBtn) els.closeLicenseModalBtn.classList.remove('hidden');
        if (els.licenseModalSubtitle) {
          els.licenseModalSubtitle.textContent = 'Activación offline vinculada a este dispositivo.';
        }
      }

      if (!els.licenseModal.open) {
        if (typeof els.licenseModal.showModal === 'function') {
          els.licenseModal.showModal();
        } else {
          els.licenseModal.setAttribute('open', 'open');
        }
      }
    }

    function closeLicenseDialog(force = false) {
      if (!els.licenseModal || !els.licenseModal.open) return;
      if (isBlockingLicense && !force) return;
      if (typeof els.licenseModal.close === 'function') {
        els.licenseModal.close();
      } else {
        els.licenseModal.removeAttribute('open');
      }
    }

    if (els.licenseModal) {
      els.licenseModal.addEventListener('cancel', (e) => {
        if (isBlockingLicense) {
          e.preventDefault();
          showToast('⚠️ Debes activar una licencia válida para continuar.');
        }
      });

      els.licenseModal.addEventListener('close', () => {
        els.licenseModal.returnValue = '';
        if (isBlockingLicense) {
          setTimeout(() => openLicenseDialog(true), 0);
        }
      });

      if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
        let pressedOutside = false;
        const isOutside = (e) => {
          const r = els.licenseModal.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        els.licenseModal.addEventListener('pointerdown', (e) => {
          pressedOutside = !isBlockingLicense && isOutside(e);
        });
        els.licenseModal.addEventListener('pointerup', (e) => {
          if (pressedOutside && !isBlockingLicense && isOutside(e)) {
            closeLicenseDialog(false);
          }
          pressedOutside = false;
        });
      }
    }

    function renderState(state) {
      currentState = state;

      if (els.licenseStatusBadge && state.licencia) {
        els.licenseStatusBadge.innerHTML = License.generarHtmlBadgeLicencia(state.licencia);
      }

      if (state.vista === 'license_blocked') {
        if (els.appShell) {
          els.appShell.classList.add('hidden');
          els.appShell.classList.remove('flex');
        }
        openLicenseDialog(true);
        return;
      }

      isBlockingLicense = false;
      if (els.appShell) {
        els.appShell.classList.remove('hidden');
        els.appShell.classList.add('flex');
      }
      if (root && root.BookingUI && typeof root.BookingUI.mount === 'function') {
        root.BookingUI.mount({ notify: showToast });
      }
    }

    async function refreshAppState() {
      const state = await evaluarEstadoAplicacion();
      renderState(state);
    }

    if (els.themeToggleBtn) els.themeToggleBtn.addEventListener('click', toggleTheme);

    if (els.licenseStatusBadge) {
      els.licenseStatusBadge.addEventListener('click', () => {
        openLicenseDialog(Boolean(currentState && !currentState.licencia.activo));
      });
    }
    if (els.openLicensePanelBtn) {
      els.openLicensePanelBtn.addEventListener('click', () => {
        openLicenseDialog(Boolean(currentState && !currentState.licencia.activo));
      });
    }
    if (els.closeLicenseModalBtn) {
      els.closeLicenseModalBtn.addEventListener('click', () => closeLicenseDialog(false));
    }

    if (els.licenseEmailInput) {
      els.licenseEmailInput.addEventListener('input', () => {
        if (currentState) updateReqAndWhatsApp(currentState.deviceId);
      });
    }

    if (els.copyReqBtn && els.licenseReqOutput) {
      els.copyReqBtn.addEventListener('click', async () => {
        const text = els.licenseReqOutput.value;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
          } else {
            els.licenseReqOutput.select();
            document.execCommand('copy');
          }
          showToast('📋 Código REQ copiado al portapapeles.');
        } catch (err) {
          els.licenseReqOutput.select();
          showToast('Selecciona y copia el código REQ manualmente.');
        }
      });
    }

    if (els.licenseActivateForm) {
      els.licenseActivateForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const rawToken = els.licenseTokenInput ? els.licenseTokenInput.value : '';
        const res = await procesarActivacionLicencia(rawToken);

        if (!res.ok) {
          setLicenseFeedback(res.error, false);
          return;
        }

        if (els.licenseTokenInput) els.licenseTokenInput.value = '';
        setLicenseFeedback('✅ ¡Licencia validada y activada correctamente!', true);
        renderState(res.estado);
        setTimeout(() => closeLicenseDialog(true), 700);
        showToast('🛡️ ¡Licencia activada exitosamente!');
      });
    }

    refreshAppState();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initBrowserApp);
    } else {
      initBrowserApp();
    }
  }

  return Object.freeze({
    THEME_STORAGE_KEY,
    APP_CONFIG,
    evaluarEstadoAplicacion,
    procesarActivacionLicencia,
    calcularSiguienteTema,
    initBrowserApp
  });
}));
