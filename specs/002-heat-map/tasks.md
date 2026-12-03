# Tareas — Spec 002 (Gestión de Ocupación, Mapa de Calor tipo GitHub y Reservaciones)

Basado en: `specs/002-heat-map/plan.md`.
Regla SDD Fase 5: Ejecutar **UNA sola tarea por turno** bajo ciclo TDD estricto (`Red` → `Green` → suite completa `npm test` en verde → marcar `[x]` → detenerse y reportar).

---

- [x] **T1. Implementar utilidades de fechas UTC y lógica pura del Pool de Propiedades (`assets/js/bookingDomain.js` — Parte 1) vía TDD.** `RF-1`, `RF-2`, `RF-3`, `RF-4`, `RF-5`
  - Acciones: Escribir primero `tests/booking-properties.test.js` (confirmar fallo en Red), implementar en `assets/js/bookingDomain.js` las funciones puras de fechas (`esFechaISOValida`, `sumarDiasISO`, `calcularNoches`) y gestión de propiedades (`validarPropiedad`, `crearPropiedad`, `actualizarPropiedad`, `puedeEliminarPropiedad`, `cambiarEstadoArchivoPropiedad`, `filtrarPropiedades`).
  - Hecho cuando: `node --test tests/booking-properties.test.js` y `npm test` pasan al 100% en verde.

- [x] **T2. Implementar lógica pura de Reservaciones BNB, bloqueo de solapamientos, disponibilidad y alertas (`assets/js/bookingDomain.js` — Parte 2) vía TDD.** `RF-13`, `RF-14`, `RF-15`, `RF-16`, `RF-17`, `RF-18`, `RF-19`, `RF-20`, `RF-21`
  - Acciones: Escribir primero `tests/booking-reservations.test.js` (confirmar Red), implementar `haySolapamientoBNB`, `detectarConflictosReserva`, `validarReservacion`, `crearReservacion`, `actualizarReservacion`, `confirmarPagoReservacion`, `cancelarReservacion`, `consultarDisponibilidad` y `obtenerComprometidasVencidas`.
  - Hecho cuando: `node --test tests/booking-reservations.test.js` y `npm test` pasan al 100% verificando rotación mismo día BNB, bloqueo estricto de solapamientos, cruce de año, edición propia sin falso conflicto y compromisos vencidos.

- [x] **T3. Implementar motor puro del Mapa de Calor anual tipo GitHub, enlace WhatsApp manual y validación de respaldos (`assets/js/bookingDomain.js` — Parte 3) vía TDD.** `RF-6`, `RF-7`, `RF-8`, `RF-9`, `RF-10`, `RF-12`, `RF-23`, `RF-24`
  - Acciones: Escribir primero `tests/heatmap-and-backup.test.js` (confirmar Red), implementar `construirMapaCalorAnual` (consolidado + individual, años normales y bisiestos, cruce de año, desglose diario y resumen), `generarEnlaceWhatsAppReserva`, `exportarRespaldoDatos` y `validarRespaldoDatos`.
  - Hecho cuando: `node --test tests/heatmap-and-backup.test.js` y `npm test` pasan al 100% en verde.

- [x] **T4. Implementar capa de persistencia defensiva y restauración de respaldos (`assets/js/bookingStorage.js`) vía TDD.** `RF-22`, `RF-24`, `RNF-5`
  - Acciones: Escribir primero `tests/booking-storage.test.js` (confirmar Red), implementar `assets/js/bookingStorage.js` con claves `reservas_properties_data` y `reservas_bookings_data`, recuperación ante storage bloqueado o JSON corrupto y restauración validada sin pérdida ante archivos inválidos.
  - Hecho cuando: `node --test tests/booking-storage.test.js` y `npm test` pasan al 100% en verde.

- [x] **T5. Construir interfaz semántica y estilos del Mapa de Calor GitHub, Disponibilidad, Propiedades, Respaldo y diálogos `<dialog>` (`index.html`, `assets/css/custom.css`) vía TDD.** `RF-5`–`RF-15`, `RF-21`, `RF-23`, `RF-24`, `RNF-2`, `RNF-3`
  - Acciones: Escribir primero pruebas estructurales y CSS en `tests/heatmap-ui.test.js` (confirmar Red), actualizar `index.html` y `assets/css/custom.css` con la grilla responsiva tipo GitHub (claro/oscuro), pestañas operativas, formularios, alertas de compromisos vencidos y `<dialog>` nativos.
  - Hecho cuando: `node --test tests/heatmap-ui.test.js` y `npm test` pasan al 100% sin romper ningún test de Spec 001.

- [x] **T6. Implementar controlador `assets/js/bookingUI.js` e integrarlo dentro de la zona protegida de `assets/js/app.js` vía TDD.** `RF-1`–`RF-24`, `RNF-1`, `RNF-4`
  - Acciones: Ampliar `tests/heatmap-ui.test.js` verificando la integración de `BookingUI` con `AppController` y la comprobación sintáctica de todos los módulos (confirmar Red), implementar `assets/js/bookingUI.js` y conectar el ciclo de montaje en `assets/js/app.js` solo cuando `vista === 'app'`.
  - Hecho cuando: `npm test` pasa al 100% en verde y todos los módulos pasan `node --check`.

- [x] **T7. Validación integral RF por RF (Fase 6), compilación de versión (`2026 12 002`), actualización de `AGENTS.md`/`memory.md` y commit limpio en Git local.** `DoD`
  - Acciones: Ejecutar `npm run build` generando versión `2026 12 002`, auditar `RF-1` a `RF-24`, actualizar `specs/002-heat-map/spec.md` a `Estado: implementada`, sincronizar `AGENTS.md` y `memory.md` (Secciones 1, 2 y 3), verificar `npm test` al 100% y crear commit limpio en rama local `main`.
  - Hecho cuando: `npm test` pasa al 100%, `version.json` e `index.html` reflejan `2026 12 002`, `memory.md` está actualizado y `git status` está limpio en rama `main`.
