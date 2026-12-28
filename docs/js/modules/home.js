/**
 * ============================================================================
 * QUORUM INMOBILIARIA — MENÚ PRINCIPAL (modules/home.js)
 * ============================================================================
 */

import { APP_CONFIG } from '../config.js';
import { appState } from '../state.js';
import { escapeHtml, formatMXN, refreshIcons } from '../ui.js';

export function renderHomeView(root, { navigate, openPropertyForm, openQuickWhatsAppLead }) {
  const user = appState.user;
  const activeProps = appState.properties.filter((p) => APP_CONFIG.ACTIVE_STATUSES.includes(p.Estatus));
  const historicProps = appState.properties.filter((p) => APP_CONFIG.HISTORIC_STATUSES.includes(p.Estatus));
  const retiroAlertas = historicProps.filter((p) => p._meta?.alertaRetiroPortales);
  const resumen = appState.dashboard?.resumenGeneral || {};
  const firstName = String(user?.UserName || 'Equipo').split(' ')[0];

  const todayText = new Intl.DateTimeFormat('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const mainModules = [
    {
      route: 'properties',
      title: 'Propiedades',
      desc: 'Catálogo activo en venta y renta, fichas técnicas y alta guiada.',
      count: `${activeProps.length} activas`,
      icon: 'building-2',
      accent: 'bg-quorum-navy text-quorum-gold',
    },
    {
      route: 'map',
      title: 'Ubicación',
      desc: 'Mapa interactivo y vista satélite de propiedades en Morelia y alrededores.',
      count: `${appState.properties.filter((p) => p.Latitud && p.Longitud).length} pines`,
      icon: 'map-pin',
      accent: 'bg-apple-blue text-white',
    },
    {
      route: 'photos',
      title: 'Fotos',
      desc: 'Galería organizada por inmueble, portada y carga directa a Drive.',
      count: `${appState.photos.length} fotos`,
      icon: 'images',
      accent: 'bg-quorum-gold text-quorum-navy',
    },
    {
      route: 'clients',
      title: 'Clientes (CRM)',
      desc: 'Prospectos, seguimiento por WhatsApp, llamadas y vinculación a cierres.',
      count: `${appState.clients.length} ${user?.isAdmin ? 'prospectos' : 'mis clientes'}`,
      icon: 'users',
      accent: 'bg-emerald-600 text-white',
    },
  ];

  const secondaryModules = [
    {
      route: 'dashboard',
      title: 'Dashboard y Comisiones',
      desc: user?.isAdmin
        ? 'Métricas globales, operaciones por asesor y comisiones Quorum.'
        : 'Tu resumen personal de cierres y comisiones ganadas.',
      icon: 'bar-chart-3',
    },
    {
      route: 'history',
      title: 'Histórico de Cerradas',
      desc: `${historicProps.length} propiedades vendidas, rentadas o retiradas.`,
      icon: 'archive',
    },
    {
      route: 'portals',
      title: 'Control de Portales',
      desc: 'Revisa dónde está publicada cada propiedad y dónde falta anunciar.',
      icon: 'share-2',
    },
  ];

  root.innerHTML = `
    <div class="space-y-6">
      <!-- Encabezado de Bienvenida estilo Apple -->
      <section class="apple-card p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div>
          <p class="text-xs font-semibold uppercase tracking-wider text-quorum-gold capitalize">${escapeHtml(todayText)}</p>
          <h2 class="text-2xl sm:text-3xl font-bold tracking-tight text-quorum-navy mt-1">
            Hola, ${escapeHtml(firstName)}
          </h2>
          <p class="text-sm text-apple-muted mt-1.5 max-w-xl">
            Panel operativo de <strong>Quorum Inmobiliaria</strong>. Selecciona un módulo para consultar propiedades, ubicar en el mapa o dar seguimiento a tus operaciones.
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2.5">
          <button id="home-btn-wa-lead" type="button" class="btn-whatsapp">
            <i data-lucide="message-circle-plus" class="w-4 h-4"></i>
            Capturar Lead WA
          </button>
          <button id="home-btn-new-prop" type="button" class="btn-primary">
            <i data-lucide="plus-circle" class="w-4 h-4"></i>
            Registrar Propiedad
          </button>
          <button id="home-btn-open-map" type="button" class="btn-secondary">
            <i data-lucide="map" class="w-4 h-4"></i>
            Ver Mapa Morelia
          </button>
        </div>
      </section>

      ${
        retiroAlertas.length
          ? `
        <section class="rounded-2xl border border-amber-200 bg-amber-50/90 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-start gap-3">
            <i data-lucide="alert-triangle" class="w-5 h-5 text-amber-600 shrink-0 mt-0.5"></i>
            <div>
              <p class="text-sm font-semibold text-amber-900">
                ${retiroAlertas.length} ${retiroAlertas.length === 1 ? 'propiedad cerrada aún tiene anuncios o lona activos' : 'propiedades cerradas aún tienen anuncios o lonas activos'}
              </p>
              <p class="text-xs text-amber-800 mt-0.5">
                Recuerda dar de baja las publicaciones de propiedades vendidas o rentadas para cumplir las reglas de Quorum.
              </p>
            </div>
          </div>
          <button id="home-btn-retire-alert" type="button" class="btn-secondary text-xs shrink-0 border-amber-300 text-amber-900">
            Revisar en Portales
          </button>
        </section>`
          : ''
      }

      <!-- 4 Módulos Principales (Migración y Evolución AppSheet) -->
      <section aria-label="Módulos principales">
        <div class="flex items-center justify-between mb-3.5">
          <h3 class="text-sm font-semibold uppercase tracking-wider text-apple-muted">Accesos Principales</h3>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          ${mainModules
            .map(
              (m) => `
            <button type="button" data-home-route="${m.route}" class="apple-card apple-card-interactive p-5 text-left flex flex-col justify-between min-h-[172px] group">
              <div class="flex items-start justify-between gap-3">
                <div class="w-12 h-12 rounded-2xl ${m.accent} flex items-center justify-center shadow-sm">
                  <i data-lucide="${m.icon}" class="w-6 h-6"></i>
                </div>
                <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-quorum-navy">
                  ${escapeHtml(m.count)}
                </span>
              </div>
              <div class="mt-4">
                <div class="flex items-center justify-between">
                  <h4 class="text-base font-bold text-quorum-navy">${escapeHtml(m.title)}</h4>
                  <i data-lucide="arrow-up-right" class="w-4 h-4 text-apple-muted group-hover:text-quorum-navy transition"></i>
                </div>
                <p class="text-xs text-apple-muted mt-1 leading-relaxed">${escapeHtml(m.desc)}</p>
              </div>
            </button>`
            )
            .join('')}
        </div>
      </section>

      <!-- Resumen Rápido + Accesos Complementarios -->
      <section class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div class="apple-card p-5 lg:col-span-1 flex flex-col justify-between">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-apple-muted">Pulso Comercial</p>
            <div class="mt-4 space-y-3.5">
              <div class="flex items-center justify-between">
                <span class="text-sm text-apple-muted">Operaciones cerradas</span>
                <span class="text-lg font-bold text-quorum-navy">${resumen.operacionesCerradas ?? 0}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-sm text-apple-muted">${user?.isAdmin ? 'Comisión Total' : 'Mi Comisión Acumulada'}</span>
                <span class="text-lg font-bold text-quorum-navy">${formatMXN(user?.isAdmin ? resumen.totalComisionesMXN : resumen.miComisionTotalMXN)}</span>
              </div>
              ${
                user?.isAdmin
                  ? `
                <div class="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span class="text-sm text-apple-muted">Comisión Inmobiliaria</span>
                  <span class="text-base font-bold text-quorum-gold">${formatMXN(resumen.comisionInmobiliariaMXN)}</span>
                </div>`
                  : ''
              }
            </div>
          </div>
          <button type="button" data-home-route="dashboard" class="btn-secondary w-full mt-5 text-xs">
            Abrir Dashboard completo
          </button>
        </div>

        <div class="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
          ${secondaryModules
            .map(
              (m) => `
            <button type="button" data-home-route="${m.route}" class="apple-card apple-card-interactive p-5 text-left flex flex-col justify-between">
              <div class="w-10 h-10 rounded-xl bg-slate-100 text-quorum-navy flex items-center justify-center">
                <i data-lucide="${m.icon}" class="w-5 h-5"></i>
              </div>
              <div class="mt-5">
                <h4 class="text-sm font-bold text-quorum-navy">${escapeHtml(m.title)}</h4>
                <p class="text-xs text-apple-muted mt-1 leading-relaxed">${escapeHtml(m.desc)}</p>
              </div>
            </button>`
            )
            .join('')}
        </div>
      </section>
    </div>
  `;

  root.querySelectorAll('[data-home-route]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.homeRoute));
  });
  root.querySelector('#home-btn-wa-lead')?.addEventListener('click', () => openQuickWhatsAppLead?.());
  root.querySelector('#home-btn-new-prop')?.addEventListener('click', () => openPropertyForm(null));
  root.querySelector('#home-btn-open-map')?.addEventListener('click', () => navigate('map'));
  root.querySelector('#home-btn-retire-alert')?.addEventListener('click', () => navigate('portals'));

  refreshIcons(root);
}
