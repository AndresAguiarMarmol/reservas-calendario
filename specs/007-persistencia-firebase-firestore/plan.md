# Plan Técnico — Spec 007: Persistencia en Firebase Cloud Firestore

## 1. Infraestructura Firebase
- Crear proyecto Firebase dedicado vía CLI: `reservas-calendario-ve` (o sufijo único si estuviera ocupado).
- Aprovisionar Cloud Firestore Standard Edition en `us-east1`:
  `npx -y firebase-tools@latest firestore:databases:create "(default)" --edition="standard" --location="us-east1" --project <PROJECT_ID>`
- Registrar aplicación Web (`Reservas-Calendario Web`) y extraer su SDK config (`apps:sdkconfig WEB`) hacia `assets/js/firebaseConfig.js`.
- Delegar autoría de `firestore.rules` al subagente especialista `firestore-rules-author`, cubriendo estrictamente `reservas_properties/{propId}` y `reservas_bookings/{bookingId}` con validación completa de esquema y cierre por defecto.
- Crear `firebase.json`, `.firebaserc` y `firestore.indexes.json`, y desplegar `firestore:rules` en producción.

## 2. Diseño Modular Offline-First
- **`assets/js/firebaseConfig.js`:** Expone `window.RESERVAS_FIREBASE_CONFIG` (y `module.exports` en Node) con el objeto `firebaseConfig` del proyecto creado y nombres de colecciones (`reservas_properties`, `reservas_bookings`).
- **`assets/js/firebaseService.js` (UMD):**
  - `COLLECTIONS = { PROPERTIES: 'reservas_properties', BOOKINGS: 'reservas_bookings' }`
  - `sanitizeDocument(doc)`: limpia `undefined` antes de enviar a Firestore (Firestore rechaza valores `undefined`).
  - `calcularOperacionesDiff(prevMap, nextItems)`: función pura determinista que calcula `{ upserts, deletes }` comparando JSON canónico por `id`.
  - `commitOperationsInChunks(db, colName, ops, maxPerBatch = 450)`: divide operaciones en `WriteBatch` ≤ 450 escrituras (soporta backups de cientos de registros).
  - `init(options)`: inicializa Firebase Compat (`firebase.initializeApp`, `firebase.firestore()`, `enablePersistence({ synchronizeTabs: true })`), suscribe `onSnapshot` a ambas colecciones, aplica First-Sync Guard (si la nube está vacía y hay datos locales, sube los datos locales; si la nube tiene datos, actualiza caché local con `BookingStorage.aplicarDatosRemotos` y dispara `onRemoteChange`).
  - `syncAll(properties, bookings, { forceFullReplace })`: sincroniza cambios incrementales o reemplazo completo (restauración de backup JSON) con control de concurrencia (cola serializada `syncPromiseChain`) para evitar carreras entre escrituras rápidas.
  - `getSyncStatus()` y `onSyncStatusChange(cb)`: estados `'offline' | 'connecting' | 'syncing' | 'connected' | 'error'`.
- **`assets/js/bookingStorage.js`:**
  - Conserva intactas las firmas síncronas `cargarDatos`, `guardarDatos`, `restaurarRespaldo`.
  - Añade helper `aplicarDatosRemotos(storage, { properties, bookings })` que actualiza `localStorage` sin volver a disparar escritura a Firestore (rompe bucles).
  - En `guardarDatos`: si `options.skipRemote !== true` y `FirebaseService.isReady()`, dispara `FirebaseService.syncAll(properties, bookings)`.
  - En `restaurarRespaldo`: si `FirebaseService.isReady()`, dispara `FirebaseService.syncAll(validation.properties, validation.bookings, { forceFullReplace: true })`.
- **`assets/js/bookingUI.js` e `index.html`:**
  - En `index.html`: cargar `firebase-app-compat.js` y `firebase-firestore-compat.js` (v10.14.1 desde `https://www.gstatic.com/firebasejs/`), seguidos de `assets/js/firebaseConfig.js` y `assets/js/firebaseService.js` antes de `bookingStorage.js`. Añadir `<span id="cloudSyncStatus">` discreto en `.brand-topbar`.
  - En `bookingUI.js`: en `mount()`, inicializar `FirebaseService.init(...)` una única vez, conectar `onRemoteChange` → `loadStateFromDisk(); renderAll();` y actualizar `#cloudSyncStatus`.

## 3. Verificación TDD
- `tests/firebase-storage.test.js`:
  1. `calcularOperacionesDiff` detecta altas, modificaciones, eliminaciones y sin-cambios (0 escrituras innecesarias).
  2. `sanitizeDocument` elimina `undefined` y preserva tipos válidos.
  3. `commitOperationsInChunks` parte lotes grandes (> 450 ops) en múltiples `WriteBatch` atómicos.
  4. `init` + First-Sync Guard: si Firestore está vacío y hay datos locales, sube los datos locales; si Firestore tiene datos, los aplica a `localStorage` con normalización `region` → `estado` y dispara `onRemoteChange` sin bucle recursivo.
  5. `BookingStorage.guardarDatos` y `restaurarRespaldo` invocan `FirebaseService.syncAll` (con `forceFullReplace: true` en backup) y continúan funcionando intactos cuando no hay Firebase (modo offline).
  6. `index.html` carga los scripts Firebase en el orden correcto y expone `#cloudSyncStatus`.
