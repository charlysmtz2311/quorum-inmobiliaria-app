/**
 * ============================================================================
 * QUORUM INMOBILIARIA — ESTADO CENTRAL EN MEMORIA (state.js)
 * ============================================================================
 */

import { APP_CONFIG } from './config.js';

export const appState = {
  demoMode: false,
  idToken: null,
  user: null,
  activeRoute: 'home',

  catalogs: {},
  properties: [],
  photos: [],
  portals: [],
  clients: [],
  owners: [],
  followUps: [],
  legalFiles: [],
  rentals: [],
  advisors: [],
  dashboard: null,

  // Filtros UI compartidos
  globalSearch: '',
  propertyFilters: {
    scope: 'activo', // 'activo' | 'historico'
    operacion: '',
    tipo: '',
    estatus: '',
    sort: 'newest',
  },
  dashboardFilters: {
    fechaInicio: '',
    fechaFin: '',
    asesorId: '',
  },
};

export function hydrateBootstrap(data) {
  appState.user = data.user || null;
  appState.catalogs = data.catalogs || {};
  appState.properties = data.properties || [];
  appState.photos = data.photos || [];
  appState.portals = data.portals || [];
  appState.clients = data.clients || [];
  appState.owners = data.owners || [];
  appState.followUps = data.followUps || [];
  appState.legalFiles = data.legalFiles || [];
  appState.rentals = data.rentals || [];
  appState.advisors = data.advisors || [];
  appState.dashboard = data.dashboard || null;
}

export function getPortalsList() {
  const fromCatalog = (appState.catalogs?.PORTAL || []).map((c) => c.valor);
  return fromCatalog.length ? fromCatalog : APP_CONFIG.DEFAULT_PORTALS;
}

/**
 * Datos realistas de Morelia (solo se activan si el usuario presiona "Vista Previa Demo"
 * antes de configurar su Google Client ID; nunca se mezclan con producción).
 */
export function buildDemoBootstrap(role = 'ADMIN') {
  const isAdmin = role === 'ADMIN';
  const user = isAdmin
    ? {
        UserId: 'USR-001',
        UserEmail: 'charlysansupra@gmail.com',
        UserName: 'Carlos (Admin Quorum)',
        UserRole: 'ADMIN',
        isAdmin: true,
        Telefono_WhatsApp: '524432467109',
        Porcentaje_Comision_Base: 0.5,
        Foto_Perfil_URL: '',
      }
    : {
        UserId: 'USR-002',
        UserEmail: 'sofia.asesor@quoruminmobiliaria.mx',
        UserName: 'Sofía Mendoza',
        UserRole: 'ASESOR',
        isAdmin: false,
        Telefono_WhatsApp: '524431234567',
        Porcentaje_Comision_Base: 0.5,
        Foto_Perfil_URL: '',
      };

  const advisors = [
    { UserId: 'USR-001', UserEmail: 'charlysansupra@gmail.com', UserName: 'Carlos (Admin Quorum)', UserRole: 'ADMIN', UserActive: true, Telefono_WhatsApp: '524432467109', Porcentaje_Comision_Base: 0.5 },
    { UserId: 'USR-002', UserEmail: 'sofia.asesor@quoruminmobiliaria.mx', UserName: 'Sofía Mendoza', UserRole: 'ASESOR', UserActive: true, Telefono_WhatsApp: '524431234567', Porcentaje_Comision_Base: 0.5 },
    { UserId: 'USR-003', UserEmail: 'diego.asesor@quoruminmobiliaria.mx', UserName: 'Diego Ramírez', UserRole: 'ASESOR', UserActive: true, Telefono_WhatsApp: '524439876543', Porcentaje_Comision_Base: 0.5 },
  ];

  const properties = [
    {
      ID_Propiedad: 'SR-0001',
      Titulo: 'Residencia Contemporánea en Altozano con Vista al Campo',
      Estatus: 'Disponible',
      Operacion: 'Venta',
      Tipo: 'Casa',
      Precio_MXN: 6850000,
      Municipio: 'Morelia',
      Colonia: 'Altozano',
      Calle_Numero_Privado: 'Privada del Bosque #114',
      Latitud: 19.6625,
      Longitud: -101.1688,
      Sup_Terreno_m2: 240,
      Sup_Construccion_m2: 315,
      Recamaras: 4,
      Banos: 4,
      Estacionamientos: 3,
      Creditos_Aceptados: 'Contado, Crédito Bancario, Cofinavit',
      Uso_Suelo: 'Habitacional',
      Servicios: 'Agua, Luz, Gas estacionario, Vigilancia 24/7',
      Situacion_Legal: 'Escriturada y libre de gravamen',
      Autorizacion_Comercializar: 'Firmada',
      Comision_Pactada_Pct: 0.05,
      Es_Exclusiva: true,
      ID_Asesor_Captador: 'USR-001',
      Foto_Principal_URL: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1000&q=80',
      Enlace_Drive: '',
      Descripcion_Comercial: 'Residencia en coto privado con doble altura, cocina integral en cuarzo, jardín trasero y terraza panorámica en Altozano.',
      Fecha_Alta: '2026-10-12',
      Fecha_Actualizacion: '2026-12-20 11:30:00',
      _meta: {
        esHistorico: false,
        asesorCaptadorNombre: 'Carlos (Admin Quorum)',
        fotosCount: 3,
        portalesPublicados: ['Facebook Marketplace', 'Instagram', 'Inmuebles24', 'Página Web', 'Lona Física'],
        portalesFaltantes: ['Vivanuncios', 'Grupos WhatsApp'],
        totalPortales: 7,
        alertaRetiroPortales: false,
        expedienteLegalPct: 100,
        expedienteLegalEstatus: 'Listo para Escriturar',
      },
    },
    {
      ID_Propiedad: 'SR-0005',
      Titulo: 'Departamento Ejecutivo en Tres Marías Torre Norte',
      Estatus: 'Disponible',
      Operacion: 'Renta',
      Tipo: 'Departamento',
      Precio_MXN: 18500,
      Municipio: 'Morelia',
      Colonia: 'Tres Marías',
      Calle_Numero_Privado: 'Torre Norte Depto 402',
      Latitud: 19.7262,
      Longitud: -101.1191,
      Sup_Terreno_m2: 118,
      Sup_Construccion_m2: 118,
      Recamaras: 2,
      Banos: 2,
      Estacionamientos: 2,
      Creditos_Aceptados: 'Póliza Jurídica + Depósito',
      Uso_Suelo: 'Habitacional',
      Servicios: 'Elevador, Gym, Roof Garden, Seguridad 24/7',
      Situacion_Legal: 'Escriturada',
      Autorizacion_Comercializar: 'Firmada',
      Comision_Pactada_Pct: 1,
      Es_Exclusiva: false,
      ID_Asesor_Captador: 'USR-002',
      Foto_Principal_URL: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80',
      Enlace_Drive: '',
      Descripcion_Comercial: 'Departamento amueblado con vista panorámica al club de golf, cocina equipada y amenidades de primer nivel.',
      Fecha_Alta: '2026-11-04',
      Fecha_Actualizacion: '2026-12-22 09:15:00',
      _meta: {
        esHistorico: false,
        asesorCaptadorNombre: 'Sofía Mendoza',
        fotosCount: 2,
        portalesPublicados: ['Facebook Marketplace', 'Instagram', 'Grupos WhatsApp'],
        portalesFaltantes: ['Inmuebles24', 'Vivanuncios', 'Página Web', 'Lona Física'],
        totalPortales: 7,
        alertaRetiroPortales: false,
        expedienteLegalPct: 75,
        expedienteLegalEstatus: 'Listo para Ofertar',
      },
    },
    {
      ID_Propiedad: 'SR-0017',
      Titulo: 'Terreno Residencial Urbanizado en La Aldea (10×18 m)',
      Estatus: 'Apartada',
      Operacion: 'Venta',
      Tipo: 'Terreno',
      Precio_MXN: 1290000,
      Municipio: 'Morelia',
      Colonia: 'La Aldea',
      Calle_Numero_Privado: 'Manzana 4 Lote 12',
      Latitud: 19.7491,
      Longitud: -101.1483,
      Sup_Terreno_m2: 180,
      Sup_Construccion_m2: 0,
      Recamaras: 0,
      Banos: 0,
      Estacionamientos: 0,
      Creditos_Aceptados: 'Contado, Crédito Bancario',
      Uso_Suelo: 'Habitacional',
      Servicios: 'Agua, Luz subterránea, Drenaje',
      Situacion_Legal: 'Escritura pública inscrita en RPP',
      Autorizacion_Comercializar: 'Firmada',
      Comision_Pactada_Pct: 0.05,
      Es_Exclusiva: true,
      ID_Asesor_Captador: 'USR-003',
      Foto_Principal_URL: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1000&q=80',
      Enlace_Drive: '',
      Descripcion_Comercial: 'Lote plano regular con excelente orientación y plusvalía acelerada al oriente de Morelia.',
      Fecha_Alta: '2026-11-18',
      Fecha_Actualizacion: '2026-12-26 16:40:00',
      _meta: {
        esHistorico: false,
        asesorCaptadorNombre: 'Diego Ramírez',
        fotosCount: 1,
        portalesPublicados: ['Facebook Marketplace', 'Lona Física', 'Grupos WhatsApp'],
        portalesFaltantes: ['Instagram', 'Inmuebles24', 'Vivanuncios', 'Página Web'],
        totalPortales: 7,
        alertaRetiroPortales: false,
        expedienteLegalPct: 88,
        expedienteLegalEstatus: 'Listo para Ofertar',
      },
    },
    {
      ID_Propiedad: 'SR-0012',
      Titulo: 'Bodega Comercial con Andén en Ciudad Industrial',
      Estatus: 'Disponible',
      Operacion: 'Venta',
      Tipo: 'Bodega',
      Precio_MXN: 8400000,
      Municipio: 'Morelia',
      Colonia: 'Ciudad Industrial',
      Calle_Numero_Privado: 'Calle Oriente 4 #320',
      Latitud: 19.7365,
      Longitud: -101.1585,
      Sup_Terreno_m2: 650,
      Sup_Construccion_m2: 580,
      Recamaras: 0,
      Banos: 3,
      Estacionamientos: 6,
      Creditos_Aceptados: 'Contado, Crédito PyME',
      Uso_Suelo: 'Industrial / Comercial',
      Servicios: 'Energía trifásica, Cisterna 10,000 L, Oficinas',
      Situacion_Legal: 'Escriturada',
      Autorizacion_Comercializar: 'Firmada',
      Comision_Pactada_Pct: 0.05,
      Es_Exclusiva: false,
      ID_Asesor_Captador: 'USR-001',
      Foto_Principal_URL: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1000&q=80',
      Enlace_Drive: '',
      Descripcion_Comercial: 'Bodega de 9 m de altura libre con oficinas administrativas, piso de alta resistencia y fácil acceso a libramiento.',
      Fecha_Alta: '2026-12-01',
      Fecha_Actualizacion: '2026-12-24 10:00:00',
      _meta: {
        esHistorico: false,
        asesorCaptadorNombre: 'Carlos (Admin Quorum)',
        fotosCount: 1,
        portalesPublicados: ['Inmuebles24', 'Página Web', 'Lona Física'],
        portalesFaltantes: ['Facebook Marketplace', 'Instagram', 'Vivanuncios', 'Grupos WhatsApp'],
        totalPortales: 7,
        alertaRetiroPortales: false,
        expedienteLegalPct: 63,
        expedienteLegalEstatus: 'Listo para Ofertar',
      },
    },
    {
      ID_Propiedad: 'SR-0002',
      Titulo: 'Casa Familiar en Bosques Camelinas',
      Estatus: 'Vendida',
      Operacion: 'Venta',
      Tipo: 'Casa',
      Precio_MXN: 4250000,
      Municipio: 'Morelia',
      Colonia: 'Bosques Camelinas',
      Calle_Numero_Privado: 'Calle Encino #88',
      Latitud: 19.6838,
      Longitud: -101.1765,
      Sup_Terreno_m2: 200,
      Sup_Construccion_m2: 245,
      Recamaras: 3,
      Banos: 3,
      Estacionamientos: 2,
      Creditos_Aceptados: 'Crédito Bancario, Contado',
      Comision_Pactada_Pct: 0.05,
      Es_Exclusiva: true,
      ID_Asesor_Captador: 'USR-001',
      Foto_Principal_URL: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80',
      ID_Operacion_Cierre: 'OP-2026-001',
      Fecha_Alta: '2026-08-10',
      Fecha_Actualizacion: '2026-11-15 18:00:00',
      _meta: {
        esHistorico: true,
        asesorCaptadorNombre: 'Carlos (Admin Quorum)',
        fotosCount: 1,
        portalesPublicados: ['Lona Física'],
        portalesFaltantes: [],
        totalPortales: 7,
        alertaRetiroPortales: true,
        expedienteLegalPct: 100,
        expedienteLegalEstatus: 'Listo para Escriturar',
      },
    },
    {
      ID_Propiedad: 'SR-0018',
      Titulo: 'Local Comercial en Plaza Las Américas',
      Estatus: 'Rentada',
      Operacion: 'Renta',
      Tipo: 'Local',
      Precio_MXN: 26000,
      Municipio: 'Morelia',
      Colonia: 'Las Américas',
      Calle_Numero_Privado: 'Av. Enrique Ramírez #510 Local 8',
      Latitud: 19.6894,
      Longitud: -101.1619,
      Sup_Terreno_m2: 85,
      Sup_Construccion_m2: 85,
      Recamaras: 0,
      Banos: 1,
      Estacionamientos: 2,
      Comision_Pactada_Pct: 1,
      Es_Exclusiva: false,
      ID_Asesor_Captador: 'USR-002',
      Foto_Principal_URL: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1000&q=80',
      ID_Operacion_Cierre: 'OP-2026-002',
      Fecha_Alta: '2026-09-05',
      Fecha_Actualizacion: '2026-12-08 14:20:00',
      _meta: {
        esHistorico: true,
        asesorCaptadorNombre: 'Sofía Mendoza',
        fotosCount: 1,
        portalesPublicados: [],
        portalesFaltantes: [],
        totalPortales: 7,
        alertaRetiroPortales: false,
        expedienteLegalPct: 100,
        expedienteLegalEstatus: 'Listo para Escriturar',
      },
    },
  ];

  const photos = [
    { ID_Foto: 'FOT-0001', ID_Propiedad: 'SR-0001', Foto_URL: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1000&q=80', Descripcion: 'Fachada principal con cochera para 3 autos', Categoria: 'Fachada', Es_Portada: true, Orden: 1, Fecha_Subida: '2026-10-12' },
    { ID_Foto: 'FOT-0002', ID_Propiedad: 'SR-0001', Foto_URL: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=80', Descripcion: 'Sala con doble altura e iluminación natural', Categoria: 'Interior', Es_Portada: false, Orden: 2, Fecha_Subida: '2026-10-12' },
    { ID_Foto: 'FOT-0003', ID_Propiedad: 'SR-0001', Foto_URL: 'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1000&q=80', Descripcion: 'Cocina integral equipada en cuarzo', Categoria: 'Interior', Es_Portada: false, Orden: 3, Fecha_Subida: '2026-10-12' },
    { ID_Foto: 'FOT-0004', ID_Propiedad: 'SR-0005', Foto_URL: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80', Descripcion: 'Estancia principal con balcón', Categoria: 'Interior', Es_Portada: true, Orden: 1, Fecha_Subida: '2026-11-04' },
    { ID_Foto: 'FOT-0005', ID_Propiedad: 'SR-0005', Foto_URL: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80', Descripcion: 'Recámara principal amueblada', Categoria: 'Recámaras', Es_Portada: false, Orden: 2, Fecha_Subida: '2026-11-04' },
    { ID_Foto: 'FOT-0006', ID_Propiedad: 'SR-0017', Foto_URL: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1000&q=80', Descripcion: 'Vista panorámica del lote plano', Categoria: 'Entorno', Es_Portada: true, Orden: 1, Fecha_Subida: '2026-11-18' },
    { ID_Foto: 'FOT-0007', ID_Propiedad: 'SR-0012', Foto_URL: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1000&q=80', Descripcion: 'Nave interior con andén de carga', Categoria: 'Interior', Es_Portada: true, Orden: 1, Fecha_Subida: '2026-12-01' },
  ];

  const clients = [
    { ID_Cliente: 'CLI-0001', Nombre: 'Roberto Aguilar', Telefono: '524433112233', Email: 'roberto.aguilar@correo.com', Estatus_CRM: 'Visita Agendada', Temperatura: 'Caliente', ID_Asesor_Asignado: 'USR-001', Fuente: 'WhatsApp', Operacion_Busca: 'Venta', Tipo_Busca: 'Casa', Presupuesto_Max_MXN: 7000000, Forma_Pago: 'Crédito Bancario', Zona_Interes: 'Altozano', ID_Propiedad_Interes: 'SR-0001', _meta: { asesorNombre: 'Carlos (Admin Quorum)', propiedadInteresTitulo: 'Residencia Contemporánea en Altozano con Vista al Campo' } },
    { ID_Cliente: 'CLI-0002', Nombre: 'Mariana Torres', Telefono: '524434556677', Email: 'mariana.t@correo.com', Estatus_CRM: 'Nuevo', Temperatura: 'Tibio', ID_Asesor_Asignado: 'USR-002', Fuente: 'Instagram', Operacion_Busca: 'Renta', Tipo_Busca: 'Departamento', Presupuesto_Max_MXN: 20000, Forma_Pago: 'Contado', Zona_Interes: 'Tres Marías', ID_Propiedad_Interes: 'SR-0005', _meta: { asesorNombre: 'Sofía Mendoza', propiedadInteresTitulo: 'Departamento Ejecutivo en Tres Marías Torre Norte' } },
    { ID_Cliente: 'CLI-0003', Nombre: 'Ing. Fernando Silva', Telefono: '524437889900', Email: 'fsilva@empresa.mx', Estatus_CRM: 'Cerrado Ganado', Temperatura: 'Caliente', ID_Asesor_Asignado: 'USR-001', Fuente: 'Inmuebles24', Operacion_Busca: 'Venta', Tipo_Busca: 'Casa', Presupuesto_Max_MXN: 4500000, Forma_Pago: 'Crédito Bancario', Zona_Interes: 'Bosques Camelinas', ID_Propiedad_Interes: 'SR-0002', _meta: { asesorNombre: 'Carlos (Admin Quorum)', propiedadInteresTitulo: 'Casa Familiar en Bosques Camelinas' } },
  ];

  const allOps = [
    {
      ID_Operacion: 'OP-2026-001',
      ID_Propiedad: 'SR-0002',
      Tipo_Inmueble_Snap: 'Casa',
      Tipo_Operacion: 'Venta',
      ID_Cliente: 'CLI-0003',
      ID_Asesor_Cierre: 'USR-001',
      ID_Asesor_Captador: 'USR-001',
      Fecha_Cierre: '2026-11-15',
      Precio_Cierre_MXN: 4150000,
      Comision_Total_MXN: 207500,
      Comision_Inmobiliaria_MXN: 103750,
      Comision_Asesor_Cierre_MXN: 103750,
      Mi_Comision_MXN: 103750,
      Estatus_Cobro: 'Cobrada',
      _meta: { propiedadTitulo: 'Casa Familiar en Bosques Camelinas', clienteNombre: 'Ing. Fernando Silva', asesorCierreNombre: 'Carlos (Admin Quorum)' },
    },
    {
      ID_Operacion: 'OP-2026-002',
      ID_Propiedad: 'SR-0018',
      Tipo_Inmueble_Snap: 'Local',
      Tipo_Operacion: 'Renta',
      ID_Cliente: 'CLI-0002',
      ID_Asesor_Cierre: 'USR-002',
      ID_Asesor_Captador: 'USR-002',
      Fecha_Cierre: '2026-12-08',
      Precio_Cierre_MXN: 26000,
      Comision_Total_MXN: 26000,
      Comision_Inmobiliaria_MXN: 13000,
      Comision_Asesor_Cierre_MXN: 13000,
      Mi_Comision_MXN: 13000,
      Estatus_Cobro: 'Liquidada a Asesor',
      _meta: { propiedadTitulo: 'Local Comercial en Plaza Las Américas', clienteNombre: 'Mariana Torres', asesorCierreNombre: 'Sofía Mendoza' },
    },
    {
      ID_Operacion: 'OP-2026-003',
      ID_Propiedad: 'SR-0014',
      Tipo_Inmueble_Snap: 'Terreno',
      Tipo_Operacion: 'Venta',
      ID_Cliente: 'CLI-0001',
      ID_Asesor_Cierre: 'USR-003',
      ID_Asesor_Captador: 'USR-003',
      Fecha_Cierre: '2026-12-19',
      Precio_Cierre_MXN: 1650000,
      Comision_Total_MXN: 82500,
      Comision_Inmobiliaria_MXN: 41250,
      Comision_Asesor_Cierre_MXN: 41250,
      Mi_Comision_MXN: 41250,
      Estatus_Cobro: 'Cobrada',
      _meta: { propiedadTitulo: 'Lote Comercial Altozano Sur', clienteNombre: 'Roberto Aguilar', asesorCierreNombre: 'Diego Ramírez' },
    },
  ];

  return {
    user,
    catalogs: {},
    properties,
    photos,
    portals: [],
    clients: isAdmin ? clients : clients.filter((c) => c.ID_Asesor_Asignado === user.UserId),
    owners: [],
    followUps: [],
    legalFiles: [],
    rentals: [],
    advisors,
    dashboard: computeLocalDashboard(allOps, user, properties, clients, {}),
    _demoAllOps: allOps,
  };
}

export function computeLocalDashboard(allOps, user, properties, clients, filters = {}) {
  const fStart = filters.fechaInicio || '';
  const fEnd = filters.fechaFin || '';
  const fAsesor = user.isAdmin ? (filters.asesorId || '') : user.UserId;

  const filtered = allOps.filter((op) => {
    if (fStart && op.Fecha_Cierre < fStart) return false;
    if (fEnd && op.Fecha_Cierre > fEnd) return false;
    if (fAsesor && op.ID_Asesor_Cierre !== fAsesor && op.ID_Asesor_Captador !== fAsesor) return false;
    return true;
  });

  const porTipo = APP_CONFIG.PROPERTY_TYPES.map((tipo) => {
    const items = filtered.filter((o) => o.Tipo_Inmueble_Snap === tipo);
    return {
      tipo,
      operaciones: items.length,
      volumenMXN: items.reduce((s, x) => s + x.Precio_Cierre_MXN, 0),
      comisionMXN: items.reduce((s, x) => s + (user.isAdmin ? x.Comision_Total_MXN : x.Mi_Comision_MXN), 0),
    };
  });

  const asesorMap = {};
  if (user.isAdmin) {
    filtered.forEach((op) => {
      const id = op.ID_Asesor_Cierre;
      if (!asesorMap[id]) {
        asesorMap[id] = {
          userId: id,
          nombre: op._meta?.asesorCierreNombre || id,
          operaciones: 0,
          comisionTotalMXN: 0,
          volumenMXN: 0,
        };
      }
      asesorMap[id].operaciones++;
      asesorMap[id].comisionTotalMXN += op.Comision_Total_MXN;
      asesorMap[id].volumenMXN += op.Precio_Cierre_MXN;
    });
  }

  const ranking = Object.values(asesorMap).sort((a, b) => b.comisionTotalMXN - a.comisionTotalMXN);

  return {
    scope: user.isAdmin ? 'GLOBAL_ADMIN' : 'PERSONAL_ASESOR',
    filtrosAplicados: { fechaInicio: fStart, fechaFin: fEnd, asesorId: fAsesor },
    resumenGeneral: user.isAdmin
      ? {
          operacionesCerradas: filtered.length,
          ventasCerradas: filtered.filter((x) => x.Tipo_Operacion === 'Venta').length,
          rentasCerradas: filtered.filter((x) => x.Tipo_Operacion === 'Renta').length,
          volumenCerradoMXN: filtered.reduce((s, x) => s + x.Precio_Cierre_MXN, 0),
          totalComisionesMXN: filtered.reduce((s, x) => s + x.Comision_Total_MXN, 0),
          comisionInmobiliariaMXN: filtered.reduce((s, x) => s + x.Comision_Inmobiliaria_MXN, 0),
          propiedadesActivas: properties.filter((p) => APP_CONFIG.ACTIVE_STATUSES.includes(p.Estatus)).length,
          clientesTotales: clients.length,
        }
      : {
          operacionesCerradas: filtered.length,
          ventasCerradas: filtered.filter((x) => x.Tipo_Operacion === 'Venta').length,
          rentasCerradas: filtered.filter((x) => x.Tipo_Operacion === 'Renta').length,
          volumenCerradoMXN: filtered.reduce((s, x) => s + x.Precio_Cierre_MXN, 0),
          miComisionTotalMXN: filtered.reduce((s, x) => s + x.Mi_Comision_MXN, 0),
          propiedadesActivas: properties.filter((p) => APP_CONFIG.ACTIVE_STATUSES.includes(p.Estatus)).length,
          misClientes: clients.length,
        },
    queSeVendeMas: porTipo,
    operacionesPorAsesor: ranking,
    ventasPorAsesor: ranking,
    operaciones: filtered,
  };
}

let demoOpsStore = [];
export function setDemoOpsStore(ops) {
  demoOpsStore = ops;
}

export async function demoMutate(action, payload) {
  await new Promise((r) => setTimeout(r, 180));
  if (action === 'get_dashboard') {
    return computeLocalDashboard(demoOpsStore, appState.user, appState.properties, appState.clients, payload);
  }
  if (action === 'save_property') {
    if (payload.ID_Propiedad) {
      const idx = appState.properties.findIndex((p) => p.ID_Propiedad === payload.ID_Propiedad);
      if (idx >= 0) {
        appState.properties[idx] = {
          ...appState.properties[idx],
          ...payload,
          Precio_MXN: Number(payload.Precio_MXN || 0),
          Latitud: payload.Latitud !== '' ? Number(payload.Latitud) : null,
          Longitud: payload.Longitud !== '' ? Number(payload.Longitud) : null,
          Fecha_Actualizacion: new Date().toISOString().slice(0, 16).replace('T', ' '),
        };
        return { property: appState.properties[idx], created: false };
      }
    }
    const newId = `QR-${String(appState.properties.length + 21).padStart(4, '0')}`;
    const created = {
      ...payload,
      ID_Propiedad: newId,
      Precio_MXN: Number(payload.Precio_MXN || 0),
      Latitud: payload.Latitud !== '' ? Number(payload.Latitud) : null,
      Longitud: payload.Longitud !== '' ? Number(payload.Longitud) : null,
      ID_Asesor_Captador: appState.user.UserId,
      Fecha_Alta: new Date().toISOString().slice(0, 10),
      Fecha_Actualizacion: new Date().toISOString().slice(0, 16).replace('T', ' '),
      _meta: {
        esHistorico: APP_CONFIG.HISTORIC_STATUSES.includes(payload.Estatus),
        asesorCaptadorNombre: appState.user.UserName,
        fotosCount: payload.Foto_Principal_URL ? 1 : 0,
        portalesPublicados: [],
        portalesFaltantes: APP_CONFIG.DEFAULT_PORTALS,
        totalPortales: 7,
        alertaRetiroPortales: false,
        expedienteLegalPct: 0,
        expedienteLegalEstatus: 'Incompleto',
      },
    };
    appState.properties.unshift(created);
    return { property: created, created: true };
  }
  if (action === 'update_property_status') {
    const p = appState.properties.find((x) => x.ID_Propiedad === payload.ID_Propiedad);
    if (p) {
      p.Estatus = payload.Estatus;
      p._meta.esHistorico = APP_CONFIG.HISTORIC_STATUSES.includes(payload.Estatus);
    }
    return { property: p };
  }
  if (action === 'save_photo') {
    const fotoUrl = payload.base64Data || payload.Foto_URL;
    const isCover = Boolean(payload.Es_Portada);
    if (isCover) {
      appState.photos
        .filter((f) => f.ID_Propiedad === payload.ID_Propiedad)
        .forEach((f) => { f.Es_Portada = false; });
    }
    if (payload.ID_Foto) {
      const f = appState.photos.find((x) => x.ID_Foto === payload.ID_Foto);
      if (f) {
        Object.assign(f, {
          Descripcion: payload.Descripcion ?? f.Descripcion,
          Categoria: payload.Categoria ?? f.Categoria,
          Es_Portada: isCover,
          Orden: Number(payload.Orden ?? f.Orden),
        });
        if (isCover) {
          const prop = appState.properties.find((p) => p.ID_Propiedad === f.ID_Propiedad);
          if (prop) prop.Foto_Principal_URL = f.Foto_URL;
        }
        return { photo: f };
      }
    }
    const newPhoto = {
      ID_Foto: `FOT-${String(appState.photos.length + 1).padStart(4, '0')}`,
      ID_Propiedad: payload.ID_Propiedad,
      Foto_URL: fotoUrl,
      Descripcion: payload.Descripcion || '',
      Categoria: payload.Categoria || 'Interior',
      Es_Portada: isCover || !appState.photos.some((x) => x.ID_Propiedad === payload.ID_Propiedad),
      Orden: appState.photos.filter((x) => x.ID_Propiedad === payload.ID_Propiedad).length + 1,
      Fecha_Subida: new Date().toISOString().slice(0, 10),
    };
    appState.photos.push(newPhoto);
    const prop = appState.properties.find((p) => p.ID_Propiedad === payload.ID_Propiedad);
    if (prop) {
      prop._meta.fotosCount = appState.photos.filter((x) => x.ID_Propiedad === payload.ID_Propiedad).length;
      if (newPhoto.Es_Portada) prop.Foto_Principal_URL = newPhoto.Foto_URL;
    }
    return { photo: newPhoto };
  }
  if (action === 'delete_photo') {
    const idx = appState.photos.findIndex((f) => f.ID_Foto === payload.ID_Foto);
    if (idx >= 0) {
      const [removed] = appState.photos.splice(idx, 1);
      const prop = appState.properties.find((p) => p.ID_Propiedad === removed.ID_Propiedad);
      if (prop) {
        const rest = appState.photos.filter((f) => f.ID_Propiedad === removed.ID_Propiedad);
        prop._meta.fotosCount = rest.length;
        if (removed.Es_Portada) {
          prop.Foto_Principal_URL = rest[0]?.Foto_URL || '';
          if (rest[0]) rest[0].Es_Portada = true;
        }
      }
    }
    return { deleted: true };
  }
  if (action === 'save_client' || action === 'quick_whatsapp_lead') {
    const advisor = appState.advisors.find((a) => a.UserId === (payload.ID_Asesor_Asignado || appState.user.UserId));
    const prop = appState.properties.find((p) => p.ID_Propiedad === payload.ID_Propiedad_Interes);
    if (payload.ID_Cliente) {
      const idx = appState.clients.findIndex((c) => c.ID_Cliente === payload.ID_Cliente);
      if (idx >= 0) {
        appState.clients[idx] = {
          ...appState.clients[idx],
          ...payload,
          _meta: { asesorNombre: advisor?.UserName || 'Asesor', propiedadInteresTitulo: prop?.Titulo || '' },
        };
        return { client: appState.clients[idx], created: false };
      }
    }
    const created = {
      ...payload,
      ID_Cliente: `CLI-${String(appState.clients.length + 1).padStart(4, '0')}`,
      Estatus_CRM: payload.Estatus_CRM || 'Nuevo',
      Fuente: action === 'quick_whatsapp_lead' ? 'WhatsApp' : (payload.Fuente || 'WhatsApp'),
      ID_Asesor_Asignado: payload.ID_Asesor_Asignado || appState.user.UserId,
      _meta: { asesorNombre: advisor?.UserName || appState.user.UserName, propiedadInteresTitulo: prop?.Titulo || '' },
    };
    appState.clients.unshift(created);
    return { client: created, created: true };
  }
  if (action === 'save_followup') {
    const fu = {
      ...payload,
      ID_Seguimiento: `SEG-${String(appState.followUps.length + 1).padStart(4, '0')}`,
      Fecha_Hora: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };
    appState.followUps.unshift(fu);
    return { followUp: fu, created: true };
  }
  if (action === 'close_operation') {
    const prop = appState.properties.find((p) => p.ID_Propiedad === payload.ID_Propiedad);
    const client = appState.clients.find((c) => c.ID_Cliente === payload.ID_Cliente);
    const nuevoEstatus = payload.Tipo_Operacion === 'Venta' ? 'Vendida' : 'Rentada';
    if (prop) {
      prop.Estatus = nuevoEstatus;
      prop._meta.esHistorico = true;
      prop._meta.alertaRetiroPortales = (prop._meta.portalesPublicados || []).length > 0;
    }
    if (client) client.Estatus_CRM = 'Cerrado Ganado';
    const precio = Number(payload.Precio_Cierre_MXN || 0);
    const val = Number(payload.Valor_Comision_Pactado || 0);
    const comTotal =
      payload.Tipo_Comision === 'Porcentaje'
        ? precio * (val > 1 ? val / 100 : val)
        : payload.Tipo_Comision === 'Mes de Renta'
        ? precio * val
        : val;
    const pctInmob = Number(payload.Pct_Inmobiliaria ?? 50) / 100;
    const pctAsesor = Number(payload.Pct_Asesor_Cierre ?? 50) / 100;
    const newOp = {
      ID_Operacion: `OP-2026-${String(demoOpsStore.length + 1).padStart(3, '0')}`,
      ID_Propiedad: payload.ID_Propiedad,
      Tipo_Inmueble_Snap: prop?.Tipo || 'Casa',
      Tipo_Operacion: payload.Tipo_Operacion,
      ID_Cliente: payload.ID_Cliente,
      ID_Asesor_Cierre: payload.ID_Asesor_Cierre || appState.user.UserId,
      ID_Asesor_Captador: payload.ID_Asesor_Captador || appState.user.UserId,
      Fecha_Cierre: payload.Fecha_Cierre,
      Precio_Cierre_MXN: precio,
      Comision_Total_MXN: comTotal,
      Comision_Inmobiliaria_MXN: comTotal * pctInmob,
      Comision_Asesor_Cierre_MXN: comTotal * pctAsesor,
      Mi_Comision_MXN: comTotal * pctAsesor,
      Estatus_Cobro: payload.Estatus_Cobro || 'Pendiente',
      _meta: {
        propiedadTitulo: prop?.Titulo || payload.ID_Propiedad,
        clienteNombre: client?.Nombre || payload.ID_Cliente,
        asesorCierreNombre: appState.user.UserName,
      },
    };
    demoOpsStore.unshift(newOp);
    appState.dashboard = computeLocalDashboard(demoOpsStore, appState.user, appState.properties, appState.clients, appState.dashboardFilters);
    return {
      operation: newOp,
      nuevoEstatusPropiedad: nuevoEstatus,
      portalesPorRetirar: prop?._meta?.portalesPublicados || [],
    };
  }
  if (action === 'upsert_portal') {
    let rec = appState.portals.find((r) => r.ID_Propiedad === payload.ID_Propiedad && r.Canal === payload.Canal);
    if (rec) {
      Object.assign(rec, payload);
    } else {
      rec = { ID_Publicacion: `PUB-${appState.portals.length + 1}`, ...payload };
      appState.portals.push(rec);
    }
    const prop = appState.properties.find((p) => p.ID_Propiedad === payload.ID_Propiedad);
    if (prop) {
      const pubs = new Set(prop._meta.portalesPublicados || []);
      if (payload.Estatus_Publicacion === 'Publicada') pubs.add(payload.Canal);
      else pubs.delete(payload.Canal);
      prop._meta.portalesPublicados = [...pubs];
      prop._meta.portalesFaltantes = APP_CONFIG.DEFAULT_PORTALS.filter((ch) => !pubs.has(ch));
      prop._meta.alertaRetiroPortales = prop._meta.esHistorico && pubs.size > 0;
    }
    return { publication: rec };
  }
  if (action === 'bulk_retire_portals') {
    const prop = appState.properties.find((p) => p.ID_Propiedad === payload.ID_Propiedad);
    const count = prop?._meta?.portalesPublicados?.length || 0;
    if (prop) {
      (prop._meta.portalesPublicados || []).forEach((canal) => {
        let rec = appState.portals.find((r) => r.ID_Propiedad === prop.ID_Propiedad && r.Canal === canal);
        if (rec) rec.Estatus_Publicacion = 'Retirada';
        else appState.portals.push({ ID_Publicacion: `PUB-${appState.portals.length + 1}`, ID_Propiedad: prop.ID_Propiedad, Canal: canal, Estatus_Publicacion: 'Retirada' });
      });
      prop._meta.portalesPublicados = [];
      prop._meta.alertaRetiroPortales = false;
    }
    return { retiredCount: count };
  }
  if (action === 'save_advisor') {
    if (payload.UserId) {
      const idx = appState.advisors.findIndex((a) => a.UserId === payload.UserId);
      if (idx >= 0) {
        appState.advisors[idx] = { ...appState.advisors[idx], ...payload };
        return { advisor: appState.advisors[idx], created: false };
      }
    }
    const created = {
      ...payload,
      UserId: `USR-${String(appState.advisors.length + 1).padStart(3, '0')}`,
      Porcentaje_Comision_Base: Number(payload.Porcentaje_Comision_Base || 50) / 100,
    };
    appState.advisors.push(created);
    return { advisor: created, created: true };
  }
  return {};
}
