/**
 * ============================================================================
 * QUORUM INMOBILIARIA — CATÁLOGO DE PROPIEDADES, HISTÓRICO Y CRUD EN 3 PASOS
 * (modules/properties.js)
 * ============================================================================
 */

import { APP_CONFIG } from '../config.js';
import { appState } from '../state.js';
import { apiPost } from '../api.js';
import {
  escapeHtml,
  formatMXN,
  formatDateES,
  FALLBACK_PROPERTY_IMG,
  getStatusBadgeHTML,
  buildPropertyWhatsAppUrl,
  showToast,
  refreshIcons,
  compressImageToBase64,
} from '../ui.js';
import { openClosingModal } from './closing.js';
import { openQuickWhatsAppLeadModal } from './whatsapp.js';

let pickerMapInstance = null;
let pickerMarker = null;

/**
 * Renderiza el catálogo de Propiedades Activas (`scope = 'activo'`)
 * o el Histórico (`scope = 'historico'`).
 */
export function renderPropertiesView(root, { scope = 'activo', onDataChanged, navigate }) {
  const isHistory = scope === 'historico';
  const filters = appState.propertyFilters;
  filters.scope = scope;

  const allowedStatuses = isHistory ? APP_CONFIG.HISTORIC_STATUSES : APP_CONFIG.ACTIVE_STATUSES;
  const query = (appState.globalSearch || '').trim().toLowerCase();

  let list = appState.properties.filter((p) => {
    if (!allowedStatuses.includes(p.Estatus)) return false;
    if (filters.operacion && p.Operacion !== filters.operacion) return false;
    if (filters.tipo && p.Tipo !== filters.tipo) return false;
    if (filters.estatus && p.Estatus !== filters.estatus) return false;
    if (query) {
      const hay = `${p.ID_Propiedad} ${p.Titulo} ${p.Colonia} ${p.Municipio} ${p.Tipo} ${p.Descripcion_Comercial || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  if (filters.sort === 'price_asc') {
    list.sort((a, b) => Number(a.Precio_MXN || 0) - Number(b.Precio_MXN || 0));
  } else if (filters.sort === 'price_desc') {
    list.sort((a, b) => Number(b.Precio_MXN || 0) - Number(a.Precio_MXN || 0));
  } else {
    list.sort((a, b) => String(b.Fecha_Alta || '').localeCompare(String(a.Fecha_Alta || '')));
  }

  root.innerHTML = `
    <div class="space-y-5">
      <!-- Barra de Filtros estilo Apple -->
      <section class="apple-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2.5 flex-1">
          <div class="relative flex-1 min-w-[200px] max-w-xs">
            <i data-lucide="search" class="w-4 h-4 text-apple-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
            <input id="prop-search-local" type="search" class="apple-input pl-10 py-2 text-sm" placeholder="Buscar por colonia, título o ID..." value="${escapeHtml(appState.globalSearch)}">
          </div>

          <select id="prop-filter-op" aria-label="Filtrar por operación" class="apple-input py-2 text-sm w-auto min-w-[125px]">
            <option value="">Operación: Todas</option>
            ${APP_CONFIG.OPERATIONS.map((op) => `<option value="${op}" ${filters.operacion === op ? 'selected' : ''}>${op}</option>`).join('')}
          </select>

          <select id="prop-filter-type" aria-label="Filtrar por tipo" class="apple-input py-2 text-sm w-auto min-w-[135px]">
            <option value="">Tipo: Todos</option>
            ${APP_CONFIG.PROPERTY_TYPES.map((t) => `<option value="${t}" ${filters.tipo === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>

          <select id="prop-filter-status" aria-label="Filtrar por estatus" class="apple-input py-2 text-sm w-auto min-w-[135px]">
            <option value="">Estatus: Todos</option>
            ${allowedStatuses.map((s) => `<option value="${s}" ${filters.estatus === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>

          <select id="prop-filter-sort" aria-label="Ordenar propiedades" class="apple-input py-2 text-sm w-auto min-w-[140px]">
            <option value="newest" ${filters.sort === 'newest' ? 'selected' : ''}>Más recientes</option>
            <option value="price_asc" ${filters.sort === 'price_asc' ? 'selected' : ''}>Precio: Menor a mayor</option>
            <option value="price_desc" ${filters.sort === 'price_desc' ? 'selected' : ''}>Precio: Mayor a menor</option>
          </select>
        </div>

        <div class="flex items-center justify-between lg:justify-end gap-2.5">
          <span class="text-xs font-medium text-apple-muted whitespace-nowrap">${list.length} ${list.length === 1 ? 'inmueble' : 'inmuebles'}</span>
          ${
            !isHistory
              ? `<button id="prop-btn-create" type="button" class="btn-primary py-2 px-4 text-xs sm:text-sm">
                  <i data-lucide="plus" class="w-4 h-4"></i>
                  Agregar
                </button>`
              : ''
          }
        </div>
      </section>

      <!-- Galería de Tarjetas -->
      ${
        list.length
          ? `
        <section class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          ${list.map((prop) => renderPropertyCard(prop, isHistory)).join('')}
        </section>`
          : `
        <section class="apple-card p-12 text-center">
          <div class="w-14 h-14 rounded-2xl bg-slate-100 text-quorum-navy flex items-center justify-center mx-auto mb-4">
            <i data-lucide="${isHistory ? 'archive' : 'building-2'}" class="w-7 h-7"></i>
          </div>
          <h3 class="text-base font-bold text-quorum-navy">
            ${isHistory ? 'Sin propiedades en el histórico con estos filtros' : 'No encontramos propiedades disponibles'}
          </h3>
          <p class="text-sm text-apple-muted mt-1 max-w-md mx-auto">
            ${
              isHistory
                ? 'Cuando una propiedad se marque como Vendida, Rentada o Retirada aparecerá aquí separada del catálogo comercial.'
                : 'Prueba limpiando los filtros o registra tu primera propiedad con el asistente de 3 pasos.'
            }
          </p>
          <div class="mt-5 flex items-center justify-center gap-2.5">
            <button id="prop-btn-clear-filters" type="button" class="btn-secondary text-sm">Limpiar filtros</button>
            ${!isHistory ? '<button id="prop-btn-create-empty" type="button" class="btn-primary text-sm"><i data-lucide="plus" class="w-4 h-4"></i> Nueva Propiedad</button>' : ''}
          </div>
        </section>`
      }
    </div>
  `;

  // Bind filtros
  const rerender = () => renderPropertiesView(root, { scope, onDataChanged, navigate });

  root.querySelector('#prop-search-local')?.addEventListener('input', (e) => {
    appState.globalSearch = e.target.value;
    const globalEl = document.getElementById('global-search-input');
    if (globalEl) globalEl.value = e.target.value;
    rerender();
  });

  root.querySelector('#prop-filter-op')?.addEventListener('change', (e) => {
    filters.operacion = e.target.value;
    rerender();
  });
  root.querySelector('#prop-filter-type')?.addEventListener('change', (e) => {
    filters.tipo = e.target.value;
    rerender();
  });
  root.querySelector('#prop-filter-status')?.addEventListener('change', (e) => {
    filters.estatus = e.target.value;
    rerender();
  });
  root.querySelector('#prop-filter-sort')?.addEventListener('change', (e) => {
    filters.sort = e.target.value;
    rerender();
  });

  root.querySelector('#prop-btn-clear-filters')?.addEventListener('click', () => {
    appState.globalSearch = '';
    filters.operacion = '';
    filters.tipo = '';
    filters.estatus = '';
    const globalEl = document.getElementById('global-search-input');
    if (globalEl) globalEl.value = '';
    rerender();
  });

  root.querySelector('#prop-btn-create')?.addEventListener('click', () => openPropertyFormModal(null, onDataChanged));
  root.querySelector('#prop-btn-create-empty')?.addEventListener('click', () => openPropertyFormModal(null, onDataChanged));

  // Eventos por tarjeta
  root.querySelectorAll('[data-prop-detail]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prop = appState.properties.find((p) => p.ID_Propiedad === btn.dataset.propDetail);
      if (prop) openPropertyDetailModal(prop, { onDataChanged, navigate });
    });
  });

  root.querySelectorAll('[data-prop-edit]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const prop = appState.properties.find((p) => p.ID_Propiedad === btn.dataset.propEdit);
      if (prop) openPropertyFormModal(prop, onDataChanged);
    });
  });

  refreshIcons(root);
}

function renderPropertyCard(prop, isHistory) {
  const img = prop.Foto_Principal_URL || FALLBACK_PROPERTY_IMG;
  const pubCount = prop._meta?.portalesPublicados?.length ?? 0;
  const totalPortals = prop._meta?.totalPortales ?? 7;
  const legalPct = prop._meta?.expedienteLegalPct ?? 0;
  const waUrl = buildPropertyWhatsAppUrl(prop, { advisorName: appState.user?.UserName });

  return `
    <article class="apple-card apple-card-interactive overflow-hidden flex flex-col">
      <!-- Foto principal 16:10 -->
      <div class="relative aspect-[16/10] bg-slate-100 overflow-hidden cursor-pointer group" data-prop-detail="${escapeHtml(prop.ID_Propiedad)}">
        <img
          src="${escapeHtml(img)}"
          alt="${escapeHtml(prop.Titulo)}"
          loading="lazy"
          onerror="this.onerror=null;this.src='${FALLBACK_PROPERTY_IMG}'"
          class="w-full h-full object-cover group-hover:scale-[1.03] transition duration-500"
        >
        <div class="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          ${getStatusBadgeHTML(prop.Estatus)}
          <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/90 text-quorum-navy backdrop-blur-md shadow-sm">
            ${escapeHtml(prop.Operacion)}
          </span>
          ${
            prop.Es_Exclusiva
              ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-quorum-gold text-quorum-navy shadow-sm">Exclusiva</span>'
              : ''
          }
        </div>
        <span class="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold bg-quorum-navy/85 text-white backdrop-blur-sm">
          ${escapeHtml(prop.ID_Propiedad)}
        </span>
        <span class="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-black/55 text-white backdrop-blur-sm inline-flex items-center gap-1">
          <i data-lucide="camera" class="w-3 h-3"></i>
          ${prop._meta?.fotosCount ?? 0}
        </span>
      </div>

      <!-- Cuerpo -->
      <div class="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3.5">
        <div>
          <div class="flex items-start justify-between gap-2">
            <p class="text-xl font-bold tracking-tight text-quorum-navy">
              ${formatMXN(prop.Precio_MXN)}${prop.Operacion === 'Renta' ? '<span class="text-xs font-medium text-apple-muted"> /mes</span>' : ''}
            </p>
            <span class="text-xs font-medium text-apple-muted">${escapeHtml(prop.Tipo)}</span>
          </div>

          <h3 class="text-sm sm:text-base font-semibold text-apple-ink mt-1 line-clamp-2 cursor-pointer hover:text-apple-blue transition" data-prop-detail="${escapeHtml(prop.ID_Propiedad)}">
            ${escapeHtml(prop.Titulo)}
          </h3>

          <p class="text-xs text-apple-muted mt-1.5 flex items-center gap-1">
            <i data-lucide="map-pin" class="w-3.5 h-3.5 text-quorum-gold shrink-0"></i>
            <span class="truncate">${escapeHtml(prop.Colonia || 'Zona por definir')}, ${escapeHtml(prop.Municipio || 'Morelia')}</span>
          </p>

          <!-- Specs clave -->
          <div class="flex flex-wrap items-center gap-3 mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600">
            ${prop.Sup_Terreno_m2 ? `<span class="inline-flex items-center gap-1"><i data-lucide="maximize-2" class="w-3.5 h-3.5 text-slate-400"></i> ${prop.Sup_Terreno_m2} m² T</span>` : ''}
            ${prop.Sup_Construccion_m2 ? `<span class="inline-flex items-center gap-1"><i data-lucide="home" class="w-3.5 h-3.5 text-slate-400"></i> ${prop.Sup_Construccion_m2} m² C</span>` : ''}
            ${prop.Recamaras ? `<span class="inline-flex items-center gap-1"><i data-lucide="bed-double" class="w-3.5 h-3.5 text-slate-400"></i> ${prop.Recamaras}</span>` : ''}
            ${prop.Banos ? `<span class="inline-flex items-center gap-1"><i data-lucide="bath" class="w-3.5 h-3.5 text-slate-400"></i> ${prop.Banos}</span>` : ''}
          </div>
        </div>

        <!-- Indicadores de Portales + Certeza Jurídica -->
        <div class="space-y-2">
          ${
            prop._meta?.alertaRetiroPortales
              ? `
            <div class="px-3 py-1.5 rounded-xl bg-red-50 border border-red-200 text-[11px] font-semibold text-red-700 flex items-center gap-1.5">
              <i data-lucide="alert-circle" class="w-3.5 h-3.5 shrink-0"></i>
              Retirar anuncios activos (${pubCount})
            </div>`
              : `
            <div class="flex items-center justify-between text-[11px] text-apple-muted">
              <span class="inline-flex items-center gap-1">
                <i data-lucide="share-2" class="w-3 h-3 text-apple-blue"></i>
                Portales: <strong class="text-quorum-navy">${pubCount}/${totalPortals}</strong>
              </span>
              <span class="inline-flex items-center gap-1">
                <i data-lucide="shield-check" class="w-3 h-3 text-emerald-600"></i>
                Legal: <strong class="text-quorum-navy">${legalPct}%</strong>
              </span>
            </div>`
          }

          <!-- Acciones rápidas -->
          <div class="flex items-center gap-2 pt-1">
            <button type="button" class="btn-secondary flex-1 py-2 text-xs" data-prop-detail="${escapeHtml(prop.ID_Propiedad)}">
              Ver Ficha
            </button>
            <button type="button" class="btn-secondary py-2 px-3 text-xs" title="Editar propiedad" data-prop-edit="${escapeHtml(prop.ID_Propiedad)}">
              <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
            </button>
            ${
              !isHistory
                ? `<a href="${waUrl}" target="_blank" rel="noopener" class="btn-whatsapp py-2 px-3 text-xs" title="Compartir ficha por WhatsApp">
                    <i data-lucide="message-circle" class="w-3.5 h-3.5"></i>
                  </a>`
                : ''
            }
          </div>
        </div>
      </div>
    </article>
  `;
}

// ============================================================================
// MODAL DETALLE DE PROPIEDAD (<dialog>)
// ============================================================================

export function openPropertyDetailModal(prop, { onDataChanged, navigate }) {
  const dialog = document.getElementById('dialog-property-detail');
  const container = document.getElementById('property-detail-content');
  if (!dialog || !container) return;

  const propPhotos = appState.photos.filter((f) => f.ID_Propiedad === prop.ID_Propiedad);
  const mainImg = prop.Foto_Principal_URL || propPhotos[0]?.Foto_URL || FALLBACK_PROPERTY_IMG;
  const waUrl = buildPropertyWhatsAppUrl(prop, { advisorName: appState.user?.UserName });
  const isHistoric = APP_CONFIG.HISTORIC_STATUSES.includes(prop.Estatus);
  const pubList = prop._meta?.portalesPublicados || [];
  const missingList = prop._meta?.portalesFaltantes || [];

  container.innerHTML = `
    <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 shrink-0 bg-white">
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="text-xs font-mono font-bold text-quorum-gold">${escapeHtml(prop.ID_Propiedad)}</span>
          ${getStatusBadgeHTML(prop.Estatus)}
          <span class="text-xs text-apple-muted">${escapeHtml(prop.Operacion)} · ${escapeHtml(prop.Tipo)}</span>
        </div>
        <h1 id="detail-dialog-title" class="text-lg font-bold text-quorum-navy truncate mt-0.5">${escapeHtml(prop.Titulo)}</h1>
      </div>
      <form method="dialog">
        <button type="submit" aria-label="Cerrar ficha" class="p-2 rounded-xl text-apple-muted hover:bg-slate-100 transition">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </form>
    </div>

    <div class="p-6 overflow-y-auto space-y-6">
      <!-- Galería principal -->
      <div class="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div class="md:col-span-3 rounded-2xl overflow-hidden bg-slate-100 aspect-[16/10]">
          <img id="detail-main-photo" src="${escapeHtml(mainImg)}" alt="${escapeHtml(prop.Titulo)}" onerror="this.onerror=null;this.src='${FALLBACK_PROPERTY_IMG}'" class="w-full h-full object-cover">
        </div>
        <div class="md:col-span-2 flex flex-col justify-between gap-4">
          <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2.5">
            <p class="text-xs uppercase tracking-wider font-semibold text-apple-muted">Precio Oficial</p>
            <p class="text-2xl font-bold text-quorum-navy">${formatMXN(prop.Precio_MXN)}${prop.Operacion === 'Renta' ? ' <span class="text-xs font-normal text-apple-muted">/mes</span>' : ''}</p>
            <p class="text-xs text-slate-600 flex items-center gap-1.5">
              <i data-lucide="map-pin" class="w-3.5 h-3.5 text-quorum-gold"></i>
              ${escapeHtml(prop.Colonia || '—')}, ${escapeHtml(prop.Municipio || 'Morelia')}
            </p>
            ${
              prop.Calle_Numero_Privado
                ? `<p class="text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200/70">
                    <strong>Dirección interna:</strong> ${escapeHtml(prop.Calle_Numero_Privado)} (no compartir en redes)
                  </p>`
                : ''
            }
          </div>

          <div class="space-y-2">
            ${
              !isHistoric
                ? `<a href="${waUrl}" target="_blank" rel="noopener" class="btn-whatsapp w-full">
                    <i data-lucide="message-circle" class="w-4 h-4"></i>
                    Enviar Ficha por WhatsApp
                  </a>`
                : ''
            }
            <div class="grid grid-cols-2 gap-2">
              <button id="detail-btn-edit" type="button" class="btn-secondary text-xs py-2.5">
                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                Editar
              </button>
              <button id="detail-btn-map" type="button" class="btn-secondary text-xs py-2.5">
                <i data-lucide="map" class="w-3.5 h-3.5"></i>
                Ver en Mapa
              </button>
            </div>
            ${
              prop.Latitud && prop.Longitud
                ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${prop.Latitud},${prop.Longitud}`)}" target="_blank" rel="noopener" class="btn-secondary w-full text-xs py-2">
                    <i data-lucide="navigation" class="w-3.5 h-3.5 text-apple-blue"></i>
                    Abrir ruta en Google Maps
                  </a>`
                : ''
            }
          </div>
        </div>
      </div>

      ${
        propPhotos.length > 1
          ? `
        <div class="flex items-center gap-2 overflow-x-auto pb-1">
          ${propPhotos
            .map(
              (f) => `
            <button type="button" data-thumb-url="${escapeHtml(f.Foto_URL)}" class="w-20 h-14 rounded-xl overflow-hidden border-2 border-transparent hover:border-quorum-gold shrink-0 transition">
              <img src="${escapeHtml(f.Foto_URL)}" alt="${escapeHtml(f.Descripcion || 'Foto')}" class="w-full h-full object-cover">
            </button>`
            )
            .join('')}
        </div>`
          : ''
      }

      <!-- Especificaciones -->
      <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
        ${[
          { label: 'Terreno', val: prop.Sup_Terreno_m2 ? `${prop.Sup_Terreno_m2} m²` : '—' },
          { label: 'Construcción', val: prop.Sup_Construccion_m2 ? `${prop.Sup_Construccion_m2} m²` : '—' },
          { label: 'Recámaras', val: prop.Recamaras || '—' },
          { label: 'Baños', val: prop.Banos || '—' },
          { label: 'Estacionam.', val: prop.Estacionamientos || '—' },
        ]
          .map(
            (s) => `
          <div class="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-center">
            <p class="text-[11px] text-apple-muted">${s.label}</p>
            <p class="text-sm font-bold text-quorum-navy mt-0.5">${escapeHtml(String(s.val))}</p>
          </div>`
          )
          .join('')}
      </div>

      <!-- Descripción y Datos Jurídicos -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="p-4 rounded-2xl border border-slate-100">
          <h2 class="text-xs font-semibold uppercase tracking-wider text-apple-muted mb-2">Descripción Comercial</h2>
          <p class="text-sm text-slate-700 leading-relaxed">${escapeHtml(prop.Descripcion_Comercial || 'Sin descripción registrada.')}</p>
          <div class="mt-3 pt-3 border-t border-slate-100 text-xs text-apple-muted space-y-1">
            <p><strong>Créditos aceptados:</strong> ${escapeHtml(prop.Creditos_Aceptados || 'Por confirmar')}</p>
            <p><strong>Servicios:</strong> ${escapeHtml(prop.Servicios || '—')}</p>
            <p><strong>Situación legal:</strong> ${escapeHtml(prop.Situacion_Legal || '—')}</p>
          </div>
        </div>

        <div class="p-4 rounded-2xl border border-slate-100 space-y-3">
          <h2 class="text-xs font-semibold uppercase tracking-wider text-apple-muted">Publicación en Portales (${pubList.length}/${prop._meta?.totalPortales ?? 7})</h2>
          <div class="flex flex-wrap gap-1.5">
            ${pubList
              .map(
                (ch) =>
                  `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"><i data-lucide="check" class="w-3 h-3"></i>${escapeHtml(ch)}</span>`
              )
              .join('')}
            ${missingList
              .map(
                (ch) =>
                  `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 text-slate-500">${escapeHtml(ch)}</span>`
              )
              .join('')}
          </div>
          <div class="pt-2 border-t border-slate-100 text-xs text-apple-muted flex items-center justify-between">
            <span>Captador: <strong class="text-quorum-navy">${escapeHtml(prop._meta?.asesorCaptadorNombre || '—')}</strong></span>
            <span>Alta: ${escapeHtml(formatDateES(prop.Fecha_Alta))}</span>
          </div>
        </div>
      </div>

      <!-- Cambio rápido de estatus y Cierre de Operación -->
      <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p class="text-xs font-semibold text-quorum-navy">Estatus y Cierre de Operación</p>
          <p class="text-[11px] text-apple-muted">Al marcar Vendida o Rentada se vincula al cliente del CRM y se calculan comisiones.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          ${['Disponible', 'Apartada', 'Retirada']
            .map(
              (st) => `
            <button type="button" data-quick-status="${st}" class="px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
              prop.Estatus === st
                ? 'bg-quorum-navy text-white border-quorum-navy'
                : 'bg-white text-quorum-navy border-slate-200 hover:border-quorum-navy'
            }">${st}</button>`
            )
            .join('')}
          ${
            !isHistoric
              ? `<button id="detail-btn-close-op" type="button" class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-quorum-gold text-quorum-navy hover:brightness-95 transition inline-flex items-center gap-1.5 shadow-sm">
                  <i data-lucide="award" class="w-3.5 h-3.5"></i>
                  Registrar Cierre
                </button>`
              : ''
          }
          <button id="detail-btn-wa-lead" type="button" class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition inline-flex items-center gap-1">
            <i data-lucide="user-plus" class="w-3.5 h-3.5"></i>
            Lead WA
          </button>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-thumb-url]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const img = container.querySelector('#detail-main-photo');
      if (img) img.src = btn.dataset.thumbUrl;
    });
  });

  container.querySelector('#detail-btn-edit')?.addEventListener('click', () => {
    dialog.close();
    openPropertyFormModal(prop, onDataChanged);
  });

  container.querySelector('#detail-btn-map')?.addEventListener('click', () => {
    dialog.close();
    navigate('map', { focusPropertyId: prop.ID_Propiedad });
  });

  container.querySelector('#detail-btn-close-op')?.addEventListener('click', () => {
    dialog.close();
    openClosingModal(prop, { onClosed: onDataChanged });
  });

  container.querySelector('#detail-btn-wa-lead')?.addEventListener('click', () => {
    dialog.close();
    openQuickWhatsAppLeadModal({ defaultPropertyId: prop.ID_Propiedad, onSaved: onDataChanged });
  });

  container.querySelectorAll('[data-quick-status]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const newStatus = btn.dataset.quickStatus;
      if (newStatus === prop.Estatus) return;
      try {
        await apiPost('update_property_status', {
          ID_Propiedad: prop.ID_Propiedad,
          Estatus: newStatus,
        });
        showToast(`Estatus actualizado a "${newStatus}".`);
        dialog.close();
        if (typeof onDataChanged === 'function') await onDataChanged();
      } catch (err) {
        showToast(err.message || 'No se pudo actualizar el estatus.', 'error');
      }
    });
  });

  refreshIcons(container);
  dialog.showModal();
}

// ============================================================================
// FORMULARIO MULTI-PASO (3 PASOS) PARA CREAR / EDITAR PROPIEDAD
// ============================================================================

export function openPropertyFormModal(existingProp, onSaved) {
  const dialog = document.getElementById('dialog-property-form');
  const container = document.getElementById('property-form-content');
  if (!dialog || !container) return;

  const isEdit = Boolean(existingProp);
  const p = existingProp || {
    Titulo: '',
    Estatus: 'Disponible',
    Operacion: 'Venta',
    Tipo: 'Casa',
    Precio_MXN: '',
    Municipio: 'Morelia',
    Colonia: '',
    Calle_Numero_Privado: '',
    Latitud: '',
    Longitud: '',
    Sup_Terreno_m2: '',
    Sup_Construccion_m2: '',
    Recamaras: '',
    Banos: '',
    Estacionamientos: '',
    Creditos_Aceptados: 'Contado, Crédito Bancario, Infonavit',
    Uso_Suelo: 'Habitacional',
    Servicios: 'Agua, Luz, Drenaje',
    Situacion_Legal: 'Escriturada',
    Autorizacion_Comercializar: 'En trámite',
    Comision_Pactada_Pct: 0.05,
    Es_Exclusiva: false,
    Foto_Principal_URL: '',
    Enlace_Drive: '',
    Descripcion_Comercial: '',
    Notas_Internas: '',
  };

  let currentStep = 1;
  let uploadedBase64Photo = null;

  container.innerHTML = `
    <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 shrink-0">
      <div>
        <h1 id="prop-form-title" class="text-lg font-bold text-quorum-navy">
          ${isEdit ? `Editar Propiedad · ${escapeHtml(p.ID_Propiedad)}` : 'Registrar Nueva Propiedad'}
        </h1>
        <p id="prop-step-subtitle" class="text-xs text-apple-muted mt-0.5">Paso 1 de 3 · Datos principales</p>
      </div>
      <form method="dialog">
        <button type="submit" aria-label="Cerrar formulario" class="p-2 rounded-xl text-apple-muted hover:bg-slate-100">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </form>
    </div>

    <!-- Indicador de pasos -->
    <div class="px-6 pt-4 pb-2 bg-slate-50/70 border-b border-slate-100 grid grid-cols-3 gap-2">
      ${[
        { n: 1, label: '1. Datos Clave' },
        { n: 2, label: '2. Ubicación y Mapa' },
        { n: 3, label: '3. Detalles y Foto' },
      ]
        .map(
          (st) => `
        <button type="button" data-goto-step="${st.n}" class="step-pill py-2 px-3 rounded-xl text-xs font-semibold text-center transition">
          ${st.label}
        </button>`
        )
        .join('')}
    </div>

    <form id="quorum-property-form" class="flex-1 overflow-y-auto p-6 space-y-5" novalidate>
      <!-- PASO 1 -->
      <div data-step-panel="1" class="space-y-4">
        <div>
          <label for="pf-titulo" class="apple-label">Título comercial *</label>
          <input id="pf-titulo" name="Titulo" type="text" required class="apple-input" placeholder="Ej. Residencia moderna en Altozano con jardín" value="${escapeHtml(p.Titulo)}">
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label for="pf-operacion" class="apple-label">Operación *</label>
            <select id="pf-operacion" name="Operacion" class="apple-input">
              ${APP_CONFIG.OPERATIONS.map((op) => `<option value="${op}" ${p.Operacion === op ? 'selected' : ''}>${op}</option>`).join('')}
            </select>
          </div>
          <div>
            <label for="pf-tipo" class="apple-label">Tipo de inmueble *</label>
            <select id="pf-tipo" name="Tipo" class="apple-input">
              ${APP_CONFIG.PROPERTY_TYPES.map((t) => `<option value="${t}" ${p.Tipo === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
          <div>
            <label for="pf-estatus" class="apple-label">Estatus</label>
            <select id="pf-estatus" name="Estatus" class="apple-input">
              ${['Disponible', 'Apartada', 'Retirada'].map((s) => `<option value="${s}" ${p.Estatus === s ? 'selected' : ''}>${s}</option>`).join('')}
              ${p.Estatus === 'Vendida' || p.Estatus === 'Rentada' ? `<option value="${p.Estatus}" selected>${p.Estatus}</option>` : ''}
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label for="pf-precio" class="apple-label">Precio (MXN) *</label>
            <input id="pf-precio" name="Precio_MXN" type="number" min="0" step="any" required class="apple-input" placeholder="3500000" value="${escapeHtml(p.Precio_MXN)}">
          </div>
          <div>
            <label for="pf-comision" class="apple-label">Comisión pactada (%)</label>
            <input id="pf-comision" name="Comision_Pactada_Pct" type="number" min="0" max="100" step="0.1" class="apple-input" value="${Number(p.Comision_Pactada_Pct || 0.05) <= 1 ? (Number(p.Comision_Pactada_Pct || 0.05) * 100).toFixed(1) : Number(p.Comision_Pactada_Pct)}">
          </div>
          <div class="flex items-end">
            <label class="flex items-center gap-2.5 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
              <input id="pf-exclusiva" name="Es_Exclusiva" type="checkbox" class="w-4 h-4 accent-quorum-navy" ${p.Es_Exclusiva ? 'checked' : ''}>
              <span class="text-sm font-medium text-quorum-navy">Propiedad en Exclusiva</span>
            </label>
          </div>
        </div>

        <div>
          <label for="pf-desc" class="apple-label">Descripción comercial (para fichas y WhatsApp)</label>
          <textarea id="pf-desc" name="Descripcion_Comercial" rows="3" class="apple-input" placeholder="Describe distribución, acabados, entorno y diferenciadores...">${escapeHtml(p.Descripcion_Comercial || '')}</textarea>
        </div>
      </div>

      <!-- PASO 2: UBICACIÓN Y MINIMAPA INTERACTIVO -->
      <div data-step-panel="2" class="hidden space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label for="pf-municipio" class="apple-label">Municipio *</label>
            <input id="pf-municipio" name="Municipio" type="text" required class="apple-input" value="${escapeHtml(p.Municipio || 'Morelia')}">
          </div>
          <div>
            <label for="pf-colonia" class="apple-label">Colonia o Fraccionamiento *</label>
            <input id="pf-colonia" name="Colonia" type="text" required class="apple-input" placeholder="Ej. Altozano, Tres Marías, La Aldea" value="${escapeHtml(p.Colonia || '')}">
          </div>
        </div>

        <div>
          <label for="pf-calle" class="apple-label">Calle y número (Uso interno privado — nunca se muestra en WhatsApp)</label>
          <input id="pf-calle" name="Calle_Numero_Privado" type="text" class="apple-input" placeholder="Calle, número exterior/interior o lote" value="${escapeHtml(p.Calle_Numero_Privado || '')}">
        </div>

        <div>
          <div class="flex items-center justify-between mb-1.5">
            <span class="apple-label mb-0">Haz clic en el mapa para fijar el pin en Morelia</span>
            <span class="text-[11px] text-apple-muted">Puedes arrastrar el pin para ajustar</span>
          </div>
          <div id="prop-picker-map" class="w-full h-56 rounded-2xl border border-slate-200 overflow-hidden bg-slate-100"></div>
        </div>

        <div class="grid grid-cols-2 gap-3.5">
          <div>
            <label for="pf-lat" class="apple-label">Latitud</label>
            <input id="pf-lat" name="Latitud" type="number" step="any" class="apple-input font-mono text-xs" placeholder="19.7008" value="${escapeHtml(p.Latitud ?? '')}">
          </div>
          <div>
            <label for="pf-lng" class="apple-label">Longitud</label>
            <input id="pf-lng" name="Longitud" type="number" step="any" class="apple-input font-mono text-xs" placeholder="-101.1844" value="${escapeHtml(p.Longitud ?? '')}">
          </div>
        </div>
      </div>

      <!-- PASO 3: CARACTERÍSTICAS, LEGAL Y FOTO -->
      <div data-step-panel="3" class="hidden space-y-4">
        <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <label for="pf-terreno" class="apple-label">Terreno (m²)</label>
            <input id="pf-terreno" name="Sup_Terreno_m2" type="number" min="0" step="any" class="apple-input" value="${escapeHtml(p.Sup_Terreno_m2 || '')}">
          </div>
          <div>
            <label for="pf-const" class="apple-label">Const. (m²)</label>
            <input id="pf-const" name="Sup_Construccion_m2" type="number" min="0" step="any" class="apple-input" value="${escapeHtml(p.Sup_Construccion_m2 || '')}">
          </div>
          <div>
            <label for="pf-rec" class="apple-label">Recámaras</label>
            <input id="pf-rec" name="Recamaras" type="number" min="0" class="apple-input" value="${escapeHtml(p.Recamaras || '')}">
          </div>
          <div>
            <label for="pf-banos" class="apple-label">Baños</label>
            <input id="pf-banos" name="Banos" type="number" min="0" step="0.5" class="apple-input" value="${escapeHtml(p.Banos || '')}">
          </div>
          <div>
            <label for="pf-estac" class="apple-label">Estac.</label>
            <input id="pf-estac" name="Estacionamientos" type="number" min="0" class="apple-input" value="${escapeHtml(p.Estacionamientos || '')}">
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label for="pf-creditos" class="apple-label">Créditos / Esquemas aceptados</label>
            <input id="pf-creditos" name="Creditos_Aceptados" type="text" class="apple-input" value="${escapeHtml(p.Creditos_Aceptados || '')}">
          </div>
          <div>
            <label for="pf-legal" class="apple-label">Situación legal</label>
            <input id="pf-legal" name="Situacion_Legal" type="text" class="apple-input" value="${escapeHtml(p.Situacion_Legal || '')}">
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label for="pf-foto-url" class="apple-label">Foto principal (URL o sube una imagen)</label>
            <input id="pf-foto-url" name="Foto_Principal_URL" type="url" class="apple-input" placeholder="https://..." value="${escapeHtml(p.Foto_Principal_URL || '')}">
          </div>
          <div>
            <label for="pf-foto-file" class="apple-label">O subir foto desde dispositivo (va a Drive)</label>
            <input id="pf-foto-file" type="file" accept="image/*" class="apple-input py-1.5 text-xs">
          </div>
        </div>

        <div>
          <label for="pf-drive" class="apple-label">Enlace a carpeta de Google Drive (opcional)</label>
          <input id="pf-drive" name="Enlace_Drive" type="url" class="apple-input" placeholder="https://drive.google.com/drive/folders/..." value="${escapeHtml(p.Enlace_Drive || '')}">
        </div>
      </div>
    </form>

    <!-- Footer del Wizard -->
    <div class="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0">
      <button id="pf-btn-prev" type="button" class="btn-secondary text-sm hidden">
        <i data-lucide="arrow-left" class="w-4 h-4"></i>
        Anterior
      </button>
      <div class="ml-auto flex items-center gap-2.5">
        <button id="pf-btn-next" type="button" class="btn-apple text-sm">
          Siguiente
          <i data-lucide="arrow-right" class="w-4 h-4"></i>
        </button>
        <button id="pf-btn-submit" type="button" class="btn-primary text-sm hidden">
          <i data-lucide="check" class="w-4 h-4"></i>
          ${isEdit ? 'Guardar Cambios' : 'Guardar Propiedad'}
        </button>
      </div>
    </div>
  `;

  const subtitles = {
    1: 'Paso 1 de 3 · Datos principales y precio',
    2: 'Paso 2 de 3 · Ubicación y pin en mapa',
    3: 'Paso 3 de 3 · Superficies, créditos y foto',
  };

  const renderStep = (step) => {
    currentStep = step;
    container.querySelector('#prop-step-subtitle').textContent = subtitles[step];
    container.querySelectorAll('[data-step-panel]').forEach((panel) => {
      panel.classList.toggle('hidden', Number(panel.dataset.stepPanel) !== step);
    });
    container.querySelectorAll('.step-pill').forEach((pill) => {
      const n = Number(pill.dataset.gotoStep);
      pill.className = `step-pill py-2 px-3 rounded-xl text-xs font-semibold text-center transition ${
        n === step
          ? 'bg-quorum-navy text-white shadow-sm'
          : n < step
          ? 'bg-emerald-50 text-emerald-700'
          : 'bg-white text-apple-muted border border-slate-200'
      }`;
    });
    container.querySelector('#pf-btn-prev').classList.toggle('hidden', step === 1);
    container.querySelector('#pf-btn-next').classList.toggle('hidden', step === 3);
    container.querySelector('#pf-btn-submit').classList.toggle('hidden', step !== 3);

    if (step === 2) {
      setTimeout(() => initPickerMap(container, p), 80);
    }
  };

  container.querySelectorAll('[data-goto-step]').forEach((btn) => {
    btn.addEventListener('click', () => renderStep(Number(btn.dataset.gotoStep)));
  });
  container.querySelector('#pf-btn-prev').addEventListener('click', () => renderStep(Math.max(1, currentStep - 1)));
  container.querySelector('#pf-btn-next').addEventListener('click', () => {
    if (currentStep === 1) {
      const title = container.querySelector('#pf-titulo').value.trim();
      const price = container.querySelector('#pf-precio').value;
      if (!title || price === '') {
        showToast('Completa el título y precio antes de continuar.', 'error');
        return;
      }
    }
    renderStep(Math.min(3, currentStep + 1));
  });

  // Compresión de foto si elige archivo local
  container.querySelector('#pf-foto-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      uploadedBase64Photo = null;
      return;
    }
    try {
      uploadedBase64Photo = await compressImageToBase64(file);
      showToast(`Foto "${file.name}" lista para subir a Drive.`, 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Guardar propiedad
  const submitBtn = container.querySelector('#pf-btn-submit');
  submitBtn.addEventListener('click', async () => {
    const form = container.querySelector('#quorum-property-form');
    const fd = new FormData(form);
    const rawPct = Number(fd.get('Comision_Pactada_Pct') || 5);

    const payload = {
      ID_Propiedad: isEdit ? p.ID_Propiedad : undefined,
      Titulo: String(fd.get('Titulo') || '').trim(),
      Estatus: fd.get('Estatus') || 'Disponible',
      Operacion: fd.get('Operacion') || 'Venta',
      Tipo: fd.get('Tipo') || 'Casa',
      Precio_MXN: Number(fd.get('Precio_MXN') || 0),
      Municipio: String(fd.get('Municipio') || 'Morelia').trim(),
      Colonia: String(fd.get('Colonia') || '').trim(),
      Calle_Numero_Privado: String(fd.get('Calle_Numero_Privado') || '').trim(),
      Latitud: fd.get('Latitud') !== '' ? Number(fd.get('Latitud')) : '',
      Longitud: fd.get('Longitud') !== '' ? Number(fd.get('Longitud')) : '',
      Sup_Terreno_m2: Number(fd.get('Sup_Terreno_m2') || 0),
      Sup_Construccion_m2: Number(fd.get('Sup_Construccion_m2') || 0),
      Recamaras: Number(fd.get('Recamaras') || 0),
      Banos: Number(fd.get('Banos') || 0),
      Estacionamientos: Number(fd.get('Estacionamientos') || 0),
      Creditos_Aceptados: String(fd.get('Creditos_Aceptados') || '').trim(),
      Situacion_Legal: String(fd.get('Situacion_Legal') || '').trim(),
      Comision_Pactada_Pct: rawPct > 1 ? rawPct / 100 : rawPct,
      Es_Exclusiva: container.querySelector('#pf-exclusiva').checked,
      Foto_Principal_URL: String(fd.get('Foto_Principal_URL') || '').trim(),
      Enlace_Drive: String(fd.get('Enlace_Drive') || '').trim(),
      Descripcion_Comercial: String(fd.get('Descripcion_Comercial') || '').trim(),
    };

    if (!payload.Titulo) {
      showToast('El título de la propiedad es obligatorio.', 'error');
      renderStep(1);
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span> Guardando...';

    try {
      const res = await apiPost('save_property', payload);
      const savedId = res?.property?.ID_Propiedad || payload.ID_Propiedad;

      // Si el asesor seleccionó una foto local, subirla directo a Drive como Portada
      if (uploadedBase64Photo && savedId) {
        await apiPost('save_photo', {
          ID_Propiedad: savedId,
          base64Data: uploadedBase64Photo.base64Data,
          mimeType: uploadedBase64Photo.mimeType,
          fileName: uploadedBase64Photo.fileName,
          Categoria: 'Fachada',
          Descripcion: 'Foto principal',
          Es_Portada: true,
        });
      }

      showToast(isEdit ? 'Propiedad actualizada correctamente.' : `Propiedad ${savedId} creada con éxito.`);
      cleanupPickerMap();
      dialog.close();
      if (typeof onSaved === 'function') await onSaved();
    } catch (err) {
      showToast(err.message || 'Error al guardar la propiedad.', 'error');
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i data-lucide="check" class="w-4 h-4"></i> Reintentar guardado';
      refreshIcons(submitBtn);
    }
  });

  dialog.addEventListener('close', cleanupPickerMap, { once: true });

  renderStep(1);
  refreshIcons(container);
  dialog.showModal();
}

function initPickerMap(container, prop) {
  const mapEl = container.querySelector('#prop-picker-map');
  if (!mapEl || !window.L) return;

  if (pickerMapInstance) {
    pickerMapInstance.invalidateSize();
    return;
  }

  const latInput = container.querySelector('#pf-lat');
  const lngInput = container.querySelector('#pf-lng');
  const startLat = prop.Latitud ? Number(prop.Latitud) : APP_CONFIG.MAP_CENTER[0];
  const startLng = prop.Longitud ? Number(prop.Longitud) : APP_CONFIG.MAP_CENTER[1];

  pickerMapInstance = window.L.map(mapEl).setView([startLat, startLng], prop.Latitud ? 15 : 12);
  window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  }).addTo(pickerMapInstance);

  const placePin = (lat, lng) => {
    const rLat = Number(lat.toFixed(6));
    const rLng = Number(lng.toFixed(6));
    latInput.value = rLat;
    lngInput.value = rLng;
    if (pickerMarker) {
      pickerMarker.setLatLng([rLat, rLng]);
    } else {
      pickerMarker = window.L.marker([rLat, rLng], { draggable: true }).addTo(pickerMapInstance);
      pickerMarker.on('dragend', (ev) => {
        const pos = ev.target.getLatLng();
        latInput.value = pos.lat.toFixed(6);
        lngInput.value = pos.lng.toFixed(6);
      });
    }
  };

  if (prop.Latitud && prop.Longitud) {
    placePin(startLat, startLng);
  }

  pickerMapInstance.on('click', (e) => placePin(e.latlng.lat, e.latlng.lng));
}

function cleanupPickerMap() {
  if (pickerMapInstance) {
    try { pickerMapInstance.remove(); } catch (_) {}
    pickerMapInstance = null;
    pickerMarker = null;
  }
}
