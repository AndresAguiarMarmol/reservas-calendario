# AGENTS.md — Reservas-Calendario

Guía para agentes de IA que trabajen en este proyecto.

## Memoria del proyecto (`memory.md`) — OBLIGATORIO
`memory.md` guarda todo lo que debe preservarse entre sesiones: la estructura de datos y claves de persistencia, las decisiones de seguridad/licenciamiento/arquitectura vigentes y el historial de cambios.

1. **Al empezar cualquier tarea:** leer `memory.md` y `docs/constitution.md` completos antes de tocar código.
2. **Durante la tarea:** respetar la metodología **SDD** (`.agents/skills/sdd/SKILL.md`), mantener lógica pura desacoplada con reloj inyectable (`now`) para pruebas deterministas y preservar intactos los módulos de acceso, anti-tamper y licenciamiento offline.
3. **Al terminar cualquier tarea que cambie algo:** actualizar `memory.md`:
   - Sección 1 si cambian claves de `localStorage`/`sessionStorage` o estructuras de datos.
   - Sección 2 si se toma, cambia o elimina una decisión arquitectónica o de diseño.
   - Sección 3: añadir arriba una entrada con la fecha (`### YYYY-MM-DD — <Título>`) y un resumen breve del cambio.
4. Si `memory.md` y el código no coinciden, avisar al usuario antes de seguir.

---

## Descripción del proyecto
Aplicación web de **Reservas y Calendario** (`Reservas-Calendario`, Santiago de Chile — Análisis/Diseño de Andrés Aguiar V), construida sobre una base segura con acceso criptográfico obligatorio (SHA-256), políticas activas anti-inspección y licenciamiento offline de 7 días de prueba compatible con **Halterofilia Pro - Administrador de Licencias**.

---

## Stack y restricciones técnicas
- **HTML5 semántico:** `index.html` accesible con `<header>`, `<main>`, `<footer>` y `<dialog>` nativo para licenciamiento.
- **Tailwind CSS (CDN) + CSS personalizado (`assets/css/custom.css`):** Variables `:root`, tema Claro/Oscuro sincronizado con `<meta name="color-scheme">` y clase `.dark`, diseño Mobile-First desde 375 px.
- **JavaScript Vanilla ES6+ modular (UMD sin bundlers):**
  - `assets/js/security.js` (`SecurityManager`): SHA-256 UTF-8 puro, validación de clave maestra solo por hash (`ADMIN_PASSWORD_HASH`), gestión defensiva de sesión (`reservas_admin_auth`) y políticas anti-tamper.
  - `assets/js/license.js` (`LicenseManager`): `Device ID` persistente, prueba gratuita de 7 días, solicitud `REQ|<deviceId>|<correo>`, enlace WhatsApp `+56933395447` y validación offline de tokens Base64 firmados con SHA-256.
  - `assets/js/bookingDomain.js` (`BookingDomain`): Lógica pura determinista (fechas calendario UTC inmunes a DST, pool de propiedades, modelo BNB `[check-in, check-out)`, solapamientos, disponibilidad, motor de Mapa de Calor anual consolidado/individual, WhatsApp manual y validación de respaldos).
  - `assets/js/bookingStorage.js` (`BookingStorage`): Persistencia defensiva en `localStorage` (`reservas_properties_data`, `reservas_bookings_data`) y restauración atómica de respaldos JSON versionados.
  - `assets/js/bookingUI.js` (`BookingUI`): Pestañas operativas (*Mapa de Calor*, *Disponibilidad*, *Propiedades*, *Respaldo*), grilla anual tipo GitHub y diálogos nativos `<dialog>`.
  - `assets/js/app.js` (`AppController`): Orquestador de arranque, puerta de acceso, revalidación criptográfica de licencia, tema Claro/Oscuro y montaje protegido de `BookingUI` solo en `vista === 'app'`.
- **Compilación de versión fija:** `scripts/compile.js` y `version.json` actualizan el bloque `#footerCredits` con formato `YYYY MM NNN` (`npm run build` / `npm run compile`).
- **Compatibilidad directa:** 100% ejecutable abriendo `index.html` con doble clic (`file://`), servidor estático local o GitHub Pages.

---

## Cómo probar
1. **Suite automatizada TDD:** Ejecutar `npm test` (`node --test tests/*.test.js`). Todas las pruebas deben pasar al 100% en verde.
2. **Compilación de versión:** Ejecutar `npm run build` (o `node scripts/compile.js --no-increment` para verificar sin incrementar consecutivo).
3. **Flujo manual en navegador (`file://` o servidor local):**
   - Abrir `index.html`: debe mostrar únicamente la pantalla de acceso obligatoria (`#authGate`).
   - Probar clave vacía/incorrecta: muestra alerta y mantiene bloqueado el contenido.
   - Ingresar clave maestra: accede a `#appShell` y muestra el badge `Trial: 7d restantes` (visible también en vista móvil 375 px).
   - Clic en el badge de licencia: abre el diálogo nativo con `Device ID`, código `REQ`, botón copiar, enlace WhatsApp y campo para activar token Base64.
   - Probar clic derecho fuera de inputs y `F12`: bloqueados con notificación toast.
   - Registrar propiedades (Apartamento, Casa, Local), alternar entre **Consolidado Pool** y **Por Propiedad** en el Mapa de Calor anual, crear reservaciones (verificando bloqueo de solapamiento y rotación BNB el mismo día), confirmar pagos, probar **WhatsApp Cliente**, buscar disponibilidad y exportar/restaurar un respaldo JSON.
   - Probar `Cerrar sesión`: regresa de inmediato a `#authGate`.

---

## Formato de respuesta al terminar una tarea
- Resumen de 3-4 líneas de lo creado o cambiado.
- Pasos para probarlo.
- Decisiones tomadas por cuenta propia que el usuario deba revisar.
- Confirmar que `memory.md` se ha actualizado.
