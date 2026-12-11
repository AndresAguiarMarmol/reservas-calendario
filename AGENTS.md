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
Aplicación web de **Reservas y Calendario** (`Reservas-Calendario`, Análisis/Diseño de Andrés Aguiar V — Santiago de Chile), localizada operativamente para el mercado de arriendos en **Venezuela** (25 entidades federales: 23 Estados, Distrito Capital y Dependencias Federales, tarifas en **USD**, contacto clientes `+58`), con acceso directo gobernado por **licenciamiento offline** de 7 días de prueba compatible con **Halterofilia Pro - Administrador de Licencias** y políticas activas anti-inspección.

---

## Stack y restricciones técnicas
- **HTML5 semántico:** `index.html` accesible con `<header>`, `<main>`, `<footer>` y `<dialog>` nativo para licenciamiento.
- **Tailwind CSS (CDN) + CSS personalizado (`assets/css/custom.css`):** Sistema de diseño y paleta 100% compatible con `tuhogartemporal.com` (`#1F3464`, `#053166`, `#FA7F29`, `#39B6FF`, `#0095F3`, `#C8E1ED`, `#393E46`, `#01A884`), tipografía `Outfit` + `Work Sans` (con fallback offline), tema Claro/Oscuro WCAG AA sincronizado con `<meta name="color-scheme">` y `.dark`, `accent-color`, `@media (forced-colors: active)`, `@media print` y diseño Mobile-First desde 375 px.
- **JavaScript Vanilla ES6+ modular (UMD sin bundlers):**
  - `assets/js/security.js` (`SecurityManager`): SHA-256 UTF-8 puro (motor criptográfico para licencias en `file://`) y políticas activas anti-tamper (sin pantalla de contraseña inicial).
  - `assets/js/license.js` (`LicenseManager`): `Device ID` persistente, prueba gratuita de 7 días, solicitud `REQ|<deviceId>|<correo>`, enlace WhatsApp `+56933395447` y validación offline de tokens Base64 firmados con SHA-256.
  - `assets/js/venezuelaLocations.js` (`VenezuelaLocations`): Catálogo offline oficial de las 25 entidades federales de Venezuela (23 Estados + Distrito Capital + Dependencias Federales) y sus principales ciudades.
  - `assets/js/bookingDomain.js` (`BookingDomain`): Lógica pura determinista (fechas calendario UTC inmunes a DST, pool de propiedades en Venezuela con campo `estado` y retrocompatibilidad `region`, modelo BNB `[check-in, check-out)`, solapamientos, disponibilidad, motor de Mapa de Calor anual consolidado/individual, WhatsApp manual en USD y validación de respaldos).
  - `assets/js/firebaseConfig.js` (`RESERVAS_FIREBASE_CONFIG`): Credenciales Web App del proyecto Firebase dedicado `reservas-calendario-ve` (Cloud Firestore Standard Edition en `us-east1`).
  - `assets/js/firebaseService.js` (`FirebaseService`): Sincronización Offline-First con Cloud Firestore (`reservas_properties` y `reservas_bookings`), cálculo diferencial y `WriteBatch` en lotes ≤ 450 operaciones, `onSnapshot` en tiempo real sin bucles recursivos y First-Sync Guard.
  - `assets/js/bookingStorage.js` (`BookingStorage`): Persistencia defensiva híbrida (`localStorage` como caché instantáneo/respaldo + sincronización automática en Cloud Firestore), normalización retroactiva `region` → `estado` y restauración atómica de respaldos JSON versionados.
  - Configuración Firebase en raíz: `.firebaserc`, `firebase.json`, `firestore.rules` (reglas con validación estricta de esquema y cierre por defecto) y `firestore.indexes.json`.
  - `assets/js/reportsDomain.js` (`ReportsDomain`): Motor puro de reportes ejecutivos y operativos (prorrateo BNB por noches, Ocupación %, Ingresos USD, Cobranza, ADR, RevPAR, Cancelaciones, rankings por propiedad y por Estado de Venezuela, agenda check-in/out y exportación CSV UTF-8 BOM).
  - `assets/js/bookingUI.js` (`BookingUI`): Pestañas operativas (*Mapa de Calor*, *Disponibilidad*, *Propiedades*, *Reportes*, *Respaldo*), selectores en cascada Estado → Ciudad de Venezuela, formato USD, grilla anual tipo GitHub, reportes + CSV/Impresión y diálogos nativos `<dialog>`.
  - `assets/js/app.js` (`AppController`): Orquestador de arranque directo (sin login), revalidación criptográfica de licencia, tema Claro/Oscuro y montaje protegido de `BookingUI` solo en `vista === 'app'`.
- **Compilación de versión fija:** `scripts/compile.js` y `version.json` actualizan el bloque `#footerCredits` con formato `YYYY MM NNN` (`npm run build` / `npm run compile`).
- **Compatibilidad y Despliegue:** 100% ejecutable abriendo `index.html` con doble clic (`file://`), servidor estático local, GitHub Pages o **Firebase Hosting** (`https://reservas-calendario-ve.web.app`, desplegable mediante `npm run deploy:hosting`).

---

## Cómo probar
1. **Suite automatizada TDD:** Ejecutar `npm test` (`node --test tests/*.test.js`). Todas las pruebas deben pasar al 100% en verde.
2. **Compilación y despliegue:** Ejecutar `npm run build` (o `node scripts/compile.js --no-increment` para verificar sin incrementar consecutivo) y `npm run deploy:hosting` para publicar la app en `https://reservas-calendario-ve.web.app`.
3. **Flujo manual en navegador (`file://` o servidor local):**
   - Abrir `index.html`: debe ingresar directamente a `#appShell` sin pedir contraseña y mostrar el badge `Trial: 7d restantes` (visible también en vista móvil 375 px).
   - Clic en el badge de licencia: abre el diálogo nativo con `Device ID`, código `REQ`, botón copiar, enlace WhatsApp (`+56933395447`) y campo para activar token Base64.
   - Probar clic derecho fuera de inputs y `F12`: bloqueados con notificación toast.
   - Registrar propiedades seleccionando un **Estado de Venezuela** (25 entidades) y su **Ciudad** sugerida (o personalizada) con tarifas en **USD**, verificar que el indicador `#cloudSyncStatus` en la barra superior muestre `☁️ FireDB conectado` (y en modo sin red caiga a `📴 Modo local` sin errores), alternar entre **Consolidado Pool** y **Por Propiedad**, filtrar en cascada **Estado → Ciudad** (verificando actualización automática del `<select>` de ciudades), probar solapamiento/rotación BNB, confirmar pagos, probar **WhatsApp Cliente (`+58`)**, verificar en **Disponibilidad** que cambiar `check-in` auto-calcule `check-out` +7 días (editable), explorar la pestaña **📊 Reportes** (KPIs, Por Propiedad, Por Estado, Cuentas por Cobrar, Agenda Check-in/Out, Exportar CSV e Imprimir/PDF), alternar el tema Claro/Oscuro verificando la identidad visual compatible con `tuhogartemporal.com` y exportar/restaurar un respaldo JSON (ej. `data/respaldo-demo-venezuela-dic-2026.json`) comprobando su persistencia en Cloud Firestore.

---

## Formato de respuesta al terminar una tarea
- Resumen de 3-4 líneas de lo creado o cambiado.
- Pasos para probarlo.
- Decisiones tomadas por cuenta propia que el usuario deba revisar.
- Confirmar que `memory.md` se ha actualizado.
