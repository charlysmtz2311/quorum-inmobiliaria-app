/**
 * ============================================================================
 * QUORUM INMOBILIARIA — CIERRE DE OPERACIÓN, COMISIONES Y VÍNCULO CRM
 * (modules/closing.js)
 * ============================================================================
 */

import { appState } from '../state.js';
import { apiPost } from '../api.js';
import { escapeHtml, formatMXN, showToast, refreshIcons } from '../ui.js';

/**
 * Abre el modal guiado para marcar una propiedad como Vendida o Rentada:
 * - Vincula directamente a un cliente comprador/arrendatario del CRM
 * - Calcula automáticamente Comisión Total, Comisión Inmobiliaria y Comisión Asesor
 * - Crea automáticamente contrato en Control_Rentas si es Renta
 * - Alerta y ofrece retirar en un clic los portales activos de la propiedad
 */
export function openClosingModal(prop, { onClosed } = {}) {
  const dialog = document.getElementById('dialog-closing');
  const content = document.getElementById('closing-content');
  if (!dialog || !content) return;

  const user = appState.user;
  const isRentDefault = prop.Operacion === 'Renta';
  const today = new Date().toISOString().slice(0, 10);
  const nextYearDate = (() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  })();

  const defaultPct = Number(prop.Comision_Pactada_Pct || 0.05);
  const displayPct = defaultPct <= 1 ? (defaultPct * 100).toFixed(1) : defaultPct;
  const userBaseSplit = Math.round(Number(user?.Porcentaje_Comision_Base || 0.5) * 100);
  const inmobBaseSplit = Math.max(0, 100 - userBaseSplit);

  content.innerHTML = `
    <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 shrink-0">
      <div class="min-w-0">
        <span class="text-xs font-mono font-bold text-quorum-gold">${escapeHtml(prop.ID_Propiedad)} · Cierre de Operación</span>
        <h1 id="closing-dialog-title" class="text-lg font-bold text-quorum-navy truncate">${escapeHtml(prop.Titulo)}</h1>
      </div>
      <form method="dialog">
        <button type="submit" aria-label="Cerrar" class="p-2 rounded-xl text-apple-muted hover:bg-slate-100">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </form>
    </div>

    <form id="quorum-closing-form" class="p-6 overflow-y-auto space-y-5">
      <!-- 1. Tipo de Cierre y Cliente CRM -->
      <div class="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/70 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p class="text-xs font-bold uppercase tracking-wider text-quorum-navy">1. Operación y Cliente del CRM</p>
            <p class="text-[11px] text-apple-muted">Vincula históricamente al comprador o inquilino desde tu base CRM.</p>
          </div>
          <div class="segmented-control" role="group" aria-label="Tipo de cierre">
            <button type="button" class="segmented-btn ${!isRentDefault ? 'active' : ''}" data-close-type="Venta">Vendida</button>
            <button type="button" class="segmented-btn ${isRentDefault ? 'active' : ''}" data-close-type="Renta">Rentada</button>
          </div>
          <input id="cl-tipo-op" name="Tipo_Operacion" type="hidden" value="${isRentDefault ? 'Renta' : 'Venta'}">
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label for="cl-cliente" class="apple-label">Cliente Comprador / Arrendatario *</label>
            <select id="cl-cliente" name="ID_Cliente" required class="apple-input">
              <option value="">Selecciona un cliente del CRM...</option>
              ${appState.clients
                .map(
                  (c) =>
                    `<option value="${escapeHtml(c.ID_Cliente)}" ${c.ID_Propiedad_Interes === prop.ID_Propiedad ? 'selected' : ''}>${escapeHtml(c.Nombre)} (${escapeHtml(c.ID_Cliente)} · ${escapeHtml(c.Estatus_CRM)})</option>`
                )
                .join('')}
            </select>
          </div>
          <div>
            <label for="cl-fecha" class="apple-label">Fecha de Cierre *</label>
            <input id="cl-fecha" name="Fecha_Cierre" type="date" required class="apple-input" value="${today}">
          </div>
        </div>

        ${
          user.isAdmin
            ? `
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label for="cl-asesor-cierre" class="apple-label">Asesor que cierra</label>
              <select id="cl-asesor-cierre" name="ID_Asesor_Cierre" class="apple-input">
                ${appState.advisors
                  .map(
                    (a) =>
                      `<option value="${escapeHtml(a.UserId)}" ${a.UserId === user.UserId ? 'selected' : ''}>${escapeHtml(a.UserName)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div>
              <label for="cl-asesor-captador" class="apple-label">Asesor captador</label>
              <select id="cl-asesor-captador" name="ID_Asesor_Captador" class="apple-input">
                ${appState.advisors
                  .map(
                    (a) =>
                      `<option value="${escapeHtml(a.UserId)}" ${a.UserId === (prop.ID_Asesor_Captador || user.UserId) ? 'selected' : ''}>${escapeHtml(a.UserName)}</option>`
                  )
                  .join('')}
              </select>
            </div>
          </div>`
            : ''
        }
      </div>

      <!-- 2. Precio Final y Cálculo Automático de Comisiones -->
      <div class="p-4 rounded-2xl border border-slate-200/80 space-y-4">
        <p class="text-xs font-bold uppercase tracking-wider text-quorum-navy">2. Precio Final y Cálculo de Comisiones</p>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label for="cl-precio" class="apple-label">Precio final de cierre (MXN) *</label>
            <input id="cl-precio" name="Precio_Cierre_MXN" type="number" min="1" step="any" required class="apple-input font-semibold" value="${escapeHtml(prop.Precio_MXN || '')}">
          </div>
          <div>
            <label for="cl-tipo-com" class="apple-label">Esquema de comisión</label>
            <select id="cl-tipo-com" name="Tipo_Comision" class="apple-input">
              <option value="Porcentaje" ${!isRentDefault ? 'selected' : ''}>Porcentaje (%)</option>
              <option value="Mes de Renta" ${isRentDefault ? 'selected' : ''}>Mes de Renta</option>
              <option value="Monto Fijo">Monto Fijo (MXN)</option>
            </select>
          </div>
          <div>
            <label id="cl-valor-label" for="cl-valor-com" class="apple-label">${isRentDefault ? 'Meses de renta' : 'Porcentaje (%)'}</label>
            <input id="cl-valor-com" name="Valor_Comision_Pactado" type="number" min="0" step="0.1" required class="apple-input" value="${isRentDefault ? '1' : displayPct}">
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5 ${!user.isAdmin ? 'hidden' : ''}">
          <div>
            <label for="cl-pct-inmob" class="apple-label">% Quorum Inmobiliaria</label>
            <input id="cl-pct-inmob" name="Pct_Inmobiliaria" type="number" min="0" max="100" step="1" class="apple-input" value="${inmobBaseSplit}">
          </div>
          <div>
            <label for="cl-pct-asesor" class="apple-label">% Asesor Cierre</label>
            <input id="cl-pct-asesor" name="Pct_Asesor_Cierre" type="number" min="0" max="100" step="1" class="apple-input" value="${userBaseSplit}">
          </div>
          <div>
            <label for="cl-pct-captador" class="apple-label">% Asesor Captador (si aplica)</label>
            <input id="cl-pct-captador" name="Pct_Asesor_Captador" type="number" min="0" max="100" step="1" class="apple-input" value="0">
          </div>
        </div>

        <!-- Resumen financiero en vivo -->
        <div class="grid grid-cols-1 sm:grid-cols-${user.isAdmin ? '3' : '2'} gap-3 pt-1">
          <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <p class="text-[11px] font-semibold uppercase tracking-wider text-apple-muted">Comisión Total</p>
            <p id="cl-preview-total" class="text-lg font-bold text-quorum-navy mt-0.5">$0</p>
          </div>
          ${
            user.isAdmin
              ? `
            <div class="p-3.5 rounded-2xl bg-quorum-navy text-white">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-quorum-gold">Comisión Quorum</p>
              <p id="cl-preview-inmob" class="text-lg font-bold text-white mt-0.5">$0</p>
            </div>`
              : ''
          }
          <div class="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200/80">
            <p class="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">${user.isAdmin ? 'Comisión Asesor(es)' : 'Mi Comisión Estimada'}</p>
            <p id="cl-preview-asesor" class="text-lg font-bold text-emerald-700 mt-0.5">$0</p>
          </div>
        </div>
      </div>

      <!-- 3. Datos de Contrato (solo cuando es Renta) -->
      <div id="cl-rent-section" class="${isRentDefault ? '' : 'hidden'} p-4 rounded-2xl bg-sky-50/60 border border-sky-200/70 space-y-3.5">
        <p class="text-xs font-bold uppercase tracking-wider text-sky-900">3. Control de Contrato de Arrendamiento</p>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label for="cl-rent-start" class="apple-label">Inicio de contrato</label>
            <input id="cl-rent-start" name="Renta_Fecha_Inicio" type="date" class="apple-input py-2 text-sm" value="${today}">
          </div>
          <div>
            <label for="cl-rent-end" class="apple-label">Vencimiento</label>
            <input id="cl-rent-end" name="Renta_Fecha_Fin" type="date" class="apple-input py-2 text-sm" value="${nextYearDate}">
          </div>
          <div>
            <label for="cl-rent-poliza" class="apple-label">Póliza Jurídica</label>
            <select id="cl-rent-poliza" name="Poliza_Juridica" class="apple-input py-2 text-sm">
              <option value="Sí">Sí</option>
              <option value="Aval">Aval</option>
              <option value="No">No</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Notas / Notaría -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label for="cl-notaria" class="apple-label">Notaría / Referencia (opcional)</label>
          <input id="cl-notaria" name="Notaria_Referencia" type="text" class="apple-input" placeholder="Ej. Notaría #42 Morelia">
        </div>
        <div>
          <label for="cl-cobro" class="apple-label">Estatus de cobro de comisión</label>
          <select id="cl-cobro" name="Estatus_Cobro" class="apple-input">
            <option value="Pendiente">Pendiente</option>
            <option value="Parcial">Parcial</option>
            <option value="Cobrada">Cobrada</option>
            <option value="Liquidada a Asesor">Liquidada a Asesor</option>
          </select>
        </div>
      </div>

      <!-- Aviso post-cierre para retirar anuncios -->
      <div id="cl-retire-banner" class="hidden p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3">
        <p class="text-sm font-bold text-amber-900 flex items-center gap-2">
          <i data-lucide="check-circle-2" class="w-5 h-5 text-emerald-600"></i>
          ¡Operación registrada con éxito!
        </p>
        <p id="cl-retire-text" class="text-xs text-amber-800"></p>
        <div class="flex flex-wrap items-center gap-2">
          <button id="cl-btn-retire-all" type="button" class="btn-primary text-xs">
            <i data-lucide="archive" class="w-3.5 h-3.5"></i>
            Marcar todos los portales como Retirados
          </button>
          <button id="cl-btn-finish" type="button" class="btn-secondary text-xs">Cerrar</button>
        </div>
      </div>

      <div id="cl-footer-actions" class="pt-2 flex items-center justify-end gap-2.5">
        <button id="cl-cancel" type="button" class="btn-secondary text-sm">Cancelar</button>
        <button id="cl-submit" type="submit" class="btn-primary text-sm px-5">
          <i data-lucide="award" class="w-4 h-4 text-quorum-gold"></i>
          Confirmar Cierre
        </button>
      </div>
    </form>
  `;

  const recalc = () => {
    const precio = Number(content.querySelector('#cl-precio')?.value || 0);
    const tipoCom = content.querySelector('#cl-tipo-com')?.value || 'Porcentaje';
    const val = Number(content.querySelector('#cl-valor-com')?.value || 0);
    const pctInmob = Number(content.querySelector('#cl-pct-inmob')?.value ?? inmobBaseSplit) / 100;
    const pctAsesor = Number(content.querySelector('#cl-pct-asesor')?.value ?? userBaseSplit) / 100;
    const pctCapt = Number(content.querySelector('#cl-pct-captador')?.value ?? 0) / 100;

    let total = 0;
    if (tipoCom === 'Porcentaje') {
      total = precio * (val > 1 ? val / 100 : val);
    } else if (tipoCom === 'Mes de Renta') {
      total = precio * val;
    } else {
      total = val;
    }

    const labelEl = content.querySelector('#cl-valor-label');
    if (labelEl) {
      labelEl.textContent =
        tipoCom === 'Porcentaje' ? 'Porcentaje (%)' : tipoCom === 'Mes de Renta' ? 'Meses de renta' : 'Monto fijo (MXN)';
    }

    const totalEl = content.querySelector('#cl-preview-total');
    const inmobEl = content.querySelector('#cl-preview-inmob');
    const asesorEl = content.querySelector('#cl-preview-asesor');

    if (totalEl) totalEl.textContent = formatMXN(total);
    if (inmobEl) inmobEl.textContent = formatMXN(total * pctInmob);
    if (asesorEl) asesorEl.textContent = formatMXN(total * (pctAsesor + pctCapt));
  };

  // Toggle Venta / Renta
  content.querySelectorAll('[data-close-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.closeType;
      content.querySelector('#cl-tipo-op').value = val;
      content.querySelectorAll('[data-close-type]').forEach((b) => b.classList.toggle('active', b === btn));
      const isRent = val === 'Renta';
      content.querySelector('#cl-rent-section')?.classList.toggle('hidden', !isRent);
      const tipoComEl = content.querySelector('#cl-tipo-com');
      const valComEl = content.querySelector('#cl-valor-com');
      if (isRent) {
        tipoComEl.value = 'Mes de Renta';
        valComEl.value = '1';
      } else {
        tipoComEl.value = 'Porcentaje';
        valComEl.value = displayPct;
      }
      recalc();
    });
  });

  ['#cl-precio', '#cl-tipo-com', '#cl-valor-com', '#cl-pct-inmob', '#cl-pct-asesor', '#cl-pct-captador'].forEach((sel) => {
    content.querySelector(sel)?.addEventListener('input', recalc);
    content.querySelector(sel)?.addEventListener('change', recalc);
  });

  content.querySelector('#cl-cancel')?.addEventListener('click', () => dialog.close());
  content.querySelector('#cl-btn-finish')?.addEventListener('click', () => dialog.close());

  content.querySelector('#quorum-closing-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const btn = content.querySelector('#cl-submit');

    const clientId = String(fd.get('ID_Cliente') || '').trim();
    if (!clientId) {
      showToast('Selecciona al cliente comprador o arrendatario del CRM.', 'error');
      return;
    }

    const payload = {
      ID_Propiedad: prop.ID_Propiedad,
      ID_Cliente: clientId,
      Tipo_Operacion: fd.get('Tipo_Operacion'),
      Fecha_Cierre: fd.get('Fecha_Cierre'),
      Precio_Cierre_MXN: Number(fd.get('Precio_Cierre_MXN') || 0),
      Tipo_Comision: fd.get('Tipo_Comision'),
      Valor_Comision_Pactado: Number(fd.get('Valor_Comision_Pactado') || 0),
      Pct_Inmobiliaria: Number(fd.get('Pct_Inmobiliaria') ?? inmobBaseSplit),
      Pct_Asesor_Cierre: Number(fd.get('Pct_Asesor_Cierre') ?? userBaseSplit),
      Pct_Asesor_Captador: Number(fd.get('Pct_Asesor_Captador') ?? 0),
      ID_Asesor_Cierre: fd.get('ID_Asesor_Cierre') || user.UserId,
      ID_Asesor_Captador: fd.get('ID_Asesor_Captador') || prop.ID_Asesor_Captador || user.UserId,
      Estatus_Cobro: fd.get('Estatus_Cobro') || 'Pendiente',
      Notaria_Referencia: String(fd.get('Notaria_Referencia') || '').trim(),
      Renta_Fecha_Inicio: fd.get('Renta_Fecha_Inicio') || '',
      Renta_Fecha_Fin: fd.get('Renta_Fecha_Fin') || '',
      Poliza_Juridica: fd.get('Poliza_Juridica') || 'Sí',
    };

    btn.disabled = true;
    btn.innerHTML = '<span class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span> Registrando cierre...';

    try {
      const res = await apiPost('close_operation', payload);
      showToast(`¡${prop.ID_Propiedad} marcada como ${res.nuevoEstatusPropiedad || payload.Tipo_Operacion}!`);
      if (typeof onClosed === 'function') await onClosed();

      const activePortals = res?.portalesPorRetirar || [];
      if (activePortals.length > 0) {
        content.querySelector('#cl-footer-actions')?.classList.add('hidden');
        const banner = content.querySelector('#cl-retire-banner');
        const text = content.querySelector('#cl-retire-text');
        if (text) {
          text.textContent = `Esta propiedad sigue marcada como publicada en ${activePortals.length} canal(es): ${activePortals.join(', ')}. ¿Deseas marcarlos como Retirados ahora mismo?`;
        }
        banner?.classList.remove('hidden');

        content.querySelector('#cl-btn-retire-all')?.addEventListener('click', async () => {
          try {
            await apiPost('bulk_retire_portals', { ID_Propiedad: prop.ID_Propiedad });
            showToast('Anuncios marcados como Retirados.');
            if (typeof onClosed === 'function') await onClosed();
            dialog.close();
          } catch (err2) {
            showToast(err2.message || 'No se pudieron retirar los portales.', 'error');
          }
        });
        refreshIcons(content);
      } else {
        dialog.close();
      }
    } catch (err) {
      showToast(err.message || 'No se pudo registrar el cierre.', 'error');
      btn.disabled = false;
      btn.innerHTML = '<i data-lucide="award" class="w-4 h-4 text-quorum-gold"></i> Reintentar Cierre';
      refreshIcons(btn);
    }
  });

  recalc();
  refreshIcons(content);
  dialog.showModal();
}
