'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const HTML_PATH = path.join(ROOT, 'index.html');
const CSS_PATH = path.join(ROOT, 'assets', 'css', 'custom.css');
const UI_PATH = path.join(ROOT, 'assets', 'js', 'bookingUI.js');
const LICENSE_PATH = path.join(ROOT, 'assets', 'js', 'license.js');

function extractCssVar(css, varName) {
  const escaped = varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`${escaped}\\s*:\\s*(#[0-9a-fA-F]{6})`, 'i'));
  return match ? match[1].toUpperCase() : null;
}

function relativeLuminance(hex) {
  const clean = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const c = parseInt(clean.slice(offset, offset + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

test('Spec 006 RF-1 y RNF-1: custom.css declara todos los tokens oficiales de tuhogartemporal.com con contraste WCAG AA', () => {
  const css = fs.readFileSync(CSS_PATH, 'utf8');

  const expectedTokens = {
    '--brand-navy': '#1F3464',
    '--brand-navy-deep': '#053166',
    '--brand-orange': '#FA7F29',
    '--brand-sky': '#39B6FF',
    '--brand-sky-deep': '#0095F3',
    '--brand-ice': '#C8E1ED',
    '--brand-charcoal': '#393E46',
    '--brand-whatsapp': '#01A884'
  };

  for (const [token, expectedHex] of Object.entries(expectedTokens)) {
    assert.equal(
      extractCssVar(css, token),
      expectedHex,
      `Token ${token} debe ser exactamente ${expectedHex} (paleta tuhogartemporal.com)`
    );
  }

  // Opción 1A: Botón CTA naranja #FA7F29 con texto Azul Corporativo #1F3464 >= 4.5:1 WCAG AA
  const ctaBg = extractCssVar(css, '--brand-orange');
  const ctaFg = extractCssVar(css, '--brand-navy');
  assert.ok(contrastRatio(ctaFg, ctaBg) >= 4.5, 'CTA #1F3464 sobre #FA7F29 debe cumplir WCAG AA (>= 4.5:1)');

  // Pestaña activa: blanco sobre #1F3464 >= 4.5:1
  assert.ok(contrastRatio('#FFFFFF', ctaFg) >= 4.5, 'Texto blanco sobre #1F3464 debe cumplir WCAG AA');

  // Footer institucional: enlaces celeste #39B6FF sobre gris carbón #393E46 >= 4.5:1
  const footerBg = extractCssVar(css, '--brand-charcoal');
  const footerLink = extractCssVar(css, '--brand-sky');
  assert.ok(contrastRatio(footerLink, footerBg) >= 4.5, 'Enlace #39B6FF sobre footer #393E46 debe cumplir WCAG AA');

  // Modo oscuro: texto principal y secundario sobre superficie oscura >= 4.5:1
  const darkBlock = css.slice(css.indexOf('html.dark'));
  const darkSurface = extractCssVar(darkBlock, '--bg-surface');
  const darkText = extractCssVar(darkBlock, '--text-primary');
  const darkSecondary = extractCssVar(darkBlock, '--text-secondary');
  assert.ok(darkSurface && darkText && darkSecondary, 'html.dark debe definir --bg-surface, --text-primary y --text-secondary');
  assert.ok(contrastRatio(darkText, darkSurface) >= 4.5, 'Texto primario en modo oscuro debe cumplir WCAG AA');
  assert.ok(contrastRatio(darkSecondary, darkSurface) >= 4.5, 'Texto secundario en modo oscuro debe cumplir WCAG AA');
});

test('Spec 006 RF-5 y RNF-2: Mapa de Calor armonizado (Opción 3A azul/celeste + naranja #FA7F29), accent-color y forced-colors', () => {
  const css = fs.readFileSync(CSS_PATH, 'utf8');

  assert.equal(extractCssVar(css, '--hm-1'), '#C8E1ED', '--hm-1 debe usar Celeste Hielo #C8E1ED');
  assert.equal(extractCssVar(css, '--hm-4'), '#1F3464', '--hm-4 debe usar Azul Corporativo #1F3464');
  assert.equal(extractCssVar(css, '--hm-committed'), '#FA7F29', '--hm-committed debe usar Naranja #FA7F29');

  assert.ok(css.includes('accent-color:'), 'custom.css debe declarar accent-color de marca (Modern Web Guidance)');
  assert.ok(css.includes('@media (forced-colors: active)'), 'custom.css debe incluir soporte para Forced Colors Mode');
  assert.ok(css.includes('.brand-topbar'), 'custom.css debe definir .brand-topbar institucional');
  assert.ok(css.includes('.brand-emblem'), 'custom.css debe definir .brand-emblem corporativo');
  assert.ok(css.includes('.mode-toggle-btn'), 'custom.css debe definir .mode-toggle-btn');
  assert.ok(css.includes('.btn-whatsapp'), 'custom.css debe definir .btn-whatsapp corporativo');
});

test('Spec 006 RF-2, RF-3, RF-6 y RF-7: index.html integra Outfit + Work Sans, doble encabezado, footer carbón y cero clases blue-600/indigo residuales', () => {
  const html = fs.readFileSync(HTML_PATH, 'utf8');
  const uiSrc = fs.readFileSync(UI_PATH, 'utf8');
  const licenseSrc = fs.readFileSync(LICENSE_PATH, 'utf8');

  // Tipografía compatible con Tu Hogar Temporal (Work Sans + Outfit)
  assert.ok(html.includes('Outfit'), 'index.html debe cargar la fuente Outfit para encabezados');
  assert.ok(html.includes('Work+Sans') || html.includes('Work Sans'), 'index.html debe cargar la fuente Work Sans');

  // Encabezado Opción 2A: franja superior institucional + título Reservas-Calendario intacto
  assert.ok(html.includes('brand-topbar'), 'index.html debe incluir la franja superior institucional .brand-topbar');
  assert.ok(html.includes('brand-emblem'), 'index.html debe usar el emblema corporativo .brand-emblem');
  assert.ok(html.includes('Reservas-Calendario'), 'Debe mantenerse el título Reservas-Calendario (Opción 2A)');

  // Firma reglamentaria intacta
  assert.ok(html.includes('id="footerCredits"'));
  assert.ok(html.includes('Análisis/Diseño de Andres Aguiar V'));
  assert.ok(html.includes('+56933395447'));

  // Sin clases genéricas blue-600 ni indigo residuales en UI principal
  assert.equal(html.includes('bg-blue-600'), false, 'index.html no debe conservar bg-blue-600 genérico');
  assert.equal(uiSrc.includes('bg-blue-600'), false, 'bookingUI.js no debe conservar bg-blue-600 genérico');
  assert.equal(licenseSrc.includes('bg-indigo-'), false, 'license.js debe armonizar el badge Trial con la paleta de marca');
});
