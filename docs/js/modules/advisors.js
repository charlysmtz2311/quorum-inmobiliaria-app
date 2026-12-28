/**
 * ============================================================================
 * QUORUM INMOBILIARIA — GESTIÓN DE ASESORES Y LISTA BLANCA GOOGLE (advisors.js)
 * ============================================================================
 * Exclusivo para usuarios con rol ADMIN.
 * Controla exactamente qué correos de Google tienen permiso para ingresar.
 */

import { appState } from '../state.js';
import { apiPost } from '../api.js';
import { escapeHtml, getInitials, showToast, refreshIcons } from '../ui.js';

export function renderAdvisorsView(root, { onDataChanged }) {
  if (!appState.user?.isAdmin) {
    root.innerHTML = '<div class="apple-card p-8 text-center text-sm text-apple-muted">Sección exclusiva para administradores.</div>';
    return;
  }

  const advisors = appState.advisors || [];
  const activeCount = advisors.filter((a) => a.UserActive !== false).length;

  root.innerHTML = `
    <div class="space-y-5">
      <!-- Cabecera informativa de seguridad -->
      <section class="apple-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div class="flex items-start gap-3">
          <div class="w-11 h-11 rounded-2xl bg-quorum-navy text-quorum-gold flex items-center justify-center shrink-0">
            <i data-lucide="shield-check" class="w-6 h-6"></i>
          </div>
          <div>
            <h2 class="text-base font-bold text-quorum-navy">Lista Blanca de Correos Autorizados</h2>
            <p class="text-xs text-apple-muted mt-0.5 max-w-xl">
              Solo las cuentas de Google listadas aquí con estado <strong>Activo</strong> pueden iniciar sesión. Actualmente hay <strong>${activeCount}</strong> de <strong>${advisors.length}</strong> cuentas activas.
            </p>
          </div>
        </div>
        <button id="adv-btn-new" type="button" class="btn-primary text-sm shrink-0">
          <i data-lucide="user-plus" class="w-4 h-4"></i>
          Autorizar Correo
        </button>
      </section>

      <!-- Tabla de Asesores -->
      <section class="apple-card overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50/90 text-xs uppercase tracking-wider text-apple-muted border-b border-slate-100">
              <tr>
                <th class="px-5 py-3.5 font-semibold">Asesor</th>
                <th class="px-5 py-3.5 font-semibold">Correo Google Autorizado</th>
                <th class="px-5 py-3.5 font-semibold">Rol</th>
                <th class="px-5 py-3.5 font-semibold">WhatsApp</th>
                <th class="px-5 py-3.5 font-semibold text-right">% Com. Base</th>
                <th class="px-5 py-3.5 font-semibold">Acceso</th>
                <th class="px-5 py-3.5 font-semibold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${advisors
                .map((a) => {
                  const isActive = a.UserActive !== false;
                  const pct = Number(a.Porcentaje_Comision_Base || 0.5);
                  const pctDisplay = pct <= 1 ? `${Math.round(pct * 100)}%` : `${Math.round(pct)}%`;
                  const isSelf = a.UserId === appState.user.UserId;

                  return `
                    <tr class="hover:bg-slate-50/60 transition">
                      <td class="px-5 py-3.5">
                        <div class="flex items-center gap-3">
                          <div class="w-9 h-9 rounded-full bg-quorum-navy text-white text-xs font-bold flex items-center justify-center shrink-0 overflow-hidden">
                            ${a.Foto_Perfil_URL ? `<img src="${escapeHtml(a.Foto_Perfil_URL)}" alt="${escapeHtml(a.UserName)}" class="w-full h-full object-cover">` : escapeHtml(getInitials(a.UserName))}
                          </div>
                          <div>
                            <p class="font-semibold text-quorum-navy">${escapeHtml(a.UserName)} ${isSelf ? '<span class="text-[10px] text-quorum-gold font-bold">(Tú)</span>' : ''}</p>
                            <p class="text-[11px] font-mono text-apple-muted">${escapeHtml(a.UserId)}</p>
                          </div>
                        </div>
                      </td>
                      <td class="px-5 py-3.5 text-slate-700 font-medium">${escapeHtml(a.UserEmail)}</td>
                      <td class="px-5 py-3.5">
                        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          a.UserRole === 'ADMIN'
                            ? 'bg-quorum-navy text-quorum-gold'
                            : 'bg-slate-100 text-quorum-navy'
                        }">${escapeHtml(a.UserRole)}</span>
                      </td>
                      <td class="px-5 py-3.5 text-xs text-slate-600">${escapeHtml(a.Telefono_WhatsApp || '—')}</td>
                      <td class="px-5 py-3.5 text-right font-semibold text-quorum-navy">${pctDisplay}</td>
                      <td class="px-5 py-3.5">
                        <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                        }">
                          <span class="w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-red-500'}"></span>
                          ${isActive ? 'Activo' : 'Bloqueado'}
                        </span>
                      </td>
                      <td class="px-5 py-3.5 text-right whitespace-nowrap">
                        <div class="inline-flex items-center gap-1.5">
                          <button type="button" class="btn-secondary py-1.5 px-2.5 text-xs" data-edit-adv="${escapeHtml(a.UserId)}">
                            Editar
                          </button>
                          ${
                            !isSelf
                              ? `<button type="button" class="btn-secondary py-1.5 px-2.5 text-xs ${isActive ? 'text-red-600 hover:bg-red-50' : 'text-emerald-700 hover:bg-emerald-50'}" data-toggle-adv="${escapeHtml(a.UserId)}">
                                  ${isActive ? 'Desactivar' : 'Reactivar'}
                                </button>`
                              : ''
                          }
                        </div>
                      </td>
                    </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;

  root.querySelector('#adv-btn-new')?.addEventListener('click', () => openAdvisorFormModal(null, onDataChanged));

  root.querySelectorAll('[data-edit-adv]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const adv = appState.advisors.find((a) => a.UserId === btn.dataset.editAdv);
      if (adv) openAdvisorFormModal(adv, onDataChanged);
    });
  });

  root.querySelectorAll('[data-toggle-adv]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const adv = appState.advisors.find((a) => a.UserId === btn.dataset.toggleAdv);
      if (!adv) return;
      const nextActive = !(adv.UserActive !== false);
      try {
        await apiPost('save_advisor', {
          ...adv,
          UserActive: nextActive,
        });
        showToast(nextActive ? `Acceso reactivado para ${adv.UserName}.` : `Acceso bloqueado para ${adv.UserName}.`);
        if (typeof onDataChanged === 'function') await onDataChanged();
      } catch (err) {
        showToast(err.message || 'No se pudo cambiar el estado del asesor.', 'error');
      }
    });
  });

  refreshIcons(root);
}

function openAdvisorFormModal(existing, onSaved) {
  const dialog = document.getElementById('dialog-advisor-form');
  const content = document.getElementById('advisor-form-content');
  if (!dialog || !content) return;

  const isEdit = Boolean(existing);
  const a = existing || {
    UserName: '',
    UserEmail: '',
    UserRole: 'ASESOR',
    UserActive: true,
    Telefono_WhatsApp: '',
    Porcentaje_Comision_Base: 0.5,
  };
  const pctVal = Number(a.Porcentaje_Comision_Base || 0.5) <= 1
    ? Math.round(Number(a.Porcentaje_Comision_Base || 0.5) * 100)
    : Math.round(Number(a.Porcentaje_Comision_Base));

  content.innerHTML = `
    <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
      <h1 id="advisor-form-title" class="text-base font-bold text-quorum-navy">
        ${isEdit ? `Editar Asesor · ${escapeHtml(a.UserId)}` : 'Autorizar Nuevo Correo de Google'}
      </h1>
      <form method="dialog">
        <button type="submit" aria-label="Cerrar" class="p-2 rounded-xl text-apple-muted hover:bg-slate-100">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </form>
    </div>

    <form id="quorum-advisor-form" class="p-6 space-y-4">
      <div>
        <label for="adv-name" class="apple-label">Nombre completo *</label>
        <input id="adv-name" name="UserName" type="text" required class="apple-input" placeholder="Ej. Sofía Mendoza" value="${escapeHtml(a.UserName)}">
      </div>

      <div>
        <label for="adv-email" class="apple-label">Correo de Google permitido *</label>
        <input id="adv-email" name="UserEmail" type="email" required class="apple-input" placeholder="asesor@gmail.com" value="${escapeHtml(a.UserEmail)}">
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label for="adv-role" class="apple-label">Rol</label>
          <select id="adv-role" name="UserRole" class="apple-input">
            <option value="ASESOR" ${a.UserRole === 'ASESOR' ? 'selected' : ''}>ASESOR</option>
            <option value="ADMIN" ${a.UserRole === 'ADMIN' ? 'selected' : ''}>ADMIN</option>
          </select>
        </div>
        <div>
          <label for="adv-pct" class="apple-label">% Comisión base</label>
          <input id="adv-pct" name="Porcentaje_Comision_Base" type="number" min="0" max="100" step="1" class="apple-input" value="${pctVal}">
        </div>
        <div>
          <label for="adv-wa" class="apple-label">WhatsApp (10 dígitos)</label>
          <input id="adv-wa" name="Telefono_WhatsApp" type="tel" class="apple-input" placeholder="443 246 7109" value="${escapeHtml(a.Telefono_WhatsApp || '')}">
        </div>
      </div>

      <label class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
        <input id="adv-active" type="checkbox" class="w-4 h-4 accent-quorum-navy" ${a.UserActive !== false ? 'checked' : ''}>
        <span class="text-sm font-medium text-quorum-navy">Cuenta activa (permitir inicio de sesión con Google)</span>
      </label>

      <div class="pt-2 flex items-center justify-end gap-2">
        <button id="adv-cancel" type="button" class="btn-secondary text-sm">Cancelar</button>
        <button id="adv-submit" type="submit" class="btn-primary text-sm">
          <i data-lucide="shield-check" class="w-4 h-4 text-quorum-gold"></i>
          ${isEdit ? 'Guardar Cambios' : 'Autorizar Acceso'}
        </button>
      </div>
    </form>
  `;

  content.querySelector('#adv-cancel')?.addEventListener('click', () => dialog.close());

  content.querySelector('#quorum-advisor-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const btn = content.querySelector('#adv-submit');
    btn.disabled = true;

    try {
      await apiPost('save_advisor', {
        UserId: isEdit ? a.UserId : undefined,
        UserName: String(fd.get('UserName') || '').trim(),
        UserEmail: String(fd.get('UserEmail') || '').trim().toLowerCase(),
        UserRole: fd.get('UserRole'),
        Porcentaje_Comision_Base: Number(fd.get('Porcentaje_Comision_Base') || 50),
        Telefono_WhatsApp: String(fd.get('Telefono_WhatsApp') || '').trim(),
        UserActive: content.querySelector('#adv-active').checked,
      });
      showToast(isEdit ? 'Asesor actualizado.' : 'Correo autorizado correctamente.');
      dialog.close();
      if (typeof onSaved === 'function') await onSaved();
    } catch (err) {
      showToast(err.message || 'No se pudo guardar el asesor.', 'error');
      btn.disabled = false;
    }
  });

  refreshIcons(content);
  dialog.showModal();
}
