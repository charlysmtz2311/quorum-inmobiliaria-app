/**
 * ============================================================================
 * QUORUM INMOBILIARIA — CONTROL VISUAL DE PUBLICACIÓN EN PORTALES
 * (modules/portals.js)
 * ============================================================================
 */

import { APP_CONFIG } from '../config.js';
import { appState, getPortalsList } from '../state.js';
import { apiPost } from '../api.js';
import { escapeHtml, getStatusBadgeHTML, showToast, refreshIcons } from '../ui.js';

let portalViewFilter = 'activo'; // 'activo' | 'alerta' | 'all'

export function renderPortalsView(root, { onDataChanged }) {
  const channels = getPortalsList();

  const props = appState.properties.filter((p) => {
    if (portalViewFilter === 'activo') return APP_CONFIG.ACTIVE_STATUSES.includes(p.Estatus);
    if (portalViewFilter === 'alerta') return Boolean(p._meta?.alertaRetiroPortales);
    return true;
  });

  const alertasCount = appState.properties.filter((p) => p._meta?.alertaRetiroPortales).length;

  root.innerHTML = `
    <div class="space-y-5">
      <!-- Controles superiores -->
      <section class="apple-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="segmented-control" role="group" aria-label="Filtro de portales">
          <button type="button" class="segmented-btn ${portalViewFilter === 'activo' ? 'active' : ''}" data-pv-filter="activo">Activas</button>
          <button type="button" class="segmented-btn ${portalViewFilter === 'alerta' ? 'active' : ''}" data-pv-filter="alerta">
            Por Retirar ${alertasCount ? `(${alertasCount})` : ''}
          </button>
          <button type="button" class="segmented-btn ${portalViewFilter === 'all' ? 'active' : ''}" data-pv-filter="all">Todas</button>
        </div>

        <p class="text-xs text-apple-muted">
          Toca cualquier portal para alternar <strong>Publicada ↔ Pendiente</strong>, o edita su enlace de anuncio.
        </p>
      </section>

      <!-- Lista de Propiedades con Checklist Visual de Canales -->
      ${
        props.length
          ? `
        <div class="space-y-4">
          ${props.map((prop) => renderPortalPropertyRow(prop, channels)).join('')}
        </div>`
          : `
        <section class="apple-card p-12 text-center">
          <i data-lucide="check-circle-2" class="w-10 h-10 text-emerald-500 mx-auto mb-3"></i>
          <h3 class="text-base font-bold text-quorum-navy">
            ${portalViewFilter === 'alerta' ? '¡Todo limpio! Ninguna propiedad cerrada tiene anuncios activos.' : 'No hay propiedades en esta vista'}
          </h3>
        </section>`
      }
    </div>
  `;

  root.querySelectorAll('[data-pv-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      portalViewFilter = btn.dataset.pvFilter;
      renderPortalsView(root, { onDataChanged });
    });
  });

  // Toggle rápido en 1 clic por portal
  root.querySelectorAll('[data-toggle-portal]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const propId = btn.dataset.propId;
      const canal = btn.dataset.canal;
      const currentStatus = btn.dataset.currentStatus;
      const prop = appState.properties.find((p) => p.ID_Propiedad === propId);
      const isHistoric = prop && APP_CONFIG.HISTORIC_STATUSES.includes(prop.Estatus);

      const nextStatus =
        currentStatus === 'Publicada'
          ? isHistoric
            ? 'Retirada'
            : 'Pendiente'
          : 'Publicada';

      btn.disabled = true;
      try {
        await apiPost('upsert_portal', {
          ID_Propiedad: propId,
          Canal: canal,
          Estatus_Publicacion: nextStatus,
        });
        showToast(`${canal}: ${nextStatus}`);
        if (typeof onDataChanged === 'function') await onDataChanged();
      } catch (err) {
        showToast(err.message || 'No se pudo actualizar el portal.', 'error');
        btn.disabled = false;
      }
    });
  });

  // Editar URL/notas de un portal específico
  root.querySelectorAll('[data-edit-portal-url]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const propId = btn.dataset.propId;
      const canal = btn.dataset.canal;
      const existing = appState.portals.find((r) => r.ID_Propiedad === propId && r.Canal === canal);
      const newUrl = window.prompt(`URL del anuncio en ${canal} (opcional):`, existing?.URL_Anuncio || '');
      if (newUrl === null) return;

      apiPost('upsert_portal', {
        ID_Propiedad: propId,
        Canal: canal,
        Estatus_Publicacion: existing?.Estatus_Publicacion || 'Publicada',
        URL_Anuncio: newUrl.trim(),
      })
        .then(async () => {
          showToast(`Enlace actualizado para ${canal}.`);
          if (typeof onDataChanged === 'function') await onDataChanged();
        })
        .catch((err) => showToast(err.message || 'Error guardando enlace.', 'error'));
    });
  });

  // Retiro masivo de anuncios para propiedad cerrada
  root.querySelectorAll('[data-retire-all]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const propId = btn.dataset.retireAll;
      btn.disabled = true;
      try {
        const res = await apiPost('bulk_retire_portals', { ID_Propiedad: propId });
        showToast(`${res.retiredCount || 0} publicaciones marcadas como Retiradas.`);
        if (typeof onDataChanged === 'function') await onDataChanged();
      } catch (err) {
        showToast(err.message || 'Error retirando portales.', 'error');
        btn.disabled = false;
      }
    });
  });

  refreshIcons(root);
}

function renderPortalPropertyRow(prop, channels) {
  const propPubs = appState.portals.filter((r) => r.ID_Propiedad === prop.ID_Propiedad);
  const pubByChannel = {};
  propPubs.forEach((r) => {
    pubByChannel[r.Canal] = r;
  });

  const publishedCount = channels.filter((ch) => {
    const rec = pubByChannel[ch];
    if (rec) return rec.Estatus_Publicacion === 'Publicada';
    return (prop._meta?.portalesPublicados || []).includes(ch);
  }).length;

  const pct = Math.round((publishedCount / channels.length) * 100);
  const isAlert = Boolean(prop._meta?.alertaRetiroPortales);

  return `
    <article class="apple-card p-5 space-y-4 ${isAlert ? 'border-amber-300 bg-amber-50/20' : ''}">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-xs font-mono font-bold text-quorum-gold">${escapeHtml(prop.ID_Propiedad)}</span>
            ${getStatusBadgeHTML(prop.Estatus)}
            <span class="text-xs text-apple-muted">${escapeHtml(prop.Colonia || 'Morelia')}</span>
          </div>
          <h3 class="text-base font-bold text-quorum-navy truncate mt-1">${escapeHtml(prop.Titulo)}</h3>
        </div>

        <div class="flex items-center gap-3 shrink-0">
          ${
            isAlert
              ? `<button type="button" class="btn-primary py-2 px-3.5 text-xs bg-amber-600 hover:bg-amber-700" data-retire-all="${escapeHtml(prop.ID_Propiedad)}">
                  <i data-lucide="archive" class="w-3.5 h-3.5"></i>
                  Retirar todos (${publishedCount})
                </button>`
              : `<div class="text-right">
                  <p class="text-xs font-bold text-quorum-navy">${publishedCount} de ${channels.length} canales</p>
                  <div class="w-32 h-2 rounded-full bg-slate-100 overflow-hidden mt-1">
                    <div class="h-full rounded-full bg-emerald-500 transition-all" style="width:${pct}%"></div>
                  </div>
                </div>`
          }
        </div>
      </div>

      <!-- Checklist interactivo por canal -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2">
        ${channels
          .map((ch) => {
            const rec = pubByChannel[ch];
            const status = rec
              ? rec.Estatus_Publicacion
              : (prop._meta?.portalesPublicados || []).includes(ch)
              ? 'Publicada'
              : 'Pendiente';
            const isPub = status === 'Publicada';
            const isRet = status === 'Retirada';
            const hasUrl = Boolean(rec?.URL_Anuncio);

            const chipClass = isPub
              ? isAlert
                ? 'bg-red-50 border-red-300 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : isRet
              ? 'bg-slate-100 border-slate-200 text-slate-500 line-through'
              : 'bg-white border-slate-200 text-slate-600 hover:border-quorum-navy/40';

            return `
              <div class="rounded-xl border p-2.5 flex flex-col justify-between gap-2 transition ${chipClass}">
                <button
                  type="button"
                  data-toggle-portal="1"
                  data-prop-id="${escapeHtml(prop.ID_Propiedad)}"
                  data-canal="${escapeHtml(ch)}"
                  data-current-status="${escapeHtml(status)}"
                  class="text-left w-full flex items-start justify-between gap-1.5"
                >
                  <span class="text-xs font-semibold leading-tight">${escapeHtml(ch)}</span>
                  <i data-lucide="${isPub ? 'check-circle-2' : isRet ? 'x-circle' : 'circle'}" class="w-4 h-4 shrink-0 ${isPub ? (isAlert ? 'text-red-600' : 'text-emerald-600') : 'text-slate-300'}"></i>
                </button>
                <div class="flex items-center justify-between text-[10px]">
                  <span>${escapeHtml(status)}</span>
                  <div class="flex items-center gap-1.5">
                    ${
                      hasUrl
                        ? `<a href="${escapeHtml(rec.URL_Anuncio)}" target="_blank" rel="noopener" title="Abrir anuncio" class="text-apple-blue hover:underline">Abrir</a>`
                        : ''
                    }
                    <button
                      type="button"
                      data-edit-portal-url="1"
                      data-prop-id="${escapeHtml(prop.ID_Propiedad)}"
                      data-canal="${escapeHtml(ch)}"
                      class="text-apple-muted hover:text-quorum-navy"
                      title="Agregar o editar URL del anuncio"
                    >
                      URL
                    </button>
                  </div>
                </div>
              </div>`;
          })
          .join('')}
      </div>
    </article>
  `;
}
