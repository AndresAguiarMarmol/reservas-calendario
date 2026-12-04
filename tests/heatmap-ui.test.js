'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const HTML_PATH = path.join(ROOT, 'index.html');
const CSS_PATH = path.join(ROOT, 'assets', 'css', 'custom.css');

test('Spec 002 + Spec 003: index.html elimina login/logout e integra selectores Estado/Ciudad de Venezuela, USD y diálogos nativos', () => {
  const html = fs.readFileSync(HTML_PATH, 'utf8');

  // Spec 003 RF-1 y RF-3: cero elementos de contraseña inicial o cierre de sesión
  const forbiddenIds = ['authGate', 'authLoginForm', 'authPasswordInput', 'logoutBtn', 'licenseLogoutBtn'];
  for (const id of forbiddenIds) {
    assert.equal(html.includes(`id="${id}"`), false, `No debe existir id="${id}" tras Spec 003`);
  }

  // Etiquetas localizadas a Venezuela (RF-7, RF-8)
  assert.ok(html.includes('Venezuela'), 'Debe identificar el área geográfica Venezuela');
  assert.ok(html.includes('USD'), 'Debe indicar moneda USD');
  assert.ok(html.includes('+58'), 'Debe usar placeholder/referencia telefónica venezolana +58');
  assert.equal(html.includes('Ciudad / Comuna'), false, 'No deben quedar etiquetas chilenas Ciudad / Comuna');
  assert.equal(html.includes('Región *'), false, 'No deben quedar etiquetas Región *');

  const requiredIds = [
    'expiredCommittedBanner',
    'expiredCommittedList',
    'workspaceTabs',
    'panelHeatmap',
    'panelAvailability',
    'panelProperties',
    'panelBackup',
    'heatmapModeConsolidatedBtn',
    'heatmapModeIndividualBtn',
    'heatmapPropertySelect',
    'heatmapFilterType',
    'heatmapFilterState',
    'heatmapFilterLocation',
    'heatmapPrevYearBtn',
    'heatmapYearLabel',
    'heatmapNextYearBtn',
    'heatmapSummaryCards',
    'heatmapMonthsRow',
    'heatmapGrid',
    'heatmapLegend',
    'availabilityForm',
    'availCheckIn',
    'availCheckOut',
    'availType',
    'availState',
    'availLocation',
    'availCapacity',
    'availabilityResults',
    'btnNewProperty',
    'btnNewBookingGlobal',
    'propFilterStatus',
    'propFilterType',
    'propFilterState',
    'propFilterLocation',
    'propFilterText',
    'propertiesList',
    'propEstadoInput',
    'propCiudadInput',
    'propCiudadDatalist',
    'btnExportBackup',
    'backupFileInput',
    'backupRestorePreview',
    'btnConfirmRestore',
    'dayDetailModal',
    'propertyFormModal',
    'bookingFormModal'
  ];

  for (const id of requiredIds) {
    assert.ok(html.includes(`id="${id}"`), `Falta id="${id}" en index.html`);
  }

  assert.match(html, /<dialog[^>]+id="dayDetailModal"/i);
  assert.match(html, /<dialog[^>]+id="propertyFormModal"/i);
  assert.match(html, /<dialog[^>]+id="bookingFormModal"/i);

  // Orden estricto de carga incluyendo venezuelaLocations.js
  const order = [
    'assets/js/security.js',
    'assets/js/license.js',
    'assets/js/venezuelaLocations.js',
    'assets/js/bookingDomain.js',
    'assets/js/bookingStorage.js',
    'assets/js/bookingUI.js',
    'assets/js/app.js'
  ];
  let prevIdx = -1;
  for (const src of order) {
    const idx = html.indexOf(src);
    assert.ok(idx !== -1, `Falta carga de ${src}`);
    assert.ok(idx > prevIdx, `Orden de carga incorrecto para ${src}`);
    prevIdx = idx;
  }
});

test('RNF-2 y RNF-3: custom.css define la grilla GitHub Heatmap, paleta claro/oscuro y estados ocupado/comprometido/vencido', () => {
  const css = fs.readFileSync(CSS_PATH, 'utf8');

  const requiredClasses = [
    '.heatmap-scroll',
    '.heatmap-grid',
    '.hm-cell',
    '.hm-level-0',
    '.hm-level-1',
    '.hm-level-2',
    '.hm-level-3',
    '.hm-level-4',
    '.hm-state-comprometido',
    '.hm-overdue'
  ];

  for (const cls of requiredClasses) {
    assert.ok(css.includes(cls), `Falta regla CSS ${cls} en custom.css`);
  }
});

test('Spec 002 + Spec 003: BookingUI formatea USD, genera tooltips accesibles y app.js monta BookingUI tras validar licencia', () => {
  const BookingUI = require('../assets/js/bookingUI.js');

  assert.equal(typeof BookingUI.mount, 'function');
  assert.equal(typeof BookingUI.refresh, 'function');
  assert.equal(typeof BookingUI.construirTooltipCelda, 'function');
  assert.equal(BookingUI.etiquetaTipoPropiedad('apartamento'), 'Apartamento');
  assert.equal(BookingUI.etiquetaTipoPropiedad('casa'), 'Casa');
  assert.equal(BookingUI.etiquetaTipoPropiedad('local'), 'Local');
  assert.equal(BookingUI.formatearMonedaUSD(75), '$75 USD');

  const tooltipInd = BookingUI.construirTooltipCelda({
    fecha: '2026-12-30',
    estado: 'comprometido',
    tieneComprometidaVencida: true,
    ocupadas: [],
    comprometidas: [{ reservacion: { clienteNombre: 'Diego Mora' }, vencida: true }],
    desocupadas: []
  }, 'individual');
  assert.ok(tooltipInd.includes('2026-12-30'));
  assert.ok(tooltipInd.includes('Comprometido'));
  assert.ok(tooltipInd.includes('vencida'));

  const tooltipConsol = BookingUI.construirTooltipCelda({
    fecha: '2026-12-30',
    porcentaje: 100,
    ocupadas: [{}],
    comprometidas: [{}],
    desocupadas: []
  }, 'consolidado');
  assert.ok(tooltipConsol.includes('1 ocupada'));
  assert.ok(tooltipConsol.includes('1 comprometida'));

  const appSrc = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'app.js'), 'utf8');
  assert.ok(appSrc.includes('BookingUI'), 'app.js debe integrar BookingUI dentro de vista === app');
});

test('Spec 004 RF-1 a RF-6: filtros de Ciudad son <select> en cascada y bookingUI recalcula check-out +7 días al cambiar check-in', () => {
  const html = fs.readFileSync(HTML_PATH, 'utf8');
  assert.match(html, /<select[^>]+id="availLocation"/i, 'availLocation debe ser <select> en cascada');
  assert.match(html, /<select[^>]+id="heatmapFilterLocation"/i, 'heatmapFilterLocation debe ser <select> en cascada');
  assert.match(html, /<select[^>]+id="propFilterLocation"/i, 'propFilterLocation debe ser <select> en cascada');

  const uiSrc = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'bookingUI.js'), 'utf8');
  assert.ok(uiSrc.includes('calcularCheckOutPorDefecto'), 'bookingUI.js debe usar calcularCheckOutPorDefecto (+7 días)');
  assert.ok(uiSrc.includes('populateCitySelect'), 'bookingUI.js debe actualizar los <select> de ciudades en cascada');
});

test('Spec 005 RF-1 a RF-9: index.html declara pestaña Reportes, filtros, KPIs, CSV/Print y custom.css incluye @media print', () => {
  const html = fs.readFileSync(HTML_PATH, 'utf8');
  const css = fs.readFileSync(CSS_PATH, 'utf8');

  const reportIds = [
    'tabBtnReports',
    'panelReports',
    'reportDateFrom',
    'reportDateTo',
    'reportFilterType',
    'reportFilterState',
    'reportFilterCity',
    'reportsKpiGrid',
    'reportSubTabs',
    'reportContentBody',
    'btnExportReportCsv',
    'btnPrintReport'
  ];

  for (const id of reportIds) {
    assert.ok(html.includes(`id="${id}"`), `Falta id="${id}" para Reportes en index.html`);
  }

  assert.match(html, /<select[^>]+id="reportFilterCity"/i, 'reportFilterCity debe ser <select> en cascada');

  const idxStorage = html.indexOf('assets/js/bookingStorage.js');
  const idxReports = html.indexOf('assets/js/reportsDomain.js');
  const idxUI = html.indexOf('assets/js/bookingUI.js');
  assert.ok(idxReports !== -1 && idxStorage < idxReports && idxReports < idxUI, 'reportsDomain.js debe cargarse entre bookingStorage.js y bookingUI.js');

  assert.ok(css.includes('.report-table'), 'custom.css debe definir .report-table');
  assert.ok(css.includes('.occ-bar'), 'custom.css debe definir .occ-bar');
  assert.ok(css.includes('@media print'), 'custom.css debe incluir reglas @media print');

  const uiSrc = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'bookingUI.js'), 'utf8');
  assert.ok(uiSrc.includes('ReportsDomain'), 'bookingUI.js debe integrar ReportsDomain');
  assert.ok(uiSrc.includes('renderReports'), 'bookingUI.js debe implementar renderReports');
  assert.ok(uiSrc.includes('generarCsvReporte'), 'bookingUI.js debe conectar exportación CSV');
});
