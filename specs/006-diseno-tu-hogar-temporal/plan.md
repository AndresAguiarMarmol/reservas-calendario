# Plan Técnico — Spec 006: Diseño y Paleta Tu Hogar Temporal

## Arquitectura de Estilos y Tokens
1. **Capa de Tokens (`assets/css/custom.css`):**
   - Definir la paleta oficial de `tuhogartemporal.com` en `:root`:
     - `--brand-navy: #1F3464`
     - `--brand-navy-deep: #053166`
     - `--brand-orange: #FA7F29`
     - `--brand-orange-hover: #FF9447` (con texto `#1F3464` mantiene contraste `5.55:1` > 4.5:1)
     - `--brand-sky: #39B6FF`
     - `--brand-sky-deep: #0095F3`
     - `--brand-sky-accessible: #0077C2` (para texto pequeño sobre blanco: `4.75:1`)
     - `--brand-ice: #C8E1ED`
     - `--brand-charcoal: #393E46`
     - `--brand-whatsapp: #01A884` / `--brand-whatsapp-accessible: #017A60` (`5.31:1` con blanco)
   - Definir modo claro (`--bg-primary: #F4F4F4`, `--bg-surface: #FFFFFF`, `--bg-elevated: #EEF4F8`, `--text-primary: #1F3464`, `--text-body: #393E46`, `--text-secondary: #525B68`, `--border-color: #D5E2EC`) y modo oscuro (`--bg-primary: #141923`, `--bg-surface: #1C2331`, `--bg-elevated: #252E3F`, `--text-primary: #F4F7FA`, `--text-secondary: #B8C7D9`, `--border-color: #313D52`).
   - Escala del Mapa de Calor (Opción 3A):
     - Claro: `--hm-0: #E4EBF1`, `--hm-1: #C8E1ED`, `--hm-2: #6EC8FF`, `--hm-3: #0095F3`, `--hm-4: #1F3464`, `--hm-committed: #FA7F29`, `--hm-committed-border: #C45308`, `--hm-overdue-ring: #DC2626`.
     - Oscuro: `--hm-0: #252E3F`, `--hm-1: #173454`, `--hm-2: #1A528A`, `--hm-3: #0095F3`, `--hm-4: #39B6FF`, `--hm-committed: #FA7F29`, `--hm-committed-border: #FFD0A6`, `--hm-overdue-ring: #F87171`.
   - Clases semánticas nuevas/actualizadas: `.brand-topbar`, `.brand-emblem`, `.panel-banner`, `.btn-primary` (naranja `#FA7F29` + texto `#1F3464`), `.btn-secondary`, `.btn-whatsapp` (`#017A60`), `.mode-toggle-btn`, `.mode-toggle-btn.active` (`#1F3464`), `.app-footer` (`#393E46` + `.dev-link` `#39B6FF`), `accent-color`, `@media (forced-colors: active)` y `@media print`.

2. **Capa HTML (`index.html`):**
   - Cargar `Outfit` (600, 700, 800) y `Work Sans` (400, 500, 600, 700) en Google Fonts.
   - Extender `tailwind.config.theme.extend` con `fontFamily` (`display: ['Outfit', ...]`, `sans: ['Work Sans', ...]`) y colores `brand`.
   - Incorporar la barra superior delgada `.brand-topbar` (`#393E46`) dentro del `<header>` (oculta en `@media print`), actualizar el emblema `RC` a `.brand-emblem`, añadir encabezados de sección estilizados y reemplazar clases `bg-blue-600`, `text-blue-600`, `bg-emerald-600` sueltas por clases de marca.

3. **Capa UI Dinámica (`assets/js/bookingUI.js` y `assets/js/license.js`):**
   - En `bookingUI.js`: reemplazar `bg-blue-600` del selector de modo del Mapa de Calor por `.mode-toggle-btn active` (azul corporativo `#1F3464`), armonizar colores de KPIs (ocupación en azul corporativo/celeste, ingresos confirmados en verde corporativo `#017A60`, comprometidos/cobranza en naranja `#C85A0E`/`#FA7F29`) y botones de WhatsApp/confirmación.
   - En `license.js`: sustituir clases `indigo-*` del estado Trial por paleta azul hielo/navy de marca (`brand-trial-badge` o tonos `sky`/`slate` armonizados) preservando el texto y la estructura exacta del badge.

4. **Estrategia de Verificación (TDD):**
   - Crear `tests/theme-branding.test.js` primero (fase Roja) validando:
     1. Todos los tokens hex oficiales de `tuhogartemporal.com` en `custom.css`.
     2. Función matemática de contraste WCAG AA ≥ 4.5:1 sobre los pares críticos de texto/fondo (claro, oscuro, CTA naranja `#1F3464`/`#FA7F29`, footer `#39B6FF`/`#393E46`).
     3. Escala azul/celeste + naranja `#FA7F29` del Mapa de Calor (Opción 3A) y `@media (forced-colors: active)` + `accent-color` + `@media print`.
     4. Tipografía `Outfit` + `Work Sans`, franja `.brand-topbar`, preservación de "Reservas-Calendario" y `#footerCredits` en `index.html`, y ausencia de `bg-blue-600` residual en `index.html`/`bookingUI.js`.
   - Ejecutar `npm test` (falla en Rojo), implementar cambios, re-ejecutar `npm test` (100% Verde), `node --check` en todos los `.js`, `npm run build` (`2026 12 006`).
