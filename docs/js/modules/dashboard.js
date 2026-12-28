/**
 * ============================================================================
 * QUORUM INMOBILIARIA — DASHBOARD ANALÍTICO Y COMISIONES (modules/dashboard.js)
 * ============================================================================
 * Respeta privacidad estricta por rol:
 * - ADMIN: Resumen General (Operaciones, Total Comisiones, Comisión Inmobiliaria),
 *   Operaciones por Asesor, Ventas por Asesor (suma comisión) y Qué se vende más.
 * - ASESOR: Sus operaciones cerradas, SU comisión personal y Qué se vende más.
 */

import { appState } from '../state.js';
import { apiPost } from '../api.js';
import { escapeHtml, formatMXN, formatDateES, showToast, refreshIcons } from '../ui.js';

let chartInstances = [];

export function destroyDashboardCharts() {
  chartInstances.forEach((c) => {
    try { c.destroy(); } catch (_) {}
  });
  chartInstances = [];
}

export function renderDashboardView(root) {
  destroyDashboardCharts();

  const user = appState.user;
  const dash = appState.dashboard || {};
  const resumen = dash.resumenGeneral || {};
  const filters = appState.dashboardFilters;

  const kpis = user.isAdmin
    ? [
        {
          label: 'Operaciones Cerradas',
          value: String(resumen.operacionesCerradas ?? 0),
          sub: `${resumen.ventasCerradas ?? 0} ventas · ${resumen.rentasCerradas ?? 0} rentas`,
          icon: 'check-circle-2',
          highlight: false,
        },
        {
          label: 'Total Comisiones',
          value: formatMXN(resumen.totalComisionesMXN),
          sub: `Volumen cerrado: ${formatMXN(resumen.volumenCerradoMXN)}`,
          icon: 'wallet',
          highlight: false,
        },
        {
          label: 'Comisión Inmobiliaria',
          value: formatMXN(resumen.comisionInmobiliariaMXN),
          sub: 'Ingreso neto Quorum Inmobiliaria',
          icon: 'landmark',
          highlight: true,
        },
        {
          label: 'Catálogo Activo',
          value: String(resumen.propiedadesActivas ?? 0),
          sub: `${resumen.clientesTotales ?? 0} prospectos en CRM`,
          icon: 'building-2',
          highlight: false,
        },
      ]
    : [
        {
          label: 'Mis Operaciones Cerradas',
          value: String(resumen.operacionesCerradas ?? 0),
          sub: `${resumen.ventasCerradas ?? 0} ventas · ${resumen.rentasCerradas ?? 0} rentas`,
          icon: 'check-circle-2',
          highlight: false,
        },
        {
          label: 'Mi Comisión Total',
          value: formatMXN(resumen.miComisionTotalMXN),
          sub: 'Solo visible para tu cuenta',
          icon: 'wallet',
          highlight: true,
        },
        {
          label: 'Volumen Cerrado',
          value: formatMXN(resumen.volumenCerradoMXN),
          sub: 'Valor acumulado de tus cierres',
          icon: 'trending-up',
          highlight: false,
        },
        {
          label: 'Mis Clientes CRM',
          value: String(resumen.misClientes ?? 0),
          sub: `${resumen.propiedadesActivas ?? 0} propiedades activas`,
          icon: 'users',
          highlight: false,
        },
      ];

  const ops = dash.operaciones || [];

  root.innerHTML = `
    <div class="space-y-6">
      <!-- Barra de Filtros de Periodo y Asesor -->
      <section class="apple-card p-4 sm:p-5">
        <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
            <div>
              <label for="dash-date-start" class="apple-label">Fecha inicio</label>
              <input id="dash-date-start" type="date" class="apple-input py-2 text-sm" value="${escapeHtml(filters.fechaInicio)}">
            </div>
            <div>
              <label for="dash-date-end" class="apple-label">Fecha fin</label>
              <input id="dash-date-end" type="date" class="apple-input py-2 text-sm" value="${escapeHtml(filters.fechaFin)}">
            </div>
            ${
              user.isAdmin
                ? `
              <div>
                <label for="dash-advisor-filter" class="apple-label">Asesor</label>
                <select id="dash-advisor-filter" class="apple-input py-2 text-sm">
                  <option value="">Todos los asesores</option>
                  ${appState.advisors
                    .map(
                      (a) =>
                        `<option value="${escapeHtml(a.UserId)}" ${filters.asesorId === a.UserId ? 'selected' : ''}>${escapeHtml(a.UserName)}</option>`
                    )
                    .join('')}
                </select>
              </div>`
                : `
              <div class="flex items-end">
                <div class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-apple-muted flex items-center gap-2">
                  <i data-lucide="lock" class="w-3.5 h-3.5 text-quorum-navy"></i>
                  <span>Mostrando únicamente tus métricas</span>
                </div>
              </div>`
            }
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <div class="segmented-control" role="group" aria-label="Atajos de periodo">
              <button type="button" class="segmented-btn" data-preset="month">Este mes</button>
              <button type="button" class="segmented-btn" data-preset="quarter">Trimestre</button>
              <button type="button" class="segmented-btn" data-preset="year">Año</button>
              <button type="button" class="segmented-btn" data-preset="all">Todo</button>
            </div>
            <button id="dash-apply-btn" type="button" class="btn-primary py-2 px-4 text-xs sm:text-sm">
              <i data-lucide="filter" class="w-4 h-4"></i>
              Aplicar
            </button>
          </div>
        </div>
      </section>

      <!-- Tarjetas Resumen General -->
      <section class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        ${kpis
          .map(
            (k) => `
          <div class="apple-card p-5 ${k.highlight ? 'bg-quorum-navy text-white border-quorum-navy' : ''}">
            <div class="flex items-center justify-between">
              <p class="text-xs font-semibold uppercase tracking-wider ${k.highlight ? 'text-quorum-gold' : 'text-apple-muted'}">${escapeHtml(k.label)}</p>
              <div class="w-9 h-9 rounded-xl ${k.highlight ? 'bg-white/10 text-quorum-gold' : 'bg-slate-100 text-quorum-navy'} flex items-center justify-center">
                <i data-lucide="${k.icon}" class="w-4 h-4"></i>
              </div>
            </div>
            <p class="text-2xl sm:text-3xl font-bold tracking-tight mt-3 ${k.highlight ? 'text-white' : 'text-quorum-navy'}">${escapeHtml(k.value)}</p>
            <p class="text-xs mt-1.5 ${k.highlight ? 'text-slate-300' : 'text-apple-muted'}">${escapeHtml(k.sub)}</p>
          </div>`
          )
          .join('')}
      </section>

      <!-- Gráficas Analíticas -->
      <section class="grid grid-cols-1 ${user.isAdmin ? 'lg:grid-cols-2' : ''} gap-5">
        <!-- Qué se vende más (por tipo de inmueble) -->
        <div class="apple-card p-5 sm:p-6">
          <div class="flex items-center justify-between mb-4">
            <div>
              <h3 class="text-base font-bold text-quorum-navy">Qué se vende más</h3>
              <p class="text-xs text-apple-muted">Operaciones cerradas por tipo de inmueble</p>
            </div>
            <span class="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-quorum-navy">7 categorías</span>
          </div>
          <div class="h-72 relative">
            <canvas id="chart-by-type"></canvas>
          </div>
        </div>

        ${
          user.isAdmin
            ? `
          <!-- Operaciones por Asesor -->
          <div class="apple-card p-5 sm:p-6">
            <div class="flex items-center justify-between mb-4">
              <div>
                <h3 class="text-base font-bold text-quorum-navy">Operaciones por Asesor</h3>
                <p class="text-xs text-apple-muted">Cantidad de cierres realizados en el periodo</p>
              </div>
            </div>
            <div class="h-72 relative">
              <canvas id="chart-ops-advisor"></canvas>
            </div>
          </div>

          <!-- Ventas por Asesor (Suma de comisión total) -->
          <div class="apple-card p-5 sm:p-6 lg:col-span-2">
            <div class="flex items-center justify-between mb-4">
              <div>
                <h3 class="text-base font-bold text-quorum-navy">Ventas por Asesor (Suma de Comisión Total)</h3>
                <p class="text-xs text-apple-muted">Comisión bruta generada por asesor en MXN</p>
              </div>
              <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-quorum-goldLight text-quorum-navy border border-quorum-gold/40">Vista Admin</span>
            </div>
            <div class="h-72 relative">
              <canvas id="chart-comm-advisor"></canvas>
            </div>
          </div>`
            : ''
        }
      </section>

      <!-- Tabla de Operaciones Cerradas del Periodo -->
      <section class="apple-card overflow-hidden">
        <div class="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 class="text-base font-bold text-quorum-navy">Historial de Operaciones del Periodo</h3>
            <p class="text-xs text-apple-muted">${ops.length} ${ops.length === 1 ? 'operación encontrada' : 'operaciones encontradas'}</p>
          </div>
        </div>
        ${
          ops.length
            ? `
          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead class="bg-slate-50/80 text-xs uppercase tracking-wider text-apple-muted border-b border-slate-100">
                <tr>
                  <th class="px-5 py-3 font-semibold">Fecha</th>
                  <th class="px-5 py-3 font-semibold">Propiedad</th>
                  <th class="px-5 py-3 font-semibold">Cliente</th>
                  <th class="px-5 py-3 font-semibold">Tipo</th>
                  ${user.isAdmin ? '<th class="px-5 py-3 font-semibold">Asesor</th>' : ''}
                  <th class="px-5 py-3 font-semibold text-right">Cierre MXN</th>
                  <th class="px-5 py-3 font-semibold text-right">${user.isAdmin ? 'Com. Total' : 'Mi Comisión'}</th>
                  ${user.isAdmin ? '<th class="px-5 py-3 font-semibold text-right">Com. Quorum</th>' : ''}
                  <th class="px-5 py-3 font-semibold">Cobro</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${ops
                  .map(
                    (o) => `
                  <tr class="hover:bg-slate-50/60 transition">
                    <td class="px-5 py-3.5 whitespace-nowrap text-xs text-apple-muted">${escapeHtml(formatDateES(o.Fecha_Cierre))}</td>
                    <td class="px-5 py-3.5 font-medium text-quorum-navy max-w-[240px] truncate">${escapeHtml(o._meta?.propiedadTitulo || o.ID_Propiedad)}</td>
                    <td class="px-5 py-3.5 text-slate-700 whitespace-nowrap">${escapeHtml(o._meta?.clienteNombre || o.ID_Cliente)}</td>
                    <td class="px-5 py-3.5 whitespace-nowrap">
                      <span class="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-quorum-navy">${escapeHtml(o.Tipo_Operacion)} · ${escapeHtml(o.Tipo_Inmueble_Snap)}</span>
                    </td>
                    ${user.isAdmin ? `<td class="px-5 py-3.5 whitespace-nowrap text-slate-700">${escapeHtml(o._meta?.asesorCierreNombre || o.ID_Asesor_Cierre)}</td>` : ''}
                    <td class="px-5 py-3.5 whitespace-nowrap text-right font-semibold text-quorum-navy">${formatMXN(o.Precio_Cierre_MXN)}</td>
                    <td class="px-5 py-3.5 whitespace-nowrap text-right font-semibold text-emerald-700">${formatMXN(user.isAdmin ? o.Comision_Total_MXN : o.Mi_Comision_MXN)}</td>
                    ${user.isAdmin ? `<td class="px-5 py-3.5 whitespace-nowrap text-right font-semibold text-quorum-gold">${formatMXN(o.Comision_Inmobiliaria_MXN)}</td>` : ''}
                    <td class="px-5 py-3.5 whitespace-nowrap">
                      <span class="text-xs px-2.5 py-0.5 rounded-full font-medium ${o.Estatus_Cobro === 'Cobrada' || o.Estatus_Cobro === 'Liquidada a Asesor' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}">${escapeHtml(o.Estatus_Cobro || 'Pendiente')}</span>
                    </td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>`
            : `
          <div class="p-10 text-center">
            <i data-lucide="bar-chart-2" class="w-10 h-10 text-slate-300 mx-auto mb-3"></i>
            <p class="text-sm font-semibold text-quorum-navy">Sin operaciones cerradas en este periodo</p>
            <p class="text-xs text-apple-muted mt-1">Amplía el rango de fechas o registra un cierre desde una propiedad disponible.</p>
          </div>`
        }
      </section>
    </div>
  `;

  // Eventos de filtros
  const applyFilters = async () => {
    const start = root.querySelector('#dash-date-start')?.value || '';
    const end = root.querySelector('#dash-date-end')?.value || '';
    const asesorId = user.isAdmin ? (root.querySelector('#dash-advisor-filter')?.value || '') : '';

    appState.dashboardFilters = { fechaInicio: start, fechaFin: end, asesorId };
    try {
      const data = await apiPost('get_dashboard', appState.dashboardFilters);
      appState.dashboard = data;
      renderDashboardView(root);
    } catch (err) {
      showToast(err.message || 'Error actualizando el Dashboard.', 'error');
    }
  };

  root.querySelector('#dash-apply-btn')?.addEventListener('click', applyFilters);

  root.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      let s = '';
      let e = toISO(now);
      if (btn.dataset.preset === 'month') {
        s = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
      } else if (btn.dataset.preset === 'quarter') {
        const q = new Date(now);
        q.setMonth(q.getMonth() - 3);
        s = toISO(q);
      } else if (btn.dataset.preset === 'year') {
        s = `${now.getFullYear()}-01-01`;
      } else {
        s = '';
        e = '';
      }
      root.querySelector('#dash-date-start').value = s;
      root.querySelector('#dash-date-end').value = e;
      applyFilters();
    });
  });

  renderCharts(dash, user);
  refreshIcons(root);
}

function renderCharts(dash, user) {
  if (!window.Chart) return;

  const commonFont = { family: 'Inter, -apple-system, sans-serif', size: 12 };

  // 1. Qué se vende más (por tipo de inmueble)
  const typeCanvas = document.getElementById('chart-by-type');
  if (typeCanvas) {
    const rows = dash.queSeVendeMas || [];
    chartInstances.push(
      new window.Chart(typeCanvas, {
        type: 'bar',
        data: {
          labels: rows.map((r) => r.tipo),
          datasets: [
            {
              label: 'Operaciones',
              data: rows.map((r) => r.operaciones),
              backgroundColor: ['#0F223D', '#C5A059', '#0071E3', '#3B5B8A', '#64748B', '#10B981', '#94A3B8'],
              borderRadius: 8,
              maxBarThickness: 28,
            },
          ],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
          },
          scales: {
            x: { beginAtZero: true, ticks: { precision: 0, font: commonFont }, grid: { color: 'rgba(15,34,61,0.06)' } },
            y: { ticks: { font: commonFont }, grid: { display: false } },
          },
        },
      })
    );
  }

  if (!user.isAdmin) return;

  const advisorsData = dash.operacionesPorAsesor || [];

  // 2. Operaciones por Asesor
  const opsCanvas = document.getElementById('chart-ops-advisor');
  if (opsCanvas) {
    chartInstances.push(
      new window.Chart(opsCanvas, {
        type: 'bar',
        data: {
          labels: advisorsData.length ? advisorsData.map((a) => a.nombre) : ['Sin datos'],
          datasets: [
            {
              label: 'Operaciones cerradas',
              data: advisorsData.length ? advisorsData.map((a) => a.operaciones) : [0],
              backgroundColor: '#0F223D',
              borderRadius: 10,
              maxBarThickness: 42,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { precision: 0, font: commonFont }, grid: { color: 'rgba(15,34,61,0.06)' } },
            x: { ticks: { font: commonFont }, grid: { display: false } },
          },
        },
      })
    );
  }

  // 3. Ventas por Asesor (Suma de comisión total MXN)
  const commCanvas = document.getElementById('chart-comm-advisor');
  if (commCanvas) {
    chartInstances.push(
      new window.Chart(commCanvas, {
        type: 'bar',
        data: {
          labels: advisorsData.length ? advisorsData.map((a) => a.nombre) : ['Sin datos'],
          datasets: [
            {
              label: 'Comisión Total (MXN)',
              data: advisorsData.length ? advisorsData.map((a) => a.comisionTotalMXN) : [0],
              backgroundColor: '#C5A059',
              borderRadius: 10,
              maxBarThickness: 48,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => `Comisión: ${formatMXN(ctx.parsed.y)}`,
              },
            },
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                font: commonFont,
                callback: (v) => formatMXN(v),
              },
              grid: { color: 'rgba(15,34,61,0.06)' },
            },
            x: { ticks: { font: commonFont }, grid: { display: false } },
          },
        },
      })
    );
  }
}
