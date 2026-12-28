/**
 * ============================================================================
 * QUORUM INMOBILIARIA — AUTENTICACIÓN GOOGLE SIGN-IN Y ROLES (Auth.gs)
 * ============================================================================
 * Política de acceso: LISTA BLANCA ESTRICTA.
 * Solo pueden ingresar usuarios cuyo correo de Google esté registrado
 * en la pestaña `Asesores` con `UserActive = TRUE`.
 */

/**
 * Valida un Google ID Token (JWT emitido por Google Identity Services)
 * usando el endpoint oficial tokeninfo y caché en memoria por 20 min.
 */
function verifyGoogleIdToken_(idToken) {
  if (!idToken || typeof idToken !== 'string') {
    throw createApiError_('UNAUTHORIZED', 'Sesión requerida. Inicia sesión con tu cuenta de Google.');
  }

  const tokenHash = Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idToken)
  ).slice(0, 40);
  const cacheKey = 'gid_' + tokenHash;
  const cache = CacheService.getScriptCache();
  const cached = cache.get(cacheKey);

  if (cached) {
    const parsed = JSON.parse(cached);
    if (parsed.exp && Number(parsed.exp) * 1000 > Date.now() + 15000) {
      return parsed;
    }
  }

  const url = 'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken);
  const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  const status = res.getResponseCode();

  if (status !== 200) {
    throw createApiError_('UNAUTHORIZED', 'Tu sesión de Google expiró o no es válida. Vuelve a iniciar sesión.');
  }

  const info = JSON.parse(res.getContentText());

  // 1. Verificar que el correo esté verificado por Google
  if (String(info.email_verified) !== 'true' || !info.email) {
    throw createApiError_('UNAUTHORIZED', 'La cuenta de Google no tiene un correo verificado.');
  }

  // 2. Verificar que el token fue emitido específicamente para nuestra app (aud === GOOGLE_CLIENT_ID)
  const expectedClientId = getProp_('GOOGLE_CLIENT_ID', '');
  if (expectedClientId && !expectedClientId.startsWith('REEMPLAZAR_')) {
    if (info.aud !== expectedClientId) {
      throw createApiError_('UNAUTHORIZED', 'Token emitido para una aplicación no autorizada.');
    }
  }

  // 3. Verificar expiración
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = Number(info.exp || 0);
  if (expSec <= nowSec) {
    throw createApiError_('UNAUTHORIZED', 'Tu sesión de Google ha expirado. Inicia sesión nuevamente.');
  }

  const payload = {
    email: String(info.email).trim().toLowerCase(),
    name: info.name || '',
    picture: info.picture || '',
    sub: info.sub || '',
    exp: expSec,
  };

  const ttl = Math.min(CONFIG.TOKEN_CACHE_TTL_SECONDS, Math.max(60, expSec - nowSec - 15));
  cache.put(cacheKey, JSON.stringify(payload), ttl);
  return payload;
}

/**
 * Autentica la petición contra Google Sign-In y valida la lista blanca en `Asesores`.
 * Bloquea cualquier cuenta que no exista o tenga UserActive = FALSE.
 */
function authenticateRequest_(idToken) {
  const googleUser = verifyGoogleIdToken_(idToken);
  const advisors = getSheetObjects_(SHEETS.ASESORES, true);

  const match = advisors.find(function (row) {
    return String(row.UserEmail || '').trim().toLowerCase() === googleUser.email;
  });

  if (!match) {
    throw createApiError_(
      'FORBIDDEN_NOT_WHITELISTED',
      'Acceso restringido: el correo ' + googleUser.email + ' no está registrado en Quorum Inmobiliaria. Solicita tu alta a un administrador.'
    );
  }

  if (!toBool_(match.UserActive)) {
    throw createApiError_(
      'FORBIDDEN_INACTIVE',
      'Tu cuenta (' + googleUser.email + ') está desactivada. Contacta al administrador de Quorum Inmobiliaria.'
    );
  }

  // Registrar último acceso y foto de Google (con throttle de 60 min para mantener velocidad)
  touchAdvisorLastLogin_(match, googleUser.picture);

  const role = String(match.UserRole || 'ASESOR').trim().toUpperCase();
  return {
    UserId: String(match.UserId || '').trim(),
    UserEmail: String(match.UserEmail || '').trim().toLowerCase(),
    UserName: String(match.UserName || googleUser.name || '').trim(),
    UserRole: role === 'ADMIN' ? 'ADMIN' : 'ASESOR',
    isAdmin: role === 'ADMIN',
    UserActive: true,
    Telefono_WhatsApp: normalizePhoneMX_(match.Telefono_WhatsApp || CONFIG.OFFICIAL_WHATSAPP),
    Porcentaje_Comision_Base: toNumber_(match.Porcentaje_Comision_Base, 0.5),
    Foto_Perfil_URL: String(match.Foto_Perfil_URL || googleUser.picture || '').trim(),
  };
}

/**
 * Actualiza `Ultimo_Acceso` (y foto de Google si estaba vacía) máximo 1 vez por hora.
 */
function touchAdvisorLastLogin_(advisorRow, googlePicture) {
  try {
    const cache = CacheService.getScriptCache();
    const throttleKey = 'last_login_' + advisorRow.UserId;
    if (cache.get(throttleKey)) return;

    const patch = { Ultimo_Acceso: nowISO_() };
    if (!advisorRow.Foto_Perfil_URL && googlePicture) {
      patch.Foto_Perfil_URL = googlePicture;
    }
    updateRowById_(SHEETS.ASESORES, 'UserId', advisorRow.UserId, patch, false);
    cache.put(throttleKey, '1', 3600);
  } catch (err) {
    // No bloquear inicio de sesión si falla el registro de auditoría
    Logger.log('Advertencia touchAdvisorLastLogin_: ' + err.message);
  }
}

/**
 * Exige rol ADMIN para acciones administrativas.
 */
function requireAdmin_(user) {
  if (!user || !user.isAdmin) {
    throw createApiError_('FORBIDDEN', 'Esta acción solo está permitida para usuarios con rol ADMIN.');
  }
}

/**
 * Valida la clave secreta del webhook para integraciones externas (Kommo / WhatsApp API).
 */
function verifyWebhookSecret_(providedSecret) {
  const expected = getProp_('WEBHOOK_SECRET', '');
  if (!expected) {
    throw createApiError_('CONFIG_ERROR', 'WEBHOOK_SECRET no está configurado en Propiedades del Script.');
  }
  if (!providedSecret || String(providedSecret) !== String(expected)) {
    throw createApiError_('UNAUTHORIZED', 'Firma de webhook inválida.');
  }
}
