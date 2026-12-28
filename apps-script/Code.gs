/**
 * ============================================================================
 * QUORUM INMOBILIARIA — ROUTER PRINCIPAL HTTP API (Code.gs)
 * ============================================================================
 * Endpoints:
 *  - GET  ?action=ping                         → Healthcheck público
 *  - POST (Content-Type: text/plain)           → Todas las acciones autenticadas + Webhook
 *
 * Nota CORS: El frontend en GitHub Pages envía POST con Content-Type: text/plain;charset=utf-8
 * y el JSON serializado en el cuerpo para evitar solicitudes preflight OPTIONS en Apps Script.
 */

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = String(params.action || 'ping').trim();

    if (action === 'ping') {
      return jsonResponse_(true, {
        service: CONFIG.APP_NAME,
        version: CONFIG.APP_VERSION,
        status: 'online',
        timestamp: nowISO_(),
      });
    }

    // Consultas GET autenticadas pasando ?idToken=...
    const user = authenticateRequest_(params.idToken || '');
    const result = dispatchAuthenticatedAction_(action, user, params);
    return jsonResponse_(true, result);
  } catch (err) {
    return handleApiException_(err);
  }
}

function doPost(e) {
  try {
    const rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body;
    try {
      body = JSON.parse(rawBody);
    } catch (parseErr) {
      throw createApiError_('BAD_REQUEST', 'Cuerpo JSON inválido en la solicitud.');
    }

    const action = String(body.action || '').trim();
    const payload = body.payload || {};

    if (!action) {
      throw createApiError_('BAD_REQUEST', 'Falta el parámetro "action".');
    }

    // Ruta pública protegida por WEBHOOK_SECRET (Kommo CRM / WhatsApp API / Make / n8n)
    if (action === 'webhook_whatsapp_lead') {
      const webhookResult = handleWhatsAppWebhook_(payload);
      return jsonResponse_(true, webhookResult);
    }

    // Todas las demás acciones requieren Google Sign-In válido + estar en lista blanca `Asesores`
    const user = authenticateRequest_(body.idToken || '');
    const result = dispatchAuthenticatedAction_(action, user, payload);
    return jsonResponse_(true, result);
  } catch (err) {
    return handleApiException_(err);
  }
}

/**
 * Despachador central de acciones autenticadas.
 */
function dispatchAuthenticatedAction_(action, user, payload) {
  switch (action) {
    // ── SESIÓN Y CARGA INICIAL UNIFICADA (1 solo request rápido) ──
    case 'auth_verify':
      return { user: user };

    case 'bootstrap':
      return {
        user: user,
        catalogs: getCatalogsConfig_(),
        properties: listProperties_(user, { scope: 'all' }),
        photos: listPhotos_(user, null),
        portals: listPortals_(user, null),
        clients: listClients_(user, {}),
        owners: listOwners_(user),
        followUps: listFollowUps_(user, null),
        legalFiles: listLegalFiles_(user, null),
        rentals: listRentals_(user),
        advisors: listAdvisors_(user),
        dashboard: getDashboardData_(user, payload || {}),
      };

    // ── PROPIEDADES ──
    case 'list_properties':
      return { properties: listProperties_(user, payload) };
    case 'save_property':
      return saveProperty_(user, payload);
    case 'update_property_status':
      return updatePropertyStatus_(user, payload);
    case 'delete_property':
      return deleteProperty_(user, payload);

    // ── FOTOS ──
    case 'list_photos':
      return { photos: listPhotos_(user, payload.ID_Propiedad) };
    case 'save_photo':
      return savePhoto_(user, payload);
    case 'delete_photo':
      return deletePhoto_(user, payload);

    // ── PUBLICACIONES EN PORTALES ──
    case 'list_portals':
      return { portals: listPortals_(user, payload.ID_Propiedad) };
    case 'upsert_portal':
      return upsertPortalStatus_(user, payload);
    case 'bulk_retire_portals':
      return bulkRetirePortals_(user, payload);

    // ── CRM CLIENTES, PROPIETARIOS, SEGUIMIENTOS Y WHATSAPP ──
    case 'list_clients':
      return { clients: listClients_(user, payload) };
    case 'save_client':
      return saveClient_(user, payload);
    case 'delete_client':
      return deleteClient_(user, payload);
    case 'quick_whatsapp_lead':
      return quickCaptureWhatsAppLead_(user, payload);

    case 'list_owners':
      return { owners: listOwners_(user) };
    case 'save_owner':
      return saveOwner_(user, payload);

    case 'list_followups':
      return { followUps: listFollowUps_(user, payload.ID_Cliente) };
    case 'save_followup':
      return saveFollowUp_(user, payload);

    // ── CIERRES, COMISIONES Y DASHBOARD ──
    case 'close_operation':
      return closeOperation_(user, payload);
    case 'update_operation_payment':
      return updateOperationPayment_(user, payload);
    case 'get_dashboard':
      return getDashboardData_(user, payload);

    // ── EXPEDIENTE LEGAL Y CONTROL DE RENTAS ──
    case 'list_legal_files':
      return { legalFiles: listLegalFiles_(user, payload.ID_Propiedad) };
    case 'save_legal_file':
      return saveLegalFile_(user, payload);

    case 'list_rentals':
      return { rentals: listRentals_(user) };
    case 'save_rental':
      return saveRental_(user, payload);

    // ── ASESORES / CONTROL DE ACCESO (ADMIN) ──
    case 'list_advisors':
      return { advisors: listAdvisors_(user) };
    case 'save_advisor':
      return saveAdvisor_(user, payload);

    // ── ADMINISTRACIÓN DE CACHÉ ──
    case 'clear_cache':
      requireAdmin_(user);
      invalidateCache_(Object.keys(SHEETS).map(function (k) { return SHEETS[k]; }));
      return { cleared: true };

    default:
      throw createApiError_('UNKNOWN_ACTION', 'Acción no reconocida: ' + action);
  }
}

/**
 * Respuesta JSON estándar para Apps Script Web App.
 */
function jsonResponse_(ok, data, errorObj) {
  const envelope = {
    ok: ok,
    data: ok ? data : null,
    error: ok ? null : errorObj,
    meta: {
      timestamp: nowISO_(),
      version: CONFIG.APP_VERSION,
    },
  };
  return ContentService
    .createTextOutput(JSON.stringify(envelope))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Convierte excepciones en respuestas JSON limpias sin exponer stack traces internos.
 */
function handleApiException_(err) {
  const code = (err && err.apiCode) ? err.apiCode : 'INTERNAL_ERROR';
  const message = (err && err.message) ? err.message : 'Error interno del servidor.';
  Logger.log('[Quorum API Error] ' + code + ': ' + message);
  return jsonResponse_(false, null, {
    code: code,
    message: message,
    details: (err && err.details) || null,
  });
}
