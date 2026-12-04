# Plan Técnico — Spec 004 (Check-out +7 Días y Cascada Estado → Ciudad)

## 1. Archivos Modificados
- `assets/js/bookingDomain.js`:
  - `calcularCheckOutPorDefecto(checkInISO, dias = 7)`: retorna `sumarDiasISO(checkInISO, dias)` si `esFechaISOValida(checkInISO)` y `dias >= 1`; de lo contrario retorna `''`.
  - `obtenerOpcionesCiudadesPorEstado(estadoGeo, propiedades = [], catalog = null)`: combina las ciudades oficiales del Estado seleccionado (vía `VenezuelaLocations.obtenerCiudadesPorEstado`) con cualquier ciudad registrada en `propiedades` pertenecientes a ese Estado (o todas si `estadoGeo === 'todos'`), deduplicadas y ordenadas en español (`es-VE`).
- `index.html`:
  - Convertir `#availLocation`, `#heatmapFilterLocation` y `#propFilterLocation` a `<select class="form-input">` con opción inicial `<option value="">Todas las ciudades</option>` (retirando los `<datalist>` de filtros que quedaban ocultos hasta borrar texto).
  - Mantener `#propCiudadInput` con `<datalist id="propCiudadDatalist">` en el formulario de propiedades para permitir poblaciones menores personalizadas.
- `assets/js/bookingUI.js`:
  - Inicializar `#availCheckIn = hoy` y `#availCheckOut = Domain.calcularCheckOutPorDefecto(hoy, 7)` con `min = Domain.sumarDiasISO(hoy, 1)`.
  - Escuchar `change` en `#availCheckIn` para recalcular `#availCheckOut = calcularCheckOutPorDefecto(val, 7)` y actualizar `min`, dejando `#availCheckOut` editable.
  - Helper `populateCitySelect(selectEl, estadoGeo)`: puebla el `<select>` con `Domain.obtenerOpcionesCiudadesPorEstado(...)`, preservando el valor solo si sigue perteneciendo al nuevo Estado (de lo contrario selecciona `""` = *Todas las ciudades*).
  - Al cambiar `#propEstadoInput`, actualizar `propCiudadDatalist` y limpiar `#propCiudadInput` si el valor actual pertenecía a otro Estado distinto del seleccionado.
- `tests/booking-reservations.test.js` y `tests/heatmap-ui.test.js`: pruebas TDD cubriendo `RF-1` a `RF-6`.
