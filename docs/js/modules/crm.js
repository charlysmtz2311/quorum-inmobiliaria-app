/**
 * ============================================================================
 * QUORUM INMOBILIARIA — MÓDULO DE CLIENTES / CRM Y BITÁCORA (modules/crm.js)
 * ============================================================================
 */

import { APP_CONFIG } from '../config.js';
import { appState } from '../state.js';
import { apiPost } from '../api.js';
import {
  escapeHtml,
  formatMXN,
  formatDateES,
  buildPropertyWhatsAppUrl,
  showToast,
  refreshIcons,
} from '../ui.js';
import { openQuickWhatsAppLeadModal, openWebhookInfoModal } from './whatsapp.js';

const CRM_STAGES = [
  'Nuevo',
  'Contactado',
  'Perfilado',
  'Visita Agendada',
  'En Negociación',
  'Apartado',
  'Cerrado Ganado',
  'Descartado',
];

const CRM_SOURCES = [
  'WhatsApp',
  'Facebook',
  'Instagram',
  'Inmuebles24',
  'Vivanuncios',
  'Lona',
  'Referido',
  'Página Web',
  'Kommo',
];

const crmFilters = {
  search: '',
  estatus: '',
  fuente: '',
  asesorId: '',
};

export function renderClientsView(root, { onDataChanged }) {
  const user = appState.user;
  const q = crmFilters.search.trim().toLowerCase();

  const list = appState.clients.filter((c) => {
    if (crmFilters.estatus && c.Estatus_CRM !== crmFilters.estatus) return false;
    if (crmFilters.fuente && c.Fuente !== crmFilters.fuente) return false;
    if (user.isAdmin && crmFilters.asesorId && c.ID_Asesor_Asignado !== crmFilters.asesorId) return false;
    if (q) {
      const hay = `${c.ID_Cliente} ${c.Nombre} ${c.Telefono} ${c.Email} ${c.Zona_Interes} ${c._meta?.propiedadInteresTitulo || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Contadores rápidos de embudo
  const nuevosCount = appState.clients.filter((c) => c.Estatus_CRM === 'Nuevo').length;
  const citasCount = appState.clients.filter((c) => ['Visita Agendada', 'En Negociación', 'Apartado'].includes(c.Estatus_CRM)).length;
  const cerradosCount = appState.clients.filter((c) => c.Estatus_CRM === 'Cerrado Ganado').length;

  root.innerHTML = `
    <div class="space-y-5">
      <!-- Mini KPIs CRM -->
      <section class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div class="apple-card p-4">
          <p class="text-[11px] font-semibold uppercase tracking-wider text-apple-muted">${user.isAdmin ? 'Total Prospectos' : 'Mis Prospectos'}</p>
          <p class="text-2xl font-bold text-quorum-navy mt-1">${appState.clients.length}</p>
        </div>
        <div class="apple-card p-4">
          <p class="text-[11px] font-semibold uppercase tracking-wider text-apple-muted">Nuevos por atender</p>
          <p class="text-2xl font-bold text-apple-blue mt-1">${nuevosCount}</p>
        </div>
        <div class="apple-card p-4">
          <p class="text-[11px] font-semibold uppercase tracking-wider text-apple-muted">En Visita / Negociación</p>
          <p class="text-2xl font-bold text-quorum-gold mt-1">${citasCount}</p>
        </div>
        <div class="apple-card p-4">
          <p class="text-[11px] font-semibold uppercase tracking-wider text-apple-muted">Cerrados Ganados</p>
          <p class="text-2xl font-bold text-emerald-600 mt-1">${cerradosCount}</p>
        </div>
      </section>

      <!-- Barra de Filtros y Acciones -->
      <section class="apple-card p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2.5 flex-1">
          <div class="relative flex-1 min-w-[200px] max-w-xs">
            <i data-lucide="search" class="w-4 h-4 text-apple-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
            <input id="crm-search" type="search" class="apple-input pl-10 py-2 text-sm" placeholder="Buscar cliente, teléfono o zona..." value="${escapeHtml(crmFilters.search)}">
          </div>

          <select id="crm-filter-status" aria-label="Filtrar por estatus CRM" class="apple-input py-2 text-sm w-auto">
            <option value="">Estatus: Todos</option>
            ${CRM_STAGES.map((s) => `<option value="${s}" ${crmFilters.estatus === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>

          <select id="crm-filter-source" aria-label="Filtrar por fuente" class="apple-input py-2 text-sm w-auto">
            <option value="">Fuente: Todas</option>
            ${CRM_SOURCES.map((f) => `<option value="${f}" ${crmFilters.fuente === f ? 'selected' : ''}>${f}</option>`).join('')}
          </select>

          ${
            user.isAdmin
              ? `
            <select id="crm-filter-advisor" aria-label="Filtrar por asesor" class="apple-input py-2 text-sm w-auto">
              <option value="">Asesor: Todos</option>
              ${appState.advisors
                .map((a) => `<option value="${escapeHtml(a.UserId)}" ${crmFilters.asesorId === a.UserId ? 'selected' : ''}>${escapeHtml(a.UserName)}</option>`)
                .join('')}
            </select>`
              : ''
          }
        </div>

        <div class="flex flex-wrap items-center gap-2">
          ${
            user.isAdmin
              ? `<button id="crm-btn-webhook" type="button" class="btn-secondary py-2 px-3 text-xs" title="Webhook Kommo / WhatsApp API">
                  <i data-lucide="webhook" class="w-3.5 h-3.5"></i>
                  Webhook
                </button>`
              : ''
          }
          <button id="crm-btn-wa-quick" type="button" class="btn-whatsapp py-2 px-3.5 text-xs sm:text-sm">
            <i data-lucide="message-circle-plus" class="w-4 h-4"></i>
            Lead WhatsApp
          </button>
          <button id="crm-btn-new" type="button" class="btn-primary py-2 px-4 text-xs sm:text-sm">
            <i data-lucide="user-plus" class="w-4 h-4"></i>
            Nuevo Cliente
          </button>
        </div>
      </section>

      <!-- Listado de Tarjetas CRM -->
      ${
        list.length
          ? `
        <section class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          ${list.map((c) => renderClientCard(c, user)).join('')}
        </section>`
          : `
        <section class="apple-card p-12 text-center">
          <div class="w-14 h-14 rounded-2xl bg-slate-100 text-quorum-navy flex items-center justify-center mx-auto mb-4">
            <i data-lucide="users" class="w-7 h-7"></i>
          </div>
          <h3 class="text-base font-bold text-quorum-navy">Sin prospectos en esta vista</h3>
          <p class="text-sm text-apple-muted mt-1 max-w-md mx-auto">
            Registra al instante los contactos que escriban por WhatsApp o da de alta un nuevo cliente en tu CRM.
          </p>
          <div class="mt-5 flex items-center justify-center gap-2.5">
            <button id="crm-btn-empty-wa" type="button" class="btn-whatsapp text-sm">
              <i data-lucide="message-circle-plus" class="w-4 h-4"></i>
              Capturar Lead WhatsApp
            </button>
            <button id="crm-btn-empty-new" type="button" class="btn-primary text-sm">Nuevo Cliente</button>
          </div>
        </section>`
      }
    </div>
  `;

  const rerender = () => renderClientsView(root, { onDataChanged });

  root.querySelector('#crm-search')?.addEventListener('input', (e) => {
    crmFilters.search = e.target.value;
    rerender();
  });
  root.querySelector('#crm-filter-status')?.addEventListener('change', (e) => {
    crmFilters.estatus = e.target.value;
    rerender();
  });
  root.querySelector('#crm-filter-source')?.addEventListener('change', (e) => {
    crmFilters.fuente = e.target.value;
    rerender();
  });
  root.querySelector('#crm-filter-advisor')?.addEventListener('change', (e) => {
    crmFilters.asesorId = e.target.value;
    rerender();
  });

  root.querySelector('#crm-btn-webhook')?.addEventListener('click', () => openWebhookInfoModal());
  root.querySelector('#crm-btn-wa-quick')?.addEventListener('click', () => openQuickWhatsAppLeadModal({ onSaved: onDataChanged }));
  root.querySelector('#crm-btn-empty-wa')?.addEventListener('click', () => openQuickWhatsAppLeadModal({ onSaved: onDataChanged }));
  root.querySelector('#crm-btn-new')?.addEventListener('click', () => openClientFormModal(null, onDataChanged));
  root.querySelector('#crm-btn-empty-new')?.addEventListener('click', () => openClientFormModal(null, onDataChanged));

  root.querySelectorAll('[data-edit-client]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const client = appState.clients.find((c) => c.ID_Cliente === btn.dataset.editClient);
      if (client) openClientFormModal(client, onDataChanged);
    });
  });

  root.querySelectorAll('[data-followups-client]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const client = appState.clients.find((c) => c.ID_Cliente === btn.dataset.followupsClient);
      if (client) openFollowUpsModal(client, onDataChanged);
    });
  });

  refreshIcons(root);
}

function getCrmStageBadge(stage) {
  const styles = {
    Nuevo: 'bg-sky-50 text-sky-700 border-sky-200',
    Contactado: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Perfilado: 'bg-violet-50 text-violet-700 border-violet-200',
    'Visita Agendada': 'bg-amber-50 text-amber-800 border-amber-200',
    'En Negociación': 'bg-orange-50 text-orange-800 border-orange-200',
    Apartado: 'bg-quorum-goldLight text-quorum-navy border-quorum-gold',
    'Cerrado Ganado': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Descartado: 'bg-slate-100 text-slate-500 border-slate-200',
  };
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${styles[stage] || 'bg-slate-100 text-slate-700 border-slate-200'}">${escapeHtml(stage || 'Nuevo')}</span>`;
}

function renderClientCard(c, user) {
  const phoneDigits = String(c.Telefono || '').replace(/\D/g, '');
  const prop = appState.properties.find((p) => p.ID_Propiedad === c.ID_Propiedad_Interes);
  const waUrl = phoneDigits
    ? prop
      ? buildPropertyWhatsAppUrl(prop, { clientName: c.Nombre, clientPhone: phoneDigits, advisorName: user?.UserName })
      : `https://wa.me/${phoneDigits}?text=${encodeURIComponent(`Hola ${c.Nombre}, te saluda ${user?.UserName || 'tu asesor'} de Quorum Inmobiliaria. ¿Cómo vas con tu búsqueda de inmueble en Morelia?`)}`
    : '';

  const tempDot =
    c.Temperatura === 'Caliente'
      ? 'bg-red-500'
      : c.Temperatura === 'Tibio'
      ? 'bg-amber-400'
      : 'bg-sky-400';

  const followCount = appState.followUps.filter((f) => f.ID_Cliente === c.ID_Cliente).length;

  return `
    <article class="apple-card p-5 flex flex-col justify-between gap-4">
      <div class="space-y-3">
        <!-- Header cliente -->
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full ${tempDot} shrink-0" title="Temperatura: ${escapeHtml(c.Temperatura || 'Tibio')}"></span>
              <h3 class="text-base font-bold text-quorum-navy truncate">${escapeHtml(c.Nombre)}</h3>
            </div>
            <p class="text-[11px] text-apple-muted mt-0.5">
              ${escapeHtml(c.ID_Cliente)} · Asesor: <strong class="text-slate-700">${escapeHtml(c._meta?.asesorNombre || 'Sin asignar')}</strong>
            </p>
          </div>
          ${getCrmStageBadge(c.Estatus_CRM)}
        </div>

        <!-- Datos de búsqueda -->
        <div class="p-3 rounded-2xl bg-slate-50/90 border border-slate-100 space-y-1.5 text-xs">
          <div class="flex items-center justify-between gap-2">
            <span class="text-apple-muted">Busca:</span>
            <span class="font-semibold text-quorum-navy">${escapeHtml(c.Operacion_Busca || 'Venta')} · ${escapeHtml(c.Tipo_Busca || 'Casa')}</span>
          </div>
          ${
            c.Presupuesto_Max_MXN
              ? `<div class="flex items-center justify-between gap-2">
                  <span class="text-apple-muted">Presupuesto:</span>
                  <span class="font-semibold text-quorum-navy">${formatMXN(c.Presupuesto_Max_MXN)}</span>
                </div>`
              : ''
          }
          <div class="flex items-center justify-between gap-2">
            <span class="text-apple-muted">Fuente / Pago:</span>
            <span class="text-slate-700">${escapeHtml(c.Fuente || 'WhatsApp')} · ${escapeHtml(c.Forma_Pago || 'Por definir')}</span>
          </div>
          ${
            prop
              ? `<p class="pt-1.5 border-t border-slate-200/70 text-[11px] text-quorum-navy font-medium truncate">
                  Interés: ${escapeHtml(prop.ID_Propiedad)} — ${escapeHtml(prop.Titulo)}
                </p>`
              : c.Zona_Interes
              ? `<p class="pt-1.5 border-t border-slate-200/70 text-[11px] text-slate-600 truncate">Zona: ${escapeHtml(c.Zona_Interes)}</p>`
              : ''
          }
        </div>

        ${
          c.Proximo_Seguimiento
            ? `<p class="text-[11px] text-apple-muted flex items-center gap-1.5">
                <i data-lucide="calendar-clock" class="w-3.5 h-3.5 text-quorum-gold"></i>
                Próximo seguimiento: <strong class="text-quorum-navy">${escapeHtml(formatDateES(c.Proximo_Seguimiento))}</strong>
              </p>`
            : ''
        }
      </div>

      <!-- Botones de Acción Rápida (Llamar, WhatsApp, Correo, Bitácora, Editar) -->
      <div class="space-y-2 pt-2 border-t border-slate-100">
        <div class="grid grid-cols-3 gap-2">
          ${
            phoneDigits
              ? `<a href="tel:+${phoneDigits}" class="btn-secondary py-2 px-2 text-xs" title="Llamar a ${escapeHtml(c.Nombre)}">
                  <i data-lucide="phone" class="w-3.5 h-3.5 text-apple-blue"></i>
                  Llamar
                </a>
                <a href="${waUrl}" target="_blank" rel="noopener" class="btn-whatsapp py-2 px-2 text-xs" title="Enviar WhatsApp con ficha">
                  <i data-lucide="message-circle" class="w-3.5 h-3.5"></i>
                  WhatsApp
                </a>`
              : `<button type="button" disabled class="btn-secondary py-2 px-2 text-xs opacity-40">Llamar</button>
                 <button type="button" disabled class="btn-secondary py-2 px-2 text-xs opacity-40">WhatsApp</button>`
          }
          ${
            c.Email
              ? `<a href="mailto:${encodeURIComponent(c.Email)}?subject=${encodeURIComponent('Información Quorum Inmobiliaria')}" class="btn-secondary py-2 px-2 text-xs" title="Enviar correo">
                  <i data-lucide="mail" class="w-3.5 h-3.5 text-quorum-navy"></i>
                  Correo
                </a>`
              : `<button type="button" disabled class="btn-secondary py-2 px-2 text-xs opacity-40">Correo</button>`
          }
        </div>

        <div class="flex items-center gap-2">
          <button type="button" class="btn-secondary flex-1 py-1.5 text-xs" data-followups-client="${escapeHtml(c.ID_Cliente)}">
            <i data-lucide="history" class="w-3.5 h-3.5 text-quorum-gold"></i>
            Bitácora (${followCount})
          </button>
          <button type="button" class="btn-secondary py-1.5 px-3 text-xs" data-edit-client="${escapeHtml(c.ID_Cliente)}">
            <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
            Editar
          </button>
        </div>
      </div>
    </article>
  `;
}

// ============================================================================
// MODAL CREAR / EDITAR CLIENTE
// ============================================================================

export function openClientFormModal(existingClient, onSaved) {
  const dialog = document.getElementById('dialog-client-form');
  const content = document.getElementById('client-form-content');
  if (!dialog || !content) return;

  const isEdit = Boolean(existingClient);
  const c = existingClient || {
    Nombre: '',
    Telefono: '',
    Email: '',
    Estatus_CRM: 'Nuevo',
    Temperatura: 'Tibio',
    ID_Asesor_Asignado: appState.user?.UserId || '',
    Fuente: 'WhatsApp',
    Operacion_Busca: 'Venta',
    Tipo_Busca: 'Casa',
    Presupuesto_Max_MXN: '',
    Forma_Pago: 'Por definir',
    Zona_Interes: '',
    ID_Propiedad_Interes: '',
    Requisitos: '',
    Proximo_Seguimiento: '',
    Notas: '',
  };

  content.innerHTML = `
    <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
      <h1 id="client-form-title" class="text-base font-bold text-quorum-navy">
        ${isEdit ? `Editar Cliente · ${escapeHtml(c.ID_Cliente)}` : 'Registrar Nuevo Cliente'}
      </h1>
      <form method="dialog">
        <button type="submit" aria-label="Cerrar" class="p-2 rounded-xl text-apple-muted hover:bg-slate-100">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </form>
    </div>

    <form id="quorum-client-form" class="p-6 space-y-4 overflow-y-auto">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label for="cf-nombre" class="apple-label">Nombre completo *</label>
          <input id="cf-nombre" name="Nombre" type="text" required class="apple-input" value="${escapeHtml(c.Nombre)}">
        </div>
        <div>
          <label for="cf-tel" class="apple-label">Teléfono / WhatsApp *</label>
          <input id="cf-tel" name="Telefono" type="tel" required class="apple-input" placeholder="443 123 4567" value="${escapeHtml(c.Telefono)}">
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label for="cf-email" class="apple-label">Correo electrónico</label>
          <input id="cf-email" name="Email" type="email" class="apple-input" value="${escapeHtml(c.Email || '')}">
        </div>
        <div>
          <label for="cf-estatus" class="apple-label">Estatus CRM</label>
          <select id="cf-estatus" name="Estatus_CRM" class="apple-input">
            ${CRM_STAGES.map((s) => `<option value="${s}" ${c.Estatus_CRM === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
        <div>
          <label for="cf-temp" class="apple-label">Temperatura</label>
          <select id="cf-temp" name="Temperatura" class="apple-input">
            ${['Caliente', 'Tibio', 'Frío'].map((t) => `<option value="${t}" ${c.Temperatura === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label for="cf-fuente" class="apple-label">Fuente de origen</label>
          <select id="cf-fuente" name="Fuente" class="apple-input">
            ${CRM_SOURCES.map((f) => `<option value="${f}" ${c.Fuente === f ? 'selected' : ''}>${f}</option>`).join('')}
          </select>
        </div>
        <div>
          <label for="cf-op" class="apple-label">Operación que busca</label>
          <select id="cf-op" name="Operacion_Busca" class="apple-input">
            ${APP_CONFIG.OPERATIONS.map((o) => `<option value="${o}" ${c.Operacion_Busca === o ? 'selected' : ''}>${o}</option>`).join('')}
          </select>
        </div>
        <div>
          <label for="cf-tipo" class="apple-label">Tipo de inmueble</label>
          <select id="cf-tipo" name="Tipo_Busca" class="apple-input">
            ${APP_CONFIG.PROPERTY_TYPES.map((t) => `<option value="${t}" ${c.Tipo_Busca === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label for="cf-presupuesto" class="apple-label">Presupuesto Máx (MXN)</label>
          <input id="cf-presupuesto" name="Presupuesto_Max_MXN" type="number" min="0" step="any" class="apple-input" value="${escapeHtml(c.Presupuesto_Max_MXN || '')}">
        </div>
        <div>
          <label for="cf-pago" class="apple-label">Forma de pago</label>
          <select id="cf-pago" name="Forma_Pago" class="apple-input">
            ${['Por definir', 'Contado', 'Crédito Bancario', 'Infonavit', 'Fovissste', 'Cofinavit'].map((p) => `<option value="${p}" ${c.Forma_Pago === p ? 'selected' : ''}>${p}</option>`).join('')}
          </select>
        </div>
        <div>
          <label for="cf-seg" class="apple-label">Próximo seguimiento</label>
          <input id="cf-seg" name="Proximo_Seguimiento" type="date" class="apple-input" value="${escapeHtml(String(c.Proximo_Seguimiento || '').slice(0, 10))}">
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label for="cf-prop" class="apple-label">Propiedad de interés</label>
          <select id="cf-prop" name="ID_Propiedad_Interes" class="apple-input">
            <option value="">Ninguna seleccionada</option>
            ${appState.properties
              .map(
                (p) =>
                  `<option value="${escapeHtml(p.ID_Propiedad)}" ${c.ID_Propiedad_Interes === p.ID_Propiedad ? 'selected' : ''}>${escapeHtml(p.ID_Propiedad)} — ${escapeHtml(p.Titulo)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div>
          <label for="cf-zona" class="apple-label">Zona / Colonias de interés</label>
          <input id="cf-zona" name="Zona_Interes" type="text" class="apple-input" placeholder="Altozano, Tres Marías, Camelinas..." value="${escapeHtml(c.Zona_Interes || '')}">
        </div>
      </div>

      ${
        appState.user?.isAdmin
          ? `
        <div>
          <label for="cf-asesor" class="apple-label">Asesor asignado</label>
          <select id="cf-asesor" name="ID_Asesor_Asignado" class="apple-input">
            ${appState.advisors
              .map(
                (a) =>
                  `<option value="${escapeHtml(a.UserId)}" ${c.ID_Asesor_Asignado === a.UserId ? 'selected' : ''}>${escapeHtml(a.UserName)} (${escapeHtml(a.UserRole)})</option>`
              )
              .join('')}
          </select>
        </div>`
          : ''
      }

      <div>
        <label for="cf-notas" class="apple-label">Notas y requisitos</label>
        <textarea id="cf-notas" name="Notas" rows="3" class="apple-input" placeholder="Detalles de búsqueda, horarios de visita, observaciones...">${escapeHtml(c.Notas || '')}</textarea>
      </div>

      <div class="pt-2 flex items-center justify-end gap-2.5">
        <button id="cf-cancel" type="button" class="btn-secondary text-sm">Cancelar</button>
        <button id="cf-submit" type="submit" class="btn-primary text-sm">
          <i data-lucide="check" class="w-4 h-4"></i>
          ${isEdit ? 'Guardar Cambios' : 'Guardar Cliente'}
        </button>
      </div>
    </form>
  `;

  content.querySelector('#cf-cancel')?.addEventListener('click', () => dialog.close());

  content.querySelector('#quorum-client-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const btn = content.querySelector('#cf-submit');
    const payload = {
      ID_Cliente: isEdit ? c.ID_Cliente : undefined,
      Nombre: String(fd.get('Nombre') || '').trim(),
      Telefono: String(fd.get('Telefono') || '').trim(),
      Email: String(fd.get('Email') || '').trim(),
      Estatus_CRM: fd.get('Estatus_CRM'),
      Temperatura: fd.get('Temperatura'),
      Fuente: fd.get('Fuente'),
      Operacion_Busca: fd.get('Operacion_Busca'),
      Tipo_Busca: fd.get('Tipo_Busca'),
      Presupuesto_Max_MXN: Number(fd.get('Presupuesto_Max_MXN') || 0),
      Forma_Pago: fd.get('Forma_Pago'),
      Proximo_Seguimiento: fd.get('Proximo_Seguimiento') || '',
      ID_Propiedad_Interes: fd.get('ID_Propiedad_Interes') || '',
      Zona_Interes: String(fd.get('Zona_Interes') || '').trim(),
      ID_Asesor_Asignado: fd.get('ID_Asesor_Asignado') || c.ID_Asesor_Asignado || appState.user?.UserId,
      Notas: String(fd.get('Notas') || '').trim(),
    };

    if (!payload.Nombre) {
      showToast('El nombre del cliente es obligatorio.', 'error');
      return;
    }

    btn.disabled = true;
    btn.innerHTML = '<span class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span> Guardando...';

    try {
      await apiPost('save_client', payload);
      showToast(isEdit ? 'Cliente actualizado.' : 'Cliente registrado en el CRM.');
      dialog.close();
      if (typeof onSaved === 'function') await onSaved();
    } catch (err) {
      showToast(err.message || 'Error guardando el cliente.', 'error');
      btn.disabled = false;
      btn.textContent = 'Reintentar';
    }
  });

  refreshIcons(content);
  dialog.showModal();
}

// ============================================================================
// MODAL BITÁCORA DE SEGUIMIENTOS Y CITAS
// ============================================================================

function openFollowUpsModal(client, onSaved) {
  const dialog = document.getElementById('dialog-followups');
  const content = document.getElementById('followups-content');
  if (!dialog || !content) return;

  const items = appState.followUps.filter((f) => f.ID_Cliente === client.ID_Cliente);

  content.innerHTML = `
    <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
      <div>
        <h1 id="followups-title" class="text-base font-bold text-quorum-navy">Bitácora · ${escapeHtml(client.Nombre)}</h1>
        <p class="text-xs text-apple-muted">${items.length} actividades registradas</p>
      </div>
      <form method="dialog">
        <button type="submit" aria-label="Cerrar" class="p-2 rounded-xl text-apple-muted hover:bg-slate-100">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </form>
    </div>

    <div class="p-6 overflow-y-auto space-y-5">
      <!-- Nuevo apunte rápido -->
      <form id="quorum-followup-form" class="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-3">
        <p class="text-xs font-bold uppercase tracking-wider text-quorum-navy">Registrar Nueva Actividad</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label for="fu-tipo" class="apple-label">Actividad</label>
            <select id="fu-tipo" name="Tipo_Actividad" class="apple-input py-2 text-sm">
              <option value="WhatsApp">WhatsApp</option>
              <option value="Llamada">Llamada</option>
              <option value="Visita Presencial">Visita Presencial</option>
              <option value="Correo">Correo</option>
              <option value="Oferta / Negociación">Oferta / Negociación</option>
              <option value="Firma Notaría">Firma Notaría</option>
            </select>
          </div>
          <div>
            <label for="fu-next-date" class="apple-label">Fecha próximo seguimiento</label>
            <input id="fu-next-date" name="Fecha_Proxima_Accion" type="date" class="apple-input py-2 text-sm">
          </div>
        </div>
        <div>
          <label for="fu-res" class="apple-label">Resumen / Resultado *</label>
          <input id="fu-res" name="Resultado" type="text" required class="apple-input py-2 text-sm" placeholder="Ej. Se envió ficha técnica, le gustó la ubicación y visitamos el viernes.">
        </div>
        <div class="flex justify-end">
          <button id="fu-submit" type="submit" class="btn-primary py-2 px-4 text-xs">
            <i data-lucide="plus" class="w-3.5 h-3.5"></i>
            Agregar a Bitácora
          </button>
        </div>
      </form>

      <!-- Timeline -->
      <div class="space-y-3">
        ${
          items.length
            ? items
                .map(
                  (f) => `
              <div class="p-3.5 rounded-2xl border border-slate-100 bg-white flex items-start justify-between gap-3">
                <div class="space-y-1">
                  <div class="flex items-center gap-2">
                    <span class="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-quorum-navy/10 text-quorum-navy">${escapeHtml(f.Tipo_Actividad)}</span>
                    <span class="text-[11px] text-apple-muted">${escapeHtml(f.Fecha_Hora || '')}</span>
                  </div>
                  <p class="text-sm text-slate-700">${escapeHtml(f.Resultado || '—')}</p>
                  ${
                    f.Fecha_Proxima_Accion
                      ? `<p class="text-[11px] text-quorum-gold font-medium">Próxima cita: ${escapeHtml(formatDateES(f.Fecha_Proxima_Accion))}</p>`
                      : ''
                  }
                </div>
              </div>`
                )
                .join('')
            : '<p class="text-xs text-center text-apple-muted py-4">Aún no hay seguimientos registrados para este cliente.</p>'
        }
      </div>
    </div>
  `;

  content.querySelector('#quorum-followup-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const btn = content.querySelector('#fu-submit');
    btn.disabled = true;
    try {
      await apiPost('save_followup', {
        ID_Cliente: client.ID_Cliente,
        ID_Propiedad: client.ID_Propiedad_Interes || '',
        Tipo_Actividad: fd.get('Tipo_Actividad'),
        Resultado: String(fd.get('Resultado') || '').trim(),
        Fecha_Proxima_Accion: fd.get('Fecha_Proxima_Accion') || '',
        Completado: false,
      });
      showToast('Seguimiento guardado en bitácora.');
      if (typeof onSaved === 'function') await onSaved();
      openFollowUpsModal(
        appState.clients.find((x) => x.ID_Cliente === client.ID_Cliente) || client,
        onSaved
      );
    } catch (err) {
      showToast(err.message || 'No se pudo guardar el seguimiento.', 'error');
      btn.disabled = false;
    }
  });

  refreshIcons(content);
  if (!dialog.open) dialog.showModal();
}
