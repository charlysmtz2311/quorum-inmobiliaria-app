/**
 * ============================================================================
 * QUORUM INMOBILIARIA — MAPA INTERACTIVO MORELIA Y SATÉLITE (modules/map.js)
 * ============================================================================
 */

import { APP_CONFIG } from '../config.js';
import { appState } from '../state.js';
import {
  escapeHtml,
  formatMXN,
  FALLBACK_PROPERTY_IMG,
  getStatusBadgeHTML,
  buildPropertyWhatsAppUrl,
  refreshIcons,
} from '../ui.js';

let mapInstance = null;
let markersLayer = null;
let streetLayer = null;
let satelliteLayer = null;
let satelliteLabelsLayer = null;
let currentBaseMode = 'street';

export function destroyMapView() {
  if (mapInstance) {
    try { mapInstance.remove(); } catch (_) {}
    mapInstance = null;
    markersLayer = null;
  }
}

export function renderMapView(root, { focusPropertyId = null, onOpenDetail } = {}) {
  destroyMapView();

  const mapState = {
    scope: 'activo',
    operacion: '',
    tipo: '',
  };

  // Si venimos a enfocar una propiedad específica (incluso histórica), ampliar alcance si hace falta
  if (focusPropertyId) {
    const target = appState.properties.find((p) => p.ID_Propiedad === focusPropertyId);
    if (target && APP_CONFIG.HISTORIC_STATUSES.includes(target.Estatus)) {
      mapState.scope = 'all';
    }
  }

  root.innerHTML = `
    <div class="space-y-4">
      <!-- Controles flotantes estilo Apple -->
      <section class="apple-card p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2.5">
          <div class="segmented-control" role="group" aria-label="Tipo de vista de mapa">
            <button type="button" id="map-mode-street" class="segmented-btn ${currentBaseMode === 'street' ? 'active' : ''}">
              Mapa
            </button>
            <button type="button" id="map-mode-satellite" class="segmented-btn ${currentBaseMode === 'satellite' ? 'active' : ''}">
              Satélite
            </button>
          </div>

          <select id="map-filter-scope" aria-label="Alcance en mapa" class="apple-input py-1.5 text-xs sm:text-sm w-auto">
            <option value="activo" ${mapState.scope === 'activo' ? 'selected' : ''}>Solo Activas</option>
            <option value="historico" ${mapState.scope === 'historico' ? 'selected' : ''}>Solo Histórico</option>
            <option value="all" ${mapState.scope === 'all' ? 'selected' : ''}>Todas</option>
          </select>

          <select id="map-filter-op" aria-label="Operación" class="apple-input py-1.5 text-xs sm:text-sm w-auto">
            <option value="">Operación: Todas</option>
            ${APP_CONFIG.OPERATIONS.map((o) => `<option value="${o}">${o}</option>`).join('')}
          </select>

          <select id="map-filter-type" aria-label="Tipo de inmueble" class="apple-input py-1.5 text-xs sm:text-sm w-auto">
            <option value="">Tipo: Todos</option>
            ${APP_CONFIG.PROPERTY_TYPES.map((t) => `<option value="${t}">${t}</option>`).join('')}
          </select>
        </div>

        <div class="flex items-center justify-between lg:justify-end gap-3">
          <span id="map-pins-counter" class="text-xs font-semibold text-quorum-navy bg-slate-100 px-3 py-1.5 rounded-full">0 ubicaciones</span>
          <button id="map-btn-recenter" type="button" class="btn-secondary py-1.5 px-3 text-xs">
            <i data-lucide="crosshair" class="w-3.5 h-3.5"></i>
            Centrar Morelia
          </button>
        </div>
      </section>

      <!-- Contenedor del Mapa Leaflet -->
      <section class="apple-card overflow-hidden relative">
        <div id="quorum-leaflet-map" class="w-full h-[calc(100vh-230px)] min-h-[500px] bg-slate-100"></div>

        <!-- Leyenda discreta -->
        <div class="absolute bottom-4 left-4 z-[400] apple-glass px-3.5 py-2 rounded-2xl border border-slate-200/80 shadow-md flex items-center gap-3 text-[11px] font-medium text-quorum-navy">
          <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-quorum-navy"></span>Disponible</span>
          <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-quorum-gold"></span>Apartada</span>
          <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-slate-500"></span>Histórico</span>
        </div>
      </section>
    </div>
  `;

  if (!window.L) {
    root.querySelector('#quorum-leaflet-map').innerHTML =
      '<div class="p-8 text-center text-sm text-apple-muted">No se pudo cargar Leaflet.js. Verifica tu conexión a internet.</div>';
    return;
  }

  mapInstance = window.L.map('quorum-leaflet-map', {
    center: APP_CONFIG.MAP_CENTER,
    zoom: APP_CONFIG.MAP_DEFAULT_ZOOM,
    zoomControl: true,
  });

  // Capa Mapa (OpenStreetMap estándar — sin API Key requerida)
  streetLayer = window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  });

  // Capa Satélite (Esri World Imagery + etiquetas de calles/colonias)
  satelliteLayer = window.L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    {
      attribution: 'Tiles &copy; Esri',
      maxZoom: 19,
    }
  );
  satelliteLabelsLayer = window.L.tileLayer(
    'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    {
      maxZoom: 19,
      opacity: 0.9,
    }
  );

  const setBaseLayer = (mode) => {
    currentBaseMode = mode;
    if (mapInstance.hasLayer(streetLayer)) mapInstance.removeLayer(streetLayer);
    if (mapInstance.hasLayer(satelliteLayer)) mapInstance.removeLayer(satelliteLayer);
    if (mapInstance.hasLayer(satelliteLabelsLayer)) mapInstance.removeLayer(satelliteLabelsLayer);

    if (mode === 'satellite') {
      satelliteLayer.addTo(mapInstance);
      satelliteLabelsLayer.addTo(mapInstance);
    } else {
      streetLayer.addTo(mapInstance);
    }
    root.querySelector('#map-mode-street')?.classList.toggle('active', mode === 'street');
    root.querySelector('#map-mode-satellite')?.classList.toggle('active', mode === 'satellite');
  };

  setBaseLayer(currentBaseMode);
  markersLayer = window.L.layerGroup().addTo(mapInstance);

  const renderMarkers = (targetId = null) => {
    markersLayer.clearLayers();

    const filtered = appState.properties.filter((p) => {
      if (p.Latitud === null || p.Latitud === '' || p.Longitud === null || p.Longitud === '') return false;
      if (mapState.scope === 'activo' && !APP_CONFIG.ACTIVE_STATUSES.includes(p.Estatus)) return false;
      if (mapState.scope === 'historico' && !APP_CONFIG.HISTORIC_STATUSES.includes(p.Estatus)) return false;
      if (mapState.operacion && p.Operacion !== mapState.operacion) return false;
      if (mapState.tipo && p.Tipo !== mapState.tipo) return false;
      return true;
    });

    const counter = root.querySelector('#map-pins-counter');
    if (counter) {
      counter.textContent = `${filtered.length} ${filtered.length === 1 ? 'ubicación' : 'ubicaciones'}`;
    }

    const bounds = [];
    let focusMarker = null;

    filtered.forEach((prop) => {
      const lat = Number(prop.Latitud);
      const lng = Number(prop.Longitud);
      if (isNaN(lat) || isNaN(lng)) return;
      bounds.push([lat, lng]);

      const bgColor =
        prop.Estatus === 'Disponible'
          ? '#0F223D'
          : prop.Estatus === 'Apartada'
          ? '#C5A059'
          : '#64748B';
      const letter = String(prop.Tipo || 'P')[0].toUpperCase();

      const icon = window.L.divIcon({
        className: 'quorum-marker-wrapper',
        html: `<div class="quorum-pin" style="background:${bgColor}"><span>${escapeHtml(letter)}</span></div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 36],
        popupAnchor: [0, -34],
      });

      const img = prop.Foto_Principal_URL || FALLBACK_PROPERTY_IMG;
      const waUrl = buildPropertyWhatsAppUrl(prop, { advisorName: appState.user?.UserName });
      const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;

      const popupEl = document.createElement('div');
      popupEl.innerHTML = `
        <div class="bg-white overflow-hidden">
          <div class="relative h-32 bg-slate-100">
            <img src="${escapeHtml(img)}" alt="${escapeHtml(prop.Titulo)}" onerror="this.onerror=null;this.src='${FALLBACK_PROPERTY_IMG}'" class="w-full h-full object-cover">
            <div class="absolute top-2 left-2">${getStatusBadgeHTML(prop.Estatus)}</div>
          </div>
          <div class="p-3.5 space-y-2">
            <p class="text-sm font-bold text-quorum-navy leading-tight">${formatMXN(prop.Precio_MXN)}</p>
            <p class="text-xs font-semibold text-apple-ink line-clamp-2">${escapeHtml(prop.Titulo)}</p>
            <p class="text-[11px] text-apple-muted">${escapeHtml(prop.Colonia || 'Morelia')} · ${escapeHtml(prop.Tipo)}</p>
            <div class="flex items-center gap-1.5 pt-1.5">
              <button type="button" class="btn-primary flex-1 py-1.5 text-xs" data-popup-detail="${escapeHtml(prop.ID_Propiedad)}">Ver Ficha</button>
              <a href="${gmapsUrl}" target="_blank" rel="noopener" class="btn-secondary py-1.5 px-2 text-xs" title="Abrir ubicación en Google Maps">Maps</a>
              <a href="${waUrl}" target="_blank" rel="noopener" class="btn-whatsapp py-1.5 px-2.5 text-xs">WA</a>
            </div>
          </div>
        </div>
      `;

      popupEl.querySelector('[data-popup-detail]')?.addEventListener('click', () => {
        if (typeof onOpenDetail === 'function') onOpenDetail(prop);
      });

      const marker = window.L.marker([lat, lng], { icon }).bindPopup(popupEl);
      marker.addTo(markersLayer);

      if (targetId && prop.ID_Propiedad === targetId) {
        focusMarker = { marker, lat, lng };
      }
    });

    if (focusMarker) {
      mapInstance.setView([focusMarker.lat, focusMarker.lng], 16);
      focusMarker.marker.openPopup();
    } else if (bounds.length > 0) {
      mapInstance.fitBounds(bounds, { padding: [44, 44], maxZoom: 15 });
    }
  };

  root.querySelector('#map-mode-street')?.addEventListener('click', () => setBaseLayer('street'));
  root.querySelector('#map-mode-satellite')?.addEventListener('click', () => setBaseLayer('satellite'));
  root.querySelector('#map-filter-scope')?.addEventListener('change', (e) => {
    mapState.scope = e.target.value;
    renderMarkers();
  });
  root.querySelector('#map-filter-op')?.addEventListener('change', (e) => {
    mapState.operacion = e.target.value;
    renderMarkers();
  });
  root.querySelector('#map-filter-type')?.addEventListener('change', (e) => {
    mapState.tipo = e.target.value;
    renderMarkers();
  });
  root.querySelector('#map-btn-recenter')?.addEventListener('click', () => {
    mapInstance.setView(APP_CONFIG.MAP_CENTER, APP_CONFIG.MAP_DEFAULT_ZOOM);
  });

  renderMarkers(focusPropertyId);
  refreshIcons(root);
}
