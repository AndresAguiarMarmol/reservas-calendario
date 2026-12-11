# Tareas — Spec 007: Persistencia en Firebase Cloud Firestore

- [x] **T1 — Aprovisionamiento Firebase y Cloud Firestore Standard (`us-east1`):** Crear proyecto dedicado (`reservas-calendario-ve`), habilitar Firestore Standard en `us-east1`, registrar Web App, crear `.firebaserc`, `firebase.json`, `firestore.indexes.json` y `assets/js/firebaseConfig.js`.
- [x] **T2 — Autoría y despliegue de `firestore.rules`:** Delegar al subagente `firestore-rules-author` la escritura de `firestore.rules` con validación estricta de esquema para `reservas_properties` y `reservas_bookings`, y desplegar reglas en Firebase.
- [x] **T3 — Pruebas TDD de Persistencia en Firestore (Rojo):** Crear `tests/firebase-storage.test.js` cubriendo diff/batch, chunking > 450 ops, `sanitizeDocument`, First-Sync Guard, tiempo real sin bucles, integración con `BookingStorage` y orden de scripts en `index.html`. Verificar fallo inicial con `npm test`.
- [x] **T4 — Implementación de `firebaseService.js` e integración Offline-First (Verde):** Implementar `assets/js/firebaseService.js`, actualizar `assets/js/bookingStorage.js`, `assets/js/bookingUI.js` e `index.html`, y pasar 100% `npm test` + `node --check`.
- [x] **T5 — Compilación `2026 12 007`, Documentación y GitHub:** Ejecutar `npm run build`, revalidar `npm test`, cerrar `spec.md`, actualizar `AGENTS.md` y `memory.md`, hacer commit y `git push origin main`.
