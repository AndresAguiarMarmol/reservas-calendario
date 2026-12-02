# memory.md — Memoria del proyecto: Reservas-Calendario

Registro de todo lo que debe preservarse entre sesiones de trabajo: estructura de datos, claves de persistencia, decisiones técnicas tomadas e historial de cambios.
**Los agentes deben leer este archivo antes de empezar y actualizarlo al terminar cada tarea** (ver `AGENTS.md`).

---

## 1. Estructura de datos y persistencia

### A. Persistencia en `sessionStorage`
- **Clave:** `reservas_admin_auth` (Spec 001)
  - **Valores posibles:** `"true"` | ausente.
  - **Comportamiento:** Almacena el estado autenticado de la ventana actual tras superar la verificación SHA-256 en `#authGate`. Se limpia de inmediato al pulsar "Cerrar sesión" (`#logoutBtn` / `#licenseLogoutBtn`). Tolerante a errores de almacenamiento bloqueado.

### B. Persistencia en `localStorage`
- **Clave:** `reservas_device_id` (Spec 001)
  - Identificador único persistente de hardware/navegador (`dev_<16_chars>`) vinculado a las licencias emitidas para este dispositivo.
- **Clave:** `reservas_trial_start_date` (Spec 001)
  - Timestamp numérico en milisegundos del primer arranque registrado, usado para el cómputo del período de prueba gratuita de 7 días.
- **Clave:** `reservas_license_token` (Spec 001)
  - Token Base64 firmado con SHA-256 emitido por **Halterofilia Pro - Administrador de Licencias**. Se revalida criptográficamente en cada arranque.
- **Clave:** `reservas_license_payload` (Spec 001)
  - Metadatos validados de la licencia activa (`deviceId`, `email`, `exp`, `isPerpetual`, `expirationDate`). Si el token está ausente, corrupto, alterado o vencido, ambas claves se purgan automáticamente.
- **Clave:** `reservas_license_email` (Spec 001)
  - Correo de contacto ingresado por el usuario para construir la cadena canónica `REQ|<deviceId>|<correo>`.
- **Clave:** `reservas_theme` (Spec 001)
  - **Valores posibles:** `"dark"` | `"light"` | ausente (sigue preferencia del sistema con `<meta name="color-scheme" content="light dark">`).

---

## 2. Decisiones vigentes

- **Acceso Criptográfico Obligatorio sin Texto Plano (Spec 001 — clonado de Landing Page NovaPrint):**
  - Al abrir la aplicación sin sesión activa se muestra únicamente `#authGate` y se oculta `#appShell`.
  - La verificación se realiza exclusivamente contra `ADMIN_PASSWORD_HASH` (`a5d7259c9925fa9e57156cdcd5e2acad336a788ca5744f1d30c3d9333b330378`) usando el motor **SHA-256 UTF-8 en JavaScript puro** de `assets/js/security.js`, sin guardar la contraseña en texto plano en el código fuente.
- **Políticas Activas Anti-Tamper (Spec 001 — clonado de Landing Page NovaPrint):**
  - Bloqueo de menú contextual (`contextmenu`) fuera de elementos editables (`INPUT`, `TEXTAREA`, `contentEditable`).
  - Bloqueo de atajos `F12`, `Ctrl/Cmd+Shift+I/J/C`, `Ctrl/Cmd+U` y `Ctrl/Cmd+S` con notificación toast.
  - Advertencia disuasiva de seguridad en consola y congelamiento de `APP_CONFIG` con `Object.freeze()`.
- **Licenciamiento Offline Compatible con Administrador de Licencias (Spec 001 — clonado de Contabilidad Personal Spec 053):**
  - Período de prueba gratuita de **7 días** (`TRIAL_DAYS = 7`).
  - Formato canónico de solicitud `REQ|<deviceId>|<correo>` y enlace WhatsApp directo a `+56933395447` con mensaje personalizado para **Reservas-Calendario**.
  - Validación 100% offline de tokens Base64 firmados con sal `Halterofilia-SuperSecret-Salt-2026` (delimitadores `|` y `:`), usando el motor SHA-256 JS puro para garantizar funcionamiento real incluso bajo protocolo `file://`.
  - Bloqueo estricto mediante `<dialog id="licenseModal">` (`closedby="none"` + intercepción de `cancel`/`Esc`) cuando expira el trial o la licencia temporal.
- **Compilación de Versión Fija y Créditos en Footer:**
  - Formato oficial: `"Análisis/Diseño de Andres Aguiar V", YYYY MM NNN, "Santiago de Chile Contacto +56933395447 - Whatsapp +56933395447"` gestionado por `scripts/compile.js` y `version.json` (versión actual: `2026 12 001`).
- **Repositorio Git Local Limpio:**
  - Se eliminó el `.git` heredado de `cv-web.git` y se inicializó un repositorio independiente en rama `main`, listo para vincular el remoto propio de **Reservas-Calendario** en GitHub cuando el usuario lo indique.

---

## 3. Historial de cambios

### 2026-12-02 — Implementación completa de Spec 001: Acceso Obligatorio, Protección Anti-Tamper y Licenciamiento Offline (Compilación 2026 12 001)
- **Limpieza e infraestructura base (T1):** Se eliminaron los archivos heredados de `CV Web`, se desconectó `cv-web.git` reinicializando Git limpio en rama `main` y se crearon `.gitignore`, `package.json`, `version.json` y `scripts/compile.js`.
- **Seguridad y acceso criptográfico (T2):** Se implementó `assets/js/security.js` (SHA-256 UTF-8 puro compatible con `file://`, validación solo por hash, sesión `reservas_admin_auth` y políticas anti-tamper) con 8 pruebas TDD en `tests/security.test.js`.
- **Licenciamiento offline (T3):** Se implementó `assets/js/license.js` clonando Spec 053 de `Contabilidad Personal` (trial de 7 días, `Device ID`, código `REQ`, enlace WhatsApp para **Reservas-Calendario**, validación de tokens Base64 temporales/vitalicios compatibles con Administrador de Licencias) con 6 pruebas TDD en `tests/license.test.js`.
- **Interfaz base y orquestador (T4 y T5):** Se construyeron `index.html`, `assets/css/custom.css` y `assets/js/app.js` con puerta de acceso obligatoria, `<dialog>` nativo de licenciamiento con bloqueo al expirar, badge responsivo desde 375 px, tema Claro/Oscuro y 6 pruebas de integración en `tests/app-integration.test.js`.
- **Validación integral y compilación (T6):** Se ejecutó `npm run build` generando la compilación fija `2026 12 001`, se verificó la suite completa (`20/20` pruebas en verde), se validaron `RF-1` a `RF-19` y se actualizó `spec.md` a estado `implementada`.
