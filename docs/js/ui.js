/**
 * ============================================================================
 * QUORUM INMOBILIARIA — UTILIDADES UI, SEGURIDAD XSS Y FORMATO (ui.js)
 * ============================================================================
 */

import { APP_CONFIG } from './config.js';

/**
 * Escapa texto dinámico para evitar XSS al renderizar plantillas HTML.
 */
export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Formatea montos en Pesos Mexicanos (MXN).
 */
export function formatMXN(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0,
  }).format(isNaN(num) ? 0 : num);
}

/**
 * Formatea fecha YYYY-MM-DD a formato legible en español (ej. 28 dic 2026).
 */
export function formatDateES(iso) {
  if (!iso) return '—';
  const clean = String(iso).slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return clean;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (isNaN(d.getTime())) return clean;
  return new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
}

/**
 * Iniciales para avatares.
 */
export function getInitials(name) {
  const parts = String(name || 'Q').trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'Q';
}

/**
 * Imagen de respaldo limpia en SVG data-URI cuando una propiedad aún no tiene foto.
 */
export const FALLBACK_PROPERTY_IMG =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0F223D"/>
          <stop offset="100%" stop-color="#1E3A5F"/>
        </linearGradient>
      </defs>
      <rect width="800" height="520" fill="url(#bg)"/>
      <g fill="#C5A059" opacity="0.28">
        <path d="M325 320V215L365 182V320H325Z"/>
        <path d="M378 320V162L428 190V320H378Z"/>
        <path d="M440 320V225L475 205V320H440Z"/>
      </g>
      <text x="400" y="365" text-anchor="middle" fill="#FFFFFF" opacity="0.72" font-family="Inter,sans-serif" font-size="20" font-weight="600">Quorum Inmobiliaria · Sin fotografía</text>
    </svg>`
  );

/**
 * Clases visuales para badges de estatus de propiedad (estética iOS).
 */
export function getStatusBadgeHTML(status) {
  const map = {
    Disponible: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    Apartada: 'bg-amber-50 text-amber-800 border-amber-200/80',
    Vendida: 'bg-quorum-navy text-white border-quorum-navy',
    Rentada: 'bg-sky-50 text-sky-800 border-sky-200/80',
    Retirada: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  const cls = map[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${cls}">${escapeHtml(status || 'Disponible')}</span>`;
}

/**
 * Genera un enlace dinámico wa.me respetando el Manual de Marca de Quorum:
 * nunca expone calle/número privado ni coordenadas exactas en mensajes públicos.
 */
export function buildPropertyWhatsAppUrl(prop, { clientName = '', clientPhone = '', advisorName = '' } = {}) {
  const phone = String(clientPhone || APP_CONFIG.OFFICIAL_WHATSAPP).replace(/\D/g, '');
  const greeting = clientName ? `Hola ${clientName}, ` : 'Hola, ';
  const advisor = advisorName ? `te saluda ${advisorName} de Quorum Inmobiliaria.` : 'te saludamos de Quorum Inmobiliaria.';
  const lines = [
    `${greeting}${advisor}`,
    `Te comparto la ficha de *${prop.Titulo || 'Propiedad'}* (${prop.Operacion || 'Venta'}) en ${prop.Colonia || 'Morelia'}, ${prop.Municipio || 'Morelia'}:`,
    '',
    `• Inversión: ${formatMXN(prop.Precio_MXN)}${prop.Operacion === 'Renta' ? ' / mes' : ''}`,
    prop.Sup_Terreno_m2 ? `• Terreno: ${prop.Sup_Terreno_m2} m²${prop.Sup_Construccion_m2 ? ` | Construcción: ${prop.Sup_Construccion_m2} m²` : ''}` : '',
    prop.Recamaras || prop.Banos ? `• Distribución: ${prop.Recamaras || 0} recámaras | ${prop.Banos || 0} baños | ${prop.Estacionamientos || 0} estac.` : '',
    prop.Creditos_Aceptados ? `• Esquemas de pago: ${prop.Creditos_Aceptados}` : '',
    prop.Enlace_Drive ? `• Galería de fotos: ${prop.Enlace_Drive}` : '',
    '',
    'Todo el proceso cuenta con certeza jurídica y acompañamiento notarial.',
    '¿Te gustaría agendar un recorrido?',
  ].filter((line, idx, arr) => line !== '' || (arr[idx - 1] !== '' && idx < arr.length - 1));

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

/**
 * Muestra una notificación tipo Toast estilo iOS.
 */
export function showToast(message, type = 'success', duration = 3600) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  const icon = type === 'error' ? 'alert-circle' : type === 'info' ? 'info' : 'check-circle-2';
  toast.className = `apple-toast toast-${type}`;
  toast.innerHTML = `
    <i data-lucide="${icon}" class="w-4 h-4 shrink-0 ${type === 'success' ? 'text-quorum-gold' : 'text-white'}"></i>
    <span class="leading-snug">${escapeHtml(message)}</span>
  `;
  container.appendChild(toast);
  refreshIcons(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-6px)';
    toast.style.transition = 'opacity 180ms ease, transform 180ms ease';
    setTimeout(() => toast.remove(), 200);
  }, duration);
}

/**
 * Re-renderiza íconos de Lucide en el contenedor indicado.
 */
export function refreshIcons(root = document) {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons({ root });
  }
}

/**
 * Configura fallback light-dismiss para <dialog closedby="any"> en navegadores sin closedby (Safari).
 * Siguiendo Modern Web Guidance: verifica pointerdown y pointerup fuera del bounding rect.
 */
export function initDialogLightDismissFallback() {
  if ('closedBy' in HTMLDialogElement.prototype) return;

  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  document.querySelectorAll('dialog[closedby="any"]').forEach((dialog) => {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e, dialog)) {
        dialog.close();
      }
      pressedOutside = false;
    });
  });
}

/**
 * Comprime una imagen seleccionada por el asesor antes de enviarla en Base64 a Google Drive.
 * Reduce fotos de celular de 6 MB a ~250 KB en < 300ms manteniendo nitidez Retina.
 */
export function compressImageToBase64(file, maxWidth = 1400, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('El archivo no es una imagen válida.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve({
          base64Data: dataUrl,
          mimeType: 'image/jpeg',
          fileName: (file.name || 'foto.jpg').replace(/\.[^.]+$/, '') + '.jpg',
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
