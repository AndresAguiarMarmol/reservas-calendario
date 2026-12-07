# Spec 006: Diseño y Paleta de Colores 100% Compatible con Tu Hogar Temporal (`tuhogartemporal.com`)

- **Estado:** implementada
- **Fecha:** 2026-12-07
- **Compilación objetivo:** `2026 12 006`
- **Referencia visual:** `https://tuhogartemporal.com/`

---

## 1. Contexto y Objetivo
Unificar la identidad visual de **Reservas-Calendario** con el diseño y la paleta de colores oficial en producción de `https://tuhogartemporal.com/`, preservando la portabilidad total (`file://` sin imágenes externas hotlinkeadas), el modo Claro/Oscuro accesible WCAG AA, la responsividad desde 375 px, la impresión limpia `@media print` y todos los módulos de seguridad, licenciamiento offline y lógica de negocio.

### Decisiones aprobadas por el usuario
- **1A — Contraste WCAG AA en botones CTA naranja:** Fondo naranja exacto de marca `#FA7F29` con texto en Azul Corporativo `#1F3464` (ratio `4.69:1` ≥ `4.5:1` WCAG AA).
- **2A — Identidad del encabezado:** Conservar el nombre funcional **"Reservas-Calendario"** (*Propiedades y Ocupación · Venezuela (USD)*) con diseño de doble nivel (franja superior institucional `#393E46` + barra sticky translúcida blanca con emblema `#1F3464`/`#FA7F29`).
- **3A — Mapa de Calor armonizado con la marca:** Escala de *Ocupado (pagado)* en tonos Azul Corporativo / Celeste (`#C8E1ED` → `#39B6FF` → `#0095F3` → `#1F3464`), *Comprometido* en Naranja Corporativo `#FA7F29` y *Compromiso vencido* con anillo rojo `#DC2626`.

---

## 2. Requisitos Funcionales (Sintaxis EARS)

- **RF-1 (Tokens oficiales de paleta `tuhogartemporal.com`):** El sistema deberá declarar en `:root` dentro de `assets/css/custom.css` los tokens oficiales de color extraídos de `tuhogartemporal.com`: `--brand-navy` (`#1F3464`), `--brand-navy-deep` (`#053166`), `--brand-orange` (`#FA7F29`), `--brand-sky` (`#39B6FF`), `--brand-sky-deep` (`#0095F3`), `--brand-ice` (`#C8E1ED`), `--brand-charcoal` (`#393E46`) y `--brand-whatsapp` (`#01A884`).
- **RF-2 (Tipografía geométrica compatible y offline-safe):** Cuando el usuario cargue `index.html`, la interfaz deberá cargar **Outfit** (equivalente geométrica abierta de *Garet Heavy/Book* para encabezados) y **Work Sans** (tipografía oficial de `tuhogartemporal.com` para cuerpo y UI) con `display=swap` y fallback seguro al sistema sin bloquear el render bajo `file://`.
- **RF-3 (Encabezado de doble nivel estilo Tu Hogar Temporal):** El `<header>` deberá presentar una franja superior institucional delgada en Gris Carbón (`#393E46`) con texto claro y acento naranja (`#FA7F29`), seguida de la barra principal sticky translúcida (`rgba(255, 255, 255, 0.90)` en claro / superficie navy-carbón en oscuro) manteniendo el título **"Reservas-Calendario"**, el emblema corporativo `#1F3464`/`#FA7F29`, el badge de licencia visible desde 375 px y el botón de tema Claro/Oscuro.
- **RF-4 (Botones CTA, pestañas y superficies corporativas):**
  - Los botones primarios `.btn-primary` deberán usar fondo `#FA7F29` con texto `#1F3464` (`font-weight: 800`, transición suave y contraste WCAG AA ≥ 4.5:1).
  - Las pestañas activas (`.tab-pill.active`) y los conmutadores activos de vista del Mapa de Calor deberán usar Azul Corporativo `#1F3464` con texto `#FFFFFF`.
  - Las tarjetas principales (`.surface-card`) deberán presentar fondo blanco puro (`#FFFFFF`) en modo claro sobre canvas gris suave (`#F4F4F4`), radios redondeados generosos (`18px`–`20px`), sombra sutil azulada (`rgba(31, 52, 100, 0.08)`) y encabezados de sección acentuados con Celeste Hielo (`#C8E1ED`).
- **RF-5 (Mapa de Calor armonizado con la marca — Opción 3A):** Las celdas del Mapa de Calor deberán representar ocupación pagada mediante la escala progresiva Celeste Hielo → Celeste → Azul Cielo → Azul Corporativo (`#C8E1ED`, `#39B6FF`, `#0095F3`, `#1F3464` en claro; escala de alto contraste equivalente en modo oscuro), las noches comprometidas en Naranja Corporativo (`#FA7F29`) y las comprometidas vencidas con anillo de alerta rojo (`#DC2626` / `#F87171`), incluyendo barras de ocupación `.occ-bar-fill` y KPIs consistentes en `bookingUI.js`.
- **RF-6 (Footer institucional Gris Carbón e invariante de autoría):** El pie de página `.app-footer` deberá utilizar fondo Gris Carbón (`#393E46`) con texto claro de alto contraste y enlaces `.dev-link` en Celeste (`#39B6FF`), preservando **100% intacto** el bloque `#footerCredits` y la compatibilidad exacta con `scripts/compile.js`.
- **RF-7 (Modo Oscuro derivado de la marca y armonización de UI):** Cuando `html.dark` o `meta[name="color-scheme"][content="dark"]` esté activo, la aplicación deberá aplicar una paleta oscura armonizada derivada de `#393E46` y `#1F3464` (`#141923`, `#1C2331`, `#262F3F`) con acentos `#FA7F29` y `#39B6FF`, sustituyendo clases genéricas `blue-*`/`indigo-*` restantes en `index.html`, `bookingUI.js` y `license.js`.

---

## 3. Requisitos No Funcionales (RNF)

- **RNF-1 (Contraste WCAG AA):** Todo par de texto normal/fondo crítico de la paleta (títulos, cuerpo, botones `.btn-primary`, pestañas `.tab-pill.active`, footer `.dev-link`, badges y modo oscuro) deberá cumplir ratio de contraste ≥ `4.5:1` (verificado automáticamente en pruebas unitarias).
- **RNF-2 (Accesibilidad moderna — Modern Web Guidance):** Incluir `color-scheme: light dark`, `accent-color` de marca, indicadores `:focus-visible` de alto contraste y soporte explícito `@media (forced-colors: active)` sin depender únicamente del color para indicar estado.
- **RNF-3 (Impresión limpia `@media print`):** Al imprimir o exportar PDF desde Reportes, los fondos oscuros (`#393E46` y `html.dark`) y la franja superior decorativa deberán neutralizarse a papel blanco con texto oscuro legible.
- **RNF-4 (Cero regresiones funcionales y de seguridad):** No alterar la lógica pura de `security.js`, `bookingDomain.js`, `bookingStorage.js`, `reportsDomain.js`, `venezuelaLocations.js`, la validación criptográfica de `license.js`, ni ninguno de los 45 tests previos.

---

## 4. Definition of Done (DoD)
- [x] Tokens oficiales de `tuhogartemporal.com` y modo Claro/Oscuro definidos en `assets/css/custom.css`.
- [x] Tipografía `Outfit` + `Work Sans` y paleta Tailwind `brand` configuradas en `index.html`.
- [x] Encabezado doble nivel `#393E46` + barra sticky translúcida y footer `#393E46` implementados sin romper `#footerCredits`.
- [x] Mapa de Calor (escala azul corporativo + naranja `#FA7F29`) y componentes dinámicos armonizados en `bookingUI.js` y `license.js`.
- [x] Suite TDD `tests/theme-branding.test.js` y todos los tests previos (`npm test`) pasando al 100% en verde.
- [x] Compilación fija `2026 12 006` generada con `npm run build`.
- [x] `AGENTS.md`, `memory.md` y `spec.md` actualizados, commit limpio y push a `origin/main`.
