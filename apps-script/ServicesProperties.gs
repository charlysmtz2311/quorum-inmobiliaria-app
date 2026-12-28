/**
 * ============================================================================
 * QUORUM INMOBILIARIA — SERVICIOS DE PROPIEDADES, FOTOS Y PORTALES
 * (ServicesProperties.gs)
 * ============================================================================
 */

/**
 * Obtiene la lista activa de portales configurados en `Configuracion_Catalogos`.
 */
function getConfiguredPortals_() {
  const cfg = getSheetObjects_(SHEETS.CONFIG, true);
  const portals = cfg
    .filter(function (c) { return c.Tipo_Catalogo === 'PORTAL' && toBool_(c.Activo); })
    .sort(function (a, b) { return toNumber_(a.Orden, 99) - toNumber_(b.Orden, 99); })
    .map(function (c) { return String(c.Valor).trim(); });
  return portals.length ? portals : DEFAULT_PORTALS;
}

/**
 * Lista propiedades enriquecidas con fotos, resumen de portales y % de expediente legal.
 * Soporta filtro `scope`: 'activo' | 'historico' | 'all'.
 */
function listProperties_(user, filters) {
  const f = filters || {};
  const props = getSheetObjects_(SHEETS.PROPIEDADES, true);
  const photos = getSheetObjects_(SHEETS.FOTOS, true);
  const portals = getSheetObjects_(SHEETS.PUBLICACIONES, true);
  const legals = getSheetObjects_(SHEETS.EXPEDIENTE_LEGAL, true);
  const advisors = getSheetObjects_(SHEETS.ASESORES, true);
  const configuredPortals = getConfiguredPortals_();

  const advisorNameById = {};
  advisors.forEach(function (a) {
    advisorNameById[a.UserId] = a.UserName;
  });

  // Indexar fotos y portales por ID_Propiedad
  const photoCountMap = {};
  photos.forEach(function (p) {
    photoCountMap[p.ID_Propiedad] = (photoCountMap[p.ID_Propiedad] || 0) + 1;
  });

  const portalMap = {};
  portals.forEach(function (pub) {
    if (!portalMap[pub.ID_Propiedad]) portalMap[pub.ID_Propiedad] = [];
    portalMap[pub.ID_Propiedad].push(pub);
  });

  const legalMap = {};
  legals.forEach(function (l) {
    legalMap[l.ID_Propiedad] = l;
  });

  const scope = String(f.scope || 'all').toLowerCase();

  return props
    .filter(function (prop) {
      const est = String(prop.Estatus || 'Disponible').trim();
      if (scope === 'activo' && ACTIVE_PROPERTY_STATUSES.indexOf(est) === -1) return false;
      if (scope === 'historico' && HISTORIC_PROPERTY_STATUSES.indexOf(est) === -1) return false;
      if (f.estatus && est !== f.estatus) return false;
      if (f.operacion && String(prop.Operacion) !== f.operacion) return false;
      if (f.tipo && String(prop.Tipo) !== f.tipo) return false;
      return true;
    })
    .map(function (prop) {
      const clean = Object.assign({}, prop);
      delete clean._rowNumber;

      clean.Precio_MXN = toNumber_(prop.Precio_MXN, 0);
      clean.Latitud = prop.Latitud !== '' ? toNumber_(prop.Latitud, null) : null;
      clean.Longitud = prop.Longitud !== '' ? toNumber_(prop.Longitud, null) : null;
      clean.Sup_Terreno_m2 = toNumber_(prop.Sup_Terreno_m2, 0);
      clean.Sup_Construccion_m2 = toNumber_(prop.Sup_Construccion_m2, 0);
      clean.Recamaras = toNumber_(prop.Recamaras, 0);
      clean.Banos = toNumber_(prop.Banos, 0);
      clean.Estacionamientos = toNumber_(prop.Estacionamientos, 0);
      clean.Comision_Pactada_Pct = toNumber_(prop.Comision_Pactada_Pct, 0.05);
      clean.Es_Exclusiva = toBool_(prop.Es_Exclusiva);

      // Resumen de portales
      const propPortals = portalMap[prop.ID_Propiedad] || [];
      const publishedChannels = propPortals
        .filter(function (p) { return p.Estatus_Publicacion === 'Publicada'; })
        .map(function (p) { return p.Canal; });
      const missingChannels = configuredPortals.filter(function (ch) {
        return publishedChannels.indexOf(ch) === -1;
      });
      const isHistoric = HISTORIC_PROPERTY_STATUSES.indexOf(String(prop.Estatus)) !== -1;

      clean._meta = {
        esHistorico: isHistoric,
        asesorCaptadorNombre: advisorNameById[prop.ID_Asesor_Captador] || '',
        fotosCount: photoCountMap[prop.ID_Propiedad] || 0,
        portalesPublicados: publishedChannels,
        portalesFaltantes: missingChannels,
        totalPortales: configuredPortals.length,
        alertaRetiroPortales: isHistoric && publishedChannels.length > 0,
        expedienteLegalPct: computeLegalCompletionPct_(legalMap[prop.ID_Propiedad]),
        expedienteLegalEstatus: legalMap[prop.ID_Propiedad]
          ? legalMap[prop.ID_Propiedad].Estatus_Legal_Global
          : 'Incompleto',
      };

      // Privacidad: un ASESOR solo ve Notas_Internas si es el captador
      if (!user.isAdmin && prop.ID_Asesor_Captador !== user.UserId) {
        clean.Notas_Internas = '';
      }

      return clean;
    });
}

/**
 * Calcula porcentaje de cumplimiento de Expediente_Legal (8 documentos).
 */
function computeLegalCompletionPct_(legalRow) {
  if (!legalRow) return 0;
  const docs = [
    'Contrato_Intermediacion', 'Escritura_RPP', 'Libertad_Gravamen',
    'Predial_Al_Corriente', 'Agua_No_Adeudo', 'INE_CURP_Propietario',
    'Comprobante_Domicilio', 'Avaluo_Vigente',
  ];
  var applicable = 0;
  var validated = 0;
  docs.forEach(function (k) {
    const val = String(legalRow[k] || 'Pendiente').trim();
    if (val === 'No Aplica') return;
    applicable++;
    if (val === 'Validado') validated++;
  });
  return applicable ? Math.round((validated / applicable) * 100) : 0;
}

/**
 * Crea o edita una propiedad. Al crear una nueva, inicializa su checklist de portales
 * y su Expediente_Legal automáticamente.
 */
function saveProperty_(user, payload) {
  if (!payload || !payload.Titulo) {
    throw createApiError_('VALIDATION_ERROR', 'El título comercial de la propiedad es obligatorio.');
  }

  return withWriteLock_(function () {
    const isUpdate = Boolean(payload.ID_Propiedad);
    const now = nowISO_();
    const today = todayISO_();

    if (isUpdate) {
      const existing = getSheetObjects_(SHEETS.PROPIEDADES, false).find(function (p) {
        return String(p.ID_Propiedad) === String(payload.ID_Propiedad);
      });
      if (!existing) {
        throw createApiError_('NOT_FOUND', 'Propiedad no encontrada: ' + payload.ID_Propiedad);
      }

      // Evitar saltar el flujo de cierre al pasar a Vendida/Rentada sin operación registrada
      const newStatus = payload.Estatus || existing.Estatus;
      if ((newStatus === 'Vendida' || newStatus === 'Rentada') && !existing.ID_Operacion_Cierre && !payload.allowStatusWithoutClosing) {
        throw createApiError_(
          'CLOSING_REQUIRED',
          'Para marcar como ' + newStatus + ', utiliza el botón "Registrar Cierre" y vincula al cliente y comisiones.'
        );
      }

      const patch = {
        Titulo: String(payload.Titulo).trim(),
        Estatus: newStatus,
        Operacion: payload.Operacion || existing.Operacion,
        Tipo: payload.Tipo || existing.Tipo,
        Precio_MXN: toNumber_(payload.Precio_MXN, existing.Precio_MXN),
        Municipio: payload.Municipio !== undefined ? String(payload.Municipio).trim() : existing.Municipio,
        Colonia: payload.Colonia !== undefined ? String(payload.Colonia).trim() : existing.Colonia,
        Calle_Numero_Privado: payload.Calle_Numero_Privado !== undefined ? String(payload.Calle_Numero_Privado).trim() : existing.Calle_Numero_Privado,
        Latitud: payload.Latitud !== undefined && payload.Latitud !== '' ? toNumber_(payload.Latitud, '') : existing.Latitud,
        Longitud: payload.Longitud !== undefined && payload.Longitud !== '' ? toNumber_(payload.Longitud, '') : existing.Longitud,
        Sup_Terreno_m2: payload.Sup_Terreno_m2 !== undefined ? toNumber_(payload.Sup_Terreno_m2, 0) : existing.Sup_Terreno_m2,
        Sup_Construccion_m2: payload.Sup_Construccion_m2 !== undefined ? toNumber_(payload.Sup_Construccion_m2, 0) : existing.Sup_Construccion_m2,
        Recamaras: payload.Recamaras !== undefined ? toNumber_(payload.Recamaras, 0) : existing.Recamaras,
        Banos: payload.Banos !== undefined ? toNumber_(payload.Banos, 0) : existing.Banos,
        Estacionamientos: payload.Estacionamientos !== undefined ? toNumber_(payload.Estacionamientos, 0) : existing.Estacionamientos,
        Creditos_Aceptados: payload.Creditos_Aceptados !== undefined ? String(payload.Creditos_Aceptados).trim() : existing.Creditos_Aceptados,
        Uso_Suelo: payload.Uso_Suelo !== undefined ? String(payload.Uso_Suelo).trim() : existing.Uso_Suelo,
        Servicios: payload.Servicios !== undefined ? String(payload.Servicios).trim() : existing.Servicios,
        Situacion_Legal: payload.Situacion_Legal !== undefined ? String(payload.Situacion_Legal).trim() : existing.Situacion_Legal,
        Autorizacion_Comercializar: payload.Autorizacion_Comercializar !== undefined ? payload.Autorizacion_Comercializar : existing.Autorizacion_Comercializar,
        Comision_Pactada_Pct: payload.Comision_Pactada_Pct !== undefined ? toNumber_(payload.Comision_Pactada_Pct, 0.05) : existing.Comision_Pactada_Pct,
        Es_Exclusiva: payload.Es_Exclusiva !== undefined ? (toBool_(payload.Es_Exclusiva) ? 'TRUE' : 'FALSE') : existing.Es_Exclusiva,
        ID_Propietario: payload.ID_Propietario !== undefined ? payload.ID_Propietario : existing.ID_Propietario,
        ID_Asesor_Captador: user.isAdmin && payload.ID_Asesor_Captador ? payload.ID_Asesor_Captador : existing.ID_Asesor_Captador,
        Foto_Principal_URL: payload.Foto_Principal_URL !== undefined ? String(payload.Foto_Principal_URL).trim() : existing.Foto_Principal_URL,
        Enlace_Drive: payload.Enlace_Drive !== undefined ? String(payload.Enlace_Drive).trim() : existing.Enlace_Drive,
        Descripcion_Comercial: payload.Descripcion_Comercial !== undefined ? String(payload.Descripcion_Comercial).trim() : existing.Descripcion_Comercial,
        Notas_Internas: payload.Notas_Internas !== undefined ? String(payload.Notas_Internas).trim() : existing.Notas_Internas,
        Fecha_Actualizacion: now,
      };

      const updated = updateRowById_(SHEETS.PROPIEDADES, 'ID_Propiedad', payload.ID_Propiedad, patch);
      return { property: updated, created: false };
    }

    // Alta de nueva propiedad
    const newId = payload.ID_Propiedad_Custom
      ? String(payload.ID_Propiedad_Custom).trim()
      : generateNextId_(SHEETS.PROPIEDADES, 'ID_Propiedad', 'QR-', 4);

    const newProp = {
      ID_Propiedad: newId,
      Titulo: String(payload.Titulo).trim(),
      Estatus: payload.Estatus || 'Disponible',
      Operacion: payload.Operacion || 'Venta',
      Tipo: payload.Tipo || 'Casa',
      Precio_MXN: toNumber_(payload.Precio_MXN, 0),
      Municipio: String(payload.Municipio || 'Morelia').trim(),
      Colonia: String(payload.Colonia || '').trim(),
      Calle_Numero_Privado: String(payload.Calle_Numero_Privado || '').trim(),
      Latitud: payload.Latitud !== undefined && payload.Latitud !== '' ? toNumber_(payload.Latitud, '') : '',
      Longitud: payload.Longitud !== undefined && payload.Longitud !== '' ? toNumber_(payload.Longitud, '') : '',
      Sup_Terreno_m2: toNumber_(payload.Sup_Terreno_m2, 0),
      Sup_Construccion_m2: toNumber_(payload.Sup_Construccion_m2, 0),
      Recamaras: toNumber_(payload.Recamaras, 0),
      Banos: toNumber_(payload.Banos, 0),
      Estacionamientos: toNumber_(payload.Estacionamientos, 0),
      Creditos_Aceptados: String(payload.Creditos_Aceptados || 'Contado, Crédito Bancario').trim(),
      Uso_Suelo: String(payload.Uso_Suelo || 'Habitacional').trim(),
      Servicios: String(payload.Servicios || 'Agua, Luz, Drenaje').trim(),
      Situacion_Legal: String(payload.Situacion_Legal || 'Escriturada').trim(),
      Autorizacion_Comercializar: payload.Autorizacion_Comercializar || 'En trámite',
      Comision_Pactada_Pct: toNumber_(payload.Comision_Pactada_Pct, 0.05),
      Es_Exclusiva: toBool_(payload.Es_Exclusiva) ? 'TRUE' : 'FALSE',
      ID_Propietario: String(payload.ID_Propietario || '').trim(),
      ID_Asesor_Captador: (user.isAdmin && payload.ID_Asesor_Captador) ? payload.ID_Asesor_Captador : user.UserId,
      Foto_Principal_URL: String(payload.Foto_Principal_URL || '').trim(),
      Enlace_Drive: String(payload.Enlace_Drive || '').trim(),
      Descripcion_Comercial: String(payload.Descripcion_Comercial || '').trim(),
      Notas_Internas: String(payload.Notas_Internas || '').trim(),
      ID_Operacion_Cierre: '',
      Fecha_Alta: today,
      Fecha_Actualizacion: now,
    };

    appendRowObject_(SHEETS.PROPIEDADES, newProp);

    // Crear automáticamente checklist base de portales en Pendiente
    const portals = getConfiguredPortals_();
    const existingPubs = getSheetObjects_(SHEETS.PUBLICACIONES, false);
    var nextPubNum = existingPubs.length;
    const initialPubs = portals.map(function (canal) {
      nextPubNum++;
      return {
        ID_Publicacion: 'PUB-' + String(nextPubNum).padStart(4, '0'),
        ID_Propiedad: newId,
        Canal: canal,
        Estatus_Publicacion: 'Pendiente',
        URL_Anuncio: '',
        Fecha_Publicacion: '',
        Fecha_Vencimiento: '',
        Fecha_Retiro: '',
        Responsable_UserId: user.UserId,
        Notas: '',
      };
    });
    appendManyRowObjects_(SHEETS.PUBLICACIONES, initialPubs);

    // Crear automáticamente fila base en Expediente_Legal
    const newExpId = generateNextId_(SHEETS.EXPEDIENTE_LEGAL, 'ID_Expediente', 'EXP-', 4);
    appendRowObject_(SHEETS.EXPEDIENTE_LEGAL, {
      ID_Expediente: newExpId,
      ID_Propiedad: newId,
      Contrato_Intermediacion: 'Pendiente',
      Escritura_RPP: 'Pendiente',
      Libertad_Gravamen: 'Pendiente',
      Predial_Al_Corriente: 'Pendiente',
      Agua_No_Adeudo: 'Pendiente',
      INE_CURP_Propietario: 'Pendiente',
      Comprobante_Domicilio: 'Pendiente',
      Avaluo_Vigente: 'Pendiente',
      Estatus_Legal_Global: 'Incompleto',
      Enlace_Carpeta_Legal: '',
      Notas_Legales: '',
      Ultima_Revision: today,
    });

    return { property: newProp, created: true };
  });
}

/**
 * Cambia el estatus rápido (Disponible, Apartada, Retirada).
 */
function updatePropertyStatus_(user, payload) {
  const propId = String(payload.ID_Propiedad || '').trim();
  const status = String(payload.Estatus || '').trim();
  if (!propId || !status) {
    throw createApiError_('VALIDATION_ERROR', 'ID_Propiedad y Estatus son obligatorios.');
  }
  if (status === 'Vendida' || status === 'Rentada') {
    throw createApiError_('CLOSING_REQUIRED', 'Usa la acción close_operation para registrar una Venta o Renta con cliente y comisiones.');
  }

  return withWriteLock_(function () {
    const updated = updateRowById_(SHEETS.PROPIEDADES, 'ID_Propiedad', propId, {
      Estatus: status,
      Fecha_Actualizacion: nowISO_(),
    });
    if (!updated) throw createApiError_('NOT_FOUND', 'Propiedad no encontrada.');
    return { property: updated };
  });
}

/**
 * Elimina una propiedad (solo ADMIN).
 */
function deleteProperty_(user, payload) {
  requireAdmin_(user);
  const propId = String(payload.ID_Propiedad || '').trim();
  if (!propId) throw createApiError_('VALIDATION_ERROR', 'ID_Propiedad requerido.');
  return withWriteLock_(function () {
    const deleted = deleteRowById_(SHEETS.PROPIEDADES, 'ID_Propiedad', propId);
    if (!deleted) throw createApiError_('NOT_FOUND', 'Propiedad no encontrada.');
    return { deleted: true, ID_Propiedad: propId };
  });
}

// ============================================================================
// MÓDULO DE FOTOS (Drive + Galería por Propiedad)
// ============================================================================

function listPhotos_(user, propertyId) {
  const rows = getSheetObjects_(SHEETS.FOTOS, true);
  return rows
    .filter(function (r) {
      return !propertyId || String(r.ID_Propiedad) === String(propertyId);
    })
    .map(function (r) {
      const clean = Object.assign({}, r);
      delete clean._rowNumber;
      clean.Es_Portada = toBool_(r.Es_Portada);
      clean.Orden = toNumber_(r.Orden, 99);
      return clean;
    })
    .sort(function (a, b) {
      if (a.ID_Propiedad !== b.ID_Propiedad) return a.ID_Propiedad.localeCompare(b.ID_Propiedad);
      if (a.Es_Portada !== b.Es_Portada) return a.Es_Portada ? -1 : 1;
      return a.Orden - b.Orden;
    });
}

/**
 * Sube una foto (en Base64 desde el navegador O por URL directa) y la vincula a la propiedad.
 * Si viene en Base64, la almacena en 02_Inventario_Propiedades/<ID_Propiedad> en Google Drive.
 */
function savePhoto_(user, payload) {
  const propId = String(payload.ID_Propiedad || '').trim();
  if (!propId) throw createApiError_('VALIDATION_ERROR', 'ID_Propiedad es obligatorio.');

  return withWriteLock_(function () {
    var fotoUrl = String(payload.Foto_URL || '').trim();
    var driveFileId = String(payload.Drive_File_ID || '').trim();

    // Si viene imagen en base64, subirla a Google Drive
    if (payload.base64Data) {
      const mimeType = payload.mimeType || 'image/jpeg';
      const ext = mimeType.indexOf('png') !== -1 ? '.png' : (mimeType.indexOf('webp') !== -1 ? '.webp' : '.jpg');
      const fileName = (payload.fileName || (propId + '_' + Date.now() + ext));
      const rawBase64 = String(payload.base64Data).replace(/^data:[^;]+;base64,/, '');
      const blob = Utilities.newBlob(Utilities.base64Decode(rawBase64), mimeType, fileName);

      const rootFolderId = getProp_('PHOTOS_FOLDER_ID', CONFIG.DEFAULT_PHOTOS_FOLDER_ID);
      const rootFolder = DriveApp.getFolderById(rootFolderId);
      const propFolder = getOrCreateSubfolder_(rootFolder, propId);
      const file = propFolder.createFile(blob);

      // Permitir visualización rápida desde la app web
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      driveFileId = file.getId();
      fotoUrl = 'https://lh3.googleusercontent.com/d/' + driveFileId + '=w1400';

      // Si la propiedad no tenía Enlace_Drive, enlazar su carpeta automáticamente
      const propRow = getSheetObjects_(SHEETS.PROPIEDADES, false).find(function (p) {
        return p.ID_Propiedad === propId;
      });
      if (propRow && !propRow.Enlace_Drive) {
        updateRowById_(SHEETS.PROPIEDADES, 'ID_Propiedad', propId, {
          Enlace_Drive: propFolder.getUrl(),
          Fecha_Actualizacion: nowISO_(),
        });
      }
    }

    if (!fotoUrl) {
      throw createApiError_('VALIDATION_ERROR', 'Debes adjuntar una imagen o proporcionar Foto_URL.');
    }

    const isUpdate = Boolean(payload.ID_Foto);
    const isCover = toBool_(payload.Es_Portada);

    if (isCover) {
      clearOtherCoverFlags_(propId);
    }

    var savedPhoto;
    if (isUpdate) {
      savedPhoto = updateRowById_(SHEETS.FOTOS, 'ID_Foto', payload.ID_Foto, {
        Foto_URL: fotoUrl,
        Drive_File_ID: driveFileId || undefined,
        Descripcion: payload.Descripcion !== undefined ? String(payload.Descripcion).trim() : undefined,
        Categoria: payload.Categoria || undefined,
        Es_Portada: isCover ? 'TRUE' : 'FALSE',
        Orden: payload.Orden !== undefined ? toNumber_(payload.Orden, 1) : undefined,
      });
    } else {
      const existingPhotos = getSheetObjects_(SHEETS.FOTOS, false).filter(function (f) {
        return f.ID_Propiedad === propId;
      });
      const shouldBeCover = isCover || existingPhotos.length === 0;
      const newPhoto = {
        ID_Foto: generateNextId_(SHEETS.FOTOS, 'ID_Foto', 'FOT-', 4),
        ID_Propiedad: propId,
        Foto_URL: fotoUrl,
        Drive_File_ID: driveFileId,
        Descripcion: String(payload.Descripcion || '').trim(),
        Categoria: payload.Categoria || 'Interior',
        Es_Portada: shouldBeCover ? 'TRUE' : 'FALSE',
        Orden: payload.Orden !== undefined ? toNumber_(payload.Orden, existingPhotos.length + 1) : (existingPhotos.length + 1),
        Fecha_Subida: todayISO_(),
      };
      savedPhoto = appendRowObject_(SHEETS.FOTOS, newPhoto);

      if (shouldBeCover) {
        updateRowById_(SHEETS.PROPIEDADES, 'ID_Propiedad', propId, {
          Foto_Principal_URL: fotoUrl,
          Fecha_Actualizacion: nowISO_(),
        });
      }
    }

    if (isCover && savedPhoto) {
      updateRowById_(SHEETS.PROPIEDADES, 'ID_Propiedad', propId, {
        Foto_Principal_URL: fotoUrl,
        Fecha_Actualizacion: nowISO_(),
      });
    }

    return { photo: savedPhoto };
  });
}

function deletePhoto_(user, payload) {
  const photoId = String(payload.ID_Foto || '').trim();
  if (!photoId) throw createApiError_('VALIDATION_ERROR', 'ID_Foto requerido.');

  return withWriteLock_(function () {
    const photos = getSheetObjects_(SHEETS.FOTOS, false);
    const target = photos.find(function (p) { return p.ID_Foto === photoId; });
    if (!target) throw createApiError_('NOT_FOUND', 'Foto no encontrada.');

    deleteRowById_(SHEETS.FOTOS, 'ID_Foto', photoId);

    // Enviar a papelera en Drive (no borrado permanente) si se subió desde la app
    if (target.Drive_File_ID && payload.trashDriveFile !== false) {
      try {
        DriveApp.getFileById(target.Drive_File_ID).setTrashed(true);
      } catch (err) {
        Logger.log('No se pudo mover foto a papelera en Drive: ' + err.message);
      }
    }

    // Si era portada, asignar la siguiente foto disponible como portada
    if (toBool_(target.Es_Portada)) {
      const remaining = photos.filter(function (p) {
        return p.ID_Propiedad === target.ID_Propiedad && p.ID_Foto !== photoId;
      });
      const nextUrl = remaining.length ? remaining[0].Foto_URL : '';
      if (remaining.length) {
        updateRowById_(SHEETS.FOTOS, 'ID_Foto', remaining[0].ID_Foto, { Es_Portada: 'TRUE' });
      }
      updateRowById_(SHEETS.PROPIEDADES, 'ID_Propiedad', target.ID_Propiedad, {
        Foto_Principal_URL: nextUrl,
        Fecha_Actualizacion: nowISO_(),
      });
    }

    return { deleted: true, ID_Foto: photoId };
  });
}

function getOrCreateSubfolder_(parentFolder, folderName) {
  const folders = parentFolder.getFoldersByName(folderName);
  if (folders.hasNext()) return folders.next();
  return parentFolder.createFolder(folderName);
}

function clearOtherCoverFlags_(propId) {
  const photos = getSheetObjects_(SHEETS.FOTOS, false).filter(function (f) {
    return f.ID_Propiedad === propId && toBool_(f.Es_Portada);
  });
  photos.forEach(function (p) {
    updateRowById_(SHEETS.FOTOS, 'ID_Foto', p.ID_Foto, { Es_Portada: 'FALSE' }, false);
  });
  invalidateCache_(SHEETS.FOTOS);
}

// ============================================================================
// MÓDULO DE PUBLICACIONES POR PORTALES
// ============================================================================

function listPortals_(user, propertyId) {
  const rows = getSheetObjects_(SHEETS.PUBLICACIONES, true);
  return rows
    .filter(function (r) {
      return !propertyId || String(r.ID_Propiedad) === String(propertyId);
    })
    .map(function (r) {
      const clean = Object.assign({}, r);
      delete clean._rowNumber;
      return clean;
    });
}

/**
 * Crea o actualiza el estado de publicación de una propiedad en un canal/portal específico.
 */
function upsertPortalStatus_(user, payload) {
  const propId = String(payload.ID_Propiedad || '').trim();
  const canal = String(payload.Canal || '').trim();
  const estatus = String(payload.Estatus_Publicacion || 'Publicada').trim();

  if (!propId || !canal) {
    throw createApiError_('VALIDATION_ERROR', 'ID_Propiedad y Canal son obligatorios.');
  }

  return withWriteLock_(function () {
    const today = todayISO_();
    const existing = getSheetObjects_(SHEETS.PUBLICACIONES, false).find(function (r) {
      return r.ID_Propiedad === propId && r.Canal === canal;
    });

    if (existing) {
      const patch = {
        Estatus_Publicacion: estatus,
        URL_Anuncio: payload.URL_Anuncio !== undefined ? String(payload.URL_Anuncio).trim() : existing.URL_Anuncio,
        Fecha_Publicacion: estatus === 'Publicada' ? (payload.Fecha_Publicacion || existing.Fecha_Publicacion || today) : existing.Fecha_Publicacion,
        Fecha_Vencimiento: payload.Fecha_Vencimiento !== undefined ? payload.Fecha_Vencimiento : existing.Fecha_Vencimiento,
        Fecha_Retiro: estatus === 'Retirada' ? (payload.Fecha_Retiro || today) : (estatus === 'Publicada' ? '' : existing.Fecha_Retiro),
        Responsable_UserId: user.UserId,
        Notas: payload.Notas !== undefined ? String(payload.Notas).trim() : existing.Notas,
      };
      const updated = updateRowById_(SHEETS.PUBLICACIONES, 'ID_Publicacion', existing.ID_Publicacion, patch);
      return { publication: updated };
    }

    const newPub = {
      ID_Publicacion: generateNextId_(SHEETS.PUBLICACIONES, 'ID_Publicacion', 'PUB-', 4),
      ID_Propiedad: propId,
      Canal: canal,
      Estatus_Publicacion: estatus,
      URL_Anuncio: String(payload.URL_Anuncio || '').trim(),
      Fecha_Publicacion: estatus === 'Publicada' ? (payload.Fecha_Publicacion || today) : '',
      Fecha_Vencimiento: String(payload.Fecha_Vencimiento || '').trim(),
      Fecha_Retiro: estatus === 'Retirada' ? today : '',
      Responsable_UserId: user.UserId,
      Notas: String(payload.Notas || '').trim(),
    };
    appendRowObject_(SHEETS.PUBLICACIONES, newPub);
    return { publication: newPub };
  });
}

/**
 * Marca todos los anuncios publicados de una propiedad como 'Retirada' en un clic.
 */
function bulkRetirePortals_(user, payload) {
  const propId = String(payload.ID_Propiedad || '').trim();
  if (!propId) throw createApiError_('VALIDATION_ERROR', 'ID_Propiedad requerido.');

  return withWriteLock_(function () {
    const today = todayISO_();
    const activePubs = getSheetObjects_(SHEETS.PUBLICACIONES, false).filter(function (r) {
      return r.ID_Propiedad === propId && r.Estatus_Publicacion === 'Publicada';
    });
    activePubs.forEach(function (pub) {
      updateRowById_(SHEETS.PUBLICACIONES, 'ID_Publicacion', pub.ID_Publicacion, {
        Estatus_Publicacion: 'Retirada',
        Fecha_Retiro: today,
        Responsable_UserId: user.UserId,
      }, false);
    });
    invalidateCache_(SHEETS.PUBLICACIONES);
    return { retiredCount: activePubs.length, ID_Propiedad: propId };
  });
}
