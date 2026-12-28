/**
 * ============================================================================
 * QUORUM INMOBILIARIA — CIERRES, COMISIONES, DASHBOARD, LEGAL, RENTAS Y ASESORES
 * (ServicesClosing.gs)
 * ============================================================================
 */

/**
 * Registra el cierre de una operación (Venta o Renta) de forma atómica:
 * 1. Calcula comisión total y reparto (Inmobiliaria vs Asesor Cierre vs Asesor Captador).
 * 2. Inserta en `Operaciones_Cierres`.
 * 3. Actualiza `Propiedades` a 'Vendida' o 'Rentada' + referencia de cierre.
 * 4. Actualiza `Clientes` a 'Cerrado Ganado'.
 * 5. Si es Renta con datos de contrato, crea registro en `Control_Rentas`.
 * 6. Informa qué portales siguen publicados para retirarlos.
 */
function closeOperation_(user, payload) {
  const propId = String(payload.ID_Propiedad || '').trim();
  const clientId = String(payload.ID_Cliente || '').trim();
  const tipoOp = String(payload.Tipo_Operacion || '').trim(); // 'Venta' o 'Renta'
  const precioCierre = toNumber_(payload.Precio_Cierre_MXN, 0);

  if (!propId || !clientId || (tipoOp !== 'Venta' && tipoOp !== 'Renta') || precioCierre <= 0) {
    throw createApiError_(
      'VALIDATION_ERROR',
      'Debes seleccionar Propiedad, Cliente comprador/arrendatario, Tipo (Venta/Renta) y Precio final de cierre.'
    );
  }

  return withWriteLock_(function () {
    const props = getSheetObjects_(SHEETS.PROPIEDADES, false);
    const prop = props.find(function (p) { return p.ID_Propiedad === propId; });
    if (!prop) throw createApiError_('NOT_FOUND', 'Propiedad no encontrada: ' + propId);

    const clients = getSheetObjects_(SHEETS.CLIENTES, false);
    const client = clients.find(function (c) { return c.ID_Cliente === clientId; });
    if (!client) throw createApiError_('NOT_FOUND', 'Cliente no encontrado en el CRM: ' + clientId);

    // Un ASESOR solo puede cerrar con sus propios clientes asignados
    if (!user.isAdmin && client.ID_Asesor_Asignado !== user.UserId) {
      throw createApiError_('FORBIDDEN', 'Solo puedes vincular un cliente asignado a tu cuenta.');
    }

    const asesorCierreId = (user.isAdmin && payload.ID_Asesor_Cierre)
      ? String(payload.ID_Asesor_Cierre).trim()
      : user.UserId;
    const asesorCaptadorId = String(payload.ID_Asesor_Captador || prop.ID_Asesor_Captador || asesorCierreId).trim();

    // Cálculo de comisión total
    const tipoComision = payload.Tipo_Comision || (tipoOp === 'Renta' ? 'Mes de Renta' : 'Porcentaje');
    const valorPactado = toNumber_(payload.Valor_Comision_Pactado, tipoOp === 'Renta' ? 1 : toNumber_(prop.Comision_Pactada_Pct, 0.05));

    var comisionTotal = 0;
    if (tipoComision === 'Porcentaje') {
      // Aceptar tanto 0.05 como 5 (si > 1 se divide entre 100)
      const pctNorm = valorPactado > 1 ? (valorPactado / 100) : valorPactado;
      comisionTotal = Math.round(precioCierre * pctNorm * 100) / 100;
    } else if (tipoComision === 'Mes de Renta') {
      comisionTotal = Math.round(precioCierre * valorPactado * 100) / 100;
    } else {
      // Monto Fijo
      comisionTotal = Math.round(valorPactado * 100) / 100;
    }

    const comisionExterna = toNumber_(payload.Comision_Externa_MXN, 0);
    const comisionNetaQuorum = Math.max(0, comisionTotal - comisionExterna);

    // Reparto de porcentajes sobre la comisión neta de Quorum
    var pctInmob = toNumber_(payload.Pct_Inmobiliaria, 0.50);
    var pctAsesorCierre = toNumber_(payload.Pct_Asesor_Cierre, 0.50);
    var pctAsesorCaptador = toNumber_(payload.Pct_Asesor_Captador, 0);

    // Normalizar si el frontend manda 50 en lugar de 0.50
    if (pctInmob > 1) pctInmob = pctInmob / 100;
    if (pctAsesorCierre > 1) pctAsesorCierre = pctAsesorCierre / 100;
    if (pctAsesorCaptador > 1) pctAsesorCaptador = pctAsesorCaptador / 100;

    if (pctInmob + pctAsesorCierre + pctAsesorCaptador > 1.001) {
      throw createApiError_('VALIDATION_ERROR', 'La suma de porcentajes de reparto (Inmobiliaria + Asesor Cierre + Captador) no puede exceder 100%.');
    }

    const comInmobMXN = Math.round(comisionNetaQuorum * pctInmob * 100) / 100;
    const comCierreMXN = Math.round(comisionNetaQuorum * pctAsesorCierre * 100) / 100;
    const comCaptadorMXN = Math.round(comisionNetaQuorum * pctAsesorCaptador * 100) / 100;

    const year = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy');
    const opId = generateNextId_(SHEETS.OPERACIONES, 'ID_Operacion', 'OP-' + year + '-', 3);
    const fechaCierre = payload.Fecha_Cierre || todayISO_();

    const opRecord = {
      ID_Operacion: opId,
      ID_Propiedad: propId,
      Tipo_Inmueble_Snap: prop.Tipo || 'Otro',
      Tipo_Operacion: tipoOp,
      ID_Cliente: clientId,
      ID_Asesor_Cierre: asesorCierreId,
      ID_Asesor_Captador: asesorCaptadorId,
      Fecha_Apartado: String(payload.Fecha_Apartado || '').trim(),
      Fecha_Cierre: fechaCierre,
      Precio_Lista_MXN: toNumber_(prop.Precio_MXN, precioCierre),
      Precio_Cierre_MXN: precioCierre,
      Tipo_Comision: tipoComision,
      Valor_Comision_Pactado: valorPactado,
      Comision_Total_MXN: comisionTotal,
      Pct_Inmobiliaria: pctInmob,
      Comision_Inmobiliaria_MXN: comInmobMXN,
      Pct_Asesor_Cierre: pctAsesorCierre,
      Comision_Asesor_Cierre_MXN: comCierreMXN,
      Pct_Asesor_Captador: pctAsesorCaptador,
      Comision_Asesor_Captador_MXN: comCaptadorMXN,
      Comision_Externa_MXN: comisionExterna,
      Estatus_Cobro: payload.Estatus_Cobro || 'Pendiente',
      Fecha_Cobro: String(payload.Fecha_Cobro || '').trim(),
      Notaria_Referencia: String(payload.Notaria_Referencia || '').trim(),
      Notas_Cierre: String(payload.Notas_Cierre || '').trim(),
    };

    appendRowObject_(SHEETS.OPERACIONES, opRecord);

    // Actualizar Propiedad → Histórico ('Vendida' o 'Rentada')
    const nuevoEstatusProp = tipoOp === 'Venta' ? 'Vendida' : 'Rentada';
    updateRowById_(SHEETS.PROPIEDADES, 'ID_Propiedad', propId, {
      Estatus: nuevoEstatusProp,
      ID_Operacion_Cierre: opId,
      Fecha_Actualizacion: nowISO_(),
    });

    // Actualizar Cliente → 'Cerrado Ganado'
    updateRowById_(SHEETS.CLIENTES, 'ID_Cliente', clientId, {
      Estatus_CRM: 'Cerrado Ganado',
      ID_Propiedad_Interes: propId,
      Ultimo_Contacto: fechaCierre,
    });

    // Si es Renta, crear automáticamente registro en Control_Rentas
    var rentalRecord = null;
    if (tipoOp === 'Renta') {
      const start = payload.Renta_Fecha_Inicio || fechaCierre;
      const end = payload.Renta_Fecha_Fin || addMonthsISO_(start, 12);
      rentalRecord = {
        ID_Renta: generateNextId_(SHEETS.CONTROL_RENTAS, 'ID_Renta', 'REN-', 4),
        ID_Operacion: opId,
        ID_Propiedad: propId,
        ID_Cliente_Inquilino: clientId,
        Fecha_Inicio: start,
        Fecha_Fin: end,
        Renta_Mensual_MXN: precioCierre,
        Dia_Limite_Pago: toNumber_(payload.Dia_Limite_Pago, 5),
        Deposito_Garantia_MXN: toNumber_(payload.Deposito_Garantia_MXN, precioCierre),
        Poliza_Juridica: payload.Poliza_Juridica || 'Sí',
        Estatus_Contrato: 'Vigente',
        Ultimo_Mes_Pagado: start.slice(0, 7),
        Notas_Renta: String(payload.Notas_Renta || '').trim(),
      };
      appendRowObject_(SHEETS.CONTROL_RENTAS, rentalRecord);
    }

    // Identificar portales que siguen activos para recordar al asesor retirarlos
    const activePortals = getSheetObjects_(SHEETS.PUBLICACIONES, true)
      .filter(function (p) { return p.ID_Propiedad === propId && p.Estatus_Publicacion === 'Publicada'; })
      .map(function (p) { return p.Canal; });

    return {
      operation: sanitizeOperationForUser_(opRecord, user),
      rental: rentalRecord,
      nuevoEstatusPropiedad: nuevoEstatusProp,
      portalesPorRetirar: activePortals,
    };
  });
}

/**
 * Actualiza estatus de cobro de una operación cerrada (solo ADMIN).
 */
function updateOperationPayment_(user, payload) {
  requireAdmin_(user);
  const opId = String(payload.ID_Operacion || '').trim();
  if (!opId) throw createApiError_('VALIDATION_ERROR', 'ID_Operacion requerido.');

  return withWriteLock_(function () {
    const updated = updateRowById_(SHEETS.OPERACIONES, 'ID_Operacion', opId, {
      Estatus_Cobro: payload.Estatus_Cobro || undefined,
      Fecha_Cobro: payload.Fecha_Cobro !== undefined ? payload.Fecha_Cobro : undefined,
      Notaria_Referencia: payload.Notaria_Referencia !== undefined ? payload.Notaria_Referencia : undefined,
      Notas_Cierre: payload.Notas_Cierre !== undefined ? payload.Notas_Cierre : undefined,
    });
    if (!updated) throw createApiError_('NOT_FOUND', 'Operación no encontrada.');
    return { operation: updated };
  });
}

/**
 * Filtra los campos financieros sensibles de una operación según el rol del usuario.
 */
function sanitizeOperationForUser_(op, user) {
  const clean = Object.assign({}, op);
  delete clean._rowNumber;

  if (user.isAdmin) return clean;

  // Para ASESOR: calcular únicamente SU comisión y eliminar la comisión de la inmobiliaria y de terceros
  var miComision = 0;
  if (op.ID_Asesor_Cierre === user.UserId) {
    miComision += toNumber_(op.Comision_Asesor_Cierre_MXN, 0);
  }
  if (op.ID_Asesor_Captador === user.UserId) {
    miComision += toNumber_(op.Comision_Asesor_Captador_MXN, 0);
  }

  return {
    ID_Operacion: op.ID_Operacion,
    ID_Propiedad: op.ID_Propiedad,
    Tipo_Inmueble_Snap: op.Tipo_Inmueble_Snap,
    Tipo_Operacion: op.Tipo_Operacion,
    ID_Cliente: op.ID_Cliente,
    ID_Asesor_Cierre: op.ID_Asesor_Cierre,
    ID_Asesor_Captador: op.ID_Asesor_Captador,
    Fecha_Apartado: op.Fecha_Apartado,
    Fecha_Cierre: op.Fecha_Cierre,
    Precio_Cierre_MXN: toNumber_(op.Precio_Cierre_MXN, 0),
    Mi_Comision_MXN: Math.round(miComision * 100) / 100,
    Estatus_Cobro: op.Estatus_Cobro,
    Fecha_Cobro: op.Fecha_Cobro,
    Notaria_Referencia: op.Notaria_Referencia,
  };
}

/**
 * Construye todas las métricas del Dashboard con privacidad estricta por rol.
 * Filtros: fechaInicio (YYYY-MM-DD), fechaFin (YYYY-MM-DD), asesorId (solo ADMIN).
 */
function getDashboardData_(user, filters) {
  const f = filters || {};
  const ops = getSheetObjects_(SHEETS.OPERACIONES, true);
  const advisors = getSheetObjects_(SHEETS.ASESORES, true);
  const props = getSheetObjects_(SHEETS.PROPIEDADES, true);
  const clients = getSheetObjects_(SHEETS.CLIENTES, true);

  const advisorNameById = {};
  advisors.forEach(function (a) { advisorNameById[a.UserId] = a.UserName; });

  const propTitleById = {};
  props.forEach(function (p) { propTitleById[p.ID_Propiedad] = p.Titulo; });

  const clientNameById = {};
  clients.forEach(function (c) { clientNameById[c.ID_Cliente] = c.Nombre; });

  const fechaInicio = String(f.fechaInicio || '').trim();
  const fechaFin = String(f.fechaFin || '').trim();
  // Regla de privacidad: un ASESOR nunca puede filtrar por otro asesor
  const filterAsesorId = user.isAdmin ? String(f.asesorId || '').trim() : user.UserId;

  const filteredOps = ops.filter(function (op) {
    const fc = String(op.Fecha_Cierre || '').slice(0, 10);
    if (fechaInicio && fc && fc < fechaInicio) return false;
    if (fechaFin && fc && fc > fechaFin) return false;

    if (filterAsesorId) {
      if (op.ID_Asesor_Cierre !== filterAsesorId && op.ID_Asesor_Captador !== filterAsesorId) {
        return false;
      }
    }
    return true;
  });

  // Inicializar cubetas para gráfica "Qué se vende más" (todos los tipos oficiales)
  const tiposBase = ['Casa', 'Departamento', 'Terreno', 'Bodega', 'Nave', 'Local', 'Otro'];
  const porTipoMap = {};
  tiposBase.forEach(function (t) {
    porTipoMap[t] = { tipo: t, operaciones: 0, volumenMXN: 0, comisionMXN: 0 };
  });

  const porAsesorMap = {};
  var totalVolumen = 0;
  var totalComisiones = 0;
  var totalComisionInmobiliaria = 0;
  var totalMiComision = 0;
  var ventasCount = 0;
  var rentasCount = 0;

  const sanitizedOps = filteredOps.map(function (op) {
    const precio = toNumber_(op.Precio_Cierre_MXN, 0);
    const comTotal = toNumber_(op.Comision_Total_MXN, 0);
    const comInmob = toNumber_(op.Comision_Inmobiliaria_MXN, 0);
    const comCierre = toNumber_(op.Comision_Asesor_Cierre_MXN, 0);
    const comCaptador = toNumber_(op.Comision_Asesor_Captador_MXN, 0);

    totalVolumen += precio;
    if (op.Tipo_Operacion === 'Venta') ventasCount++;
    if (op.Tipo_Operacion === 'Renta') rentasCount++;

    const tipoKey = porTipoMap[op.Tipo_Inmueble_Snap] ? op.Tipo_Inmueble_Snap : 'Otro';
    porTipoMap[tipoKey].operaciones++;
    porTipoMap[tipoKey].volumenMXN += precio;

    if (user.isAdmin) {
      totalComisiones += comTotal;
      totalComisionInmobiliaria += comInmob;
      porTipoMap[tipoKey].comisionMXN += comTotal;

      const asesorId = op.ID_Asesor_Cierre || 'SIN_ASIGNAR';
      if (!porAsesorMap[asesorId]) {
        porAsesorMap[asesorId] = {
          userId: asesorId,
          nombre: advisorNameById[asesorId] || 'Sin asignar',
          operaciones: 0,
          comisionTotalMXN: 0,
          comisionAsesorMXN: 0,
          volumenMXN: 0,
        };
      }
      porAsesorMap[asesorId].operaciones++;
      porAsesorMap[asesorId].comisionTotalMXN += comTotal;
      porAsesorMap[asesorId].comisionAsesorMXN += comCierre;
      porAsesorMap[asesorId].volumenMXN += precio;
    } else {
      var mine = 0;
      if (op.ID_Asesor_Cierre === user.UserId) mine += comCierre;
      if (op.ID_Asesor_Captador === user.UserId) mine += comCaptador;
      totalMiComision += mine;
      porTipoMap[tipoKey].comisionMXN += mine;
    }

    const row = sanitizeOperationForUser_(op, user);
    row._meta = {
      propiedadTitulo: propTitleById[op.ID_Propiedad] || op.ID_Propiedad,
      clienteNombre: clientNameById[op.ID_Cliente] || op.ID_Cliente,
      asesorCierreNombre: advisorNameById[op.ID_Asesor_Cierre] || '',
    };
    return row;
  });

  // Contadores de inventario y CRM visibles para el rol
  const activePropsCount = props.filter(function (p) {
    return ACTIVE_PROPERTY_STATUSES.indexOf(String(p.Estatus)) !== -1;
  }).length;
  const myClientsCount = clients.filter(function (c) {
    return user.isAdmin || c.ID_Asesor_Asignado === user.UserId;
  }).length;

  const resumenGeneral = user.isAdmin
    ? {
        operacionesCerradas: filteredOps.length,
        ventasCerradas: ventasCount,
        rentasCerradas: rentasCount,
        volumenCerradoMXN: Math.round(totalVolumen * 100) / 100,
        totalComisionesMXN: Math.round(totalComisiones * 100) / 100,
        comisionInmobiliariaMXN: Math.round(totalComisionInmobiliaria * 100) / 100,
        propiedadesActivas: activePropsCount,
        clientesTotales: myClientsCount,
      }
    : {
        operacionesCerradas: filteredOps.length,
        ventasCerradas: ventasCount,
        rentasCerradas: rentasCount,
        volumenCerradoMXN: Math.round(totalVolumen * 100) / 100,
        miComisionTotalMXN: Math.round(totalMiComision * 100) / 100,
        propiedadesActivas: activePropsCount,
        misClientes: myClientsCount,
      };

  const asesoresRanking = user.isAdmin
    ? Object.keys(porAsesorMap)
        .map(function (k) { return porAsesorMap[k]; })
        .sort(function (a, b) { return b.comisionTotalMXN - a.comisionTotalMXN; })
    : [];

  return {
    scope: user.isAdmin ? 'GLOBAL_ADMIN' : 'PERSONAL_ASESOR',
    filtrosAplicados: {
      fechaInicio: fechaInicio,
      fechaFin: fechaFin,
      asesorId: filterAsesorId,
    },
    resumenGeneral: resumenGeneral,
    queSeVendeMas: tiposBase.map(function (t) { return porTipoMap[t]; }),
    operacionesPorAsesor: asesoresRanking,
    ventasPorAsesor: asesoresRanking,
    operaciones: sanitizedOps.sort(function (a, b) {
      return String(b.Fecha_Cierre || '').localeCompare(String(a.Fecha_Cierre || ''));
    }),
  };
}

// ============================================================================
// EXPEDIENTE LEGAL (Checklist de Certeza Jurídica)
// ============================================================================

function listLegalFiles_(user, propertyId) {
  const rows = getSheetObjects_(SHEETS.EXPEDIENTE_LEGAL, true);
  return rows
    .filter(function (r) { return !propertyId || r.ID_Propiedad === propertyId; })
    .map(function (r) {
      const clean = Object.assign({}, r);
      delete clean._rowNumber;
      clean.porcentajeCompleto = computeLegalCompletionPct_(r);
      return clean;
    });
}

function saveLegalFile_(user, payload) {
  const propId = String(payload.ID_Propiedad || '').trim();
  if (!propId) throw createApiError_('VALIDATION_ERROR', 'ID_Propiedad es obligatorio.');

  return withWriteLock_(function () {
    const today = todayISO_();
    const existing = getSheetObjects_(SHEETS.EXPEDIENTE_LEGAL, false).find(function (r) {
      return r.ID_Propiedad === propId;
    });

    const fields = {
      Contrato_Intermediacion: payload.Contrato_Intermediacion || (existing ? existing.Contrato_Intermediacion : 'Pendiente'),
      Escritura_RPP: payload.Escritura_RPP || (existing ? existing.Escritura_RPP : 'Pendiente'),
      Libertad_Gravamen: payload.Libertad_Gravamen || (existing ? existing.Libertad_Gravamen : 'Pendiente'),
      Predial_Al_Corriente: payload.Predial_Al_Corriente || (existing ? existing.Predial_Al_Corriente : 'Pendiente'),
      Agua_No_Adeudo: payload.Agua_No_Adeudo || (existing ? existing.Agua_No_Adeudo : 'Pendiente'),
      INE_CURP_Propietario: payload.INE_CURP_Propietario || (existing ? existing.INE_CURP_Propietario : 'Pendiente'),
      Comprobante_Domicilio: payload.Comprobante_Domicilio || (existing ? existing.Comprobante_Domicilio : 'Pendiente'),
      Avaluo_Vigente: payload.Avaluo_Vigente || (existing ? existing.Avaluo_Vigente : 'Pendiente'),
      Enlace_Carpeta_Legal: payload.Enlace_Carpeta_Legal !== undefined ? String(payload.Enlace_Carpeta_Legal).trim() : (existing ? existing.Enlace_Carpeta_Legal : ''),
      Notas_Legales: payload.Notas_Legales !== undefined ? String(payload.Notas_Legales).trim() : (existing ? existing.Notas_Legales : ''),
      Ultima_Revision: today,
    };

    const pct = computeLegalCompletionPct_(fields);
    fields.Estatus_Legal_Global = payload.Estatus_Legal_Global || (pct === 100 ? 'Listo para Escriturar' : (pct >= 50 ? 'Listo para Ofertar' : 'Incompleto'));

    if (existing) {
      const updated = updateRowById_(SHEETS.EXPEDIENTE_LEGAL, 'ID_Expediente', existing.ID_Expediente, fields);
      updated.porcentajeCompleto = pct;
      return { legalFile: updated };
    }

    const created = Object.assign({
      ID_Expediente: generateNextId_(SHEETS.EXPEDIENTE_LEGAL, 'ID_Expediente', 'EXP-', 4),
      ID_Propiedad: propId,
    }, fields);
    appendRowObject_(SHEETS.EXPEDIENTE_LEGAL, created);
    created.porcentajeCompleto = pct;
    return { legalFile: created };
  });
}

// ============================================================================
// CONTROL DE RENTAS (Contratos activos y cobros mensuales)
// ============================================================================

function listRentals_(user) {
  const rentals = getSheetObjects_(SHEETS.CONTROL_RENTAS, true);
  const props = getSheetObjects_(SHEETS.PROPIEDADES, true);
  const clients = getSheetObjects_(SHEETS.CLIENTES, true);

  const propMap = {};
  props.forEach(function (p) { propMap[p.ID_Propiedad] = p; });

  const clientMap = {};
  clients.forEach(function (c) { clientMap[c.ID_Cliente] = c; });

  return rentals
    .filter(function (r) {
      if (user.isAdmin) return true;
      const client = clientMap[r.ID_Cliente_Inquilino];
      return client && client.ID_Asesor_Asignado === user.UserId;
    })
    .map(function (r) {
      const clean = Object.assign({}, r);
      delete clean._rowNumber;
      clean.Renta_Mensual_MXN = toNumber_(r.Renta_Mensual_MXN, 0);
      clean.Deposito_Garantia_MXN = toNumber_(r.Deposito_Garantia_MXN, 0);
      clean.Dia_Limite_Pago = toNumber_(r.Dia_Limite_Pago, 5);
      clean._meta = {
        propiedadTitulo: propMap[r.ID_Propiedad] ? propMap[r.ID_Propiedad].Titulo : r.ID_Propiedad,
        inquilinoNombre: clientMap[r.ID_Cliente_Inquilino] ? clientMap[r.ID_Cliente_Inquilino].Nombre : r.ID_Cliente_Inquilino,
        inquilinoTelefono: clientMap[r.ID_Cliente_Inquilino] ? clientMap[r.ID_Cliente_Inquilino].Telefono : '',
      };
      return clean;
    });
}

function saveRental_(user, payload) {
  if (!payload || !payload.ID_Renta) {
    throw createApiError_('VALIDATION_ERROR', 'ID_Renta es obligatorio para actualizar el contrato.');
  }
  return withWriteLock_(function () {
    const updated = updateRowById_(SHEETS.CONTROL_RENTAS, 'ID_Renta', payload.ID_Renta, {
      Fecha_Fin: payload.Fecha_Fin || undefined,
      Renta_Mensual_MXN: payload.Renta_Mensual_MXN !== undefined ? toNumber_(payload.Renta_Mensual_MXN, 0) : undefined,
      Dia_Limite_Pago: payload.Dia_Limite_Pago !== undefined ? toNumber_(payload.Dia_Limite_Pago, 5) : undefined,
      Poliza_Juridica: payload.Poliza_Juridica || undefined,
      Estatus_Contrato: payload.Estatus_Contrato || undefined,
      Ultimo_Mes_Pagado: payload.Ultimo_Mes_Pagado !== undefined ? String(payload.Ultimo_Mes_Pagado).trim() : undefined,
      Notas_Renta: payload.Notas_Renta !== undefined ? String(payload.Notas_Renta).trim() : undefined,
    });
    if (!updated) throw createApiError_('NOT_FOUND', 'Contrato de renta no encontrado.');
    return { rental: updated };
  });
}

// ============================================================================
// GESTIÓN DE ASESORES Y LISTA BLANCA DE CORREOS GOOGLE (Solo ADMIN edita)
// ============================================================================

function listAdvisors_(user) {
  const rows = getSheetObjects_(SHEETS.ASESORES, true);
  if (user.isAdmin) {
    return rows.map(function (r) {
      const clean = Object.assign({}, r);
      delete clean._rowNumber;
      clean.UserActive = toBool_(r.UserActive);
      clean.Porcentaje_Comision_Base = toNumber_(r.Porcentaje_Comision_Base, 0.50);
      return clean;
    });
  }
  // Para ASESOR: directorio básico sin comisiones ni datos administrativos de otros
  return rows
    .filter(function (r) { return toBool_(r.UserActive); })
    .map(function (r) {
      return {
        UserId: r.UserId,
        UserName: r.UserName,
        UserRole: r.UserRole,
        Telefono_WhatsApp: r.Telefono_WhatsApp,
        Foto_Perfil_URL: r.Foto_Perfil_URL,
      };
    });
}

/**
 * Permite al ADMIN registrar nuevos correos autorizados para iniciar sesión con Google,
 * cambiar rol (ADMIN/ASESOR) o activar/desactivar acceso inmediatamente.
 */
function saveAdvisor_(user, payload) {
  requireAdmin_(user);

  const email = String(payload.UserEmail || '').trim().toLowerCase();
  const name = String(payload.UserName || '').trim();
  if (!email || email.indexOf('@') === -1 || !name) {
    throw createApiError_('VALIDATION_ERROR', 'UserEmail válido y UserName son obligatorios.');
  }

  return withWriteLock_(function () {
    const advisors = getSheetObjects_(SHEETS.ASESORES, false);
    const isUpdate = Boolean(payload.UserId);

    // Evitar correos duplicados
    const duplicate = advisors.find(function (a) {
      return String(a.UserEmail).trim().toLowerCase() === email && (!isUpdate || a.UserId !== payload.UserId);
    });
    if (duplicate) {
      throw createApiError_('DUPLICATE_EMAIL', 'El correo ' + email + ' ya está registrado para ' + duplicate.UserName + '.');
    }

    var pctBase = toNumber_(payload.Porcentaje_Comision_Base, 0.50);
    if (pctBase > 1) pctBase = pctBase / 100;

    if (isUpdate) {
      // Impedir que el único ADMIN activo se desactive a sí mismo
      if (payload.UserId === user.UserId && payload.UserActive !== undefined && !toBool_(payload.UserActive)) {
        throw createApiError_('FORBIDDEN', 'No puedes desactivar tu propia cuenta de administrador.');
      }

      const updated = updateRowById_(SHEETS.ASESORES, 'UserId', payload.UserId, {
        UserEmail: email,
        UserName: name,
        UserRole: String(payload.UserRole || 'ASESOR').toUpperCase() === 'ADMIN' ? 'ADMIN' : 'ASESOR',
        UserActive: payload.UserActive !== undefined ? (toBool_(payload.UserActive) ? 'TRUE' : 'FALSE') : undefined,
        Telefono_WhatsApp: payload.Telefono_WhatsApp !== undefined ? normalizePhoneMX_(payload.Telefono_WhatsApp) : undefined,
        Porcentaje_Comision_Base: pctBase,
      });
      if (!updated) throw createApiError_('NOT_FOUND', 'Asesor no encontrado.');
      return { advisor: updated, created: false };
    }

    const newAdvisor = {
      UserId: generateNextId_(SHEETS.ASESORES, 'UserId', 'USR-', 3),
      UserEmail: email,
      UserName: name,
      UserRole: String(payload.UserRole || 'ASESOR').toUpperCase() === 'ADMIN' ? 'ADMIN' : 'ASESOR',
      UserActive: payload.UserActive === undefined ? 'TRUE' : (toBool_(payload.UserActive) ? 'TRUE' : 'FALSE'),
      Telefono_WhatsApp: normalizePhoneMX_(payload.Telefono_WhatsApp || CONFIG.OFFICIAL_WHATSAPP),
      Porcentaje_Comision_Base: pctBase,
      Foto_Perfil_URL: '',
      Ultimo_Acceso: '',
      Fecha_Alta: todayISO_(),
    };
    appendRowObject_(SHEETS.ASESORES, newAdvisor);
    return { advisor: newAdvisor, created: true };
  });
}

function getCatalogsConfig_() {
  const rows = getSheetObjects_(SHEETS.CONFIG, true);
  const grouped = {};
  rows
    .filter(function (r) { return toBool_(r.Activo); })
    .sort(function (a, b) { return toNumber_(a.Orden, 99) - toNumber_(b.Orden, 99); })
    .forEach(function (r) {
      const cat = String(r.Tipo_Catalogo || 'OTRO').trim();
      if (!grouped[cat]) grouped[cat] = [];
      var meta = {};
      try {
        if (r.Meta_JSON) meta = JSON.parse(r.Meta_JSON);
      } catch (e) {
        meta = {};
      }
      grouped[cat].push({
        clave: r.Clave,
        valor: r.Valor,
        orden: toNumber_(r.Orden, 0),
        meta: meta,
      });
    });
  return grouped;
}

function addMonthsISO_(isoDate, months) {
  const parts = String(isoDate || todayISO_()).split('-');
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1 + (months || 12), Number(parts[2] || 1));
  return Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyyy-MM-dd');
}
