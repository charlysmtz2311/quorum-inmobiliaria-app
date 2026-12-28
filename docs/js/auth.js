/**
 * ============================================================================
 * QUORUM INMOBILIARIA — AUTENTICACIÓN GOOGLE SIGN-IN Y LISTA BLANCA (auth.js)
 * ============================================================================
 */

import { getGoogleClientId, saveGoogleClientId } from './config.js';
import { apiPost, pingApi } from './api.js';
import { appState, hydrateBootstrap, buildDemoBootstrap, setDemoOpsStore } from './state.js';
import { showToast, getInitials, refreshIcons } from './ui.js';

let onAuthenticatedCallback = null;

export function initAuth(onAuthenticated) {
  onAuthenticatedCallback = onAuthenticated;

  checkBackendHealth();
  setupConfigPanel();
  setupDemoButtons();
  setupLogoutButtons();

  // Intentar reanudar sesión de Google guardada en sessionStorage
  const savedToken = sessionStorage.getItem('quorum_id_token');
  if (savedToken) {
    authenticateWithGoogleToken(savedToken, true);
  } else {
    renderGoogleSignInButton();
  }
}

async function checkBackendHealth() {
  const badge = document.getElementById('api-status-badge');
  if (!badge) return;
  try {
    const res = await pingApi();
    if (res?.ok) {
      badge.className = 'mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/80';
      badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500"></span> API Quorum en línea (v${res.data?.version || '2.0'})`;
      return;
    }
    throw new Error('Respuesta inesperada');
  } catch (err) {
    badge.className = 'mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200/80';
    badge.innerHTML = '<span class="w-2 h-2 rounded-full bg-amber-500"></span> Sin conexión directa al API (verifica despliegue)';
  }
}

function setupConfigPanel() {
  const input = document.getElementById('input-google-client-id');
  const saveBtn = document.getElementById('btn-save-client-id');
  if (!input || !saveBtn) return;

  input.value = getGoogleClientId();
  saveBtn.addEventListener('click', () => {
    const val = input.value.trim();
    if (val && !val.endsWith('.apps.googleusercontent.com')) {
      showToast('El Client ID debe terminar en .apps.googleusercontent.com', 'error');
      return;
    }
    saveGoogleClientId(val);
    showToast('Google Client ID guardado. Activando botón de acceso...');
    renderGoogleSignInButton();
  });
}

function setupDemoButtons() {
  document.getElementById('btn-demo-admin')?.addEventListener('click', () => enterDemoMode('ADMIN'));
  document.getElementById('btn-demo-asesor')?.addEventListener('click', () => enterDemoMode('ASESOR'));
}

function setupLogoutButtons() {
  const handleLogout = () => {
    sessionStorage.removeItem('quorum_id_token');
    appState.idToken = null;
    appState.user = null;
    appState.demoMode = false;
    if (window.google?.accounts?.id) {
      window.google.accounts.id.disableAutoSelect();
    }
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
    hideAuthError();
    renderGoogleSignInButton();
    showToast('Sesión cerrada correctamente.', 'info');
  };

  document.getElementById('btn-logout')?.addEventListener('click', handleLogout);
  document.getElementById('btn-logout-mobile')?.addEventListener('click', handleLogout);
}

export function renderGoogleSignInButton(retries = 0) {
  const btnContainer = document.getElementById('google-signin-btn');
  const missingNote = document.getElementById('google-client-missing-note');
  if (!btnContainer) return;

  const clientId = getGoogleClientId();
  if (!clientId) {
    btnContainer.innerHTML = '';
    missingNote?.classList.remove('hidden');
    const details = document.getElementById('client-id-config-panel');
    if (details) details.open = true;
    return;
  }

  missingNote?.classList.add('hidden');

  if (!window.google?.accounts?.id) {
    if (retries < 25) {
      setTimeout(() => renderGoogleSignInButton(retries + 1), 200);
    }
    return;
  }

  btnContainer.innerHTML = '';
  window.google.accounts.id.initialize({
    client_id: clientId,
    callback: (response) => {
      if (response?.credential) {
        authenticateWithGoogleToken(response.credential, false);
      }
    },
    auto_select: false,
    cancel_on_tap_outside: true,
  });

  window.google.accounts.id.renderButton(btnContainer, {
    theme: 'filled_blue',
    size: 'large',
    shape: 'pill',
    text: 'signin_with',
    locale: 'es_419',
    width: 310,
  });
}

async function authenticateWithGoogleToken(idToken, silentRestore = false) {
  hideAuthError();
  const btnContainer = document.getElementById('google-signin-btn');
  if (btnContainer) {
    btnContainer.innerHTML = `
      <div class="inline-flex items-center gap-2.5 text-sm font-medium text-quorum-navy py-2">
        <span class="w-4 h-4 border-2 border-quorum-navy border-t-transparent rounded-full animate-spin"></span>
        Validando acceso autorizado en Quorum...
      </div>`;
  }

  try {
    appState.demoMode = false;
    appState.idToken = idToken;

    const bootstrapData = await apiPost('bootstrap', {}, idToken);
    sessionStorage.setItem('quorum_id_token', idToken);
    hydrateBootstrap(bootstrapData);

    enterAuthenticatedShell();
    if (!silentRestore) {
      showToast(`Bienvenido, ${appState.user.UserName}`);
    }
  } catch (err) {
    sessionStorage.removeItem('quorum_id_token');
    appState.idToken = null;
    appState.user = null;
    renderGoogleSignInButton();

    if (!silentRestore || err.code?.startsWith('FORBIDDEN')) {
      showAuthError(err.message || 'No fue posible validar tu cuenta de Google.');
    }
  }
}

function enterDemoMode(role) {
  hideAuthError();
  appState.demoMode = true;
  appState.idToken = 'DEMO_TOKEN';
  const demoData = buildDemoBootstrap(role);
  setDemoOpsStore(demoData._demoAllOps);
  hydrateBootstrap(demoData);
  enterAuthenticatedShell();
  showToast(`Vista previa activa como ${role === 'ADMIN' ? 'Administrador' : 'Asesor'}.`, 'info');
}

function enterAuthenticatedShell() {
  const user = appState.user;
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app-shell').classList.remove('hidden');

  // Datos del perfil en sidebar
  const avatar = document.getElementById('user-avatar');
  if (avatar) {
    if (user.Foto_Perfil_URL) {
      avatar.innerHTML = `<img src="${user.Foto_Perfil_URL}" alt="${user.UserName}" class="w-full h-full object-cover">`;
    } else {
      avatar.textContent = getInitials(user.UserName);
    }
  }

  const nameEl = document.getElementById('user-name');
  const roleEl = document.getElementById('user-role-badge');
  if (nameEl) nameEl.textContent = user.UserName;
  if (roleEl) {
    roleEl.textContent = user.isAdmin ? 'Administrador · Acceso total' : 'Asesor · Vista personal';
  }

  // Mostrar/ocultar sección de Administración según rol
  document.getElementById('nav-admin-section')?.classList.toggle('hidden', !user.isAdmin);
  document.getElementById('demo-banner-sidebar')?.classList.toggle('hidden', !appState.demoMode);

  refreshIcons();
  if (typeof onAuthenticatedCallback === 'function') {
    onAuthenticatedCallback();
  }
}

function showAuthError(msg) {
  const box = document.getElementById('auth-error-box');
  const text = document.getElementById('auth-error-text');
  if (!box || !text) return;
  text.textContent = msg;
  box.classList.remove('hidden');
  refreshIcons(box);
}

function hideAuthError() {
  document.getElementById('auth-error-box')?.classList.add('hidden');
}
