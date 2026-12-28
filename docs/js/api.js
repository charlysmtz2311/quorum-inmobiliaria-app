/**
 * ============================================================================
 * QUORUM INMOBILIARIA — CLIENTE HTTP PARA GOOGLE APPS SCRIPT (api.js)
 * ============================================================================
 * Envía peticiones POST con Content-Type: text/plain;charset=utf-8 para evitar
 * preflight CORS OPTIONS en Google Apps Script Web Apps.
 */

import { getApiUrl } from './config.js';
import { appState, demoMutate } from './state.js';

/**
 * Verifica que el backend de Apps Script esté en línea.
 */
export async function pingApi() {
  const url = `${getApiUrl()}?action=ping`;
  const res = await fetch(url, { method: 'GET', redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/**
 * Ejecuta cualquier acción autenticada contra Code.gs.
 * Si está activo el Modo Vista Previa Demo, opera sobre los datos locales en memoria.
 */
export async function apiPost(action, payload = {}, overrideToken = null) {
  if (appState.demoMode) {
    return demoMutate(action, payload);
  }

  const idToken = overrideToken || appState.idToken || sessionStorage.getItem('quorum_id_token') || '';
  const body = JSON.stringify({
    action,
    idToken,
    payload,
  });

  const res = await fetch(getApiUrl(), {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body,
  });

  if (!res.ok) {
    throw new Error(`Error de conexión con el servidor (${res.status}).`);
  }

  const json = await res.json();
  if (!json || json.ok !== true) {
    const err = new Error(json?.error?.message || 'Ocurrió un error al comunicarse con Quorum API.');
    err.code = json?.error?.code || 'API_ERROR';
    err.details = json?.error?.details || null;
    throw err;
  }

  return json.data;
}
