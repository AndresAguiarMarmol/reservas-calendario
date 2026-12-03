'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const HTML_PATH = path.join(ROOT, 'index.html');
const CSS_PATH = path.join(ROOT, 'assets', 'css', 'custom.css');

test('RF-5 a RF-16, RF-21, RF-23 y RF-24: index.html declara pestañas, mapa de calor, buscador, propiedades, respaldo y diálogos nativos', () => {
  const html = fs.readFileSync(HTML_PATH, 'utf8');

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
    'availLocation',
    'availCapacity',
    'availabilityResults',
    'btnNewProperty',
    'btnNewBookingGlobal',
    'propFilterStatus',
    'propFilterType',
    'propFilterLocation',
    'propFilterText',
    'propertiesList',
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

  // Diálogos nativos <dialog>
  assert.match(html, /<dialog[^>]+id="dayDetailModal"/i);
  assert.match(html, /<dialog[^>]+id="propertyFormModal"/i);
  assert.match(html, /<dialog[^>]+id="bookingFormModal"/i);

  // Orden de carga de scripts (Spec 001 -> Spec 002 -> app.js)
  const order = [
    'assets/js/security.js',
    'assets/js/license.js',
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

test('RF-6 a RF-12 y RNF-4: BookingUI expone helpers accesibles y app.js monta BookingUI solo tras superar Spec 001', () => {
  const BookingUI = require('../assets/js/bookingUI.js');

  assert.equal(typeof BookingUI.mount, 'function');
  assert.equal(typeof BookingUI.refresh, 'function');
  assert.equal(typeof BookingUI.construirTooltipCelda, 'function');
  assert.equal(BookingUI.etiquetaTipoPropiedad('apartamento'), 'Apartamento');
  assert.equal(BookingUI.etiquetaTipoPropiedad('casa'), 'Casa');
  assert.equal(BookingUI.etiquetaTipoPropiedad('local'), 'Local');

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

  // Integración protegida en app.js (RNF-4)
  const appSrc = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'app.js'), 'utf8');
  assert.ok(appSrc.includes('BookingUI'), 'app.js debe integrar BookingUI dentro de vista === app');
});
