/**
 * ============================================================================
 * QUORUM INMOBILIARIA — CONFIGURACIÓN DEL FRONTEND (config.js)
 * ============================================================================
 */

export const APP_CONFIG = {
  APP_NAME: 'Quorum Inmobiliaria',
  CITY_LABEL: 'Morelia, Michoacán',
  OFFICIAL_WHATSAPP: '524432467109',
  OFFICIAL_WHATSAPP_DISPLAY: '443 246 7109',

  // URL de producción de tu Google Apps Script Web App (ya conectada)
  API_URL:
    localStorage.getItem('quorum_api_url') ||
    'https://script.google.com/macros/s/AKfycbykPiuwaBaVHPPfnuWc6McTyf1YsdlKOdiZz0a4-FeZH92PuLaadBJad1Zap1_OjpuUFg/exec',

  // Client ID oficial de OAuth 2.0 (Quorum Web GitHub)
  GOOGLE_CLIENT_ID:
    localStorage.getItem('quorum_google_client_id') ||
    '212690342914-fjskbl3p1543unmr11auomne0r2ti8r8.apps.googleusercontent.com',

  // Coordenadas centrales de Morelia, Michoacán para Leaflet.js
  MAP_CENTER: [19.7008, -101.1844],
  MAP_DEFAULT_ZOOM: 12,

  PROPERTY_TYPES: ['Casa', 'Departamento', 'Terreno', 'Bodega', 'Nave', 'Local', 'Otro'],
  OPERATIONS: ['Venta', 'Renta', 'Venta/Renta'],
  ACTIVE_STATUSES: ['Disponible', 'Apartada'],
  HISTORIC_STATUSES: ['Vendida', 'Rentada', 'Retirada'],
  ALL_STATUSES: ['Disponible', 'Apartada', 'Vendida', 'Rentada', 'Retirada'],
  PHOTO_CATEGORIES: ['Fachada', 'Interior', 'Recámaras', 'Baños', 'Amenidades', 'Plano', 'Entorno'],
  DEFAULT_PORTALS: [
    'Facebook Marketplace',
    'Instagram',
    'Inmuebles24',
    'Vivanuncios',
    'Página Web',
    'Lona Física',
    'Grupos WhatsApp',
  ],
};

export function getGoogleClientId() {
  return (localStorage.getItem('quorum_google_client_id') || APP_CONFIG.GOOGLE_CLIENT_ID || '').trim();
}

export function saveGoogleClientId(clientId) {
  const clean = String(clientId || '').trim();
  if (clean) {
    localStorage.setItem('quorum_google_client_id', clean);
  } else {
    localStorage.removeItem('quorum_google_client_id');
  }
}

export function getApiUrl() {
  return (localStorage.getItem('quorum_api_url') || APP_CONFIG.API_URL).trim();
}
