# Tareas — Spec 001 (Acceso Obligatorio, Protección Anti-Inspección y Licenciamiento Offline)

Basado en: `specs/001-acceso-y-licenciamiento/plan.md`.
Regla SDD Fase 5: Ejecutar **UNA sola tarea por turno** bajo ciclo TDD estricto (`Red` → `Green` → suite completa en verde → marcar `[x]` → detenerse y reportar).

---

- [x] **T1. Limpiar restos de CV Web, proteger Git remoto (`cv-web.git`) y crear infraestructura base (`package.json`, `version.json`, `scripts/compile.js`).** `RF-19`, `RNF-1`
  - Acciones: Eliminar archivos residuales de `CV Web` (`assets/js/data.js`, `i18n.js`, `search.js`, `main.js`, `tests/i18n.test.js`, `tests/search.test.js`), desconectar el remoto `origin` apuntando a `cv-web.git` (o dejar sin remoto hasta confirmación de URL nueva), crear `package.json`, `version.json` y `scripts/compile.js` adaptado para **Reservas-Calendario**.
  - Hecho cuando: No existen archivos JS/tests heredados de `CV Web`, `git remote -v` no apunta a `cv-web.git`, y `package.json` + `scripts/compile.js` tienen sintaxis válida (`node --check scripts/compile.js`).

- [x] **T2. Implementar módulo puro de seguridad y acceso criptográfico (`assets/js/security.js`) mediante TDD.** `RF-2`, `RF-4`, `RF-5`, `RF-6`, `RF-7`, `RF-8`, `RF-9`
  - Acciones: Escribir primero `tests/security.test.js` (confirmar fallo en fase Red), implementar `assets/js/security.js` con `sha256` UTF-8 puro, `validarClaveAcceso` (solo por hash SHA-256, sin texto plano), manejo defensivo de sesión (`reservas_admin_auth`), helpers anti-tamper e `instalarProteccionesAntiTamper`.
  - Hecho cuando: `node --test tests/security.test.js` pasa al 100% en verde y el código fuente no contiene ninguna clave maestra en texto plano.

- [x] **T3. Implementar módulo puro de licenciamiento offline (`assets/js/license.js`) mediante TDD.** `RF-10`, `RF-11`, `RF-12`, `RF-13`, `RF-14`, `RF-15`, `RF-16`, `RF-17`, `RF-18`, `RNF-2`
  - Acciones: Escribir primero `tests/license.test.js` (confirmar fallo en fase Red), implementar `assets/js/license.js` clonando el protocolo de Spec 053 (7 días trial, `dev_<uuid>`, `REQ|<deviceId>|<correo>`, enlace WhatsApp `+56933395447` para **Reservas-Calendario**, validación offline de token Base64 con firma SHA-256 usando SHA-256 puro compatible con `file://`, y funciones deterministas con parámetro `now`).
  - Hecho cuando: `node --test tests/license.test.js` y `node --test tests/*.test.js` pasan al 100% en verde validando trial activo/expirado, licencia temporal/vitalicia y todos los casos de rechazo.

- [x] **T4. Construir la interfaz semántica base (`index.html`) y estilos (`assets/css/custom.css`) para Acceso, Licenciamiento y Cascarón de Reservas-Calendario.** `RF-1`, `RF-3`, `RF-4`, `RF-6`, `RF-12`, `RF-13`, `RF-14`, `RF-16`, `RF-17`, `RF-19`, `RNF-3`, `RNF-4`
  - Acciones: Escribir primero los tests estructurales/DOM iniciales en `tests/app-integration.test.js` (fase Red), reemplazar `index.html` y `assets/css/custom.css` con la pantalla `#authGate`, modal/overlay `#licenseModal`, cascarón `#appShell` (header con badge visible en 375 px, toggle Claro/Oscuro, cerrar sesión, `<main>` listo para futuras funcionalidades y `<footer>` con `#footerCredits`) y contenedor de toasts.
  - Hecho cuando: `node --test tests/*.test.js` valida toda la estructura semántica, IDs requeridos, cero rastros de `CV Web` y ausencia de errores sintácticos.

- [x] **T5. Implementar orquestador de aplicación (`assets/js/app.js`) integrando Anti-Tamper, Gate de Acceso, Gate de Licenciamiento y Tema Claro/Oscuro.** `RF-1`–`RF-19`, `RNF-1`, `RNF-5`
  - Acciones: Ampliar `tests/app-integration.test.js` con pruebas del flujo completo de arranque, login, revalidación de licencia corrupta/expirada, activación y cierre de sesión (fase Red), e implementar `assets/js/app.js` conectando `SecurityManager`, `LicenseManager` y el DOM con tolerancia defensiva ante `storage` bloqueado o corrupto.
  - Hecho cuando: `node --test tests/*.test.js` pasa al 100% en verde cubriendo todos los flujos de interacción y casos límite.

- [x] **T6. Compilar versión fija, validar integralmente RF por RF (Fase 6), actualizar `AGENTS.md`/`memory.md` y dejar listo commit en Git local.** `RF-19`, DoD
  - Acciones: Ejecutar `npm run build` (`scripts/compile.js` generando versión `2026 12 001` en `version.json` e `index.html`), correr suite completa `npm test`, auditar `RF-1` a `RF-19`, actualizar `spec.md` a `Estado: implementada`, sincronizar `AGENTS.md` y `memory.md` (Secciones 1, 2 y 3) y crear commit limpio en rama `main` local (listo para agregar la URL remota de GitHub cuando la indiques).
  - Hecho cuando: `npm test` pasa al 100%, `version.json` e `index.html` muestran `2026 12 001`, `AGENTS.md` y `memory.md` reflejan fielmente el proyecto y `git status` está limpio en rama `main` sin apuntar a `cv-web.git`.
