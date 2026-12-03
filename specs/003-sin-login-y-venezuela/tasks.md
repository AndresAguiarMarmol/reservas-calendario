# Tareas — Spec 003 (Acceso Directo por Licenciamiento y Localización Integral a Venezuela)

- [x] **T1. Crear catálogo oficial offline de Venezuela (`assets/js/venezuelaLocations.js`) vía TDD (`tests/venezuela-locations.test.js`).** `RF-4`, `RNF-1`
- [x] **T2. Retirar contraseña de inicio en `security.js`, `license.js` y `app.js`, conservando Licenciamiento Offline y Anti-Tamper, vía TDD (`tests/security.test.js`, `tests/app-integration.test.js`).** `RF-1`, `RF-2`, `RF-3`, `RF-9`, `RNF-2`
- [x] **T3. Localizar dominio y almacenamiento a Venezuela (Estado/Ciudad, retrocompatibilidad `region` → `estado`, USD, `+58`) vía TDD (`bookingDomain.js`, `bookingStorage.js`).** `RF-5`, `RF-6`, `RF-7`, `RF-8`, `RF-10`, `RNF-3`
- [x] **T4. Actualizar `index.html` y `assets/js/bookingUI.js` (sin pantalla de login ni logout, selectores en cascada Estado → Ciudad de Venezuela, USD, `+58`) vía TDD (`tests/heatmap-ui.test.js`).** `RF-1`–`RF-9`
- [x] **T5. Compilar versión `2026 12 003`, ejecutar `npm test` al 100%, actualizar `spec.md`, `AGENTS.md`, `memory.md` y publicar en GitHub (`origin/main`).** `DoD`
