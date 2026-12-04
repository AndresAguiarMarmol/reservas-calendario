# Plan Técnico — Spec 005 (Sección de Reportes Básicos de Gestión)

## 1. Archivos Involucrados
- **Nuevo:** `assets/js/reportsDomain.js` (`ReportsDomain` UMD):
  - `obtenerRangoPredefinido(preset, hoyISO)`: calcula `{ desde, hasta }` determinista para `'este_mes'`, `'mes_anterior'`, `'anio_actual'`, `'proximos_30'`.
  - `calcularInterseccionReservaPeriodo(reserva, desdeISO, hastaISO)`: calcula `{ nochesTotales, nochesEnPeriodo, factorProrrateo, montoProrrateado }` bajo modelo BNB `[checkIn, checkOut)` intersectado con `[desde, hasta + 1 día)`.
  - `generarReportesGestion({ properties, bookings, desde, hasta, filtros, hoyISO })`: produce de forma pura e inmutable `{ ok, periodo, kpis, porPropiedad, porEstado, cuentasPorCobrar, agendaMovimientos }`.
  - `generarCsvReporte(columnas, filas)`: genera cadena CSV RFC 4180 con BOM `\uFEFF` para Excel Windows.
- **Modificados:**
  - `index.html`: nueva pestaña `📊 Reportes` (`#tabBtnReports`, `#panelReports`), barra de filtros (período + presets + Tipo + Estado → Ciudad), tarjetas KPI (`#reportsKpiGrid`), sub-pestañas para alternar entre los 4 reportes detallados (Propiedades, Estados, Cobranza, Agenda), botones `#btnExportReportCsv` y `#btnPrintReport`, y carga de `assets/js/reportsDomain.js`.
  - `assets/css/custom.css`: tablas responsivas `.report-table`, barra de ocupación `.occ-bar` y reglas `@media print` limpias para imprimir/PDF solo el reporte.
  - `assets/js/bookingUI.js`: inicialización y sincronización del módulo de reportes, cascada Estado → Ciudad (`#reportFilterState` → `#reportFilterCity`), acciones directas en cobranza/agenda (*Revisar*, *WhatsApp*), descarga CSV e impresión (`window.print()`).
- **Tests:** `tests/reports-domain.test.js` (nuevo) + ampliación de `tests/heatmap-ui.test.js`.
