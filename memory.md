# memory.md — Memoria del proyecto: Reservas-Calendario

Registro de todo lo que debe preservarse entre sesiones de trabajo: estructura de datos, claves de persistencia, decisiones técnicas tomadas e historial de cambios.
**Los agentes deben leer este archivo antes de empezar y actualizarlo al terminar cada tarea** (ver `AGENTS.md`).

---

## 1. Estructura de datos y persistencia

### A. Persistencia en `sessionStorage`
- *(Sin claves activas desde Spec 003: se retiró `reservas_admin_auth` al eliminar la pantalla de contraseña inicial; el acceso se gobierna exclusivamente mediante el licenciamiento offline en `localStorage`.)*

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
- **Clave:** `reservas_properties_data` (Spec 002 / Spec 003)
  - Arreglo JSON de propiedades del portafolio en Venezuela (`id`, `nombre`, `tipo`: `apartamento|casa|local`, `ciudad`, `estado` [25 entidades federales de Venezuela; conserva espejo `region` para retrocompatibilidad con respaldos previos], `direccion`, `capacidad`, `tarifaDia`, `tarifaSemana`, `tarifaMes` [en USD], `notas`, `activa`, `createdAt`, `updatedAt`).
- **Clave:** `reservas_bookings_data` (Spec 002)
  - Arreglo JSON de reservaciones (`id`, `propiedadId`, `checkIn`, `checkOut`, `estado`: `comprometido|ocupado|cancelada`, `clienteNombre`, `clienteTelefono`, `modalidad`: `dias|semanas|meses`, `montoEstimado`, `abono`, `fechaLimiteConfirmacion`, `observaciones`, `createdAt`, `updatedAt`).

### C. Persistencia en la Nube — Firebase Cloud Firestore (Spec 007)
- **Proyecto Firebase:** `reservas-calendario-ve` (`Reservas Calendario VE`, Web App `1:291452340701:web:15bdd0f8cab89115e6ce34`), Base `(default)` Edición **Standard** en **`us-east1`**.
- **Colección `reservas_properties/{propId}`:** Documentos de propiedades del portafolio en Venezuela (espejo sincronizado de `reservas_properties_data`, `id == propId`).
- **Colección `reservas_bookings/{bookingId}`:** Documentos de reservaciones BNB (espejo sincronizado de `reservas_bookings_data`, `id == bookingId`).
- **Alcance local preservado:** La licencia offline (`reservas_device_id`, `reservas_trial_start_date`, `reservas_license_token`, `reservas_license_payload`, `reservas_license_email`) y el tema (`reservas_theme`) permanecen estrictamente locales al dispositivo.

---

## 2. Decisiones vigentes

- **Acceso Directo Gobernado por Licenciamiento Offline (Spec 003 — reemplaza contraseña inicial de Spec 001):**
  - Se eliminó la pantalla de contraseña inicial (`#authGate`) y los controles de cierre de sesión para que el operador ingrese directamente al Mapa de Calor mientras su período de prueba de 7 días o licencia offline esté vigente.
  - Si el trial o la licencia expiran, `#appShell` se oculta y se bloquea la app con `<dialog id="licenseModal">` hasta activar un token válido.
  - `assets/js/security.js` conserva intacto el motor **SHA-256 UTF-8 en JavaScript puro** (esencial para validar licencias offline en `file://`) y todas las políticas activas **Anti-Tamper**.
- **Área Geográfica y Configuración Integral para Venezuela (Spec 003):**
  - Catálogo oficial offline en `assets/js/venezuelaLocations.js` con las **25 entidades federales** (23 Estados + Distrito Capital + Dependencias Federales) y sus principales ciudades.
  - Selectores en cascada **Estado → Ciudad**: `<select>` dinámicos en *Consultar Disponibilidad*, *Mapa de Calor* y *Pool de Propiedades* (actualizan automáticamente la lista de ciudades del Estado seleccionado, limpiando selecciones incompatibles e integrando ciudades personalizadas registradas) y `<datalist>` editable en el formulario de propiedades.
  - En *Consultar Disponibilidad en Venezuela*, al inicializar o cambiar `check-in`, el campo `check-out` se calcula automáticamente **7 días después** (`BookingDomain.calcularCheckOutPorDefecto`, editable libremente por el operador).
  - Moneda operativa en **Dólares Estadounidenses (USD)** (`$X USD`, locale `es-VE`), referencias de teléfono de clientes con prefijo `+58`, y migración retroactiva transparente de `region` → `estado` en almacenamiento y respaldos.
  - Se conservan intactas la firma de autoría en footer (`Santiago de Chile Contacto +56933395447`) y el WhatsApp emisor de licencias (`+56933395447`).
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
  - Formato oficial: `"Análisis/Diseño de Andres Aguiar V", YYYY MM NNN, "Santiago de Chile Contacto +56933395447 - Whatsapp +56933395447"` gestionado por `scripts/compile.js` y `version.json` (versión actual: `2026 12 008`).
- **Publicación en Firebase Hosting (Spec 008):**
  - URL de producción en vivo: `https://reservas-calendario-ve.web.app` (y `https://reservas-calendario-ve.firebaseapp.com`), desplegable con `npm run deploy:hosting`.
  - Bloque `hosting` en `firebase.json` con `"public": "."`, `"cleanUrls": true`, cabeceras de caché (`no-cache` en HTML) y seguridad (`nosniff`, `SAMEORIGIN`, `Referrer-Policy`), y lista estricta `ignore` (incluyendo `.git/**`, `.agents/**`, `.firebase/**`, `**/.*/**`, `tests/**`, `specs/**`, `docs/**`, `scripts/**`, `data/**`, `memory.md`, `AGENTS.md`, `firestore.rules`) para publicar únicamente los 13 archivos productivos (`index.html`, `version.json` y `assets/**`).
- **Persistencia Híbrida Offline-First en Firebase Cloud Firestore (Spec 007):**
  - Proyecto dedicado `reservas-calendario-ve`, Cloud Firestore **Standard** en `us-east1`, SDK Firebase Compat v10 (UMD compatible con GitHub Pages y `file://`) + `assets/js/firebaseConfig.js` + `assets/js/firebaseService.js`.
  - Mantiene intactas las firmas de `BookingStorage` (`cargarDatos`, `guardarDatos`, `restaurarRespaldo`), conservando `localStorage` como caché instantáneo/respaldo offline y sincronizando diferencialmente en lotes `WriteBatch` (≤ 450 ops) con `onSnapshot` en tiempo real sin bucles y **First-Sync Guard** (si Firestore está vacío al primer arranque, sube los datos locales existentes sin pérdida).
  - Reglas `firestore.rules` generadas por `firestore-rules-author` bajo esquema estricto de negocio compartido (Opción 3A: sin login, `hasOnly`, `hasAll`, tipos, enumeraciones, rangos numéricos/longitud, validación ISO `checkOut > checkIn`, inmutabilidad de `id`/`createdAt` y denegación por defecto).
  - Indicador discreto `#cloudSyncStatus` en `.brand-topbar` (`☁️ FireDB conectado`, `🔄 Sincronizando...`, `📴 Modo local`).
- **Sistema de Diseño y Paleta Compatible 100% con Tu Hogar Temporal (`tuhogartemporal.com`, Spec 006):**
  - Paleta oficial extraída de `https://tuhogartemporal.com/`: Azul Corporativo (`#1F3464` / `#053166`), Naranja CTA (`#FA7F29`), Celeste (`#39B6FF` / `#0095F3`), Celeste Hielo (`#C8E1ED`), Gris Carbón Institucional (`#393E46`) y Verde WhatsApp (`#01A884`, variante WCAG AA `#017A60`).
  - Tipografía **Outfit** (encabezados geométricos) + **Work Sans** (cuerpo y UI) con `display=swap` y fallback nativo offline.
  - Decisiones aprobadas **1A + 2A + 3A**: botones CTA `.btn-primary` en `#FA7F29` con texto `#1F3464` (`4.69:1` WCAG AA); encabezado de doble nivel (`#393E46` + barra sticky translúcida) conservando el nombre **Reservas-Calendario** sin imágenes hotlinkeadas; Mapa de Calor armonizado con escala Azul Corporativo / Celeste (`#C8E1ED` → `#6EC8FF` → `#0095F3` → `#1F3464`) para *Ocupado* + Naranja `#FA7F29` para *Comprometido* + anillo rojo para *Vencido*.
  - Footer en Gris Carbón (`#393E46`) con enlaces `.dev-link` en Celeste (`#39B6FF`, `4.77:1`), modo oscuro derivado (`#141923` / `#1C2331` / `#252E3F`), `accent-color` de marca, soporte `@media (forced-colors: active)` e impresión limpia `@media print`.
- **Sección de Reportes Básicos de Gestión Offline (Spec 005):**
  - Motor puro en `assets/js/reportsDomain.js` con prorrateo proporcional por noches dentro del período consultado (`[desde, hasta + 1 día)`, estándar hotelero/BNB).
  - 5 reportes en USD filtrables por rango de fechas (con accesos rápidos *Este mes*, *Mes anterior*, *Año actual*, *Próximos 30 días*), Tipo y cascada **Estado → Ciudad**: (1) Resumen Ejecutivo con Ocupación %, Ingresos Confirmados, Comprometido, Saldo por Cobrar, ADR, RevPAR y Tasa de Cancelación; (2) Desempeño y Rentabilidad por Propiedad; (3) Desempeño Geográfico por Estado de Venezuela; (4) Cuentas por Cobrar y Compromisos Pendientes con acciones directas (*Revisar* / *WhatsApp*); y (5) Agenda Cronológica de Check-outs y Check-ins.
  - Exportación **CSV** RFC 4180 con BOM UTF-8 (`\uFEFF`) compatible con Excel Windows e **Imprimir / Guardar PDF** mediante `@media print` nativo.
- **Modelo BNB por Noches y Bloqueo Estricto de Solapamientos (Spec 002):**
  - Las reservaciones operan en intervalos semiabiertos `[check-in, check-out)` con estancia mínima de 1 noche: el día de check-out queda disponible para un nuevo check-in el mismo día (`checkInA < checkOutB && checkInB < checkOutA`).
  - Se prohíbe cualquier solapamiento contra reservas en estado **Ocupado** (confirmado/pagado) o **Comprometido** (pendiente de confirmación).
  - La aritmética de fechas utiliza cadenas `YYYY-MM-DD` sobre UTC puro (`Date.UTC`), evitando errores por cambios de horario (DST) y soportando años bisiestos (366 días) y cruces de año.
- **Mapa de Calor Anual tipo GitHub Consolidado e Individual (Spec 002):**
  - Grilla anual de 12 meses en CSS Grid puro (7 filas Lun–Dom × 52–53 semanas) con selector de año y scroll horizontal en móviles (375 px).
  - Soporta **Vista Consolidada del Pool** (intensidad gradual 0%–100% + desglose diario de ocupadas/comprometidas/desocupadas) y **Vista Individual por Propiedad** (*Ocupado* escala Azul Corporativo `#1F3464`/`#39B6FF`, *Comprometido* Naranja `#FA7F29` con borde rojo si la fecha límite venció, *Desocupado* neutro — armonizado en Spec 006).
  - Alerta visual para reservas comprometidas cuya fecha límite venció sin liberar días automáticamente (el cambio de estado y la cancelación son siempre manuales).
- **Protección de Historial, WhatsApp Manual y Respaldo Portátil (Spec 002):**
  - Las propiedades con historial de reservaciones no se eliminan destructivamente; se archivan/desactivan conservando su trazabilidad.
  - En el detalle de cada reservación existe botón manual para abrir WhatsApp hacia el teléfono del cliente con el resumen precargado.
  - Exportación e importación manual en JSON versionado (`app: 'Reservas-Calendario'`, `schemaVersion: 1`) con validación estricta de integridad previa a la confirmación.
- **Repositorio Git y GitHub:**
  - Rama principal: `main`.
  - Remote configurado: `https://github.com/AndresAguiarMarmol/reservas-calendario.git` (repositorio público independiente; el antiguo `.git` de `cv-web.git` fue eliminado en Spec 001).

---

## 3. Historial de cambios

### 2026-12-11 — Implementación de Spec 008: Publicación en Firebase Hosting (Compilación 2026 12 008)
- **Configuración segura de Hosting (T1 y T2):** Se añadió el bloque `hosting` en `firebase.json` (lista estricta `ignore` excluyendo archivos y carpetas internas/ocultas como `.git/**`, `.agents/**`, `tests/**`, `specs/**`, `data/**`, `firestore.rules`, `memory.md` y `AGENTS.md`; cabeceras `Cache-Control`, `X-Content-Type-Options`, `X-Frame-Options` y `Referrer-Policy`) y el script `deploy:hosting` en `package.json`, cubiertos por `tests/firebase-hosting.test.js` (TDD Rojo → Verde).
- **Compilación, despliegue y verificación en vivo (T3 y T4):** Se compiló la versión fija `2026 12 008`, pasaron `55/55` pruebas en verde (`npm test`), se desplegaron exactamente los 13 archivos productivos en `https://reservas-calendario-ve.web.app` verificando HTTP `200` en producción y HTTP `404` en rutas internas excluidas, y se publicó en GitHub (`origin/main`).

### 2026-12-11 — Implementación de Spec 007: Persistencia en Firebase Cloud Firestore Offline-First (Compilación 2026 12 007)
- **Infraestructura y seguridad Firebase (T1 y T2):** Se creó el proyecto dedicado `reservas-calendario-ve`, se aprovisionó Cloud Firestore Standard en `us-east1`, se registró la Web App (`assets/js/firebaseConfig.js`), se delegó `firestore.rules` al especialista `firestore-rules-author` (validación estricta de esquema para `reservas_properties` y `reservas_bookings` con denegación por defecto) y se desplegaron reglas e índices en Firebase.
- **Servicio Offline-First e integración transparente (T3 y T4):** Se implementó `assets/js/firebaseService.js` (diff/batch ≤ 450 ops, `onSnapshot` tiempo real sin bucles, First-Sync Guard y cola serializada) integrado en `assets/js/bookingStorage.js`, `assets/js/bookingUI.js` e `index.html` (`#cloudSyncStatus`) bajo TDD estricto (`tests/firebase-storage.test.js`), preservando 100% intactos el resto de los módulos y el diseño Tu Hogar Temporal.
- **Compilación y publicación (T5):** Se compiló la versión fija `2026 12 007`, pasaron `53/53` pruebas en verde (`npm test`) y se publicó en GitHub (`origin/main`).

### 2026-12-07 — Implementación de Spec 006: Diseño y Paleta 100% Compatible con Tu Hogar Temporal (Compilación 2026 12 006)
- **Sistema de diseño y tokens oficiales (T1 y T2):** Se creó `tests/theme-branding.test.js` (TDD Rojo → Verde con validación matemática de contraste WCAG AA) y se actualizó `assets/css/custom.css` con la paleta exacta de `tuhogartemporal.com` (`#1F3464`, `#053166`, `#FA7F29`, `#39B6FF`, `#0095F3`, `#C8E1ED`, `#393E46`, `#01A884`), botones CTA `#FA7F29`/`#1F3464` (Opción 1A), Mapa de Calor en escala azul/celeste + naranja `#FA7F29` (Opción 3A), modo oscuro derivado, `accent-color`, `@media (forced-colors: active)` y `@media print`.
- **Interfaz y componentes dinámicos (T3):** Se actualizaron `index.html`, `assets/js/bookingUI.js` y `assets/js/license.js` integrando `Outfit` + `Work Sans`, franja superior institucional `#393E46` con encabezado **Reservas-Calendario** (Opción 2A), emblema corporativo `.brand-emblem`, cabeceras con acento Celeste Hielo `#C8E1ED`, footer `#393E46` con `#footerCredits` intacto y eliminación de clases `blue-600`/`indigo-*` residuales.
- **Compilación y publicación (T4):** Se compiló la versión fija `2026 12 006`, pasaron `48/48` pruebas en verde (`npm test`) y se publicó en GitHub (`origin/main`).

### 2026-12-04 — Implementación de Spec 005: Sección de Reportes Básicos de Gestión, Exportación CSV e Impresión (Compilación 2026 12 005)
- **Motor puro de reportes (T1):** Se creó `assets/js/reportsDomain.js` con prorrateo BNB por noches, KPIs ejecutivos (Ocupación %, Ingresos Confirmados USD, Saldo por Cobrar, ADR, RevPAR, Cancelaciones), rankings por propiedad y Estado de Venezuela, cuentas por cobrar priorizando vencidas, agenda cronológica check-out/check-in y generador CSV UTF-8 BOM (`tests/reports-domain.test.js`).
- **Interfaz y estilos de impresión (T2 y T3):** Se agregó la pestaña `📊 Reportes` en `index.html`, estilos `.report-table`/`.occ-bar`/`@media print` en `assets/css/custom.css` y la integración completa en `assets/js/bookingUI.js` con cascada Estado → Ciudad, presets de período, acciones directas (*Mapa*, *Revisar*, *WhatsApp*), descarga CSV e impresión nativa (`tests/heatmap-ui.test.js`).
- **Compilación y publicación (T4):** Se compiló la versión fija `2026 12 005`, pasaron `45/45` pruebas en verde (`npm test`) y se publicó en GitHub (`origin/main`).

### 2026-12-03 — Implementación de Spec 004: Check-out Automático (+7 Días) en Disponibilidad y Cascada Estado → Ciudad (Compilación 2026 12 004)
- **Lógica pura (T1):** Se añadieron `calcularCheckOutPorDefecto(checkInISO, dias = 7)` y `obtenerOpcionesCiudadesPorEstado(estadoGeo, propiedades, catalog)` en `assets/js/bookingDomain.js` con pruebas TDD en `tests/booking-reservations.test.js`.
- **Interfaz en cascada (T2):** Se convirtieron los filtros de Ciudad (`#availLocation`, `#heatmapFilterLocation`, `#propFilterLocation`) a `<select>` en cascada actualizados automáticamente al cambiar el Estado, se agregó auto-cálculo `+7 días` (editable) al cambiar `#availCheckIn` y limpieza automática de ciudad incompatible al cambiar `#propEstadoInput`.
- **Respaldo demo y despliegue (T3):** Se incorporó el archivo de prueba `data/respaldo-demo-venezuela-dic-2026.json` (20 apartamentos en Venezuela + 100 reservaciones de diciembre 2026), se compiló la versión `2026 12 004`, pasaron `40/40` pruebas en verde (`npm test`) y se publicó en GitHub (`origin/main`).

### 2026-12-03 — Implementación completa de Spec 003: Eliminación de Contraseña Inicial y Localización Integral a Venezuela (Compilación 2026 12 003)
- **Catálogo oficial de Venezuela (T1):** Se creó `assets/js/venezuelaLocations.js` con las 25 entidades federales (23 Estados + Distrito Capital + Dependencias Federales) y sus ciudades principales (`tests/venezuela-locations.test.js`).
- **Acceso directo por licenciamiento (T2):** Se retiró la pantalla de contraseña inicial (`#authGate`), `ADMIN_PASSWORD_HASH`, `reservas_admin_auth` y los botones de cierre de sesión en `security.js`, `app.js` e `index.html`, conservando intactos el motor SHA-256 puro, las políticas Anti-Tamper y el Licenciamiento Offline.
- **Localización Venezuela y USD (T3 y T4):** Se actualizaron `bookingDomain.js`, `bookingStorage.js`, `bookingUI.js`, `license.js` e `index.html` con selectores en cascada **Estado → Ciudad**, moneda **USD** (`$X USD`, `es-VE`), referencias `+58` para clientes, retrocompatibilidad `region` → `estado` y conservación intacta de la firma y WhatsApp emisor de licencias (`+56933395447`).
- **Compilación y publicación (T5):** Se compiló la versión fija `2026 12 003`, pasaron `38/38` pruebas en verde (`npm test`) y se publicó en GitHub (`origin/main`).

### 2026-12-03 — Publicación en GitHub (`AndresAguiarMarmol/reservas-calendario`)
- Se configuró el remoto oficial `origin` hacia `https://github.com/AndresAguiarMarmol/reservas-calendario.git` y se publicó la rama `main` completa (Spec 001 + Spec 002, Compilación `2026 12 002`).

### 2026-12-03 — Implementación completa de Spec 002: Ocupación, Mapa de Calor tipo GitHub, Disponibilidad y Respaldos (Compilación 2026 12 002)
- **Dominio puro determinista (T1, T2 y T3):** Se implementó `assets/js/bookingDomain.js` cubriendo utilidades de fechas UTC (bisiestos y cruce de año), gestión del pool de propiedades (Apartamento, Casa, Local + archivo sin pérdida de historial), reglas BNB `[check-in, check-out)`, bloqueo estricto de solapamientos, buscador de disponibilidad, alertas de compromisos vencidos, motor de Mapa de Calor anual consolidado/individual, enlace manual de WhatsApp al cliente y validación de respaldos JSON (`tests/booking-properties.test.js`, `tests/booking-reservations.test.js`, `tests/heatmap-and-backup.test.js`).
- **Persistencia defensiva (T4):** Se creó `assets/js/bookingStorage.js` (`reservas_properties_data`, `reservas_bookings_data`) tolerante a JSON corrupto/incógnito y restauración atómica validada (`tests/booking-storage.test.js`).
- **Interfaz y controlador (T5 y T6):** Se actualizaron `index.html`, `assets/css/custom.css`, `assets/js/bookingUI.js` y `assets/js/app.js` integrando el Mapa de Calor tipo GitHub, buscador de disponibilidad con reserva en 1 clic, administración de propiedades, respaldos y diálogos nativos `<dialog>` montados exclusivamente tras superar Spec 001 (`tests/heatmap-ui.test.js`).
- **Compilación y validación (T7):** Se compiló la versión fija `2026 12 002`, se ejecutó la suite completa (`38/38` pruebas en verde sin regresiones sobre Spec 001) y se cerró `specs/002-heat-map/spec.md` en estado `implementada`.

### 2026-12-02 — Implementación completa de Spec 001: Acceso Obligatorio, Protección Anti-Tamper y Licenciamiento Offline (Compilación 2026 12 001)
- **Limpieza e infraestructura base (T1):** Se eliminaron los archivos heredados de `CV Web`, se desconectó `cv-web.git` reinicializando Git limpio en rama `main` y se crearon `.gitignore`, `package.json`, `version.json` y `scripts/compile.js`.
- **Seguridad y acceso criptográfico (T2):** Se implementó `assets/js/security.js` (SHA-256 UTF-8 puro compatible con `file://`, validación solo por hash, sesión `reservas_admin_auth` y políticas anti-tamper) con 8 pruebas TDD en `tests/security.test.js`.
- **Licenciamiento offline (T3):** Se implementó `assets/js/license.js` clonando Spec 053 de `Contabilidad Personal` (trial de 7 días, `Device ID`, código `REQ`, enlace WhatsApp para **Reservas-Calendario**, validación de tokens Base64 temporales/vitalicios compatibles con Administrador de Licencias) con 6 pruebas TDD en `tests/license.test.js`.
- **Interfaz base y orquestador (T4 y T5):** Se construyeron `index.html`, `assets/css/custom.css` y `assets/js/app.js` con puerta de acceso obligatoria, `<dialog>` nativo de licenciamiento con bloqueo al expirar, badge responsivo desde 375 px, tema Claro/Oscuro y 6 pruebas de integración en `tests/app-integration.test.js`.
- **Validación integral y compilación (T6):** Se ejecutó `npm run build` generando la compilación fija `2026 12 001`, se verificó la suite completa (`20/20` pruebas en verde), se validaron `RF-1` a `RF-19` y se actualizó `spec.md` a estado `implementada`.
