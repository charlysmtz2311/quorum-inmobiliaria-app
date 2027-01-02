/**
 * ============================================================================
 * MACO INMOBILIARIA — ORQUESTADOR Y ROUTER PRINCIPAL (app.js)
 * ============================================================================
 */

import { APP_CONFIG } from './config.js';
import { appState, hydrateBootstrap } from './state.js';
import { apiPost } from './api.js';
import { initAuth } from './auth.js';
import { showToast, refreshIcons, initDialogLightDismissFallback } from './ui.js';

import { renderHomeView } from './modules/home.js?v=3.0';
import { renderDashboardView, destroyDashboardCharts } from './modules/dashboard.js?v=3.0';
import {
  renderPropertiesView,
  openPropertyFormModal,
  openPropertyDetailModal,
} from './modules/properties.js?v=3.0';
import { renderMapView, destroyMapView } from './modules/map.js?v=3.0';
import { renderPhotosView } from './modules/photos.js?v=3.0';
import { renderClientsView } from './modules/crm.js?v=3.0';
import { renderPortalsView } from './modules/portals.js?v=3.0';
import { renderAdvisorsView } from './modules/advisors.js?v=3.0';
import { openQuickWhatsAppLeadModal } from './modules/whatsapp.js?v=3.0';

const ROUTE_META = {
  home: { title: 'Menú Principal', subtitle: 'Accesos rápidos y pulso comercial de MACO Inmobiliaria' },
  dashboard: { title: 'Dashboard', subtitle: 'Métricas de cierres, comisiones y desempeño por tipo y asesor' },
  properties: { title: 'Propiedades Activas', subtitle: 'Catálogo comercial disponible y apartado en Morelia' },
  map: { title: 'Ubicación (Mapa)', subtitle: 'Vista interactiva de mapa y satélite en Morelia y alrededores' },
  photos: { title: 'Galería de Fotos', subtitle: 'Fotografías organizadas por inmueble sincronizadas con Google Drive' },
  history: { title: 'Histórico de Propiedades', subtitle: 'Propiedades vendidas, rentadas o retiradas del catálogo activo' },
  clients: { title: 'Clientes (CRM)', subtitle: 'Prospectos, seguimiento por WhatsApp y vinculación a cierres' },
  portals: { title: 'Control de Portales', subtitle: 'Publicaciones por canal y alertas de retiro en inmuebles cerrados' },
  advisors: { title: 'Asesores y Accesos', subtitle: 'Lista blanca de correos Google autorizados y control de roles' },
};

function dismissSplash() {
  const splash = document.getElementById('app-splash');
  if (!splash) return;
  splash.classList.add('is-hidden');
  setTimeout(() => splash.remove(), 400);
}

function boot() {
  initDialogLightDismissFallback();
  bindGlobalNavigation();
  bindGlobalControls();
  refreshIcons();
  setTimeout(dismissSplash, 600);

  initAuth(() => {
    updateSidebarBadges();
    navigate('home');
  });
}

function bindGlobalNavigation() {
  document.querySelectorAll('[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.route));
  });
}

function bindGlobalControls() {
  document.getElementById('btn-new-property-top')?.addEventListener('click', () => {
    openPropertyFormModal(null, syncDataAndRerender);
  });

  document.getElementById('btn-wa-lead-top')?.addEventListener('click', () => {
    openQuickWhatsAppLeadModal({ onSaved: syncDataAndRerender });
  });

  document.getElementById('btn-refresh-data')?.addEventListener('click', async () => {
    const btn = document.getElementById('btn-refresh-data');
    btn?.classList.add('opacity-60');
    await syncDataAndRerender(true);
    btn?.classList.remove('opacity-60');
  });

  document.getElementById('global-search-input')?.addEventListener('input', (e) => {
    appState.globalSearch = e.target.value;
    if (appState.activeRoute === 'properties' || appState.activeRoute === 'history') {
      renderCurrentRoute();
    } else if (e.target.value.trim().length >= 2) {
      navigate('properties');
    }
  });
}

function updateSidebarBadges() {
  const activeCount = appState.properties.filter((p) => APP_CONFIG.ACTIVE_STATUSES.includes(p.Estatus)).length;
  const historyCount = appState.properties.filter((p) => APP_CONFIG.HISTORIC_STATUSES.includes(p.Estatus)).length;

  const activeEl = document.getElementById('badge-active-props');
  const histEl = document.getElementById('badge-history-props');
  if (activeEl) activeEl.textContent = String(activeCount);
  if (histEl) histEl.textContent = String(historyCount);
}

async function syncDataAndRerender(notify = false) {
  try {
    if (!appState.demoMode) {
      if (notify && appState.user?.isAdmin) {
        try { await apiPost('clear_cache', {}); } catch (_) {}
      }
      const fresh = await apiPost('bootstrap', appState.dashboardFilters || {});
      hydrateBootstrap(fresh);
    }
    updateSidebarBadges();
    renderCurrentRoute();
    if (notify) showToast('Datos sincronizados con Google Sheets.');
  } catch (err) {
    showToast(err.message || 'No se pudo sincronizar con Google Sheets.', 'error');
  }
}

export function navigate(route, params = {}) {
  if (!ROUTE_META[route]) route = 'home';
  if (route === 'advisors' && !appState.user?.isAdmin) {
    showToast('Sección exclusiva para administradores.', 'error');
    return;
  }

  destroyDashboardCharts();
  destroyMapView();

  appState.activeRoute = route;

  const titleEl = document.getElementById('topbar-title');
  const subEl = document.getElementById('topbar-subtitle');
  if (titleEl) titleEl.textContent = ROUTE_META[route].title;
  if (subEl) subEl.textContent = ROUTE_META[route].subtitle;

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.route === route);
  });
  document.querySelectorAll('.mobile-nav-item').forEach((btn) => {
    const isActive = btn.dataset.route === route;
    btn.classList.toggle('text-maco-navy', isActive);
    btn.classList.toggle('font-bold', isActive);
    btn.classList.toggle('text-apple-muted', !isActive);
  });

  renderCurrentRoute(params);
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function renderCurrentRoute(params = {}) {
  const root = document.getElementById('view-root');
  if (!root) return;

  const route = appState.activeRoute;
  const onDataChanged = () => syncDataAndRerender(false);

  switch (route) {
    case 'home':
      renderHomeView(root, {
        navigate,
        openPropertyForm: (prop) => openPropertyFormModal(prop, onDataChanged),
        openQuickWhatsAppLead: () => openQuickWhatsAppLeadModal({ onSaved: onDataChanged }),
      });
      break;

    case 'dashboard':
      renderDashboardView(root);
      break;

    case 'properties':
      renderPropertiesView(root, { scope: 'activo', onDataChanged, navigate });
      break;

    case 'history':
      renderPropertiesView(root, { scope: 'historico', onDataChanged, navigate });
      break;

    case 'map':
      renderMapView(root, {
        focusPropertyId: params.focusPropertyId || null,
        onOpenDetail: (prop) => openPropertyDetailModal(prop, { onDataChanged, navigate }),
      });
      break;

    case 'photos':
      renderPhotosView(root, { onDataChanged });
      break;

    case 'clients':
      renderClientsView(root, { onDataChanged });
      break;

    case 'portals':
      renderPortalsView(root, { onDataChanged });
      break;

    case 'advisors':
      renderAdvisorsView(root, { onDataChanged });
      break;

    default:
      renderHomeView(root, {
        navigate,
        openPropertyForm: (prop) => openPropertyFormModal(prop, onDataChanged),
        openQuickWhatsAppLead: () => openQuickWhatsAppLeadModal({ onSaved: onDataChanged }),
      });
  }
}

document.addEventListener('DOMContentLoaded', boot);
