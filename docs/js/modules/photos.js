/**
 * ============================================================================
 * QUORUM INMOBILIARIA — GALERÍA DE FOTOS AGRUPADA POR PROPIEDAD (modules/photos.js)
 * ============================================================================
 */

import { APP_CONFIG } from '../config.js';
import { appState } from '../state.js';
import { apiPost } from '../api.js';
import {
  escapeHtml,
  FALLBACK_PROPERTY_IMG,
  getStatusBadgeHTML,
  showToast,
  refreshIcons,
  compressImageToBase64,
} from '../ui.js';

let selectedPropertyFilter = '';

export function renderPhotosView(root, { onDataChanged }) {
  const props = appState.properties;
  const photos = appState.photos;

  const visibleProps = selectedPropertyFilter
    ? props.filter((p) => p.ID_Propiedad === selectedPropertyFilter)
    : props;

  root.innerHTML = `
    <div class="space-y-5">
      <!-- Barra superior de Fotos -->
      <section class="apple-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-3 flex-1">
          <select id="photos-prop-filter" aria-label="Filtrar galería por propiedad" class="apple-input py-2 text-sm max-w-md">
            <option value="">Todas las propiedades (${props.length})</option>
            ${props
              .map(
                (p) =>
                  `<option value="${escapeHtml(p.ID_Propiedad)}" ${selectedPropertyFilter === p.ID_Propiedad ? 'selected' : ''}>${escapeHtml(p.ID_Propiedad)} — ${escapeHtml(p.Titulo)}</option>`
              )
              .join('')}
          </select>
          <span class="text-xs font-medium text-apple-muted">${photos.length} fotos en total</span>
        </div>

        <button id="photos-btn-add" type="button" class="btn-primary py-2 px-4 text-sm shrink-0">
          <i data-lucide="image-plus" class="w-4 h-4"></i>
          Subir Foto
        </button>
      </section>

      <!-- Galerías agrupadas por Propiedad -->
      ${
        visibleProps.length
          ? `
        <div class="space-y-5">
          ${visibleProps
            .map((prop) => {
              const groupPhotos = photos
                .filter((f) => f.ID_Propiedad === prop.ID_Propiedad)
                .sort((a, b) => (a.Es_Portada === b.Es_Portada ? Number(a.Orden || 99) - Number(b.Orden || 99) : a.Es_Portada ? -1 : 1));

              return `
                <section class="apple-card p-5 space-y-4">
                  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div class="min-w-0">
                      <div class="flex items-center gap-2">
                        <span class="text-xs font-mono font-bold text-quorum-gold">${escapeHtml(prop.ID_Propiedad)}</span>
                        ${getStatusBadgeHTML(prop.Estatus)}
                        <span class="text-xs text-apple-muted">${groupPhotos.length} ${groupPhotos.length === 1 ? 'foto' : 'fotos'}</span>
                      </div>
                      <h3 class="text-base font-bold text-quorum-navy truncate mt-1">${escapeHtml(prop.Titulo)}</h3>
                    </div>
                    <button type="button" class="btn-secondary text-xs py-2 px-3 shrink-0" data-add-photo-for="${escapeHtml(prop.ID_Propiedad)}">
                      <i data-lucide="plus" class="w-3.5 h-3.5"></i>
                      Agregar a este inmueble
                    </button>
                  </div>

                  ${
                    groupPhotos.length
                      ? `
                    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
                      ${groupPhotos
                        .map(
                          (f) => `
                        <div class="group rounded-2xl overflow-hidden border border-slate-200/80 bg-white flex flex-col">
                          <div class="relative aspect-[4/3] bg-slate-100 overflow-hidden cursor-pointer" data-lightbox-photo="${escapeHtml(f.ID_Foto)}">
                            <img src="${escapeHtml(f.Foto_URL)}" alt="${escapeHtml(f.Descripcion || prop.Titulo)}" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_PROPERTY_IMG}'" class="w-full h-full object-cover group-hover:scale-105 transition duration-300">
                            ${
                              f.Es_Portada
                                ? '<span class="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-quorum-gold text-quorum-navy shadow">Portada</span>'
                                : ''
                            }
                            <span class="absolute bottom-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-medium bg-black/60 text-white">${escapeHtml(f.Categoria || 'Foto')}</span>
                          </div>
                          <div class="p-2.5 flex-1 flex flex-col justify-between gap-2">
                            <p class="text-xs text-slate-700 line-clamp-2">${escapeHtml(f.Descripcion || 'Sin descripción')}</p>
                            <div class="flex items-center justify-between gap-1 pt-1 border-t border-slate-100">
                              ${
                                !f.Es_Portada
                                  ? `<button type="button" class="text-[11px] font-semibold text-apple-blue hover:underline" data-set-cover="${escapeHtml(f.ID_Foto)}">Portada</button>`
                                  : '<span class="text-[11px] text-emerald-700 font-medium">Principal</span>'
                              }
                              <div class="flex items-center gap-1">
                                <button type="button" aria-label="Editar foto" class="p-1.5 rounded-lg text-apple-muted hover:bg-slate-100 hover:text-quorum-navy" data-edit-photo="${escapeHtml(f.ID_Foto)}">
                                  <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                                </button>
                                <button type="button" aria-label="Eliminar foto" class="p-1.5 rounded-lg text-apple-muted hover:bg-red-50 hover:text-red-600" data-delete-photo="${escapeHtml(f.ID_Foto)}">
                                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>`
                        )
                        .join('')}
                    </div>`
                      : `
                    <div class="py-6 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-200">
                      <p class="text-xs text-apple-muted">Aún no hay fotografías cargadas para esta propiedad.</p>
                    </div>`
                  }
                </section>
              `;
            })
            .join('')}
        </div>`
          : `
        <section class="apple-card p-12 text-center">
          <p class="text-sm font-semibold text-quorum-navy">Primero registra una propiedad para subir su galería de fotos.</p>
        </section>`
      }
    </div>
  `;

  root.querySelector('#photos-prop-filter')?.addEventListener('change', (e) => {
    selectedPropertyFilter = e.target.value;
    renderPhotosView(root, { onDataChanged });
  });

  root.querySelector('#photos-btn-add')?.addEventListener('click', () => {
    openPhotoFormModal({ defaultPropertyId: selectedPropertyFilter || props[0]?.ID_Propiedad || '' }, onDataChanged);
  });

  root.querySelectorAll('[data-add-photo-for]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openPhotoFormModal({ defaultPropertyId: btn.dataset.addPhotoFor }, onDataChanged);
    });
  });

  root.querySelectorAll('[data-lightbox-photo]').forEach((el) => {
    el.addEventListener('click', () => {
      const photo = appState.photos.find((f) => f.ID_Foto === el.dataset.lightboxPhoto);
      if (photo) openPhotoLightbox(photo);
    });
  });

  root.querySelectorAll('[data-edit-photo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const photo = appState.photos.find((f) => f.ID_Foto === btn.dataset.editPhoto);
      if (photo) openPhotoFormModal({ photo }, onDataChanged);
    });
  });

  root.querySelectorAll('[data-set-cover]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const photo = appState.photos.find((f) => f.ID_Foto === btn.dataset.setCover);
      if (!photo) return;
      try {
        await apiPost('save_photo', {
          ID_Foto: photo.ID_Foto,
          ID_Propiedad: photo.ID_Propiedad,
          Foto_URL: photo.Foto_URL,
          Es_Portada: true,
        });
        showToast('Foto establecida como portada principal.');
        if (typeof onDataChanged === 'function') await onDataChanged();
      } catch (err) {
        showToast(err.message || 'No se pudo actualizar la portada.', 'error');
      }
    });
  });

  root.querySelectorAll('[data-delete-photo]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const photoId = btn.dataset.deletePhoto;
      if (!window.confirm('¿Deseas eliminar esta fotografía de la galería?')) return;
      try {
        await apiPost('delete_photo', { ID_Foto: photoId });
        showToast('Fotografía eliminada.');
        if (typeof onDataChanged === 'function') await onDataChanged();
      } catch (err) {
        showToast(err.message || 'No se pudo eliminar la fotografía.', 'error');
      }
    });
  });

  refreshIcons(root);
}

function openPhotoLightbox(photo) {
  const dialog = document.getElementById('dialog-photo-lightbox');
  const content = document.getElementById('photo-lightbox-content');
  if (!dialog || !content) return;

  const prop = appState.properties.find((p) => p.ID_Propiedad === photo.ID_Propiedad);
  content.innerHTML = `
    <div class="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
      <div class="min-w-0">
        <h1 id="lightbox-title" class="text-sm font-bold text-quorum-navy truncate">${escapeHtml(prop?.Titulo || photo.ID_Propiedad)}</h1>
        <p class="text-xs text-apple-muted truncate">${escapeHtml(photo.Categoria || 'Foto')} · ${escapeHtml(photo.Descripcion || 'Sin descripción')}</p>
      </div>
      <form method="dialog">
        <button type="submit" aria-label="Cerrar vista previa" class="p-2 rounded-xl text-apple-muted hover:bg-slate-100">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </form>
    </div>
    <div class="bg-quorum-navy/95 flex items-center justify-center p-3 sm:p-5 overflow-auto max-h-[78vh]">
      <img src="${escapeHtml(photo.Foto_URL)}" alt="${escapeHtml(photo.Descripcion || 'Vista previa')}" class="max-h-[72vh] w-auto rounded-xl object-contain shadow-2xl">
    </div>
  `;
  refreshIcons(content);
  dialog.showModal();
}

function openPhotoFormModal({ photo = null, defaultPropertyId = '' }, onSaved) {
  const dialog = document.getElementById('dialog-photo-form');
  const content = document.getElementById('photo-form-content');
  if (!dialog || !content) return;

  const isEdit = Boolean(photo);
  let pendingUpload = null;

  content.innerHTML = `
    <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
      <h1 id="photo-form-title" class="text-base font-bold text-quorum-navy">${isEdit ? 'Editar Fotografía' : 'Subir Nueva Fotografía'}</h1>
      <form method="dialog">
        <button type="submit" aria-label="Cerrar" class="p-2 rounded-xl text-apple-muted hover:bg-slate-100">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </form>
    </div>

    <form id="quorum-photo-form" class="p-6 space-y-4 overflow-y-auto">
      <div>
        <label for="ph-prop" class="apple-label">Propiedad *</label>
        <select id="ph-prop" name="ID_Propiedad" required class="apple-input" ${isEdit ? 'disabled' : ''}>
          ${appState.properties
            .map(
              (p) =>
                `<option value="${escapeHtml(p.ID_Propiedad)}" ${(photo?.ID_Propiedad || defaultPropertyId) === p.ID_Propiedad ? 'selected' : ''}>${escapeHtml(p.ID_Propiedad)} — ${escapeHtml(p.Titulo)}</option>`
            )
            .join('')}
        </select>
      </div>

      ${
        !isEdit
          ? `
        <div>
          <label for="ph-file" class="apple-label">Seleccionar imagen (se guarda directo en Google Drive)</label>
          <input id="ph-file" type="file" accept="image/*" class="apple-input py-2 text-xs">
        </div>
        <div>
          <label for="ph-url" class="apple-label">O pegar URL de imagen existente</label>
          <input id="ph-url" name="Foto_URL" type="url" class="apple-input" placeholder="https://...">
        </div>`
          : ''
      }

      <div class="grid grid-cols-2 gap-3">
        <div>
          <label for="ph-cat" class="apple-label">Categoría</label>
          <select id="ph-cat" name="Categoria" class="apple-input">
            ${APP_CONFIG.PHOTO_CATEGORIES.map((c) => `<option value="${c}" ${(photo?.Categoria || 'Interior') === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div>
          <label for="ph-order" class="apple-label">Orden</label>
          <input id="ph-order" name="Orden" type="number" min="1" class="apple-input" value="${escapeHtml(photo?.Orden || 1)}">
        </div>
      </div>

      <div>
        <label for="ph-desc" class="apple-label">Descripción breve</label>
        <input id="ph-desc" name="Descripcion" type="text" class="apple-input" placeholder="Ej. Fachada principal, cocina en cuarzo..." value="${escapeHtml(photo?.Descripcion || '')}">
      </div>

      <label class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
        <input id="ph-cover" type="checkbox" class="w-4 h-4 accent-quorum-navy" ${photo?.Es_Portada ? 'checked' : ''}>
        <span class="text-sm font-medium text-quorum-navy">Usar como foto de portada de la propiedad</span>
      </label>

      <div class="pt-2 flex justify-end gap-2">
        <button id="ph-btn-submit" type="submit" class="btn-primary w-full sm:w-auto">
          <i data-lucide="upload-cloud" class="w-4 h-4"></i>
          ${isEdit ? 'Guardar Cambios' : 'Guardar Fotografía'}
        </button>
      </div>
    </form>
  `;

  content.querySelector('#ph-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      pendingUpload = null;
      return;
    }
    try {
      pendingUpload = await compressImageToBase64(file);
      showToast(`Imagen "${file.name}" optimizada y lista.`, 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  content.querySelector('#quorum-photo-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = content.querySelector('#ph-btn-submit');
    const propId = isEdit ? photo.ID_Propiedad : content.querySelector('#ph-prop').value;
    const urlVal = isEdit ? photo.Foto_URL : (content.querySelector('#ph-url')?.value.trim() || '');

    if (!isEdit && !pendingUpload && !urlVal) {
      showToast('Selecciona un archivo de imagen o pega una URL válida.', 'error');
      return;
    }

    btn.disabled = true;
    btn.innerHTML = '<span class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span> Subiendo...';

    try {
      const payload = {
        ID_Foto: isEdit ? photo.ID_Foto : undefined,
        ID_Propiedad: propId,
        Foto_URL: urlVal,
        Categoria: content.querySelector('#ph-cat').value,
        Orden: Number(content.querySelector('#ph-order').value || 1),
        Descripcion: content.querySelector('#ph-desc').value.trim(),
        Es_Portada: content.querySelector('#ph-cover').checked,
      };
      if (pendingUpload) {
        payload.base64Data = pendingUpload.base64Data;
        payload.mimeType = pendingUpload.mimeType;
        payload.fileName = pendingUpload.fileName;
      }

      await apiPost('save_photo', payload);
      showToast(isEdit ? 'Fotografía actualizada.' : 'Fotografía guardada en Google Drive.');
      dialog.close();
      if (typeof onSaved === 'function') await onSaved();
    } catch (err) {
      showToast(err.message || 'Error guardando la fotografía.', 'error');
      btn.disabled = false;
      btn.textContent = 'Reintentar';
    }
  });

  refreshIcons(content);
  dialog.showModal();
}
