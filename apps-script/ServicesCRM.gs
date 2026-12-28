/**
 * ============================================================================
 * QUORUM INMOBILIARIA — SERVICIOS DE CRM, PROPIETARIOS, SEGUIMIENTOS Y WHATSAPP
 * (ServicesCRM.gs)
 * ============================================================================
 * Privacidad estricta en servidor:
 * - ADMIN ve todos los clientes, propietarios y seguimientos.
 * - ASESOR solo ve sus propios clientes asignados, sus propietarios captados
 *   y los seguimientos vinculados a sus clientes.
 */

function listClients_(user, filters) {
  const f = filters || {};
  const clients = getSheetObjects_(SHEETS.CLIENTES, true);
  const advisors = getSheetObjects_(SHEETS.ASESORES, true);
  const props = getSheetObjects_(SHEETS.PROPIEDADES, true);

  const advisorMap = {};
  advisors.forEach(function (a) { advisorMap[a.UserId] = a.UserName; });

  const propMap = {};
  props.forEach(function (p) { propMap[p.ID_Propiedad] = p.Titulo; });

  return clients
    .filter(function (c) {
      // Regla de privacidad por rol
      if (!user.isAdmin && String(c.ID_Asesor_Asignado) !== user.UserId) {
        return false;
      }
      if (f.estatus && c.Estatus_CRM !== f.estatus) return false;
      if (f.asesorId && user.isAdmin && c.ID_Asesor_Asignado !== f.asesorId) return false;
      if (f.fuente && c.Fuente !== f.fuente) return false;
      return true;
    })
    .map(function (c) {
      const clean = Object.assign({}, c);
      delete clean._rowNumber;
      clean.Presupuesto_Max_MXN = toNumber_(c.Presupuesto_Max_MXN, 0);
      clean._meta = {
        asesorNombre: advisorMap[c.ID_Asesor_Asignado] || 'Sin asignar',
        propiedadInteresTitulo: propMap[c.ID_Propiedad_Interes] || '',
      };
      return clean;
    });
}

function saveClient_(user, payload) {
  if (!payload || !payload.Nombre) {
    throw createApiError_('VALIDATION_ERROR', 'El nombre del cliente es obligatorio.');
  }

  return withWriteLock_(function () {
    const today = todayISO_();
    const isUpdate = Boolean(payload.ID_Cliente);

    if (isUpdate) {
      const existing = getSheetObjects_(SHEETS.CLIENTES, false).find(function (c) {
        return String(c.ID_Cliente) === String(payload.ID_Cliente);
      });
      if (!existing) throw createApiError_('NOT_FOUND', 'Cliente no encontrado.');

      if (!user.isAdmin && existing.ID_Asesor_Asignado !== user.UserId) {
        throw createApiError_('FORBIDDEN', 'No tienes permiso para editar un cliente asignado a otro asesor.');
      }

      const patch = {
        Nombre: String(payload.Nombre).trim(),
        Telefono: payload.Telefono !== undefined ? normalizePhoneMX_(payload.Telefono) : existing.Telefono,
        Email: payload.Email !== undefined ? String(payload.Email).trim().toLowerCase() : existing.Email,
        Estatus_CRM: payload.Estatus_CRM || existing.Estatus_CRM,
        Temperatura: payload.Temperatura || existing.Temperatura,
        ID_Asesor_Asignado: user.isAdmin && payload.ID_Asesor_Asignado ? payload.ID_Asesor_Asignado : existing.ID_Asesor_Asignado,
        Fuente: payload.Fuente || existing.Fuente,
        Operacion_Busca: payload.Operacion_Busca !== undefined ? payload.Operacion_Busca : existing.Operacion_Busca,
        Tipo_Busca: payload.Tipo_Busca !== undefined ? payload.Tipo_Busca : existing.Tipo_Busca,
        Presupuesto_Max_MXN: payload.Presupuesto_Max_MXN !== undefined ? toNumber_(payload.Presupuesto_Max_MXN, 0) : existing.Presupuesto_Max_MXN,
        Forma_Pago: payload.Forma_Pago !== undefined ? payload.Forma_Pago : existing.Forma_Pago,
        Zona_Interes: payload.Zona_Interes !== undefined ? String(payload.Zona_Interes).trim() : existing.Zona_Interes,
        ID_Propiedad_Interes: payload.ID_Propiedad_Interes !== undefined ? String(payload.ID_Propiedad_Interes).trim() : existing.ID_Propiedad_Interes,
        Requisitos: payload.Requisitos !== undefined ? String(payload.Requisitos).trim() : existing.Requisitos,
        Ultimo_Contacto: payload.Ultimo_Contacto || today,
        Proximo_Seguimiento: payload.Proximo_Seguimiento !== undefined ? payload.Proximo_Seguimiento : existing.Proximo_Seguimiento,
        Notas: payload.Notas !== undefined ? String(payload.Notas).trim() : existing.Notas,
      };
      const updated = updateRowById_(SHEETS.CLIENTES, 'ID_Cliente', payload.ID_Cliente, patch);
      return { client: updated, created: false };
    }

    const newClient = {
      ID_Cliente: generateNextId_(SHEETS.CLIENTES, 'ID_Cliente', 'CLI-', 4),
      Nombre: String(payload.Nombre).trim(),
      Telefono: normalizePhoneMX_(payload.Telefono || ''),
      Email: String(payload.Email || '').trim().toLowerCase(),
      Estatus_CRM: payload.Estatus_CRM || 'Nuevo',
      Temperatura: payload.Temperatura || 'Tibio',
      ID_Asesor_Asignado: (user.isAdmin && payload.ID_Asesor_Asignado) ? payload.ID_Asesor_Asignado : user.UserId,
      Fuente: payload.Fuente || 'WhatsApp',
      Operacion_Busca: payload.Operacion_Busca || 'Venta',
      Tipo_Busca: payload.Tipo_Busca || 'Casa',
      Presupuesto_Max_MXN: toNumber_(payload.Presupuesto_Max_MXN, 0),
      Forma_Pago: payload.Forma_Pago || 'Por definir',
      Zona_Interes: String(payload.Zona_Interes || '').trim(),
      ID_Propiedad_Interes: String(payload.ID_Propiedad_Interes || '').trim(),
      Requisitos: String(payload.Requisitos || '').trim(),
      Fecha_Primer_Contacto: today,
      Ultimo_Contacto: today,
      Proximo_Seguimiento: String(payload.Proximo_Seguimiento || '').trim(),
      External_CRM_ID: String(payload.External_CRM_ID || '').trim(),
      Notas: String(payload.Notas || '').trim(),
    };
    appendRowObject_(SHEETS.CLIENTES, newClient);
    return { client: newClient, created: true };
  });
}

function deleteClient_(user, payload) {
  requireAdmin_(user);
  const clientId = String(payload.ID_Cliente || '').trim();
  if (!clientId) throw createApiError_('VALIDATION_ERROR', 'ID_Cliente requerido.');
  return withWriteLock_(function () {
    const deleted = deleteRowById_(SHEETS.CLIENTES, 'ID_Cliente', clientId);
    if (!deleted) throw createApiError_('NOT_FOUND', 'Cliente no encontrado.');
    return { deleted: true, ID_Cliente: clientId };
  });
}

/**
 * Captura ultrarrápida desde el modal de WhatsApp dentro de la app.
 * Crea el lead en `Clientes` con Fuente="WhatsApp" y registra el primer seguimiento.
 */
function quickCaptureWhatsAppLead_(user, payload) {
  if (!payload || !payload.Nombre || !payload.Telefono) {
    throw createApiError_('VALIDATION_ERROR', 'Nombre y teléfono de WhatsApp son obligatorios.');
  }

  return withWriteLock_(function () {
    const today = todayISO_();
    const now = nowISO_();
    const phone = normalizePhoneMX_(payload.Telefono);
    const propId = String(payload.ID_Propiedad_Interes || '').trim();

    // Enriquecer con datos de la propiedad si fue seleccionada
    var propInfo = null;
    if (propId) {
      propInfo = getSheetObjects_(SHEETS.PROPIEDADES, true).find(function (p) {
        return p.ID_Propiedad === propId;
      });
    }

    const newClient = {
      ID_Cliente: generateNextId_(SHEETS.CLIENTES, 'ID_Cliente', 'CLI-', 4),
      Nombre: String(payload.Nombre).trim(),
      Telefono: phone,
      Email: String(payload.Email || '').trim().toLowerCase(),
      Estatus_CRM: 'Nuevo',
      Temperatura: payload.Temperatura || 'Caliente',
      ID_Asesor_Asignado: (user.isAdmin && payload.ID_Asesor_Asignado) ? payload.ID_Asesor_Asignado : user.UserId,
      Fuente: 'WhatsApp',
      Operacion_Busca: propInfo ? propInfo.Operacion : (payload.Operacion_Busca || 'Venta'),
      Tipo_Busca: propInfo ? propInfo.Tipo : (payload.Tipo_Busca || 'Casa'),
      Presupuesto_Max_MXN: toNumber_(payload.Presupuesto_Max_MXN, propInfo ? toNumber_(propInfo.Precio_MXN, 0) : 0),
      Forma_Pago: payload.Forma_Pago || 'Por definir',
      Zona_Interes: propInfo ? propInfo.Colonia : String(payload.Zona_Interes || '').trim(),
      ID_Propiedad_Interes: propId,
      Requisitos: String(payload.Requisitos || '').trim(),
      Fecha_Primer_Contacto: today,
      Ultimo_Contacto: today,
      Proximo_Seguimiento: String(payload.Proximo_Seguimiento || today).trim(),
      External_CRM_ID: '',
      Notas: String(payload.Notas || 'Contacto capturado desde WhatsApp.').trim(),
    };
    appendRowObject_(SHEETS.CLIENTES, newClient);

    // Registrar primer evento en Seguimientos_Citas
    appendRowObject_(SHEETS.SEGUIMIENTOS, {
      ID_Seguimiento: generateNextId_(SHEETS.SEGUIMIENTOS, 'ID_Seguimiento', 'SEG-', 4),
      ID_Cliente: newClient.ID_Cliente,
      ID_Propiedad: propId,
      ID_Asesor: newClient.ID_Asesor_Asignado,
      Tipo_Actividad: 'WhatsApp',
      Fecha_Hora: now,
      Resultado: 'Lead entrante por WhatsApp' + (propInfo ? ' interesado en ' + propInfo.Titulo : ''),
      Proxima_Accion: 'Enviar ficha técnica y perfilar',
      Fecha_Proxima_Accion: newClient.Proximo_Seguimiento,
      Completado: 'FALSE',
    });

    return { client: newClient, created: true };
  });
}

/**
 * Webhook listo para futuras integraciones con Kommo CRM / WhatsApp Cloud API / Make / n8n.
 * Requiere `webhookSecret` válido en el body. Deduplica por External_CRM_ID o Teléfono.
 */
function handleWhatsAppWebhook_(payload) {
  verifyWebhookSecret_(payload.webhookSecret);

  const phone = normalizePhoneMX_(payload.phone || payload.Telefono || '');
  const name = String(payload.name || payload.Nombre || ('Lead WhatsApp ' + phone.slice(-4))).trim();
  const propId = String(payload.propertyId || payload.ID_Propiedad_Interes || '').trim();
  const externalId = String(payload.externalId || payload.External_CRM_ID || '').trim();
  const message = String(payload.message || payload.Notas || '').trim();

  if (!phone) {
    throw createApiError_('VALIDATION_ERROR', 'El webhook requiere phone/Telefono.');
  }

  return withWriteLock_(function () {
    const clients = getSheetObjects_(SHEETS.CLIENTES, false);
    const existing = clients.find(function (c) {
      if (externalId && String(c.External_CRM_ID) === externalId) return true;
      return normalizePhoneMX_(c.Telefono) === phone;
    });

    const today = todayISO_();
    const now = nowISO_();

    if (existing) {
      // Actualizar último contacto y registrar nuevo mensaje en Seguimientos_Citas
      updateRowById_(SHEETS.CLIENTES, 'ID_Cliente', existing.ID_Cliente, {
        Ultimo_Contacto: today,
        ID_Propiedad_Interes: propId || existing.ID_Propiedad_Interes,
      });
      appendRowObject_(SHEETS.SEGUIMIENTOS, {
        ID_Seguimiento: generateNextId_(SHEETS.SEGUIMIENTOS, 'ID_Seguimiento', 'SEG-', 4),
        ID_Cliente: existing.ID_Cliente,
        ID_Propiedad: propId || existing.ID_Propiedad_Interes,
        ID_Asesor: existing.ID_Asesor_Asignado,
        Tipo_Actividad: 'WhatsApp',
        Fecha_Hora: now,
        Resultado: 'Mensaje entrante (Webhook): ' + message.slice(0, 300),
        Proxima_Accion: 'Responder seguimiento',
        Fecha_Proxima_Accion: today,
        Completado: 'FALSE',
      });
      return { deduplicated: true, ID_Cliente: existing.ID_Cliente };
    }

    // Asignar al captador de la propiedad o al primer ADMIN activo
    var propInfo = null;
    if (propId) {
      propInfo = getSheetObjects_(SHEETS.PROPIEDADES, true).find(function (p) {
        return p.ID_Propiedad === propId;
      });
    }
    const advisors = getSheetObjects_(SHEETS.ASESORES, true);
    const defaultAdmin = advisors.find(function (a) {
      return String(a.UserRole).toUpperCase() === 'ADMIN' && toBool_(a.UserActive);
    });
    const assignedAdvisorId = (propInfo && propInfo.ID_Asesor_Captador)
      ? propInfo.ID_Asesor_Captador
      : (defaultAdmin ? defaultAdmin.UserId : 'USR-001');

    const createdClient = {
      ID_Cliente: generateNextId_(SHEETS.CLIENTES, 'ID_Cliente', 'CLI-', 4),
      Nombre: name,
      Telefono: phone,
      Email: String(payload.email || '').trim().toLowerCase(),
      Estatus_CRM: 'Nuevo',
      Temperatura: 'Caliente',
      ID_Asesor_Asignado: assignedAdvisorId,
      Fuente: payload.source || 'WhatsApp',
      Operacion_Busca: propInfo ? propInfo.Operacion : (payload.operacion || 'Venta'),
      Tipo_Busca: propInfo ? propInfo.Tipo : (payload.tipo || 'Casa'),
      Presupuesto_Max_MXN: propInfo ? toNumber_(propInfo.Precio_MXN, 0) : 0,
      Forma_Pago: 'Por definir',
      Zona_Interes: propInfo ? propInfo.Colonia : '',
      ID_Propiedad_Interes: propId,
      Requisitos: '',
      Fecha_Primer_Contacto: today,
      Ultimo_Contacto: today,
      Proximo_Seguimiento: today,
      External_CRM_ID: externalId,
      Notas: message ? ('[Webhook] ' + message) : 'Lead creado automáticamente vía Webhook WhatsApp.',
    };
    appendRowObject_(SHEETS.CLIENTES, createdClient);

    appendRowObject_(SHEETS.SEGUIMIENTOS, {
      ID_Seguimiento: generateNextId_(SHEETS.SEGUIMIENTOS, 'ID_Seguimiento', 'SEG-', 4),
      ID_Cliente: createdClient.ID_Cliente,
      ID_Propiedad: propId,
      ID_Asesor: assignedAdvisorId,
      Tipo_Actividad: 'WhatsApp',
      Fecha_Hora: now,
      Resultado: message ? ('Lead entrante: ' + message.slice(0, 300)) : 'Lead entrante vía Webhook WhatsApp',
      Proxima_Accion: 'Contactar en menos de 15 minutos',
      Fecha_Proxima_Accion: today,
      Completado: 'FALSE',
    });

    return { deduplicated: false, client: createdClient };
  });
}

// ============================================================================
// PROPIETARIOS (Privacidad: ADMIN ve todos; ASESOR solo los que captó)
// ============================================================================

function listOwners_(user) {
  const owners = getSheetObjects_(SHEETS.PROPIETARIOS, true);
  return owners
    .filter(function (o) {
      if (user.isAdmin) return true;
      return String(o.ID_Asesor_Captador) === user.UserId;
    })
    .map(function (o) {
      const clean = Object.assign({}, o);
      delete clean._rowNumber;
      return clean;
    });
}

function saveOwner_(user, payload) {
  if (!payload || !payload.Nombre_Completo) {
    throw createApiError_('VALIDATION_ERROR', 'El nombre del propietario es obligatorio.');
  }
  return withWriteLock_(function () {
    const isUpdate = Boolean(payload.ID_Propietario);
    if (isUpdate) {
      const existing = getSheetObjects_(SHEETS.PROPIETARIOS, false).find(function (o) {
        return o.ID_Propietario === payload.ID_Propietario;
      });
      if (!existing) throw createApiError_('NOT_FOUND', 'Propietario no encontrado.');
      if (!user.isAdmin && existing.ID_Asesor_Captador !== user.UserId) {
        throw createApiError_('FORBIDDEN', 'Solo puedes editar propietarios que tú hayas captado.');
      }
      const updated = updateRowById_(SHEETS.PROPIETARIOS, 'ID_Propietario', payload.ID_Propietario, {
        Nombre_Completo: String(payload.Nombre_Completo).trim(),
        Telefono: payload.Telefono !== undefined ? normalizePhoneMX_(payload.Telefono) : existing.Telefono,
        Email: payload.Email !== undefined ? String(payload.Email).trim().toLowerCase() : existing.Email,
        Tipo_Persona: payload.Tipo_Persona || existing.Tipo_Persona,
        RFC: payload.RFC !== undefined ? String(payload.RFC).trim().toUpperCase() : existing.RFC,
        Relacion_Inmueble: payload.Relacion_Inmueble || existing.Relacion_Inmueble,
        ID_Asesor_Captador: user.isAdmin && payload.ID_Asesor_Captador ? payload.ID_Asesor_Captador : existing.ID_Asesor_Captador,
        Notas_Confidenciales: payload.Notas_Confidenciales !== undefined ? String(payload.Notas_Confidenciales).trim() : existing.Notas_Confidenciales,
      });
      return { owner: updated, created: false };
    }

    const newOwner = {
      ID_Propietario: generateNextId_(SHEETS.PROPIETARIOS, 'ID_Propietario', 'PROP-', 4),
      Nombre_Completo: String(payload.Nombre_Completo).trim(),
      Telefono: normalizePhoneMX_(payload.Telefono || ''),
      Email: String(payload.Email || '').trim().toLowerCase(),
      Tipo_Persona: payload.Tipo_Persona || 'Física',
      RFC: String(payload.RFC || '').trim().toUpperCase(),
      Relacion_Inmueble: payload.Relacion_Inmueble || 'Dueño Directo',
      ID_Asesor_Captador: (user.isAdmin && payload.ID_Asesor_Captador) ? payload.ID_Asesor_Captador : user.UserId,
      Notas_Confidenciales: String(payload.Notas_Confidenciales || '').trim(),
      Fecha_Alta: todayISO_(),
    };
    appendRowObject_(SHEETS.PROPIETARIOS, newOwner);
    return { owner: newOwner, created: true };
  });
}

// ============================================================================
// SEGUIMIENTOS Y CITAS (Bitácora CRM)
// ============================================================================

function listFollowUps_(user, clientId) {
  const rows = getSheetObjects_(SHEETS.SEGUIMIENTOS, true);
  const allowedClientIds = {};
  if (!user.isAdmin) {
    getSheetObjects_(SHEETS.CLIENTES, true).forEach(function (c) {
      if (c.ID_Asesor_Asignado === user.UserId) allowedClientIds[c.ID_Cliente] = true;
    });
  }

  return rows
    .filter(function (r) {
      if (clientId && String(r.ID_Cliente) !== String(clientId)) return false;
      if (!user.isAdmin && r.ID_Asesor !== user.UserId && !allowedClientIds[r.ID_Cliente]) return false;
      return true;
    })
    .map(function (r) {
      const clean = Object.assign({}, r);
      delete clean._rowNumber;
      clean.Completado = toBool_(r.Completado);
      return clean;
    })
    .sort(function (a, b) {
      return String(b.Fecha_Hora || '').localeCompare(String(a.Fecha_Hora || ''));
    });
}

function saveFollowUp_(user, payload) {
  if (!payload || !payload.ID_Cliente) {
    throw createApiError_('VALIDATION_ERROR', 'ID_Cliente es obligatorio para registrar un seguimiento.');
  }

  return withWriteLock_(function () {
    const isUpdate = Boolean(payload.ID_Seguimiento);
    const today = todayISO_();

    if (isUpdate) {
      const updated = updateRowById_(SHEETS.SEGUIMIENTOS, 'ID_Seguimiento', payload.ID_Seguimiento, {
        Tipo_Actividad: payload.Tipo_Actividad || undefined,
        Resultado: payload.Resultado !== undefined ? String(payload.Resultado).trim() : undefined,
        Proxima_Accion: payload.Proxima_Accion !== undefined ? String(payload.Proxima_Accion).trim() : undefined,
        Fecha_Proxima_Accion: payload.Fecha_Proxima_Accion !== undefined ? payload.Fecha_Proxima_Accion : undefined,
        Completado: payload.Completado !== undefined ? (toBool_(payload.Completado) ? 'TRUE' : 'FALSE') : undefined,
      });
      if (!updated) throw createApiError_('NOT_FOUND', 'Seguimiento no encontrado.');
      return { followUp: updated, created: false };
    }

    const item = {
      ID_Seguimiento: generateNextId_(SHEETS.SEGUIMIENTOS, 'ID_Seguimiento', 'SEG-', 4),
      ID_Cliente: String(payload.ID_Cliente).trim(),
      ID_Propiedad: String(payload.ID_Propiedad || '').trim(),
      ID_Asesor: user.UserId,
      Tipo_Actividad: payload.Tipo_Actividad || 'WhatsApp',
      Fecha_Hora: payload.Fecha_Hora || nowISO_(),
      Resultado: String(payload.Resultado || '').trim(),
      Proxima_Accion: String(payload.Proxima_Accion || '').trim(),
      Fecha_Proxima_Accion: String(payload.Fecha_Proxima_Accion || '').trim(),
      Completado: toBool_(payload.Completado) ? 'TRUE' : 'FALSE',
    };
    appendRowObject_(SHEETS.SEGUIMIENTOS, item);

    // Actualizar fechas de seguimiento en la ficha del cliente automáticamente
    const clientPatch = { Ultimo_Contacto: today };
    if (item.Fecha_Proxima_Accion) {
      clientPatch.Proximo_Seguimiento = item.Fecha_Proxima_Accion;
    }
    updateRowById_(SHEETS.CLIENTES, 'ID_Cliente', item.ID_Cliente, clientPatch);

    return { followUp: item, created: true };
  });
}
