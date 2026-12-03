# Plan Técnico — Spec 002 (Gestión de Ocupación, Mapa de Calor tipo GitHub y Reservaciones)

Basado en: `specs/002-heat-map/spec.md` (Estado: `aprobada`), `docs/constitution.md` y el estado vigente en `memory.md` (Spec 001).

---

## 1. Archivos Involucrados y Responsabilidades

### Módulos nuevos (UMD: compatibles con `<script>` en `file://` y `require()` en `node --test`)
- **`assets/js/bookingDomain.js`** (`BookingDomain`) — **Lógica pura 100% desacoplada de DOM y almacenamiento:**
  - Aritmética segura de fechas calendario `YYYY-MM-DD` en UTC (inmune a cambios de horario DST, años bisiestos y cruces de año).
  - Gestión y validación del pool de propiedades (`RF-1`–`RF-5`).
  - Reglas BNB `[check-in, check-out)`, validación de solapamientos estrictos, ciclo de vida de reservaciones, buscador de disponibilidad y detección de compromisos vencidos (`RF-13`–`RF-21`).
  - Generador del Mapa de Calor anual tipo GitHub en modo **Consolidado** e **Individual**, incluyendo desglose diario y métricas del período (`RF-6`–`RF-12`).
  - Generación de enlace manual de WhatsApp con resumen de reserva y serialización/validación de respaldos (`RF-23`, `RF-24`).
- **`assets/js/bookingStorage.js`** (`BookingStorage`) — **Persistencia defensiva en `localStorage`:**
  - Claves: `reservas_properties_data` y `reservas_bookings_data`.
  - Lectura tolerante a datos corruptos/incompletos o modo incógnito (`RF-22`, `RNF-5`).
  - Restauración atómica de respaldos validados (`RF-24`).
- **`assets/js/bookingUI.js`** (`BookingUI`) — **Orquestador de vistas, eventos y diálogos nativos:**
  - Renderiza el Mapa de Calor anual (consolidado e individual), el buscador de disponibilidad, el panel de propiedades, el banner de alertas de compromisos vencidos y el módulo de respaldo manual.
  - Gestiona los diálogos nativos `<dialog>`: detalle de día/reserva, creación/edición de propiedad, creación/edición de reservación y confirmaciones (`RF-1`–`RF-24`).

### Archivos existentes a modificar
- **`index.html`** (`RF-5`–`RF-16`, `RF-21`, `RF-23`, `RF-24`, `RNF-2`, `RNF-3`):
  - Reemplazar el contenido de bienvenida placeholder dentro de `#appShell > main` por las vistas operativas de **Reservas-Calendario** (navegación por pestañas: *Mapa de Calor*, *Disponibilidad*, *Propiedades*, *Respaldo*), el banner de alertas de reservas comprometidas vencidas y los diálogos nativos `<dialog>`.
  - Cargar scripts en orden estricto: `security.js` → `license.js` → `bookingDomain.js` → `bookingStorage.js` → `bookingUI.js` → `app.js`.
- **`assets/css/custom.css`** (`RNF-2`, `RNF-3`):
  - Estilos de la grilla CSS Grid del Mapa de Calor tipo GitHub (7 filas × 52–53 columnas), paleta accesible WCAG AA en tema Claro y Oscuro para *Desocupado*, *Comprometido*, *Comprometido vencido*, *Ocupado* y niveles de intensidad consolidada (0%, 1–33%, 34–66%, 67–99%, 100%), scroll horizontal suave en 375 px y estilos de pestañas/tarjetas.
- **`assets/js/app.js`** (`RNF-4`):
  - Invocar `BookingUI.mount()` / `BookingUI.refresh()` únicamente cuando `state.vista === 'app'` (usuario autenticado + trial/licencia vigente), garantizando que nada operativo sea accesible antes de superar Spec 001.

### Pruebas automatizadas (`node --test`)
- `tests/booking-properties.test.js` (`RF-1`–`RF-5`)
- `tests/booking-reservations.test.js` (`RF-13`–`RF-21`)
- `tests/heatmap-and-backup.test.js` (`RF-6`–`RF-10`, `RF-23`, `RF-24`)
- `tests/booking-storage.test.js` (`RF-22`, `RF-24`, `RNF-5`)
- `tests/heatmap-ui.test.js` (`RF-5`–`RF-15`, `RF-21`, `RNF-2`, `RNF-3`, `RNF-4`)

---

## 2. Lógica Pura y Modelos de Datos (`assets/js/bookingDomain.js`)

### Modelos de Datos
```javascript
// Propiedad
{
  id: 'prop_<id>',
  nombre: 'Depto Costanera 402',      // Obligatorio, único entre activas (case-insensitive)
  tipo: 'apartamento' | 'casa' | 'local', // Obligatorio
  ciudad: 'Viña del Mar',             // Obligatorio
  region: 'Valparaíso',               // Obligatorio
  direccion: 'Av. Perú 402',          // Opcional
  capacidad: 4,                       // Entero >= 1 (default 1 si vacío)
  tarifaDia: 65000,                   // Número >= 0
  tarifaSemana: 400000,               // Número >= 0
  tarifaMes: 1300000,                 // Número >= 0
  notas: 'Vista al mar',              // Opcional
  activa: true,                       // true = Activa, false = Archivada
  createdAt: '2026-12-03T12:00:00Z',
  updatedAt: '2026-12-03T12:00:00Z'
}

// Reservación
{
  id: 'res_<id>',
  propiedadId: 'prop_<id>',           // Obligatorio (debe existir y estar activa al crear)
  checkIn: '2026-12-10',              // YYYY-MM-DD (inclusivo)
  checkOut: '2026-12-15',             // YYYY-MM-DD (exclusivo, > checkIn)
  estado: 'comprometido' | 'ocupado' | 'cancelada',
  clienteNombre: 'María González',    // Obligatorio
  clienteTelefono: '+56987654321',    // Opcional (validado al usar WhatsApp manual)
  modalidad: 'dias' | 'semanas' | 'meses', // Obligatorio
  montoEstimado: 325000,              // Número >= 0
  abono: 100000,                      // Número >= 0
  fechaLimiteConfirmacion: '2026-12-08', // YYYY-MM-DD opcional (solo aplica en 'comprometido')
  observaciones: 'Llegada 15:00 hrs', // Opcional
  createdAt: '2026-12-03T12:00:00Z',
  updatedAt: '2026-12-03T12:00:00Z'
}
```

### Firmas de Funciones Puras (con inyección de fecha `hoyISO` para determinismo)
```javascript
// Fechas calendario UTC seguras
esFechaISOValida(fechaStr)
sumarDiasISO(fechaStr, dias)
calcularNoches(checkIn, checkOut) // > 0 si checkOut > checkIn

// Propiedades (RF-1 a RF-5)
validarPropiedad(datos, propiedadesExistentes, excludeId = null)
crearPropiedad(datos, propiedadesExistentes, nowISO)
actualizarPropiedad(propiedades, id, cambios, nowISO)
puedeEliminarPropiedad(propiedadId, reservaciones) // false si tiene reservas (RF-4)
cambiarEstadoArchivoPropiedad(propiedades, id, activa, nowISO)
filtrarPropiedades(propiedades, { estado, tipo, ubicacion, texto })

// Reservaciones y Disponibilidad BNB (RF-13 a RF-21)
haySolapamientoBNB(checkInA, checkOutA, checkInB, checkOutB) // A.checkIn < B.checkOut && B.checkIn < A.checkOut
detectarConflictosReserva(propiedadId, checkIn, checkOut, reservaciones, excludeReservaId = null)
validarReservacion(datos, propiedades, reservaciones, excludeReservaId = null)
crearReservacion(datos, propiedades, reservaciones, nowISO)
actualizarReservacion(reservaciones, propiedades, id, cambios, nowISO)
confirmarPagoReservacion(reservaciones, id, { abono, montoEstimado, observaciones }, nowISO)
cancelarReservacion(reservaciones, id, nowISO)
consultarDisponibilidad(propiedades, reservaciones, { checkIn, checkOut, tipo, ubicacion, capacidadMinima })
obtenerComprometidasVencidas(reservaciones, propiedades, hoyISO)

// Mapa de Calor GitHub (RF-6 a RF-12)
construirMapaCalorAnual({
  anio,
  modo: 'consolidado' | 'individual',
  propiedadId,
  filtros: { tipo, ubicacion },
  propiedades,
  reservaciones,
  hoyISO
})
// Retorna: { anio, modo, totalDias, semanas: [[celda|null x 7]...], meses: [{mes, label, colIndex}], resumen: { porcentajeOcupacion, nochesOcupadas, nochesComprometidas, propiedadesConsideradas } }

// WhatsApp Manual y Respaldos (RF-23, RF-24)
generarEnlaceWhatsAppReserva(reserva, propiedad)
exportarRespaldoDatos(propiedades, reservaciones, nowISO)
validarRespaldoDatos(rawData)
```

---

## 3. Algoritmos Clave

### A. Algoritmo de Solapamiento Modelo BNB (`RF-14`, `RF-18`)
Dos intervalos semiabiertos `[checkInA, checkOutA)` y `[checkInB, checkOutB)` se solapan si y solo si:
```text
checkInA < checkOutB  AND  checkInB < checkOutA
```
- Ejemplo rotación mismo día: `[2026-03-10, 2026-03-15)` vs `[2026-03-15, 2026-03-20)`:
  `2026-03-10 < 2026-03-20` (true) AND `2026-03-15 < 2026-03-15` (**false**) → **Sin conflicto (permitido)**.
- Solo se consideran reservas con `estado !== 'cancelada'` y `id !== excludeReservaId`.

### B. Construcción del Mapa de Calor Anual tipo GitHub (`RF-6`–`RF-10`)
```text
1. Determinar propiedadesObjetivo:
   - Si modo === 'individual': [propiedadSeleccionada] (si existe).
   - Si modo === 'consolidado': propiedades activas que cumplen filtros (tipo, ubicacion).
2. Indexar reservas activas ('ocupado' | 'comprometido') que intersecten [anio-01-01, (anio+1)-01-01):
   - Para cada reserva, recortar su intervalo al año visible:
     desde = max(reserva.checkIn, `${anio}-01-01`)
     hasta = min(reserva.checkOut, `${anio + 1}-01-01`)
   - Recorrer día a día con sumarDiasISO(d, 1) mientras d < hasta e indexar en un mapa O(1) por fecha -> lista de reservas activas esa noche.
3. Recorrer los 365 o 366 días del año (1 ene a 31 dic):
   - Calcular semana/columna tipo GitHub (filas 0=Lun .. 6=Dom, columnas 0..52) y posición inicial de cada etiqueta de mes.
   - Modo individual:
     - Sin reserva -> estado: 'desocupado', nivel: 0
     - Con reserva 'ocupado' -> estado: 'ocupado', nivel: 4
     - Con reserva 'comprometido' -> estado: 'comprometido', vencida: Boolean(fechaLimite && fechaLimite <= hoyISO)
   - Modo consolidado (N = propiedadesObjetivo.length):
     - ocupadas = count('ocupado'), comprometidas = count('comprometido'), desocupadas = N - ocupadas - comprometidas
     - ratio = N > 0 ? (ocupadas + comprometidas) / N : 0
     - nivel: 0 (0%), 1 (1–33%), 2 (34–66%), 3 (67–99%), 4 (100%)
     - tieneComprometidas = comprometidas > 0, tieneComprometidasVencidas = any(vencida)
4. Acumular métricas anuales: nochesOcupadas, nochesComprometidas, capacidadTotalNoches = N * totalDiasAnio, porcentajeOcupacion = capacidadTotalNoches > 0 ? Math.round((nochesOcupadas / capacidadTotalNoches) * 1000) / 10 : 0.
```

---

## 4. Interfaz y Componentes del DOM (`index.html`, `assets/css/custom.css`, `assets/js/bookingUI.js`)
- **Banner de Alertas (`#expiredCommittedBanner`, `RF-21`):** Visible arriba del área operativa solo cuando existan reservas comprometidas con `fechaLimiteConfirmacion <= hoyISO`, con acceso rápido al detalle de cada una.
- **Barra de Navegación Interna (`#workspaceTabs`):** 4 pestañas accesibles (`role="tablist"`):
  1. **🔥 Mapa de Calor (`#panelHeatmap`):** Selector de modo (*Consolidado del Pool* / *Por Propiedad*), selector de propiedad (en modo individual) o filtros Tipo/Ciudad (en modo consolidado), selector de año (`◀ 2026 ▶`), 4 tarjetas de resumen (`RF-10`), grilla anual tipo GitHub (`#heatmapGrid`) con contenedor con scroll horizontal en móvil y leyenda visual accesible.
  2. **🔍 Disponibilidad (`#panelAvailability`):** Formulario de consulta (`check-in`, `check-out`, `tipo`, `ciudad/región`, `capacidad mínima`) + grilla de tarjetas de propiedades 100% libres con tarifa y botón **"Reservar"** (`RF-13`–`RF-15`).
  3. **🏠 Propiedades (`#panelProperties`):** Filtros (estado Activas/Archivadas/Todas, tipo, ubicación, buscador), botón **"+ Nueva Propiedad"** y listado de tarjetas/tabla con acciones *Ver Mapa*, *Editar*, *Archivar/Reactivar* o *Eliminar* (bloqueado con aviso si tiene reservas).
  4. **💾 Respaldo (`#panelBackup`):** Tarjeta de exportación (**Descargar Respaldo JSON**) y tarjeta de restauración (selector de archivo + vista previa de conteo de propiedades/reservas + confirmación explícita antes de reemplazar datos).
- **Diálogos Nativos `<dialog>` (siguiendo Modern Web Guidance):**
  - `#dayDetailModal`: Al hacer clic en un día del mapa individual o consolidado (`RF-11`, `RF-12`), muestra la fecha formateada, desglose por estado o detalle completo de la reserva, botón **Confirmar Pago → Ocupado**, **Editar**, **Cancelar**, **Enviar resumen por WhatsApp** (`RF-23`) y botón **Nueva Reserva** para propiedades desocupadas.
  - `#propertyFormModal`: Crear/editar propiedad con validación inline (`RF-1`–`RF-3`).
  - `#bookingFormModal`: Crear/editar reservación con cálculo en vivo de noches, validación BNB y despliegue explícito de conflictos si hay solapamiento (`RF-16`–`RF-20`).

---

## 5. Decisiones Técnicas y Alternativas Descartadas

1. **Decisión 1: Fechas como cadenas `YYYY-MM-DD` y aritmética en UTC puro (`Date.UTC`).**
   - *Alternativa descartada:* Usar `new Date('2026-12-10')` y `setDate()` en zona horaria local. En Chile (cambio de horario en abril y septiembre), la aritmética local puede provocar saltos de ±1 hora que corrompen el conteo de noches o duplican fechas en el mapa anual.
2. **Decisión 2: Mapa de Calor nativo en CSS Grid con `<button>` accesibles por día.**
   - *Alternativa descartada:* Integrar una librería externa (D3, Cal-Heatmap o Chart.js). Contradiría el Principio 1 de la Constitución (cero dependencias pesadas, 100% offline/portable) y complicaría la navegación por teclado y eventos táctiles en 375 px.
3. **Decisión 3: Tres módulos UMD especializados (`bookingDomain.js`, `bookingStorage.js`, `bookingUI.js`) sin tocar el núcleo de seguridad de Spec 001.**
   - *Alternativa descartada:* Agregar toda la lógica dentro de `app.js`. Separar dominio puro, persistencia y UI mantiene pruebas TDD sub-segundo con `node --test` y aísla totalmente Spec 002 de los módulos críticos `security.js` y `license.js`.
4. **Decisión 4: Formato JSON estructurado con metadatos (`app: 'Reservas-Calendario'`, `schemaVersion: 1`, `exportedAt`, `properties`, `bookings`) para respaldos manuales (`RF-24`).**
   - *Alternativa descartada:* Exportar CSV separado por entidad. JSON versionado garantiza integridad referencial entre propiedades y reservaciones y permite validación estricta previa a la restauración.
5. **Decisión 5: Escala visual diferenciada por color + indicador de borde/patrón para días comprometidos.**
   - *Alternativa descartada:* Mezclar *Ocupado* y *Comprometido* en un único tono verde. Separar **Verde esmeralda** (*Ocupado* confirmado/pagado), **Ámbar/Dorado** (*Comprometido* pendiente de confirmación, con borde rojo si la fecha límite venció) y **Gris neutro** (*Desocupado*) hace legible el estado en menos de un segundo tanto en tema Claro como Oscuro.

---

## 6. Estrategia de Pruebas y Cobertura de RF (`node --test`)

| Archivo de Prueba | Requisitos Cubiertos | Escenarios Verificados |
| :--- | :--- | :--- |
| `tests/booking-properties.test.js` | `RF-1`, `RF-2`, `RF-3`, `RF-4`, `RF-5` | Alta con campos obligatorios/opcionales; rechazo de duplicados activos, capacidad < 1 o tarifas negativas; edición preservando ID; bloqueo de borrado cuando existen reservas y ciclo Archivar/Reactivar; filtros combinados. |
| `tests/booking-reservations.test.js` | `RF-13`–`RF-21` | Modelo BNB (`check-out` libre el mismo día, estancia 1 noche, rechazo `check-out <= check-in`); bloqueo estricto de solapamiento contra *Ocupado* y *Comprometido*; cruce de año; edición propia sin falso conflicto; confirmar pago; cancelar y liberar noches; disponibilidad con filtros; detección de compromisos vencidos con `hoyISO` inyectado. |
| `tests/heatmap-and-backup.test.js` | `RF-6`–`RF-10`, `RF-12`, `RF-23`, `RF-24` | Matriz anual 365 días y bisiesto 366 días (2028); cruce dic→ene; vista individual (desocupado/comprometido/comprometido vencido/ocupado); vista consolidada (0% a 100%, pool vacío sin `NaN`, desglose diario); enlace WhatsApp manual válido y rechazo sin teléfono; exportación y validación de respaldo bueno vs. corrupto. |
| `tests/booking-storage.test.js` | `RF-22`, `RF-24`, `RNF-5` | Persistencia y recarga de propiedades y reservaciones; recuperación ante JSON corrupto o `localStorage` bloqueado; restauración atómica de respaldo válido y preservación íntegra ante respaldo inválido. |
| `tests/heatmap-ui.test.js` | `RF-5`–`RF-15`, `RF-21`, `RNF-2`, `RNF-3`, `RNF-4` | Presencia de pestañas, controles de mapa de calor, buscador de disponibilidad, diálogos `<dialog>`, orden de scripts, variables CSS del mapa de calor en tema claro/oscuro, sintaxis JS válida y protección bajo puerta de Spec 001. |
