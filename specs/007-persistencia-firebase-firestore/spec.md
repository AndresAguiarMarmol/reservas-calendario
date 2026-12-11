# Spec 007: Persistencia en Firebase Cloud Firestore (Arquitectura Híbrida Offline-First)

- **Estado:** implementada
- **Fecha:** 2026-12-11
- **Compilación objetivo:** `2026 12 007`

---

## 1. Contexto y Objetivo
Configurar **Reservas-Calendario** para que las propiedades y reservaciones queden almacenadas y sincronizadas en **Firebase Cloud Firestore**, garantizando que el resto de la aplicación (Mapa de Calor, Disponibilidad, Pool de Propiedades, Reportes, Exportación CSV, Impresión PDF, Licenciamiento Offline, Anti-Tamper y diseño Tu Hogar Temporal) continúe operando exactamente igual, sin regresiones ni fricción adicional.

### Decisiones aprobadas por el usuario
- **1A — Proyecto Firebase dedicado:** Crear proyecto Firebase exclusivo (`reservas-calendario-ve`), registrar la App Web y obtener sus credenciales oficiales (`firebaseConfig.js`).
- **2A — Edición y ubicación:** Cloud Firestore **Standard Edition** en **`us-east1`**.
- **3A — Reglas de acceso (`firestore.rules`):** Pool compartido del negocio (`reservas_properties` y `reservas_bookings`) sin pantalla de login, con validación estricta de esquema, tipos, IDs y tamaños en `firestore.rules` (autoría delegada a `firestore-rules-author`), 100% compatible con GitHub Pages y `file://`.
- **4A — Alcance de datos:** Sincronizar **Propiedades y Reservaciones** en Cloud Firestore; conservar **Licencia** (`reservas_device_id`, `reservas_license_token`, `reservas_trial_start_date`) y **Tema** (`reservas_theme`) estrictamente locales al dispositivo.

---

## 2. Requisitos Funcionales (Sintaxis EARS)

- **RF-1 (Proyecto y configuración oficial Firebase):** El repositorio deberá incluir `.firebaserc`, `firebase.json`, `firestore.indexes.json`, `firestore.rules` y `assets/js/firebaseConfig.js` apuntando al proyecto dedicado de Cloud Firestore en `us-east1`.
- **RF-2 (Inicialización resiliente Offline-First):** Cuando la aplicación arranque en el navegador, `FirebaseService.init()` deberá conectar con Cloud Firestore (SDK Firebase Compat v10) habilitando persistencia offline si está soportada; si no hay red, el SDK no cargó o falta configuración, el sistema deberá operar sin errores en modo local (`localStorage`).
- **RF-3 (Sincronización diferencial atómica en lotes):** Cada vez que `BookingStorage.guardarDatos()` o `BookingStorage.restaurarRespaldo()` persista propiedades y reservaciones, el sistema deberá conservar inmediatamente la copia local en `localStorage` y sincronizar en segundo plano con Cloud Firestore (`reservas_properties` y `reservas_bookings`) usando lotes atómicos (`WriteBatch` ≤ 450 operaciones por lote), aplicando altas, actualizaciones y eliminaciones diferenciales.
- **RF-4 (Sincronización en tiempo real sin bucles):** Mientras la app esté conectada a Firestore, los listeners `onSnapshot` sobre `reservas_properties` y `reservas_bookings` deberán actualizar el caché local y refrescar la interfaz (`BookingUI.refresh()`) ante cambios remotos, ignorando escrituras locales pendientes (`hasPendingWrites`) y bloqueando ecos recursivos (`isApplyingRemoteUpdate`).
- **RF-5 (Protección de primera sincronización / migración segura):** Si al conectar por primera vez Cloud Firestore no tiene documentos en `reservas_properties` ni `reservas_bookings`, pero `localStorage` sí contiene datos locales válidos, el sistema deberá subir automáticamente los datos locales a Firestore en lugar de sobrescribirlos con vacío. Si Firestore ya contiene datos, los datos remotos prevalecen y actualizan el caché local (aplicando normalización geográfica `region` → `estado`).
- **RF-6 (Indicador discreto de estado de nube):** La franja superior `.brand-topbar` de `index.html` deberá mostrar un indicador compacto del estado de sincronización (`☁️ Nube conectada`, `🔄 Sincronizando...`, `📴 Modo local`) sin alterar el diseño ni la responsividad desde 375 px.
- **RF-7 (Paridad total del resto de la app):** Ninguna funcionalidad existente (Mapa de Calor, Disponibilidad +7d, cascada Estado → Ciudad, Reportes/CSV/Print, Licenciamiento Offline, Anti-Tamper ni contratos síncronos de `BookingStorage`) deberá cambiar su comportamiento.

---

## 3. Requisitos No Funcionales (RNF)

- **RNF-1 (Seguridad de esquema en `firestore.rules`):** `firestore.rules` deberá validar explícitamente tipos, obligatoriedad de campos, coincidencia `docId == id`, enumeraciones válidas (`tipo`, `estado`, `modalidad`), límites de tamaño de cadenas/números y denegar cualquier otra colección (`match /{document=**} { allow read, write: if false; }`).
- **RNF-2 (Portabilidad total y pruebas deterministas):** `assets/js/firebaseService.js` deberá ser UMD (ejecutable en navegador `file://`, GitHub Pages y Node `require()`) aceptando inyección de cliente Firestore mockeado para pruebas TDD deterministas sin red.
- **RNF-3 (Cero regresiones):** Las 48 pruebas existentes más la nueva suite `tests/firebase-storage.test.js` deberán pasar al 100% en verde.

---

## 4. Definition of Done (DoD)
- [x] Proyecto Firebase dedicado creado con Cloud Firestore Standard (`us-east1`) y Web App registrada.
- [x] `firestore.rules` generado mediante `firestore-rules-author` y desplegado a Firebase junto a `firebase.json`, `.firebaserc` y `firestore.indexes.json`.
- [x] `assets/js/firebaseConfig.js` y `assets/js/firebaseService.js` implementados bajo TDD estricto (`tests/firebase-storage.test.js`).
- [x] `assets/js/bookingStorage.js`, `assets/js/bookingUI.js` e `index.html` integrados preservando 100% la paridad funcional y el diseño Tu Hogar Temporal.
- [x] Suite completa (`npm test`) 100% en verde y `node --check` en todos los archivos JS.
- [x] Compilación fija `2026 12 007` generada con `npm run build`.
- [x] `AGENTS.md`, `memory.md` y `spec.md` actualizados, commit limpio y push a `origin/main`.
