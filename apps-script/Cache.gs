/**
 * ============================================================================
 * QUORUM INMOBILIARIA — MOTOR DE DATOS, CACHÉ Y LOCKS (Cache.gs)
 * ============================================================================
 * Incluye caché chunked (soporta >100KB), LockService contra concurrencia
 * y operaciones CRUD seguras mapeadas por encabezado exacto.
 */

const CACHE_CHUNK_SIZE = 90000; // Límite de Apps Script es 100KB por clave

/**
 * Lee todos los registros de una pestaña como arreglo de objetos.
 * Usa CacheService para respuestas ultrarrápidas en lecturas repetidas.
 */
function getSheetObjects_(sheetName, useCache) {
  const shouldCache = useCache !== false;
  const cacheKey = 'sh_' + sheetName;

  if (shouldCache) {
    const cached = cacheGetLarge_(cacheKey);
    if (cached !== null) {
      return cached;
    }
  }

  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    throw createApiError_('SHEET_NOT_FOUND', 'No se encontró la pestaña: ' + sheetName);
  }

  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) {
    if (shouldCache) cachePutLarge_(cacheKey, [], CONFIG.CACHE_TTL_SECONDS);
    return [];
  }

  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values[0].map(function (h) { return String(h || '').trim(); });
  const rows = [];

  for (var i = 1; i < values.length; i++) {
    var raw = values[i];
    var hasContent = raw.some(function (cell) {
      return cell !== '' && cell !== null && cell !== undefined;
    });
    if (!hasContent) continue;

    var obj = { _rowNumber: i + 1 };
    for (var j = 0; j < headers.length; j++) {
      var key = headers[j];
      if (!key) continue;
      var cellVal = raw[j];
      if (cellVal instanceof Date) {
        obj[key] = formatSheetDate_(cellVal, key);
      } else {
        obj[key] = cellVal;
      }
    }
    rows.push(obj);
  }

  if (shouldCache) {
    cachePutLarge_(cacheKey, rows, CONFIG.CACHE_TTL_SECONDS);
  }
  return rows;
}

/**
 * Formatea objetos Date provenientes de Google Sheets de forma consistente.
 */
function formatSheetDate_(dateObj, colName) {
  const name = String(colName || '').toLowerCase();
  if (name.indexOf('hora') !== -1 || name.indexOf('acceso') !== -1 || name.indexOf('actualizacion') !== -1) {
    return Utilities.formatDate(dateObj, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
  }
  return Utilities.formatDate(dateObj, CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

/**
 * Guarda JSON grande en CacheService dividiéndolo en chunks <= 90KB.
 */
function cachePutLarge_(key, dataObj, ttlSeconds) {
  try {
    const cache = CacheService.getScriptCache();
    const json = JSON.stringify(dataObj);
    const totalChunks = Math.ceil(json.length / CACHE_CHUNK_SIZE) || 1;
    const payload = {};
    payload[key + '__meta'] = JSON.stringify({ chunks: totalChunks });
    for (var i = 0; i < totalChunks; i++) {
      payload[key + '__' + i] = json.slice(i * CACHE_CHUNK_SIZE, (i + 1) * CACHE_CHUNK_SIZE);
    }
    cache.putAll(payload, ttlSeconds || CONFIG.CACHE_TTL_SECONDS);
  } catch (err) {
    Logger.log('Cache put omitido para ' + key + ': ' + err.message);
  }
}

/**
 * Recupera JSON grande desde CacheService.
 */
function cacheGetLarge_(key) {
  try {
    const cache = CacheService.getScriptCache();
    const metaRaw = cache.get(key + '__meta');
    if (!metaRaw) return null;
    const meta = JSON.parse(metaRaw);
    const keys = [];
    for (var i = 0; i < meta.chunks; i++) {
      keys.push(key + '__' + i);
    }
    const parts = cache.getAll(keys);
    var full = '';
    for (var j = 0; j < keys.length; j++) {
      if (parts[keys[j]] === undefined || parts[keys[j]] === null) {
        return null;
      }
      full += parts[keys[j]];
    }
    return JSON.parse(full);
  } catch (err) {
    return null;
  }
}

/**
 * Invalida el caché de una o varias pestañas tras cualquier mutación.
 */
function invalidateCache_(sheetNames) {
  try {
    const list = Array.isArray(sheetNames) ? sheetNames : [sheetNames];
    const cache = CacheService.getScriptCache();
    const keysToRemove = [];
    list.forEach(function (name) {
      const base = 'sh_' + name;
      keysToRemove.push(base + '__meta');
      for (var i = 0; i < 8; i++) {
        keysToRemove.push(base + '__' + i);
      }
    });
    cache.removeAll(keysToRemove);
  } catch (err) {
    Logger.log('Error invalidando caché: ' + err.message);
  }
}

/**
 * Ejecuta una operación de escritura protegida por LockService.
 */
function withWriteLock_(fn) {
  const lock = LockService.getScriptLock();
  const acquired = lock.tryLock(15000);
  if (!acquired) {
    throw createApiError_('BUSY', 'El sistema está procesando otro guardado. Intenta de nuevo en unos segundos.');
  }
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

/**
 * Obtiene encabezados reales de una hoja (o usa SCHEMAS como respaldo).
 */
function getSheetHeaders_(sheet, sheetName) {
  const lastCol = Math.max(sheet.getLastColumn(), (SCHEMAS[sheetName] || []).length);
  const raw = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  return raw.map(function (h) { return String(h || '').trim(); }).filter(Boolean);
}

/**
 * Inserta una nueva fila mapeada por nombre de columna e invalida caché.
 */
function appendRowObject_(sheetName, obj) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw createApiError_('SHEET_NOT_FOUND', 'Pestaña no encontrada: ' + sheetName);

  const headers = getSheetHeaders_(sheet, sheetName);
  const rowArray = headers.map(function (col) {
    const val = obj[col];
    return val === undefined || val === null ? '' : val;
  });

  sheet.appendRow(rowArray);
  invalidateCache_(sheetName);
  return obj;
}

/**
 * Inserta múltiples filas en una sola llamada (más rápido para portales iniciales).
 */
function appendManyRowObjects_(sheetName, objects) {
  if (!objects || !objects.length) return [];
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw createApiError_('SHEET_NOT_FOUND', 'Pestaña no encontrada: ' + sheetName);

  const headers = getSheetHeaders_(sheet, sheetName);
  const matrix = objects.map(function (obj) {
    return headers.map(function (col) {
      const val = obj[col];
      return val === undefined || val === null ? '' : val;
    });
  });

  const startRow = sheet.getLastRow() + 1;
  sheet.getRange(startRow, 1, matrix.length, headers.length).setValues(matrix);
  invalidateCache_(sheetName);
  return objects;
}

/**
 * Actualiza una fila buscando por su llave primaria (idCol === idVal).
 */
function updateRowById_(sheetName, idCol, idVal, patchObj, shouldInvalidate) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw createApiError_('SHEET_NOT_FOUND', 'Pestaña no encontrada: ' + sheetName);

  const headers = getSheetHeaders_(sheet, sheetName);
  const idIdx = headers.indexOf(idCol);
  if (idIdx === -1) throw createApiError_('SCHEMA_ERROR', 'Columna llave no encontrada: ' + idCol);

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;

  const data = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  const targetStr = String(idVal).trim();

  for (var i = 0; i < data.length; i++) {
    if (String(data[i][idIdx]).trim() === targetStr) {
      var updatedRow = data[i].slice();
      var resultObj = {};
      headers.forEach(function (col, colIdx) {
        if (Object.prototype.hasOwnProperty.call(patchObj, col) && patchObj[col] !== undefined) {
          updatedRow[colIdx] = patchObj[col] === null ? '' : patchObj[col];
        }
        resultObj[col] = updatedRow[colIdx];
      });
      sheet.getRange(i + 2, 1, 1, headers.length).setValues([updatedRow]);
      if (shouldInvalidate !== false) {
        invalidateCache_(sheetName);
      }
      return resultObj;
    }
  }
  return null;
}

/**
 * Elimina físicamente una fila por llave primaria.
 */
function deleteRowById_(sheetName, idCol, idVal) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw createApiError_('SHEET_NOT_FOUND', 'Pestaña no encontrada: ' + sheetName);

  const headers = getSheetHeaders_(sheet, sheetName);
  const idIdx = headers.indexOf(idCol);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return false;

  const ids = sheet.getRange(2, idIdx + 1, lastRow - 1, 1).getValues();
  const targetStr = String(idVal).trim();

  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim() === targetStr) {
      sheet.deleteRow(i + 2);
      invalidateCache_(sheetName);
      return true;
    }
  }
  return false;
}

/**
 * Genera un folio consecutivo único (ej. QR-0001, CLI-0001, OP-2026-001).
 */
function generateNextId_(sheetName, idCol, prefix, padLength) {
  const rows = getSheetObjects_(sheetName, false);
  const pad = padLength || 4;
  var maxNum = 0;
  const regex = /(\d+)$/;

  rows.forEach(function (row) {
    const val = String(row[idCol] || '').trim();
    if (val.indexOf(prefix) === 0 || (prefix === 'QR-' && val.indexOf('SR-') === 0)) {
      const m = val.match(regex);
      if (m) {
        const n = parseInt(m[1], 10);
        if (!isNaN(n) && n > maxNum) maxNum = n;
      }
    }
  });

  const next = String(maxNum + 1).padStart(pad, '0');
  return prefix + next;
}
