/**
 * bookingUI.js — Controlador de Interfaz para Spec 002 (Mapa de Calor, Disponibilidad, Propiedades y Respaldos)
 * Se monta únicamente tras superar las puertas de Acceso y Licenciamiento de Spec 001 (RNF-4).
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], function () { return factory(root); });
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.BookingUI = factory(root);
  }
}(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  function getDomain() {
    if (root && root.BookingDomain) return root.BookingDomain;
    if (typeof module === 'object' && module.exports && typeof require === 'function') {
      return require('./bookingDomain.js');
    }
    throw new Error('BookingDomain no disponible.');
  }

  function getStorage() {
    if (root && root.BookingStorage) return root.BookingStorage;
    if (typeof module === 'object' && module.exports && typeof require === 'function') {
      return require('./bookingStorage.js');
    }
    throw new Error('BookingStorage no disponible.');
  }

  function getVenezuela() {
    if (root && root.VenezuelaLocations) return root.VenezuelaLocations;
    if (typeof module === 'object' && module.exports && typeof require === 'function') {
      return require('./venezuelaLocations.js');
    }
    return null;
  }

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function etiquetaTipoPropiedad(tipo) {
    if (tipo === 'apartamento') return 'Apartamento';
    if (tipo === 'casa') return 'Casa';
    if (tipo === 'local') return 'Local';
    return String(tipo || '');
  }

  function etiquetaModalidad(mod) {
    if (mod === 'semanas') return 'Semanas';
    if (mod === 'meses') return 'Meses';
    return 'Días';
  }

  function formatearMonedaUSD(valor) {
    const Domain = getDomain();
    return Domain.formatearMonedaUSD(valor);
  }

  function obtenerUbicacionPropiedad(p) {
    if (!p) return '';
    const Domain = getDomain();
    const est = Domain.obtenerEstadoGeoPropiedad(p);
    return est ? `${p.ciudad}, ${est}` : String(p.ciudad || '');
  }

  function populateVenezuelaStateSelect(selectEl, includeAllOption, allLabel = 'Todos los Estados') {
    const Ve = getVenezuela();
    if (!selectEl || !Ve) return;
    const currentVal = selectEl.value;
    const estados = Ve.obtenerEstados();
    const options = [];
    if (includeAllOption) {
      options.push(`<option value="todos">${escapeHtml(allLabel)}</option>`);
    } else {
      options.push('<option value="">Selecciona un Estado...</option>');
    }
    for (const est of estados) {
      options.push(`<option value="${escapeHtml(est)}">${escapeHtml(est)}</option>`);
    }
    selectEl.innerHTML = options.join('');
    if (currentVal && (currentVal === 'todos' || estados.includes(currentVal))) {
      selectEl.value = currentVal;
    }
  }

  function populateCityDatalist(datalistEl, selectedState) {
    const Domain = getDomain();
    const Ve = getVenezuela();
    if (!datalistEl) return;
    const cities = Domain.obtenerOpcionesCiudadesPorEstado(selectedState || 'todos', properties, Ve);
    datalistEl.innerHTML = cities.map(c => `<option value="${escapeHtml(c)}"></option>`).join('');
  }

  function populateCitySelect(selectEl, selectedState, allLabel = 'Todas las ciudades') {
    const Domain = getDomain();
    const Ve = getVenezuela();
    if (!selectEl) return;
    const previousValue = selectEl.value;
    const cities = Domain.obtenerOpcionesCiudadesPorEstado(selectedState || 'todos', properties, Ve);
    const label = selectedState && selectedState !== 'todos'
      ? `Todas (${selectedState})`
      : allLabel;

    const options = [`<option value="">${escapeHtml(label)}</option>`];
    for (const c of cities) {
      options.push(`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`);
    }
    selectEl.innerHTML = options.join('');

    if (previousValue && cities.some(c => Domain.normalizarTexto(c) === Domain.normalizarTexto(previousValue))) {
      const match = cities.find(c => Domain.normalizarTexto(c) === Domain.normalizarTexto(previousValue));
      selectEl.value = match;
    } else {
      selectEl.value = '';
    }
  }

  function syncFilterCitySelects() {
    const hmStateSel = document.getElementById('heatmapFilterState');
    const hmCitySel = document.getElementById('heatmapFilterLocation');
    const availStateSel = document.getElementById('availState');
    const availCitySel = document.getElementById('availLocation');
    const propFilterStateSel = document.getElementById('propFilterState');
    const propFilterCitySel = document.getElementById('propFilterLocation');

    populateCitySelect(hmCitySel, hmStateSel ? hmStateSel.value : 'todos');
    populateCitySelect(availCitySel, availStateSel ? availStateSel.value : 'todos');
    populateCitySelect(propFilterCitySel, propFilterStateSel ? propFilterStateSel.value : 'todos');
  }

  function obtenerHoyISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  /**
   * Construye el texto accesible (title / aria-label) para cada celda del mapa de calor.
   */
  function construirTooltipCelda(celda, modo) {
    if (!celda) return '';
    if (modo === 'individual') {
      if (celda.estado === 'ocupado') {
        const cli = celda.ocupadas[0] && celda.ocupadas[0].reservacion
          ? ` — ${celda.ocupadas[0].reservacion.clienteNombre}`
          : '';
        return `${celda.fecha}: Ocupado (confirmado/pagado)${cli}`;
      }
      if (celda.estado === 'comprometido') {
        const cli = celda.comprometidas[0] && celda.comprometidas[0].reservacion
          ? ` — ${celda.comprometidas[0].reservacion.clienteNombre}`
          : '';
        const aviso = celda.tieneComprometidaVencida ? ' [Fecha límite vencida]' : '';
        return `${celda.fecha}: Comprometido (pendiente confirmación)${cli}${aviso}`;
      }
      return `${celda.fecha}: Desocupado (disponible)`;
    }

    const o = celda.ocupadas ? celda.ocupadas.length : 0;
    const c = celda.comprometidas ? celda.comprometidas.length : 0;
    const d = celda.desocupadas ? celda.desocupadas.length : 0;
    const oTxt = `${o} ${o === 1 ? 'ocupada' : 'ocupadas'}`;
    const cTxt = `${c} ${c === 1 ? 'comprometida' : 'comprometidas'}`;
    const dTxt = `${d} ${d === 1 ? 'desocupada' : 'desocupadas'}`;
    return `${celda.fecha} (${celda.porcentaje || 0}%): ${oTxt}, ${cTxt}, ${dTxt}`;
  }

  // Estado del controlador en navegador
  let mounted = false;
  let notifyFn = function () {};
  let properties = [];
  let bookings = [];
  let activeTab = 'heatmap';
  let heatmapMode = 'consolidado';
  let heatmapYear = new Date().getFullYear();
  let selectedPropertyId = '';
  let lastHeatmapResult = null;
  let pendingBackupPayload = null;

  function openDialogSafe(dialogEl) {
    if (!dialogEl) return;
    if (!dialogEl.open) {
      if (typeof dialogEl.showModal === 'function') {
        dialogEl.showModal();
      } else {
        dialogEl.setAttribute('open', 'open');
      }
    }
  }

  function closeDialogSafe(dialogEl) {
    if (!dialogEl || !dialogEl.open) return;
    if (typeof dialogEl.close === 'function') {
      dialogEl.close();
    } else {
      dialogEl.removeAttribute('open');
    }
  }

  function enableLightDismissFallback(dialogEl) {
    if (!dialogEl) return;
    if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e) => {
        const r = dialogEl.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      dialogEl.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
      dialogEl.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutside(e)) closeDialogSafe(dialogEl);
        pressedOutside = false;
      });
    }
  }

  function loadStateFromDisk() {
    const Storage = getStorage();
    const data = Storage.cargarDatos();
    properties = data.properties;
    bookings = data.bookings;
    if (!selectedPropertyId || !properties.some(p => p.id === selectedPropertyId)) {
      const firstActive = properties.find(p => p.activa !== false) || properties[0];
      selectedPropertyId = firstActive ? firstActive.id : '';
    }
  }

  function saveStateToDisk() {
    const Storage = getStorage();
    Storage.guardarDatos(undefined, properties, bookings);
  }

  // =========================================================================
  // RENDERIZADO DE SECCIONES
  // =========================================================================

  function renderExpiredCommittedBanner() {
    const Domain = getDomain();
    const banner = document.getElementById('expiredCommittedBanner');
    const listEl = document.getElementById('expiredCommittedList');
    if (!banner || !listEl) return;

    const overdue = Domain.obtenerComprometidasVencidas(bookings, properties, obtenerHoyISO());
    if (overdue.length === 0) {
      banner.classList.add('hidden');
      listEl.innerHTML = '';
      return;
    }

    banner.classList.remove('hidden');
    listEl.innerHTML = overdue.map(({ reservacion, propiedad }) => `
      <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs">
        <div>
          <strong class="font-bold">${escapeHtml(propiedad ? propiedad.nombre : 'Propiedad')}</strong>
          · ${escapeHtml(reservacion.clienteNombre)}
          · <span class="font-mono">${escapeHtml(reservacion.checkIn)} → ${escapeHtml(reservacion.checkOut)}</span>
          · <span class="text-rose-700 dark:text-rose-300 font-semibold">Límite: ${escapeHtml(reservacion.fechaLimiteConfirmacion)}</span>
        </div>
        <button type="button" data-action="inspect-booking" data-booking-id="${escapeHtml(reservacion.id)}"
          class="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer">
          Revisar
        </button>
      </div>
    `).join('');
  }

  function renderPropertySelectorForHeatmap() {
    const select = document.getElementById('heatmapPropertySelect');
    if (!select) return;
    if (properties.length === 0) {
      select.innerHTML = '<option value="">Sin propiedades registradas</option>';
      selectedPropertyId = '';
      return;
    }
    if (!properties.some(p => p.id === selectedPropertyId)) {
      const firstActive = properties.find(p => p.activa !== false) || properties[0];
      selectedPropertyId = firstActive.id;
    }
    select.innerHTML = properties.map(p => {
      const tag = p.activa === false ? ' [Archivada]' : '';
      return `<option value="${escapeHtml(p.id)}" ${p.id === selectedPropertyId ? 'selected' : ''}>${escapeHtml(p.nombre)} — ${escapeHtml(p.ciudad)} (${etiquetaTipoPropiedad(p.tipo)})${tag}</option>`;
    }).join('');
  }

  function renderHeatmap() {
    const Domain = getDomain();
    const yearLabel = document.getElementById('heatmapYearLabel');
    const modeConsolBtn = document.getElementById('heatmapModeConsolidatedBtn');
    const modeIndBtn = document.getElementById('heatmapModeIndividualBtn');
    const propWrap = document.getElementById('heatmapPropertySelectWrap');
    const typeWrap = document.getElementById('heatmapFilterTypeWrap');
    const stateWrap = document.getElementById('heatmapFilterStateWrap');
    const locWrap = document.getElementById('heatmapFilterLocationWrap');
    const summaryEl = document.getElementById('heatmapSummaryCards');
    const monthsEl = document.getElementById('heatmapMonthsRow');
    const gridEl = document.getElementById('heatmapGrid');
    const emptyNotice = document.getElementById('heatmapEmptyNotice');
    const boardWrap = document.getElementById('heatmapBoardWrap');

    if (!gridEl || !summaryEl) return;

    if (yearLabel) yearLabel.textContent = String(heatmapYear);

    const isInd = heatmapMode === 'individual';
    if (modeConsolBtn) {
      modeConsolBtn.className = `px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${!isInd ? 'bg-blue-600 text-white shadow-sm' : ''}`;
    }
    if (modeIndBtn) {
      modeIndBtn.className = `px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${isInd ? 'bg-blue-600 text-white shadow-sm' : ''}`;
    }
    if (propWrap) propWrap.classList.toggle('hidden', !isInd);
    if (typeWrap) typeWrap.classList.toggle('hidden', isInd);
    if (stateWrap) stateWrap.classList.toggle('hidden', isInd);
    if (locWrap) locWrap.classList.toggle('hidden', isInd);

    renderPropertySelectorForHeatmap();

    const filterTypeEl = document.getElementById('heatmapFilterType');
    const filterStateEl = document.getElementById('heatmapFilterState');
    const filterLocEl = document.getElementById('heatmapFilterLocation');

    const mapData = Domain.construirMapaCalorAnual({
      anio: heatmapYear,
      modo: heatmapMode,
      propiedadId: selectedPropertyId,
      filtros: {
        tipo: filterTypeEl ? filterTypeEl.value : 'todos',
        estadoGeo: filterStateEl ? filterStateEl.value : 'todos',
        ubicacion: filterLocEl ? filterLocEl.value : ''
      },
      propiedades: properties,
      reservaciones: bookings,
      hoyISO: obtenerHoyISO()
    });
    lastHeatmapResult = mapData;

    const { porcentajeOcupacion, nochesOcupadas, nochesComprometidas, propiedadesConsideradas } = mapData.resumen;
    summaryEl.innerHTML = `
      <div class="rounded-xl border p-3" style="border-color: var(--border-color); background-color: var(--bg-elevated);">
        <p class="text-[11px] font-semibold" style="color: var(--text-secondary);">Ocupación pagada ${heatmapYear}</p>
        <p class="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">${porcentajeOcupacion}%</p>
      </div>
      <div class="rounded-xl border p-3" style="border-color: var(--border-color); background-color: var(--bg-elevated);">
        <p class="text-[11px] font-semibold" style="color: var(--text-secondary);">Noches ocupadas</p>
        <p class="text-xl font-extrabold tabular-nums">${nochesOcupadas}</p>
      </div>
      <div class="rounded-xl border p-3" style="border-color: var(--border-color); background-color: var(--bg-elevated);">
        <p class="text-[11px] font-semibold" style="color: var(--text-secondary);">Noches comprometidas</p>
        <p class="text-xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">${nochesComprometidas}</p>
      </div>
      <div class="rounded-xl border p-3" style="border-color: var(--border-color); background-color: var(--bg-elevated);">
        <p class="text-[11px] font-semibold" style="color: var(--text-secondary);">Propiedades en vista</p>
        <p class="text-xl font-extrabold tabular-nums">${propiedadesConsideradas}</p>
      </div>
    `;

    const hasProperties = properties.length > 0;
    if (emptyNotice) emptyNotice.classList.toggle('hidden', hasProperties);
    if (boardWrap) boardWrap.classList.toggle('hidden', !hasProperties);
    if (!hasProperties) {
      gridEl.innerHTML = '';
      if (monthsEl) monthsEl.innerHTML = '';
      return;
    }

    // Etiquetas de meses alineadas a las columnas de semanas
    if (monthsEl) {
      const cols = new Array(mapData.semanas.length).fill('');
      for (const m of mapData.meses) {
        if (m.colIndex < cols.length) cols[m.colIndex] = m.label;
      }
      monthsEl.innerHTML = cols.map(lbl => `<span>${escapeHtml(lbl)}</span>`).join('');
    }

    // Renderizar celdas (7 filas x N semanas)
    const cellsHtml = [];
    for (const semana of mapData.semanas) {
      for (let slot = 0; slot < 7; slot++) {
        const celda = semana[slot];
        if (!celda) {
          cellsHtml.push('<span class="hm-cell-empty" aria-hidden="true"></span>');
          continue;
        }

        const classes = ['hm-cell'];
        if (heatmapMode === 'individual') {
          if (celda.estado === 'ocupado') {
            classes.push('hm-level-4');
          } else if (celda.estado === 'comprometido') {
            classes.push('hm-state-comprometido');
            if (celda.tieneComprometidaVencida) classes.push('hm-overdue');
          } else {
            classes.push('hm-level-0');
          }
        } else {
          if (celda.ocupadas.length === 0 && celda.comprometidas.length > 0) {
            classes.push('hm-state-comprometido');
          } else {
            classes.push(`hm-level-${celda.nivel}`);
            if (celda.tieneComprometidas) classes.push('hm-has-committed');
          }
          if (celda.tieneComprometidaVencida) classes.push('hm-overdue');
        }

        if (celda.esHoy) classes.push('hm-today');
        const tip = construirTooltipCelda(celda, heatmapMode);

        cellsHtml.push(
          `<button type="button" class="${classes.join(' ')}" data-hm-date="${celda.fecha}" title="${escapeHtml(tip)}" aria-label="${escapeHtml(tip)}"></button>`
        );
      }
    }

    gridEl.innerHTML = cellsHtml.join('');
  }

  function renderPropertiesList() {
    const Domain = getDomain();
    const listEl = document.getElementById('propertiesList');
    if (!listEl) return;

    const estadoEl = document.getElementById('propFilterStatus');
    const tipoEl = document.getElementById('propFilterType');
    const stateGeoEl = document.getElementById('propFilterState');
    const locEl = document.getElementById('propFilterLocation');
    const txtEl = document.getElementById('propFilterText');

    const filtered = Domain.filtrarPropiedades(properties, {
      estado: estadoEl ? estadoEl.value : 'activas',
      tipo: tipoEl ? tipoEl.value : 'todos',
      estadoGeo: stateGeoEl ? stateGeoEl.value : 'todos',
      ubicacion: locEl ? locEl.value : '',
      texto: txtEl ? txtEl.value : ''
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="md:col-span-2 rounded-xl border border-dashed p-8 text-center text-sm" style="border-color: var(--border-color); color: var(--text-secondary);">
          No se encontraron propiedades con los filtros seleccionados.
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered.map(p => {
      const canDelete = Domain.puedeEliminarPropiedad(p.id, bookings);
      const totalRes = bookings.filter(b => b && b.propiedadId === p.id && b.estado !== 'cancelada').length;
      const badgeEstado = p.activa !== false
        ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">Activa</span>'
        : '<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300">Archivada</span>';

      return `
        <article class="rounded-xl border p-4 space-y-3 flex flex-col justify-between" style="border-color: var(--border-color); background-color: var(--bg-elevated);">
          <div class="space-y-1.5">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="font-bold text-sm sm:text-base">${escapeHtml(p.nombre)}</h3>
                <p class="text-xs" style="color: var(--text-secondary);">
                  ${etiquetaTipoPropiedad(p.tipo)} · ${escapeHtml(obtenerUbicacionPropiedad(p))} · Cap. ${p.capacidad} pers.
                </p>
              </div>
              ${badgeEstado}
            </div>
            ${p.direccion ? `<p class="text-xs" style="color: var(--text-secondary);">📍 ${escapeHtml(p.direccion)}</p>` : ''}
            <div class="flex flex-wrap gap-2 text-xs pt-1">
              <span class="px-2 py-0.5 rounded bg-white/70 dark:bg-slate-900/60 border" style="border-color: var(--border-color);">Día: <strong>${formatearMonedaUSD(p.tarifaDia)}</strong></span>
              <span class="px-2 py-0.5 rounded bg-white/70 dark:bg-slate-900/60 border" style="border-color: var(--border-color);">Semana: <strong>${formatearMonedaUSD(p.tarifaSemana)}</strong></span>
              <span class="px-2 py-0.5 rounded bg-white/70 dark:bg-slate-900/60 border" style="border-color: var(--border-color);">Mes: <strong>${formatearMonedaUSD(p.tarifaMes)}</strong></span>
            </div>
            ${p.notas ? `<p class="text-xs italic pt-1" style="color: var(--text-secondary);">${escapeHtml(p.notas)}</p>` : ''}
            <p class="text-[11px]" style="color: var(--text-secondary);">Reservas vigentes registradas: <strong>${totalRes}</strong></p>
          </div>

          <div class="flex flex-wrap gap-1.5 pt-2 border-t" style="border-color: var(--border-color);">
            <button type="button" data-action="view-prop-map" data-prop-id="${escapeHtml(p.id)}" class="px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer hover:opacity-85" style="border-color: var(--border-color);">🔥 Ver Mapa</button>
            <button type="button" data-action="edit-prop" data-prop-id="${escapeHtml(p.id)}" class="px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer hover:opacity-85" style="border-color: var(--border-color);">✏️ Editar</button>
            <button type="button" data-action="toggle-archive-prop" data-prop-id="${escapeHtml(p.id)}" class="px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer hover:opacity-85" style="border-color: var(--border-color);">
              ${p.activa !== false ? '📦 Archivar' : '♻️ Reactivar'}
            </button>
            ${canDelete ? `<button type="button" data-action="delete-prop" data-prop-id="${escapeHtml(p.id)}" class="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold cursor-pointer">🗑️ Eliminar</button>` : ''}
          </div>
        </article>
      `;
    }).join('');
  }

  function renderBackupStats() {
    const statsEl = document.getElementById('backupCurrentStats');
    if (!statsEl) return;
    const activas = properties.filter(p => p.activa !== false).length;
    const vigentes = bookings.filter(b => b.estado !== 'cancelada').length;
    statsEl.textContent = `Actualmente: ${properties.length} propiedades (${activas} activas) y ${bookings.length} reservaciones (${vigentes} vigentes).`;
  }

  function renderAll() {
    syncFilterCitySelects();
    renderExpiredCommittedBanner();
    renderHeatmap();
    renderPropertiesList();
    renderBackupStats();
  }

  // =========================================================================
  // MODALES DE DETALLE DEL DÍA, PROPIEDAD Y RESERVACIÓN
  // =========================================================================

  function renderBookingCardHtml(reserva, propiedad) {
    const Domain = getDomain();
    const noches = Domain.calcularNoches(reserva.checkIn, reserva.checkOut);
    const isOcupado = reserva.estado === 'ocupado';
    const isOverdue = reserva.estado === 'comprometido' &&
      Domain.esFechaISOValida(reserva.fechaLimiteConfirmacion) &&
      reserva.fechaLimiteConfirmacion <= obtenerHoyISO();

    const badge = isOcupado
      ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">Ocupado (Pagado)</span>'
      : `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${isOverdue ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'}">Comprometido${isOverdue ? ' · Vencido' : ''}</span>`;

    return `
      <article class="rounded-xl border p-4 space-y-2.5" style="border-color: var(--border-color); background-color: var(--bg-elevated);">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 class="font-bold text-sm">${escapeHtml(propiedad ? propiedad.nombre : 'Propiedad')}</h2>
            <p class="text-xs" style="color: var(--text-secondary);">
              Cliente: <strong>${escapeHtml(reserva.clienteNombre)}</strong>${reserva.clienteTelefono ? ` · ${escapeHtml(reserva.clienteTelefono)}` : ''}
            </p>
          </div>
          ${badge}
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div><span style="color: var(--text-secondary);">Check-in:</span><br><strong class="font-mono">${escapeHtml(reserva.checkIn)}</strong></div>
          <div><span style="color: var(--text-secondary);">Check-out:</span><br><strong class="font-mono">${escapeHtml(reserva.checkOut)}</strong> (${noches}n)</div>
          <div><span style="color: var(--text-secondary);">Modalidad:</span><br><strong>${etiquetaModalidad(reserva.modalidad)}</strong></div>
          <div><span style="color: var(--text-secondary);">Monto / Abono:</span><br><strong>${formatearMonedaUSD(reserva.montoEstimado)}</strong> / ${formatearMonedaUSD(reserva.abono)}</div>
        </div>

        ${reserva.fechaLimiteConfirmacion ? `<p class="text-xs ${isOverdue ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''}">⏰ Fecha límite de confirmación: ${escapeHtml(reserva.fechaLimiteConfirmacion)}</p>` : ''}
        ${reserva.observaciones ? `<p class="text-xs italic" style="color: var(--text-secondary);">📝 ${escapeHtml(reserva.observaciones)}</p>` : ''}

        <div class="flex flex-wrap gap-2 pt-2 border-t" style="border-color: var(--border-color);">
          ${!isOcupado ? `<button type="button" data-action="confirm-booking" data-booking-id="${escapeHtml(reserva.id)}" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer">✅ Confirmar Pago → Ocupado</button>` : ''}
          <button type="button" data-action="whatsapp-booking" data-booking-id="${escapeHtml(reserva.id)}" class="px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-semibold cursor-pointer">📲 WhatsApp Cliente</button>
          <button type="button" data-action="edit-booking" data-booking-id="${escapeHtml(reserva.id)}" class="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer" style="border-color: var(--border-color);">✏️ Editar</button>
          <button type="button" data-action="cancel-booking" data-booking-id="${escapeHtml(reserva.id)}" class="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold cursor-pointer">🗑️ Cancelar y Liberar</button>
        </div>
      </article>
    `;
  }

  function openDayDetailModal(fechaISO) {
    if (!lastHeatmapResult || !lastHeatmapResult.diasPorFecha[fechaISO]) return;
    const celda = lastHeatmapResult.diasPorFecha[fechaISO];
    const modal = document.getElementById('dayDetailModal');
    const titleEl = document.getElementById('dayDetailTitle');
    const subEl = document.getElementById('dayDetailSubtitle');
    const bodyEl = document.getElementById('dayDetailBody');
    if (!modal || !bodyEl) return;

    if (titleEl) titleEl.textContent = `Ocupación del ${fechaISO}`;

    if (heatmapMode === 'individual') {
      const prop = properties.find(p => p.id === selectedPropertyId);
      if (subEl) subEl.textContent = prop ? `${prop.nombre} — ${obtenerUbicacionPropiedad(prop)}` : '';

      const item = celda.ocupadas[0] || celda.comprometidas[0] || null;
      if (item) {
        bodyEl.innerHTML = renderBookingCardHtml(item.reservacion, item.propiedad || prop);
      } else if (prop && prop.activa !== false) {
        bodyEl.innerHTML = `
          <div class="rounded-xl border p-5 text-center space-y-3" style="border-color: var(--border-color); background-color: var(--bg-elevated);">
            <p class="text-sm font-bold text-emerald-600 dark:text-emerald-400">✅ Propiedad Desocupada el ${escapeHtml(fechaISO)}</p>
            <p class="text-xs" style="color: var(--text-secondary);">Esta noche se encuentra libre para recibir una nueva reservación.</p>
            <button type="button" data-action="new-booking-from-day" data-prop-id="${escapeHtml(prop.id)}" data-checkin="${escapeHtml(fechaISO)}" class="btn-primary px-4 py-2 text-xs sm:text-sm cursor-pointer">
              + Crear reservación desde ${escapeHtml(fechaISO)}
            </button>
          </div>
        `;
      } else {
        bodyEl.innerHTML = `<p class="text-xs" style="color: var(--text-secondary);">Esta propiedad está archivada y no admite nuevas reservaciones.</p>`;
      }
    } else {
      if (subEl) {
        subEl.textContent = `Resumen del pool: ${celda.ocupadas.length} ocupadas · ${celda.comprometidas.length} comprometidas · ${celda.desocupadas.length} desocupadas`;
      }

      const sections = [];
      if (celda.ocupadas.length > 0) {
        sections.push(`
          <div class="space-y-2">
            <h2 class="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Ocupadas (${celda.ocupadas.length})</h2>
            ${celda.ocupadas.map(x => renderBookingCardHtml(x.reservacion, x.propiedad)).join('')}
          </div>
        `);
      }
      if (celda.comprometidas.length > 0) {
        sections.push(`
          <div class="space-y-2">
            <h2 class="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Comprometidas (${celda.comprometidas.length})</h2>
            ${celda.comprometidas.map(x => renderBookingCardHtml(x.reservacion, x.propiedad)).join('')}
          </div>
        `);
      }
      if (celda.desocupadas.length > 0) {
        sections.push(`
          <div class="space-y-2">
            <h2 class="text-xs font-bold uppercase tracking-wider" style="color: var(--text-secondary);">Desocupadas (${celda.desocupadas.length})</h2>
            <div class="space-y-1.5">
              ${celda.desocupadas.map(p => `
                <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs" style="border-color: var(--border-color); background-color: var(--bg-elevated);">
                  <div>
                    <strong>${escapeHtml(p.nombre)}</strong> · ${etiquetaTipoPropiedad(p.tipo)} · ${escapeHtml(p.ciudad)} (Cap. ${p.capacidad})
                  </div>
                  <button type="button" data-action="new-booking-from-day" data-prop-id="${escapeHtml(p.id)}" data-checkin="${escapeHtml(fechaISO)}" class="btn-primary px-3 py-1 text-xs cursor-pointer">
                    Reservar
                  </button>
                </div>
              `).join('')}
            </div>
          </div>
        `);
      }

      bodyEl.innerHTML = sections.join('') || '<p class="text-xs">No hay propiedades activas en esta vista.</p>';
    }

    openDialogSafe(modal);
  }

  function openSingleBookingDetail(bookingId) {
    const reserva = bookings.find(b => b.id === bookingId);
    if (!reserva) return;
    const prop = properties.find(p => p.id === reserva.propiedadId) || null;
    const modal = document.getElementById('dayDetailModal');
    const titleEl = document.getElementById('dayDetailTitle');
    const subEl = document.getElementById('dayDetailSubtitle');
    const bodyEl = document.getElementById('dayDetailBody');
    if (!modal || !bodyEl) return;

    if (titleEl) titleEl.textContent = 'Detalle de Reservación';
    if (subEl) subEl.textContent = prop ? `${prop.nombre} — ${obtenerUbicacionPropiedad(prop)}` : '';
    bodyEl.innerHTML = renderBookingCardHtml(reserva, prop);
    openDialogSafe(modal);
  }

  function openPropertyModal(prop = null) {
    const modal = document.getElementById('propertyFormModal');
    const titleEl = document.getElementById('propertyFormTitle');
    const errEl = document.getElementById('propertyFormError');
    if (!modal) return;

    const Domain = getDomain();
    if (errEl) { errEl.classList.add('hidden'); errEl.textContent = ''; }
    if (titleEl) titleEl.textContent = prop ? 'Editar Propiedad' : 'Nueva Propiedad en Venezuela';

    const estadoSelect = document.getElementById('propEstadoInput');
    populateVenezuelaStateSelect(estadoSelect, false);

    const estadoActual = prop ? Domain.obtenerEstadoGeoPropiedad(prop) : '';
    document.getElementById('propIdInput').value = prop ? prop.id : '';
    document.getElementById('propNombreInput').value = prop ? prop.nombre : '';
    document.getElementById('propTipoInput').value = prop ? prop.tipo : 'apartamento';
    if (estadoSelect) {
      if (estadoActual && !Array.from(estadoSelect.options).some(o => o.value === estadoActual)) {
        const extraOpt = document.createElement('option');
        extraOpt.value = estadoActual;
        extraOpt.textContent = estadoActual;
        estadoSelect.appendChild(extraOpt);
      }
      estadoSelect.value = estadoActual;
    }
    populateCityDatalist(document.getElementById('propCiudadDatalist'), estadoActual);
    document.getElementById('propCiudadInput').value = prop ? prop.ciudad : '';
    document.getElementById('propDireccionInput').value = prop ? (prop.direccion || '') : '';
    document.getElementById('propCapacidadInput').value = prop ? prop.capacidad : 2;
    document.getElementById('propTarifaDiaInput').value = prop ? prop.tarifaDia : 0;
    document.getElementById('propTarifaSemanaInput').value = prop ? prop.tarifaSemana : 0;
    document.getElementById('propTarifaMesInput').value = prop ? prop.tarifaMes : 0;
    document.getElementById('propNotasInput').value = prop ? (prop.notas || '') : '';

    openDialogSafe(modal);
  }

  function updateBookingNightsPreview() {
    const Domain = getDomain();
    const propId = document.getElementById('bookingPropInput').value;
    const checkIn = document.getElementById('bookingCheckInInput').value;
    const checkOut = document.getElementById('bookingCheckOutInput').value;
    const modalidad = document.getElementById('bookingModalidadInput').value;
    const summaryEl = document.getElementById('bookingNightsSummary');
    const estado = document.getElementById('bookingEstadoInput').value;
    const limiteWrap = document.getElementById('bookingFechaLimiteWrap');

    if (limiteWrap) limiteWrap.classList.toggle('hidden', estado !== 'comprometido');

    const noches = Domain.calcularNoches(checkIn, checkOut);
    if (!summaryEl) return;
    if (Number.isFinite(noches) && noches >= 1) {
      const prop = properties.find(p => p.id === propId);
      const refMonto = Domain.calcularMontoReferencial(prop, noches, modalidad);
      summaryEl.textContent = `${noches} ${noches === 1 ? 'noche' : 'noches'} (modelo BNB)${refMonto > 0 ? ` · Tarifa referencial: ${formatearMonedaUSD(refMonto)}` : ''}`;
    } else {
      summaryEl.textContent = 'Modelo BNB: la fecha de check-out debe ser posterior al check-in (mín. 1 noche).';
    }
  }

  function openBookingModal(options = {}) {
    const Domain = getDomain();
    const modal = document.getElementById('bookingFormModal');
    const titleEl = document.getElementById('bookingFormTitle');
    const errEl = document.getElementById('bookingFormError');
    const propSelect = document.getElementById('bookingPropInput');
    if (!modal || !propSelect) return;

    const editing = options.booking || null;
    const selectableProps = editing
      ? properties.filter(p => p.activa !== false || p.id === editing.propiedadId)
      : properties.filter(p => p.activa !== false);

    if (selectableProps.length === 0) {
      notifyFn('Primero registra al menos una propiedad activa.');
      switchTab('properties');
      openPropertyModal(null);
      return;
    }

    propSelect.innerHTML = selectableProps.map(p =>
      `<option value="${escapeHtml(p.id)}">${escapeHtml(p.nombre)} — ${escapeHtml(p.ciudad)} (${etiquetaTipoPropiedad(p.tipo)})</option>`
    ).join('');

    if (errEl) { errEl.classList.add('hidden'); errEl.textContent = ''; }
    if (titleEl) titleEl.textContent = editing ? 'Editar Reservación' : 'Nueva Reservación';

    const hoy = obtenerHoyISO();
    const defaultIn = options.checkIn || (editing ? editing.checkIn : hoy);
    const defaultOut = options.checkOut || (editing ? editing.checkOut : Domain.sumarDiasISO(defaultIn, 1));
    const defaultPropId = options.propiedadId || (editing ? editing.propiedadId : selectableProps[0].id);

    document.getElementById('bookingIdInput').value = editing ? editing.id : '';
    propSelect.value = defaultPropId;
    document.getElementById('bookingCheckInInput').value = defaultIn;
    document.getElementById('bookingCheckOutInput').value = defaultOut;
    document.getElementById('bookingEstadoInput').value = editing ? editing.estado : 'comprometido';
    document.getElementById('bookingModalidadInput').value = editing ? editing.modalidad : 'dias';
    document.getElementById('bookingClienteInput').value = editing ? editing.clienteNombre : '';
    document.getElementById('bookingTelefonoInput').value = editing ? (editing.clienteTelefono || '') : '';

    const propObj = properties.find(p => p.id === defaultPropId);
    const calcNoches = Domain.calcularNoches(defaultIn, defaultOut);
    const suggestedMonto = editing
      ? editing.montoEstimado
      : Domain.calcularMontoReferencial(propObj, calcNoches, 'dias');

    document.getElementById('bookingMontoInput').value = suggestedMonto;
    document.getElementById('bookingAbonoInput').value = editing ? editing.abono : 0;
    document.getElementById('bookingFechaLimiteInput').value = editing ? (editing.fechaLimiteConfirmacion || '') : '';
    document.getElementById('bookingObsInput').value = editing ? (editing.observaciones || '') : '';

    updateBookingNightsPreview();
    openDialogSafe(modal);
  }

  function switchTab(tabName) {
    activeTab = tabName;
    const tabs = document.querySelectorAll('#workspaceTabs [data-tab]');
    const panels = {
      heatmap: document.getElementById('panelHeatmap'),
      availability: document.getElementById('panelAvailability'),
      properties: document.getElementById('panelProperties'),
      backup: document.getElementById('panelBackup')
    };

    tabs.forEach(btn => {
      const isSelected = btn.dataset.tab === tabName;
      btn.setAttribute('aria-selected', String(isSelected));
      btn.classList.toggle('active', isSelected);
    });

    Object.entries(panels).forEach(([key, panel]) => {
      if (panel) panel.classList.toggle('hidden', key !== tabName);
    });

    if (tabName === 'heatmap') renderHeatmap();
    if (tabName === 'properties') renderPropertiesList();
    if (tabName === 'backup') renderBackupStats();
  }

  function runAvailabilitySearch() {
    const Domain = getDomain();
    const checkIn = document.getElementById('availCheckIn').value;
    const checkOut = document.getElementById('availCheckOut').value;
    const tipo = document.getElementById('availType').value;
    const estadoGeo = document.getElementById('availState') ? document.getElementById('availState').value : 'todos';
    const ubicacion = document.getElementById('availLocation').value;
    const capacidadMinima = document.getElementById('availCapacity').value;
    const errEl = document.getElementById('availabilityError');
    const resultsEl = document.getElementById('availabilityResults');

    const res = Domain.consultarDisponibilidad(properties, bookings, {
      checkIn,
      checkOut,
      tipo,
      estadoGeo,
      ubicacion,
      capacidadMinima
    });

    if (!res.ok) {
      if (errEl) {
        errEl.textContent = res.errores.join(' ');
        errEl.classList.remove('hidden');
      }
      if (resultsEl) resultsEl.innerHTML = '';
      return;
    }

    if (errEl) errEl.classList.add('hidden');

    if (res.disponibles.length === 0) {
      resultsEl.innerHTML = `
        <div class="rounded-xl border border-dashed p-6 text-center text-sm" style="border-color: var(--border-color); color: var(--text-secondary);">
          No hay propiedades activas 100% libres del <strong>${escapeHtml(checkIn)}</strong> al <strong>${escapeHtml(checkOut)}</strong> (${res.noches} ${res.noches === 1 ? 'noche' : 'noches'}) con estos filtros.
        </div>
      `;
      return;
    }

    resultsEl.innerHTML = `
      <p class="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
        ✅ ${res.disponibles.length} ${res.disponibles.length === 1 ? 'propiedad disponible' : 'propiedades disponibles'} para ${res.noches} ${res.noches === 1 ? 'noche' : 'noches'} (${escapeHtml(checkIn)} → ${escapeHtml(checkOut)}):
      </p>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        ${res.disponibles.map(p => {
          const refEst = Domain.calcularMontoReferencial(p, res.noches, 'dias');
          return `
            <article class="rounded-xl border p-4 flex flex-col justify-between gap-3" style="border-color: var(--border-color); background-color: var(--bg-elevated);">
              <div>
                <div class="flex items-start justify-between gap-2">
                  <h3 class="font-bold text-sm sm:text-base">${escapeHtml(p.nombre)}</h3>
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">Libre 100%</span>
                </div>
                <p class="text-xs mt-0.5" style="color: var(--text-secondary);">
                  ${etiquetaTipoPropiedad(p.tipo)} · ${escapeHtml(obtenerUbicacionPropiedad(p))} · Cap. ${p.capacidad} pers.
                </p>
                <p class="text-xs mt-2">
                  Tarifa día: <strong>${formatearMonedaUSD(p.tarifaDia)}</strong>
                  ${refEst > 0 ? ` · Estimado ${res.noches}n: <strong>${formatearMonedaUSD(refEst)}</strong>` : ''}
                </p>
              </div>
              <button type="button" data-action="book-available" data-prop-id="${escapeHtml(p.id)}" data-checkin="${escapeHtml(checkIn)}" data-checkout="${escapeHtml(checkOut)}" class="btn-primary w-full py-2 text-xs sm:text-sm cursor-pointer">
                Reservar esta propiedad
              </button>
            </article>
          `;
        }).join('')}
      </div>
    `;
  }

  // =========================================================================
  // MONTAJE DE EVENTOS (1 SOLA VEZ)
  // =========================================================================

  function bindEventsOnce() {
    const Domain = getDomain();
    const Storage = getStorage();

    // Pestañas
    const tabsNav = document.getElementById('workspaceTabs');
    if (tabsNav) {
      tabsNav.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-tab]');
        if (btn) switchTab(btn.dataset.tab);
      });
    }

    // Botones globales y vacíos
    const btnNewProp = document.getElementById('btnNewProperty');
    if (btnNewProp) btnNewProp.addEventListener('click', () => openPropertyModal(null));
    const btnEmptyProp = document.getElementById('btnEmptyCreateProperty');
    if (btnEmptyProp) btnEmptyProp.addEventListener('click', () => openPropertyModal(null));
    const btnNewBooking = document.getElementById('btnNewBookingGlobal');
    if (btnNewBooking) btnNewBooking.addEventListener('click', () => openBookingModal({}));

    // Poblar selectores de Estados y Ciudades en cascada de Venezuela (Spec 003 + Spec 004)
    const hmStateSel = document.getElementById('heatmapFilterState');
    const hmCitySel = document.getElementById('heatmapFilterLocation');
    const availStateSel = document.getElementById('availState');
    const availCitySel = document.getElementById('availLocation');
    const propFilterStateSel = document.getElementById('propFilterState');
    const propFilterCitySel = document.getElementById('propFilterLocation');
    const propEstadoFormSel = document.getElementById('propEstadoInput');

    populateVenezuelaStateSelect(hmStateSel, true, 'Todos los Estados');
    populateVenezuelaStateSelect(availStateSel, true, 'Todos');
    populateVenezuelaStateSelect(propFilterStateSel, true, 'Todos los Estados');
    populateVenezuelaStateSelect(propEstadoFormSel, false);

    syncFilterCitySelects();
    populateCityDatalist(document.getElementById('propCiudadDatalist'), '');

    if (hmStateSel) {
      hmStateSel.addEventListener('change', () => {
        populateCitySelect(hmCitySel, hmStateSel.value);
        renderHeatmap();
      });
    }
    if (availStateSel) {
      availStateSel.addEventListener('change', () => {
        populateCitySelect(availCitySel, availStateSel.value);
      });
    }
    if (propFilterStateSel) {
      propFilterStateSel.addEventListener('change', () => {
        populateCitySelect(propFilterCitySel, propFilterStateSel.value);
        renderPropertiesList();
      });
    }
    if (propEstadoFormSel) {
      propEstadoFormSel.addEventListener('change', () => {
        const newState = propEstadoFormSel.value;
        populateCityDatalist(document.getElementById('propCiudadDatalist'), newState);
        const cityInput = document.getElementById('propCiudadInput');
        if (cityInput && cityInput.value.trim() && newState) {
          const validCities = Domain.obtenerOpcionesCiudadesPorEstado(newState, properties, getVenezuela());
          const belongs = validCities.some(c => Domain.normalizarTexto(c) === Domain.normalizarTexto(cityInput.value));
          if (!belongs) cityInput.value = '';
        }
      });
    }

    // Controles del Mapa de Calor
    const modeConsol = document.getElementById('heatmapModeConsolidatedBtn');
    const modeInd = document.getElementById('heatmapModeIndividualBtn');
    const prevYr = document.getElementById('heatmapPrevYearBtn');
    const nextYr = document.getElementById('heatmapNextYearBtn');
    const propSel = document.getElementById('heatmapPropertySelect');
    const filterType = document.getElementById('heatmapFilterType');
    const filterLoc = document.getElementById('heatmapFilterLocation');
    const gridEl = document.getElementById('heatmapGrid');

    if (modeConsol) modeConsol.addEventListener('click', () => { heatmapMode = 'consolidado'; renderHeatmap(); });
    if (modeInd) modeInd.addEventListener('click', () => { heatmapMode = 'individual'; renderHeatmap(); });
    if (prevYr) prevYr.addEventListener('click', () => { heatmapYear -= 1; renderHeatmap(); });
    if (nextYr) nextYr.addEventListener('click', () => { heatmapYear += 1; renderHeatmap(); });
    if (propSel) propSel.addEventListener('change', () => { selectedPropertyId = propSel.value; renderHeatmap(); });
    if (filterType) filterType.addEventListener('change', renderHeatmap);
    if (filterLoc) filterLoc.addEventListener('change', renderHeatmap);

    if (gridEl) {
      gridEl.addEventListener('click', (e) => {
        const cellBtn = e.target.closest('[data-hm-date]');
        if (cellBtn) openDayDetailModal(cellBtn.dataset.hmDate);
      });
    }

    // Banner de alertas vencidas
    const expiredBanner = document.getElementById('expiredCommittedList');
    if (expiredBanner) {
      expiredBanner.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action="inspect-booking"]');
        if (btn) openSingleBookingDetail(btn.dataset.bookingId);
      });
    }

    // Disponibilidad (Spec 004: check-out automático +7 días al seleccionar check-in, editable)
    const availIn = document.getElementById('availCheckIn');
    const availOut = document.getElementById('availCheckOut');
    const hoyInit = obtenerHoyISO();
    if (availIn && !availIn.value) availIn.value = hoyInit;
    if (availOut && !availOut.value) {
      availOut.value = Domain.calcularCheckOutPorDefecto(availIn ? availIn.value : hoyInit, 7);
    }
    if (availIn && availOut && Domain.esFechaISOValida(availIn.value)) {
      availOut.min = Domain.sumarDiasISO(availIn.value, 1);
    }
    if (availIn && availOut) {
      const handleAvailCheckInChange = () => {
        const val = availIn.value;
        if (!Domain.esFechaISOValida(val)) return;
        availOut.value = Domain.calcularCheckOutPorDefecto(val, 7);
        availOut.min = Domain.sumarDiasISO(val, 1);
      };
      availIn.addEventListener('change', handleAvailCheckInChange);
    }

    const availForm = document.getElementById('availabilityForm');
    if (availForm) {
      availForm.addEventListener('submit', (e) => {
        e.preventDefault();
        runAvailabilitySearch();
      });
    }

    const availResults = document.getElementById('availabilityResults');
    if (availResults) {
      availResults.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action="book-available"]');
        if (!btn) return;
        openBookingModal({
          propiedadId: btn.dataset.propId,
          checkIn: btn.dataset.checkin,
          checkOut: btn.dataset.checkout
        });
      });
    }

    // Filtros y acciones del listado de propiedades
    ['propFilterStatus', 'propFilterType', 'propFilterLocation', 'propFilterText'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', renderPropertiesList);
    });

    const propsList = document.getElementById('propertiesList');
    if (propsList) {
      propsList.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const propId = btn.dataset.propId;
        const prop = properties.find(p => p.id === propId);
        if (!prop) return;

        if (btn.dataset.action === 'view-prop-map') {
          selectedPropertyId = prop.id;
          heatmapMode = 'individual';
          switchTab('heatmap');
        } else if (btn.dataset.action === 'edit-prop') {
          openPropertyModal(prop);
        } else if (btn.dataset.action === 'toggle-archive-prop') {
          const res = Domain.cambiarEstadoArchivoPropiedad(properties, prop.id, prop.activa === false);
          if (!res.ok) {
            notifyFn(res.errores.join(' '));
            return;
          }
          properties = res.propiedades;
          saveStateToDisk();
          renderAll();
          notifyFn(res.propiedad.activa ? '♻️ Propiedad reactivada.' : '📦 Propiedad archivada (historial conservado).');
        } else if (btn.dataset.action === 'delete-prop') {
          if (!Domain.puedeEliminarPropiedad(prop.id, bookings)) {
            notifyFn('Esta propiedad tiene reservas registradas. Usa "Archivar" para conservar su historial.');
            return;
          }
          if (typeof window !== 'undefined' && window.confirm(`¿Eliminar permanentemente la propiedad "${prop.nombre}"?`)) {
            properties = properties.filter(p => p.id !== prop.id);
            saveStateToDisk();
            renderAll();
            notifyFn('🗑️ Propiedad eliminada.');
          }
        }
      });
    }

    // Diálogos nativos: cierre y light-dismiss fallback
    const dayModal = document.getElementById('dayDetailModal');
    const propModal = document.getElementById('propertyFormModal');
    const bookModal = document.getElementById('bookingFormModal');
    [dayModal, propModal, bookModal].forEach(enableLightDismissFallback);

    const closeDayBtn = document.getElementById('closeDayDetailBtn');
    if (closeDayBtn) closeDayBtn.addEventListener('click', () => closeDialogSafe(dayModal));
    const closePropBtn = document.getElementById('closePropertyFormBtn');
    if (closePropBtn) closePropBtn.addEventListener('click', () => closeDialogSafe(propModal));
    const cancelPropBtn = document.getElementById('cancelPropertyFormBtn');
    if (cancelPropBtn) cancelPropBtn.addEventListener('click', () => closeDialogSafe(propModal));
    const closeBookBtn = document.getElementById('closeBookingFormBtn');
    if (closeBookBtn) closeBookBtn.addEventListener('click', () => closeDialogSafe(bookModal));
    const cancelBookBtn = document.getElementById('cancelBookingFormBtn');
    if (cancelBookBtn) cancelBookBtn.addEventListener('click', () => closeDialogSafe(bookModal));

    // Acciones dentro del modal de detalle del día / reserva
    const dayDetailBody = document.getElementById('dayDetailBody');
    if (dayDetailBody) {
      dayDetailBody.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.dataset.action;

        if (action === 'new-booking-from-day') {
          closeDialogSafe(dayModal);
          openBookingModal({
            propiedadId: btn.dataset.propId,
            checkIn: btn.dataset.checkin,
            checkOut: Domain.sumarDiasISO(btn.dataset.checkin, 1)
          });
          return;
        }

        const bookingId = btn.dataset.bookingId;
        const booking = bookings.find(b => b.id === bookingId);
        if (!booking) return;

        if (action === 'confirm-booking') {
          const res = Domain.confirmarPagoReservacion(bookings, booking.id, {
            abono: booking.montoEstimado > 0 ? booking.montoEstimado : booking.abono
          });
          if (!res.ok) { notifyFn(res.errores.join(' ')); return; }
          bookings = res.reservaciones;
          saveStateToDisk();
          renderAll();
          closeDialogSafe(dayModal);
          notifyFn('✅ Reservación confirmada y marcada como Ocupada.');
        } else if (action === 'edit-booking') {
          closeDialogSafe(dayModal);
          openBookingModal({ booking });
        } else if (action === 'cancel-booking') {
          if (typeof window !== 'undefined' && !window.confirm(`¿Cancelar la reservación de "${booking.clienteNombre}" (${booking.checkIn} a ${booking.checkOut}) y liberar sus noches?`)) {
            return;
          }
          const res = Domain.cancelarReservacion(bookings, booking.id);
          if (!res.ok) { notifyFn(res.errores.join(' ')); return; }
          bookings = res.reservaciones;
          saveStateToDisk();
          renderAll();
          closeDialogSafe(dayModal);
          notifyFn('🔓 Reservación cancelada y fechas liberadas.');
        } else if (action === 'whatsapp-booking') {
          const prop = properties.find(p => p.id === booking.propiedadId) || null;
          const link = Domain.generarEnlaceWhatsAppReserva(booking, prop);
          if (!link.ok) {
            notifyFn(`⚠️ ${link.error}`);
            return;
          }
          window.open(link.url, '_blank', 'noopener,noreferrer');
        }
      });
    }

    // Submit formulario de Propiedad
    const propForm = document.getElementById('propertyForm');
    if (propForm) {
      propForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('propIdInput').value;
        const payload = {
          nombre: document.getElementById('propNombreInput').value,
          tipo: document.getElementById('propTipoInput').value,
          estado: document.getElementById('propEstadoInput').value,
          ciudad: document.getElementById('propCiudadInput').value,
          direccion: document.getElementById('propDireccionInput').value,
          capacidad: document.getElementById('propCapacidadInput').value,
          tarifaDia: document.getElementById('propTarifaDiaInput').value,
          tarifaSemana: document.getElementById('propTarifaSemanaInput').value,
          tarifaMes: document.getElementById('propTarifaMesInput').value,
          notas: document.getElementById('propNotasInput').value
        };

        const res = id
          ? Domain.actualizarPropiedad(properties, id, payload)
          : Domain.crearPropiedad(payload, properties);

        const errEl = document.getElementById('propertyFormError');
        if (!res.ok) {
          if (errEl) {
            errEl.textContent = res.errores.join(' ');
            errEl.classList.remove('hidden');
          }
          return;
        }

        properties = res.propiedades;
        if (!selectedPropertyId) selectedPropertyId = res.propiedad.id;
        saveStateToDisk();
        closeDialogSafe(propModal);
        renderAll();
        notifyFn(id ? '✅ Propiedad actualizada.' : '🏠 Propiedad registrada correctamente.');
      });
    }

    // Preview dinámico en formulario de Reservación
    ['bookingPropInput', 'bookingCheckInInput', 'bookingCheckOutInput', 'bookingModalidadInput', 'bookingEstadoInput'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', updateBookingNightsPreview);
    });

    // Submit formulario de Reservación
    const bookForm = document.getElementById('bookingForm');
    if (bookForm) {
      bookForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('bookingIdInput').value;
        const payload = {
          propiedadId: document.getElementById('bookingPropInput').value,
          checkIn: document.getElementById('bookingCheckInInput').value,
          checkOut: document.getElementById('bookingCheckOutInput').value,
          estado: document.getElementById('bookingEstadoInput').value,
          modalidad: document.getElementById('bookingModalidadInput').value,
          clienteNombre: document.getElementById('bookingClienteInput').value,
          clienteTelefono: document.getElementById('bookingTelefonoInput').value,
          montoEstimado: document.getElementById('bookingMontoInput').value,
          abono: document.getElementById('bookingAbonoInput').value,
          fechaLimiteConfirmacion: document.getElementById('bookingFechaLimiteInput').value,
          observaciones: document.getElementById('bookingObsInput').value
        };

        const res = id
          ? Domain.actualizarReservacion(bookings, properties, id, payload)
          : Domain.crearReservacion(payload, properties, bookings);

        const errEl = document.getElementById('bookingFormError');
        if (!res.ok) {
          if (errEl) {
            errEl.textContent = res.errores.join(' ');
            errEl.classList.remove('hidden');
          }
          return;
        }

        bookings = res.reservaciones;
        saveStateToDisk();
        closeDialogSafe(bookModal);
        renderAll();
        if (activeTab === 'availability') runAvailabilitySearch();
        notifyFn(id ? '✅ Reservación actualizada.' : '📅 Reservación registrada correctamente.');
      });
    }

    // Respaldo y Restauración Manual (RF-24)
    const exportBtn = document.getElementById('btnExportBackup');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        const backupObj = Domain.exportarRespaldoDatos(properties, bookings);
        const blob = new Blob([JSON.stringify(backupObj, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `respaldo-reservas-calendario-${obtenerHoyISO()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        notifyFn('📤 Respaldo descargado correctamente.');
      });
    }

    const fileInput = document.getElementById('backupFileInput');
    const previewEl = document.getElementById('backupRestorePreview');
    const confirmRestoreBtn = document.getElementById('btnConfirmRestore');

    if (fileInput) {
      fileInput.addEventListener('change', () => {
        pendingBackupPayload = null;
        if (confirmRestoreBtn) confirmRestoreBtn.classList.add('hidden');
        const file = fileInput.files && fileInput.files[0];
        if (!file) {
          if (previewEl) previewEl.classList.add('hidden');
          return;
        }

        const reader = new FileReader();
        reader.onload = () => {
          const text = String(reader.result || '');
          const check = Domain.validarRespaldoDatos(text);
          if (!previewEl) return;
          previewEl.classList.remove('hidden');

          if (!check.valido) {
            previewEl.innerHTML = `<p class="text-rose-700 dark:text-rose-300 font-semibold">❌ ${escapeHtml(check.error)}</p>`;
            return;
          }

          pendingBackupPayload = text;
          previewEl.innerHTML = `
            <p class="font-semibold text-emerald-700 dark:text-emerald-300">✅ Respaldo válido verificado</p>
            <p>Propiedades: <strong>${check.properties.length}</strong> · Reservaciones: <strong>${check.bookings.length}</strong></p>
            ${check.exportedAt ? `<p style="color: var(--text-secondary);">Fecha exportación: ${escapeHtml(check.exportedAt)}</p>` : ''}
            <p class="text-amber-700 dark:text-amber-300 font-medium">Al confirmar, se reemplazarán los datos actuales de este navegador.</p>
          `;
          if (confirmRestoreBtn) confirmRestoreBtn.classList.remove('hidden');
        };
        reader.readAsText(file);
      });
    }

    if (confirmRestoreBtn) {
      confirmRestoreBtn.addEventListener('click', () => {
        if (!pendingBackupPayload) return;
        if (typeof window !== 'undefined' && !window.confirm('¿Confirmas reemplazar las propiedades y reservaciones actuales con este respaldo?')) {
          return;
        }
        const res = Storage.restaurarRespaldo(undefined, pendingBackupPayload);
        if (!res.ok) {
          notifyFn(`❌ ${res.error}`);
          return;
        }
        pendingBackupPayload = null;
        if (fileInput) fileInput.value = '';
        if (previewEl) previewEl.classList.add('hidden');
        confirmRestoreBtn.classList.add('hidden');
        loadStateFromDisk();
        renderAll();
        notifyFn('📥 Respaldo restaurado exitosamente.');
      });
    }
  }

  function mount(options = {}) {
    if (typeof options.notify === 'function') notifyFn = options.notify;
    if (typeof document === 'undefined') return;
    loadStateFromDisk();
    if (!mounted) {
      bindEventsOnce();
      mounted = true;
    }
    renderAll();
  }

  function refresh() {
    if (typeof document === 'undefined') return;
    loadStateFromDisk();
    renderAll();
  }

  return Object.freeze({
    mount,
    refresh,
    etiquetaTipoPropiedad,
    formatearMonedaUSD,
    construirTooltipCelda
  });
}));
