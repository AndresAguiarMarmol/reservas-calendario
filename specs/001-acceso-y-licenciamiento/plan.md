# Plan Técnico — Spec 001 (Acceso Obligatorio, Protección Anti-Inspección y Licenciamiento Offline)

Basado en: `specs/001-acceso-y-licenciamiento/spec.md` (Estado: `aprobada`) y `docs/constitution.md`.

---

## 1. Archivos Involucrados y Responsabilidades

### Archivos a eliminar (limpieza de plantilla heredada de CV Web)
- `assets/js/data.js`, `assets/js/i18n.js`, `assets/js/search.js`, `assets/js/main.js`
- `tests/i18n.test.js`, `tests/search.test.js`

### Archivos a crear o reemplazar
- **`assets/js/security.js`** (`RF-2`, `RF-4`, `RF-5`, `RF-6`, `RF-7`, `RF-8`, `RF-9`):
  - Módulo UMD (compatible con navegador `<script>` y `require()` en Node.js).
  - Expone `sha256(str)` en JS puro con soporte UTF-8 completo (funciona en `file://` y `http(s)://` sin depender de `crypto.subtle`).
  - Almacena únicamente `ADMIN_PASSWORD_HASH` (clonado de NovaPrint: `a5d7259c9925fa9e57156cdcd5e2acad336a788ca5744f1d30c3d9333b330378`), **sin** clave en texto plano.
  - Valida credenciales (`validarClaveAcceso`), gestiona sesión (`estaAutenticado`, `guardarSesion`, `cerrarSesion`) con manejo defensivo de `sessionStorage` (`reservas_admin_auth`), detecta atajos bloqueados (`esAtajoInspeccionBloqueado`, `esElementoEditable`) e instala protecciones anti-tamper (`instalarProteccionesAntiTamper`).
- **`assets/js/license.js`** (`RF-10`–`RF-18`):
  - Módulo UMD clonado y adaptado de `Contabilidad Personal` (Spec 053), 100% compatible con **Halterofilia Pro - Administrador de Licencias**.
  - Utiliza `sha256` JS puro (inyectado o compartido desde `security.js`, con respaldo Node `node:crypto` y Web Crypto) para garantizar verificación real incluso en `file://` (evitando el fallback débil cuando `crypto.subtle` no existe en `file://`).
  - Claves persistentes con prefijo propio: `reservas_device_id`, `reservas_trial_start_date`, `reservas_license_token`, `reservas_license_payload`.
  - Texto de WhatsApp personalizado para **Reservas-Calendario** hacia `+56933395447`.
  - Lógica determinista que acepta `now` como parámetro inyectado para evaluar prueba de 7 días, expiración exacta (`remainingMs <= 0`), licencia temporal y licencia vitalicia (`exp === -1`).
- **`assets/js/app.js`** (`RF-1`–`RF-19`):
  - Orquestador de interfaz: inicializa protecciones anti-tamper, restaura tema (`reservas_theme`), evalúa la puerta de acceso obligatorio (`#authGate`), al autenticar evalúa el estado de licencia (`#licenseGate` / `#licenseModal`), actualiza el badge del header (`#licenseStatusBadge`) y muestra el contenedor principal (`#appShell`).
- **`index.html`** (`RF-1`, `RF-3`, `RF-4`, `RF-6`, `RF-12`–`RF-19`):
  - HTML5 semántico limpio para **Reservas-Calendario**:
    - Pantalla de acceso obligatoria (`#authGate`).
    - Overlay bloqueante / modal de licenciamiento (`#licenseModal`) con Device ID, correo, código `REQ`, botón copiar, botón WhatsApp y formulario de activación por token.
    - Cascarón principal (`#appShell`): `<header>` con marca, `#licenseStatusBadge`, toggle Claro/Oscuro (`#themeToggleBtn`) y botón Cerrar Sesión (`#logoutBtn`); `<main>` preparado para futuras funcionalidades de reservas y calendario; `<footer>` reglamentario con `#footerCredits`.
    - Contenedor de notificaciones toast (`#toastContainer`).
- **`assets/css/custom.css`** (`RNF-3`, `RNF-4`):
  - Variables CSS (`:root`), estilos de overlays, tarjetas limpias, transiciones, modo oscuro y responsividad desde 375 px.
- **`scripts/compile.js`, `version.json`, `package.json`** (`RF-19`, DoD):
  - Script de compilación fija (`YYYY MM NNN`, iniciando en `2026 12 001`) adaptado para **Reservas-Calendario** y scripts `npm test` (`node --test tests/*.test.js`) y `npm run build` / `npm run compile`.
- **`tests/security.test.js`, `tests/license.test.js`, `tests/app-integration.test.js`** (DoD):
  - Pruebas unitarias e integración estructural con `node:test` y `node:assert/strict`.
- **`AGENTS.md`, `memory.md`**:
  - Actualizados por completo para **Reservas-Calendario** (sin referencias a `CV Web`).

---

## 2. Lógica Pura y Modelos de Datos

### A. Seguridad y Acceso (`assets/js/security.js`) — Cubre `RF-2`, `RF-4`, `RF-5`, `RF-6`, `RF-7`, `RF-8`, `RF-9`
```javascript
const SESSION_KEY = 'reservas_admin_auth';
const ADMIN_PASSWORD_HASH = 'a5d7259c9925fa9e57156cdcd5e2acad336a788ca5744f1d30c3d9333b330378';

function sha256(str) { /* Implementación UTF-8 + SHA-256 pura sin dependencias */ }

function validarClaveAcceso(inputClave, expectedHash = ADMIN_PASSWORD_HASH) {
  // Limpia espacios extremos; rechaza vacío o no-string; compara sha256(limpia) === expectedHash
  // Retorna: { valido: boolean, error?: string }
}

function esElementoEditable(target) {
  // true si tagName es INPUT, TEXTAREA o isContentEditable
}

function esAtajoInspeccionBloqueado(eventLike) {
  // Detecta F12, Ctrl/Cmd+Shift+(I|J|C), Ctrl/Cmd+(U|S)
  // Retorna: { bloqueado: boolean, motivo?: string }
}

function estaAutenticado(storage) { /* try/catch sobre storage.getItem(SESSION_KEY) === 'true' */ }
function guardarSesion(storage) { /* try/catch storage.setItem(SESSION_KEY, 'true') */ }
function cerrarSesion(storage) { /* try/catch storage.removeItem(SESSION_KEY) */ }
```

### B. Licenciamiento Offline (`assets/js/license.js`) — Cubre `RF-10`–`RF-18`
```javascript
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

function generarDeviceId() { /* dev_<16 hex/alnum> */ }
function generarCadenaSolicitud(deviceId, email) { /* REQ|<deviceId>|<email> */ }
function generarEnlaceWhatsApp(cadenaSolicitudOrDeviceId, email) { /* https://wa.me/56933395447?text=... */ }
async function validarTokenLicencia(tokenBase64, currentDeviceId, salt = LICENSE_SALT, now = Date.now()) {
  // 1. Limpia comillas/espacios/saltos de línea
  // 2. Decodifica Base64 UTF-8 y parsea JSON
  // 3. Verifica campos (deviceId, email, exp, signature)
  // 4. Verifica coincidencia case-insensitive con currentDeviceId
  // 5. Verifica vigencia contra parámetro `now` (exp === -1 o > now)
  // 6. Verifica firma SHA-256 (delimitadores '|' y ':', raw y lowerCase)
  // Retorna: { valido: boolean, error?: string, payload?: object }
}
function obtenerEstadoLicencia({ deviceId, trialStartDate, licensePayload, now = Date.now() }) {
  // Prioridad: licencia válida > trial vigente > expirado
  // Retorna: { activo, esTrial, licenciado, expirado, isPerpetual, diasRestantes, label, badgeClass }
}
function inicializarDispositivoYTrial(storage, now = Date.now()) {
  // Garantiza deviceId y trialStartDate persistidos con try/catch defensivo
}
```

---

## 3. Algoritmos y Flujo de Datos

### Flujo de Arranque y Compuertas de Acceso/Licencia (`RF-1`, `RF-3`, `RF-12`, `RF-13`, `RF-18`)
```text
Inicio de App (DOMContentLoaded)
  ├─ 1. Aplicar tema persistido (`reservas_theme` o preferencia sistema)
  ├─ 2. Instalar políticas Anti-Tamper (RF-7, RF-8, RF-9) y congelar config base
  ├─ 3. Garantizar Device ID y fecha inicio trial en localStorage (RF-10, RF-11)
  ├─ 4. Verificar sesión en sessionStorage (`reservas_admin_auth`) (RF-1, RF-5)
  │     ├─ NO autenticado -> Mostrar `#authGate`, ocultar `#appShell` y `#licenseModal`
  │     └─ SÍ autenticado -> Ocultar `#authGate`, evaluar licencia (paso 5)
  └─ 5. Evaluar Licencia (leer y revalidar token persistido contra `now` y `deviceId`) (RF-12, RF-13, RF-18)
        ├─ Token guardado corrupto/expirado/ajeno -> Purgar payload inválido y reevaluar trial
        ├─ Estado `activo: true` (Licencia Activa o Trial Vigente)
        │     -> Mostrar `#appShell`, renderizar badge en header, ocultar bloqueo
        └─ Estado `activo: false` (Trial Expirado o Licencia Vencida)
              -> Bloquear `#appShell`, abrir `#licenseModal` en modo obligatorio (sin botón cerrar)
```

---

## 4. Interfaz y Componentes del DOM (`RF-1`, `RF-6`, `RF-12`–`RF-19`)
- **`#authGate`:** Contenedor de pantalla completa (`z-index: 50`), tarjeta centrada con ícono de candado, título **Reservas-Calendario**, formulario `#authLoginForm`, campo `#authPasswordInput` con botón mostrar/ocultar clave, contenedor de error `#authLoginError` (`role="alert"`) y botón de ingreso.
- **`#appShell`:** Oculto (`hidden`) hasta superar autenticación y licencia activa:
  - **`<header>`:** Logotipo e identidad **Reservas-Calendario**, badge `#licenseStatusBadge` siempre visible (incluyendo 375 px), botón `#themeToggleBtn` y botón `#logoutBtn`.
  - **`<main>`:** Panel de bienvenida inicial limpio indicando que el acceso y el licenciamiento están operativos y listos para incorporar el módulo de Calendario y Reservas.
  - **`<footer>`:** Bloque `#footerCredits` con formato exacto `"Análisis/Diseño de Andres Aguiar V", YYYY MM NNN, "Santiago de Chile Contacto +56933395447 - Whatsapp +56933395447"`.
- **`#licenseModal`:** Overlay de capa superior (`z-index: 60`) accesible (`role="dialog"`, `aria-modal="true"`):
  - Cuando el acceso está vigente (abierto desde el badge), muestra botón cerrar (`#closeLicenseModalBtn`) y permite activar anticipadamente.
  - Cuando el trial/licencia expiró, oculta el botón de cierre para garantizar bloqueo estricto (`RF-13`, `RF-18`) y ofrece botón de cerrar sesión.
  - Muestra estado actual, `Device ID`, campo correo (`#licenseEmailInput`), código `REQ` (`#licenseReqOutput`), botón copiar (`#copyReqBtn`), enlace WhatsApp (`#whatsappLicenseBtn`), campo de token (`#licenseTokenInput`), feedback (`#licenseFeedback`) y botón activar (`#activateLicenseBtn`).

---

## 5. Decisiones Técnicas y Alternativas Descartadas

1. **Decisión 1: SHA-256 síncrono en JavaScript puro con codificación UTF-8 como motor criptográfico principal en `security.js` y `license.js`.**
   - *Alternativa descartada:* Depender exclusivamente de `window.crypto.subtle.digest` o del fallback hash simple de 32 bits. En el protocolo `file://`, los navegadores deshabilitan `crypto.subtle` (contexto no seguro), lo que rompería la verificación real de firmas SHA-256 de licencias al abrir `index.html` con doble clic. Con SHA-256 JS puro, `file://`, HTTPS y Node.js producen exactamente el mismo digest hexadecimal de 64 caracteres.
2. **Decisión 2: Eliminar por completo la constante `ADMIN_PASSWORD` en texto plano.**
   - *Alternativa descartada:* Copiar literalmente las líneas de `Landing Page Novaprint` donde coexistían `ADMIN_PASSWORD_HASH` y `ADMIN_PASSWORD`. Mantener la clave en texto plano contradice `RF-2` y la Constitución; solo se conserva `ADMIN_PASSWORD_HASH`.
3. **Decisión 3: Módulos UMD separados (`security.js`, `license.js`, `app.js`) en lugar de un único `index.html` monolítico.**
   - *Alternativa descartada:* Incrustar todo el JS inline en `index.html` como en `Landing Page Novaprint`. Separar lógica pura en módulos UMD permite ejecutar pruebas unitarias directas con `node --test` sin parsers de HTML, mantiene compatibilidad total con `file://` (sin CORS de ES modules) y prepara la arquitectura modular para las futuras funcionalidades de calendario y reservas.
4. **Decisión 4: Conservar `LICENSE_SALT = "Halterofilia-SuperSecret-Salt-2026"` y el formato `REQ|<deviceId>|<email>`.**
   - *Alternativa descartada:* Crear una sal nueva distinta. Cambiar la sal rompería `RNF-2`, impidiendo que el panel **Halterofilia Pro - Administrador de Licencias** genere tokens válidos para **Reservas-Calendario**.
5. **Decisión 5: Desconectar el remoto `origin` (`cv-web.git`) antes de trabajar en Git.**
   - *Alternativa descartada:* Mantener el `.git` clonado de `CV Web`. Dejar ese remoto conlleva alto riesgo de sobrescribir el repositorio de `CV Web`; se limpiará la configuración remota para dejar el repo local seguro hasta recibir la URL oficial de `Reservas-Calendario`.

---

## 6. Estrategia de Pruebas y Cobertura de RF (`node --test`)

| Archivo de Prueba | Requisitos Cubiertos | Escenarios Clave |
| :--- | :--- | :--- |
| `tests/security.test.js` | `RF-2`, `RF-4`, `RF-5`, `RF-6`, `RF-7`, `RF-8`, `RF-9` | Digest SHA-256 coincide con `node:crypto` (ASCII y UTF-8); clave válida con/sin espacios; rechazo de clave vacía/incorrecta; ausencia de clave en texto plano en código fuente; ciclo de `sessionStorage` + resiliencia ante errores de storage; detección de `F12`, `Ctrl+Shift+I/J/C`, `Ctrl+U`, `Ctrl+S` y excepción de clic derecho en `INPUT`/`TEXTAREA`. |
| `tests/license.test.js` | `RF-10`, `RF-11`, `RF-12`, `RF-13`, `RF-14`, `RF-15`, `RF-16`, `RF-17`, `RF-18` | Generación persistente de `deviceId` y `trialStartDate`; cálculo determinista con `now` inyectado (día 1, día 6, día 7 exacto expirado); formato `REQ|...|...` y enlace WhatsApp para `Reservas-Calendario`; token válido temporal y vitalicio (`exp: -1`); limpieza de comillas/saltos de línea; case-insensitivity; rechazo de Base64 corrupto, JSON incompleto, otro `deviceId`, token expirado y firma alterada; compatibilidad de firma con `Administrador de Licencias`. |
| `tests/app-integration.test.js` | `RF-1`, `RF-3`, `RF-12`, `RF-13`, `RF-19`, `RNF-3` | Presencia de todos los IDs obligatorios en `index.html` (`authGate`, `appShell`, `licenseModal`, `licenseStatusBadge`, `logoutBtn`, `footerCredits`), scripts cargados correctamente, sin restos de `CV Web` / `PROFILE_DATA`, sintaxis JS válida de todos los módulos y versión compilada válida en footer. |
