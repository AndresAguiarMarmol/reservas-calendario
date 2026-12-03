# Plan Técnico — Spec 003 (Acceso Directo por Licenciamiento y Localización Integral a Venezuela)

Basado en: `specs/003-sin-login-y-venezuela/spec.md` (Estado: `aprobada`) y `docs/constitution.md`.

## 1. Archivos Involucrados
- **Nuevo:** `assets/js/venezuelaLocations.js` (`VenezuelaLocations` UMD) — 25 entidades federales (23 Estados + Distrito Capital + Dependencias Federales) con ciudades principales y helpers puros (`obtenerEstados`, `obtenerCiudadesPorEstado`, `buscarEntidadPorNombre`, `esEstadoValido`).
- **Modificados:**
  - `assets/js/security.js`: conserva `sha256` UTF-8 puro e `instalarProteccionesAntiTamper`; elimina `ADMIN_PASSWORD_HASH`, `SESSION_KEY`, `validarClaveAcceso`, `estaAutenticado`, `guardarSesion`, `cerrarSesion`.
  - `assets/js/license.js`: correo fallback `usuario@reservascalendario.ve` y formato de fecha expirada `es-VE` (sal y protocolo 100% intactos).
  - `assets/js/app.js`: elimina `#authGate`, login y logout; `evaluarEstadoAplicacion` retorna directamente `'app'` o `'license_blocked'`.
  - `assets/js/bookingDomain.js`: propiedad usa `estado` (con migración retroactiva automática desde `region` en `validarPropiedad`, `crearPropiedad`, `actualizarPropiedad`, `filtrarPropiedades`, `consultarDisponibilidad`, `validarRespaldoDatos`), formato monetario **USD (`$`)** en `generarEnlaceWhatsAppReserva` y filtros por `estadoGeo` + `ciudad`/`ubicacion`.
  - `assets/js/bookingStorage.js`: normaliza automáticamente propiedades heredadas (`region` → `estado`) al leer o restaurar respaldos.
  - `assets/js/bookingUI.js` e `index.html`: elimina `#authGate`, `#logoutBtn`, `#licenseLogoutBtn`; incorpora selectores de Estado de Venezuela y datalist/filtro dinámico de Ciudades; etiquetas **Estado / Ciudad**, placeholders venezolanos (`+58`, Caracas, Lechería, Porlamar, Valencia, Mérida) y formato **USD** (`formatearMonedaUSD`).
- **Tests:** `tests/venezuela-locations.test.js` (nuevo) + actualización de `tests/security.test.js`, `tests/app-integration.test.js`, `tests/booking-properties.test.js`, `tests/booking-reservations.test.js`, `tests/heatmap-and-backup.test.js`, `tests/booking-storage.test.js`, `tests/heatmap-ui.test.js`.

## 2. Decisiones Técnicas y Alternativas Descartadas
1. **Conservar `assets/js/security.js` para `sha256` y Anti-Tamper.**
   - *Alternativa descartada:* Borrar `security.js` y mover `sha256` a `license.js`. Mantener `security.js` preserva separación de responsabilidades entre criptografía/anti-tamper y lógica de licencias.
2. **Selector `<select>` para Estado + `<input list="propCiudadDatalist">` para Ciudad.**
   - *Alternativa descartada:* `<select>` cerrado para Ciudad. En Venezuela existen cientos de parroquias, urbanizaciones y destinos turísticos menores; `<input list>` sugiere todas las ciudades principales del Estado seleccionado sin impedir registrar cualquier localidad específica.
3. **Retrocompatibilidad silenciosa `region` → `estado` en dominio y storage.**
   - *Alternativa descartada:* Romper compatibilidad con respaldos de `2026 12 002`. Mapear `datos.estado || datos.region` garantiza transición sin pérdida de datos.
4. **Formato USD claro (`$65 USD` / `$1.250,50 USD` en locale `es-VE`).**
   - *Alternativa descartada:* Usar `$` sin especificar moneda (puede confundirse con pesos). Indicar `USD` en etiquetas, montos y mensajes WhatsApp elimina toda ambigüedad.
