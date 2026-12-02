/**
 * scripts/compile.js
 * Script de compilación estática de Reservas-Calendario.
 * Genera y fija en tiempo de compilación el año, mes y consecutivo de compilación
 * en el footer de index.html y en version.json.
 */

'use strict';

const fs = require('node:fs');
const path = require('node:path');

const versionFilePath = path.join(__dirname, '..', 'version.json');
const htmlFilePath = path.join(__dirname, '..', 'index.html');

let versionData = {
  year: 2026,
  month: '12',
  consecutive: '000',
  formatted: '2026 12 000',
  lastCompiled: ''
};

if (fs.existsSync(versionFilePath)) {
  try {
    versionData = JSON.parse(fs.readFileSync(versionFilePath, 'utf8'));
  } catch (e) {
    console.warn('Advertencia: no se pudo leer version.json, usando valores base.');
  }
}

const now = new Date();
const currentYear = now.getFullYear();
const currentMonth = String(now.getMonth() + 1).padStart(2, '0');

let nextConsecutiveNum = parseInt(versionData.consecutive || '0', 10);
if (Number.isNaN(nextConsecutiveNum)) nextConsecutiveNum = 0;

if (!process.argv.includes('--no-increment')) {
  nextConsecutiveNum += 1;
}

const consecutiveStr = String(nextConsecutiveNum).padStart(3, '0');
const formattedVersion = `${currentYear} ${currentMonth} ${consecutiveStr}`;

versionData.year = currentYear;
versionData.month = currentMonth;
versionData.consecutive = consecutiveStr;
versionData.formatted = formattedVersion;
versionData.lastCompiled = now.toISOString();

fs.writeFileSync(versionFilePath, JSON.stringify(versionData, null, 2) + '\n', 'utf8');

if (!fs.existsSync(htmlFilePath)) {
  console.warn('[Reservas-Calendario Compilación] index.html no encontrado; solo se actualizó version.json.');
  process.exit(0);
}

let html = fs.readFileSync(htmlFilePath, 'utf8');

const devCreditHtml = `<div class="footer-credits" id="footerCredits">"Análisis/Diseño de Andres Aguiar V", ${formattedVersion}, "Santiago de Chile Contacto <a href="tel:+56933395447" class="dev-link">+56933395447</a> - Whatsapp <a href="https://wa.me/56933395447" target="_blank" rel="noopener noreferrer" class="dev-link">+56933395447</a>"</div>`;

const creditRegex = /<div class="footer-credits" id="footerCredits">[\s\S]*?<\/div>/;

if (creditRegex.test(html)) {
  html = html.replace(creditRegex, devCreditHtml);
} else if (html.includes('</footer>')) {
  html = html.replace('</footer>', `  ${devCreditHtml}\n  </footer>`);
} else {
  console.warn('[Reservas-Calendario Compilación] No se encontró </footer> ni #footerCredits en index.html.');
}

fs.writeFileSync(htmlFilePath, html, 'utf8');

console.log(`[Reservas-Calendario Compilación] Compilación ${formattedVersion} aplicada exitosamente en index.html.`);
console.log(`Texto generado: "Análisis/Diseño de Andres Aguiar V", ${formattedVersion}, "Santiago de Chile Contacto +56933395447 - Whatsapp +56933395447"`);
