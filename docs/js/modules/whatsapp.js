/**
 * ============================================================================
 * QUORUM INMOBILIARIA — FLUJO WHATSAPP Y CAPTURA RÁPIDA DE LEADS (whatsapp.js)
 * ============================================================================
 */

import { APP_CONFIG, getApiUrl } from '../config.js';
import { appState } from '../state.js';
import { apiPost } from '../api.js';
import {
  escapeHtml,
  buildPropertyWhatsAppUrl,
  showToast,
  refreshIcons,
} from '../ui.js';

/**
 * Abre el modal de Captura Rápida de Lead entrante por WhatsApp.
 * Pensado para registrar en 10 segundos a cualquier prospecto que escriba preguntando
 * por una propiedad, guardándolo con Fuente = "WhatsApp" y primer seguimiento.
 */
export function openQuickWhatsAppLeadModal({ defaultPropertyId = '', onSaved } = {}) {
  const dialog = document.getElementById('dialog-whatsapp-lead');
  const content = document.getElementById('whatsapp-lead-content');
  if (!dialog || !content) return;

  const activeProps = appState.properties.filter((p) => APP_CONFIG.ACTIVE_STATUSES.includes(p.Estatus));

  content.innerHTML = `
    <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <div class="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-sm">
          <i data-lucide="message-circle-plus" class="w-5 h-5"></i>
        </div>
        <div>
          <h1 id="wa-lead-title" class="text-base font-bold text-quorum-navy">Capturar Lead de WhatsApp</h1>
          <p class="text-xs text-apple-muted">Registra al instante un contacto interesado · Fuente: WhatsApp</p>
        </div>
      </div>
      <form method="dialog">
        <button type="submit" aria-label="Cerrar" class="p-2 rounded-xl text-apple-muted hover:bg-slate-100">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </form>
    </div>

    <form id="quorum-wa-lead-form" class="p-6 space-y-4 overflow-y-auto">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label for="wal-nombre" class="apple-label">Nombre del prospecto *</label>
          <input id="wal-nombre" name="Nombre" type="text" required autofocus class="apple-input" placeholder="Ej. Alejandro Morales">
        </div>
        <div>
          <label for="wal-tel" class="apple-label">Teléfono / WhatsApp (10 dígitos) *</label>
          <input id="wal-tel" name="Telefono" type="tel" required class="apple-input" placeholder="443 123 4567">
        </div>
      </div>

      <div>
        <label for="wal-prop" class="apple-label">Propiedad por la que pregunta</label>
        <select id="wal-prop" name="ID_Propiedad_Interes" class="apple-input">
          <option value="">Consulta general / Sin propiedad específica</option>
          ${activeProps
            .map(
              (p) =>
                `<option value="${escapeHtml(p.ID_Propiedad)}" ${defaultPropertyId === p.ID_Propiedad ? 'selected' : ''}>${escapeHtml(p.ID_Propiedad)} — ${escapeHtml(p.Titulo)} (${escapeHtml(p.Colonia || 'Morelia')})</option>`
            )
            .join('')}
        </select>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label for="wal-temp" class="apple-label">Temperatura del lead</label>
          <select id="wal-temp" name="Temperatura" class="apple-input">
            <option value="Caliente" selected>Caliente (Quiere info / visita pronto)</option>
            <option value="Tibio">Tibio (Comparando opciones)</option>
            <option value="Frío">Frío (Solo preguntó precio)</option>
          </select>
        </div>
        <div>
          <label for="wal-pago" class="apple-label">Forma de pago</label>
          <select id="wal-pago" name="Forma_Pago" class="apple-input">
            <option value="Por definir">Por definir</option>
            <option value="Contado">Contado</option>
            <option value="Crédito Bancario">Crédito Bancario</option>
            <option value="Infonavit">Infonavit</option>
            <option value="Fovissste">Fovissste</option>
            <option value="Cofinavit">Cofinavit</option>
          </select>
        </div>
      </div>

      ${
        appState.user?.isAdmin
          ? `
        <div>
          <label for="wal-asesor" class="apple-label">Asignar a asesor</label>
          <select id="wal-asesor" name="ID_Asesor_Asignado" class="apple-input">
            ${appState.advisors
              .filter((a) => a.UserActive !== false)
              .map(
                (a) =>
                  `<option value="${escapeHtml(a.UserId)}" ${a.UserId === appState.user.UserId ? 'selected' : ''}>${escapeHtml(a.UserName)}</option>`
              )
              .join('')}
          </select>
        </div>`
          : ''
      }

      <div>
        <label for="wal-notas" class="apple-label">¿Qué preguntó o requiere?</label>
        <textarea id="wal-notas" name="Notas" rows="2" class="apple-input" placeholder="Ej. Preguntó por WhatsApp si acepta crédito bancario y horarios para visitar el sábado."></textarea>
      </div>

      <div id="wal-after-save" class="hidden p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
        <p class="text-sm font-semibold text-emerald-900 flex items-center gap-2">
          <i data-lucide="check-circle-2" class="w-4 h-4 text-emerald-600"></i>
          ¡Lead guardado en tu CRM de Quorum!
        </p>
        <div class="flex flex-wrap items-center gap-2">
          <a id="wal-open-chat-link" href="#" target="_blank" rel="noopener" class="btn-whatsapp text-xs">
            <i data-lucide="send" class="w-3.5 h-3.5"></i>
            Enviar Ficha por WhatsApp Ahora
          </a>
          <button id="wal-close-done" type="button" class="btn-secondary text-xs">Cerrar</button>
        </div>
      </div>

      <div id="wal-form-actions" class="pt-2 flex items-center justify-end gap-2.5">
        <button type="button" id="wal-cancel" class="btn-secondary text-sm">Cancelar</button>
        <button id="wal-submit" type="submit" class="btn-whatsapp text-sm px-5">
          <i data-lucide="user-plus" class="w-4 h-4"></i>
          Guardar Lead WhatsApp
        </button>
      </div>
    </form>
  `;

  content.querySelector('#wal-cancel')?.addEventListener('click', () => dialog.close());
  content.querySelector('#wal-close-done')?.addEventListener('click', () => dialog.close());

  content.querySelector('#quorum-wa-lead-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const submitBtn = content.querySelector('#wal-submit');

    const payload = {
      Nombre: String(fd.get('Nombre') || '').trim(),
      Telefono: String(fd.get('Telefono') || '').trim(),
      ID_Propiedad_Interes: String(fd.get('ID_Propiedad_Interes') || '').trim(),
      Temperatura: String(fd.get('Temperatura') || 'Caliente'),
      Forma_Pago: String(fd.get('Forma_Pago') || 'Por definir'),
      ID_Asesor_Asignado: fd.get('ID_Asesor_Asignado') || appState.user?.UserId,
      Notas: String(fd.get('Notas') || '').trim(),
    };

    if (!payload.Nombre || !payload.Telefono) {
      showToast('Ingresa el nombre y teléfono del prospecto.', 'error');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span> Guardando...';

    try {
      const res = await apiPost('quick_whatsapp_lead', payload);
      const savedClient = res?.client || payload;
      showToast(`Lead "${savedClient.Nombre}" guardado en CRM.`);

      if (typeof onSaved === 'function') await onSaved();

      // Construir link directo wa.me con ficha de la propiedad seleccionada
      const prop = appState.properties.find((p) => p.ID_Propiedad === payload.ID_Propiedad_Interes);
      const phoneDigits = String(savedClient.Telefono || payload.Telefono).replace(/\D/g, '');
      const fullPhone = phoneDigits.length === 10 ? `52${phoneDigits}` : phoneDigits;

      const chatUrl = prop
        ? buildPropertyWhatsAppUrl(prop, {
            clientName: savedClient.Nombre,
            clientPhone: fullPhone,
            advisorName: appState.user?.UserName,
          })
        : `https://wa.me/${fullPhone}?text=${encodeURIComponent(
            `Hola ${savedClient.Nombre}, te saluda ${appState.user?.UserName || 'tu asesor'} de Quorum Inmobiliaria. Gracias por escribirnos, ¿en qué zona o tipo de inmueble estás interesado en Morelia?`
          )}`;

      const linkEl = content.querySelector('#wal-open-chat-link');
      if (linkEl) linkEl.href = chatUrl;
      content.querySelector('#wal-form-actions')?.classList.add('hidden');
      content.querySelector('#wal-after-save')?.classList.remove('hidden');
      refreshIcons(content);
    } catch (err) {
      showToast(err.message || 'No se pudo guardar el lead.', 'error');
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i data-lucide="user-plus" class="w-4 h-4"></i> Reintentar';
      refreshIcons(submitBtn);
    }
  });

  refreshIcons(content);
  dialog.showModal();
}

/**
 * Muestra guía técnica de integración Webhook (Kommo CRM / WhatsApp API / Make / n8n) solo para ADMIN.
 */
export function openWebhookInfoModal() {
  const dialog = document.getElementById('dialog-whatsapp-lead');
  const content = document.getElementById('whatsapp-lead-content');
  if (!dialog || !content) return;

  const samplePayload = JSON.stringify(
    {
      action: 'webhook_whatsapp_lead',
      payload: {
        webhookSecret: 'TU_WEBHOOK_SECRET_DE_APPS_SCRIPT',
        name: 'Juan Pérez',
        phone: '4431234567',
        propertyId: 'SR-0001',
        source: 'Kommo',
        externalId: 'kommo_lead_98421',
        message: 'Hola, vi esta propiedad y me interesa agendar visita.',
      },
    },
    null,
    2
  );

  content.innerHTML = `
    <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
      <div>
        <h1 id="wa-lead-title" class="text-base font-bold text-quorum-navy">Webhook WhatsApp / Kommo CRM</h1>
        <p class="text-xs text-apple-muted">Endpoint listo en tu Google Apps Script para captura automática</p>
      </div>
      <form method="dialog">
        <button type="submit" aria-label="Cerrar" class="p-2 rounded-xl text-apple-muted hover:bg-slate-100">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </form>
    </div>

    <div class="p-6 space-y-4 overflow-y-auto text-sm">
      <div>
        <p class="apple-label">URL del Endpoint (POST)</p>
        <div class="flex items-center gap-2">
          <input type="text" readonly class="apple-input font-mono text-xs bg-slate-50" value="${escapeHtml(getApiUrl())}">
          <button id="copy-webhook-url" type="button" class="btn-secondary text-xs shrink-0">Copiar</button>
        </div>
      </div>

      <div>
        <p class="apple-label">Cuerpo JSON de ejemplo (Kommo / Make / n8n / WhatsApp API)</p>
        <pre class="p-3.5 rounded-2xl bg-quorum-navy text-slate-100 text-xs overflow-x-auto leading-relaxed">${escapeHtml(samplePayload)}</pre>
      </div>

      <p class="text-xs text-apple-muted leading-relaxed">
        El valor de <code>webhookSecret</code> se encuentra en tu editor de Google Apps Script → <strong>Configuración del proyecto → Propiedades de secuencia de comandos</strong>. El endpoint deduplica automáticamente por teléfono o <code>externalId</code> y asigna al asesor captador de la propiedad.
      </p>
    </div>
  `;

  content.querySelector('#copy-webhook-url')?.addEventListener('click', () => {
    navigator.clipboard?.writeText(getApiUrl());
    showToast('URL del webhook copiada al portapapeles.');
  });

  refreshIcons(content);
  dialog.showModal();
}
