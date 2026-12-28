/**
 * ============================================================================
 * QUORUM INMOBILIARIA — CONFIGURACIÓN CENTRAL Y ESQUEMAS (Config.gs)
 * ============================================================================
 * Base de datos maestra: Quorum_Inmobiliaria_DB_Maestra (11 pestañas)
 */

const CONFIG = {
  APP_NAME: 'Quorum Inmobiliaria API',
  APP_VERSION: '2.0.0',
  TIMEZONE: 'America/Mexico_City',
  // ID de tu Google Sheet maestro creado en 01_Quorum_Inmobiliaria/
  DEFAULT_SPREADSHEET_ID: '17qydwPYW-QeIIqbeZgoqLPX0vVmAZF_0irM_nBx5kVI',
  // ID de la carpeta 02_Inventario_Propiedades en tu Google Drive
  DEFAULT_PHOTOS_FOLDER_ID: '1xtFJ5LCAWt5R0VvGYifzs0jNXL3hj82d',
  // Tiempo de vida del caché de lectura en segundos (5 minutos)
  CACHE_TTL_SECONDS: 300,
  // Tiempo de vida del caché de verificación de Google ID Token (20 minutos)
  TOKEN_CACHE_TTL_SECONDS: 1200,
  // WhatsApp oficial unificado de Quorum Inmobiliaria
  OFFICIAL_WHATSAPP: '524432467109',
};

const SHEETS = {
  ASESORES: 'Asesores',
  PROPIETARIOS: 'Propietarios',
  PROPIEDADES: 'Propiedades',
  FOTOS: 'Fotos',
  PUBLICACIONES: 'Publicaciones_Portales',
  CLIENTES: 'Clientes',
  OPERACIONES: 'Operaciones_Cierres',
  SEGUIMIENTOS: 'Seguimientos_Citas',
  EXPEDIENTE_LEGAL: 'Expediente_Legal',
  CONTROL_RENTAS: 'Control_Rentas',
  CONFIG: 'Configuracion_Catalogos',
};

const SCHEMAS = {
  [SHEETS.ASESORES]: [
    'UserId', 'UserEmail', 'UserName', 'UserRole', 'UserActive',
    'Telefono_WhatsApp', 'Porcentaje_Comision_Base', 'Foto_Perfil_URL',
    'Ultimo_Acceso', 'Fecha_Alta',
  ],
  [SHEETS.PROPIETARIOS]: [
    'ID_Propietario', 'Nombre_Completo', 'Telefono', 'Email',
    'Tipo_Persona', 'RFC', 'Relacion_Inmueble', 'ID_Asesor_Captador',
    'Notas_Confidenciales', 'Fecha_Alta',
  ],
  [SHEETS.PROPIEDADES]: [
    'ID_Propiedad', 'Titulo', 'Estatus', 'Operacion', 'Tipo',
    'Precio_MXN', 'Municipio', 'Colonia', 'Calle_Numero_Privado',
    'Latitud', 'Longitud', 'Sup_Terreno_m2', 'Sup_Construccion_m2',
    'Recamaras', 'Banos', 'Estacionamientos', 'Creditos_Aceptados',
    'Uso_Suelo', 'Servicios', 'Situacion_Legal',
    'Autorizacion_Comercializar', 'Comision_Pactada_Pct', 'Es_Exclusiva',
    'ID_Propietario', 'ID_Asesor_Captador', 'Foto_Principal_URL',
    'Enlace_Drive', 'Descripcion_Comercial', 'Notas_Internas',
    'ID_Operacion_Cierre', 'Fecha_Alta', 'Fecha_Actualizacion',
  ],
  [SHEETS.FOTOS]: [
    'ID_Foto', 'ID_Propiedad', 'Foto_URL', 'Drive_File_ID',
    'Descripcion', 'Categoria', 'Es_Portada', 'Orden', 'Fecha_Subida',
  ],
  [SHEETS.PUBLICACIONES]: [
    'ID_Publicacion', 'ID_Propiedad', 'Canal', 'Estatus_Publicacion',
    'URL_Anuncio', 'Fecha_Publicacion', 'Fecha_Vencimiento',
    'Fecha_Retiro', 'Responsable_UserId', 'Notas',
  ],
  [SHEETS.CLIENTES]: [
    'ID_Cliente', 'Nombre', 'Telefono', 'Email', 'Estatus_CRM',
    'Temperatura', 'ID_Asesor_Asignado', 'Fuente', 'Operacion_Busca',
    'Tipo_Busca', 'Presupuesto_Max_MXN', 'Forma_Pago', 'Zona_Interes',
    'ID_Propiedad_Interes', 'Requisitos', 'Fecha_Primer_Contacto',
    'Ultimo_Contacto', 'Proximo_Seguimiento', 'External_CRM_ID', 'Notas',
  ],
  [SHEETS.OPERACIONES]: [
    'ID_Operacion', 'ID_Propiedad', 'Tipo_Inmueble_Snap', 'Tipo_Operacion',
    'ID_Cliente', 'ID_Asesor_Cierre', 'ID_Asesor_Captador', 'Fecha_Apartado',
    'Fecha_Cierre', 'Precio_Lista_MXN', 'Precio_Cierre_MXN', 'Tipo_Comision',
    'Valor_Comision_Pactado', 'Comision_Total_MXN', 'Pct_Inmobiliaria',
    'Comision_Inmobiliaria_MXN', 'Pct_Asesor_Cierre', 'Comision_Asesor_Cierre_MXN',
    'Pct_Asesor_Captador', 'Comision_Asesor_Captador_MXN', 'Comision_Externa_MXN',
    'Estatus_Cobro', 'Fecha_Cobro', 'Notaria_Referencia', 'Notas_Cierre',
  ],
  [SHEETS.SEGUIMIENTOS]: [
    'ID_Seguimiento', 'ID_Cliente', 'ID_Propiedad', 'ID_Asesor',
    'Tipo_Actividad', 'Fecha_Hora', 'Resultado', 'Proxima_Accion',
    'Fecha_Proxima_Accion', 'Completado',
  ],
  [SHEETS.EXPEDIENTE_LEGAL]: [
    'ID_Expediente', 'ID_Propiedad', 'Contrato_Intermediacion', 'Escritura_RPP',
    'Libertad_Gravamen', 'Predial_Al_Corriente', 'Agua_No_Adeudo',
    'INE_CURP_Propietario', 'Comprobante_Domicilio', 'Avaluo_Vigente',
    'Estatus_Legal_Global', 'Enlace_Carpeta_Legal', 'Notas_Legales', 'Ultima_Revision',
  ],
  [SHEETS.CONTROL_RENTAS]: [
    'ID_Renta', 'ID_Operacion', 'ID_Propiedad', 'ID_Cliente_Inquilino',
    'Fecha_Inicio', 'Fecha_Fin', 'Renta_Mensual_MXN', 'Dia_Limite_Pago',
    'Deposito_Garantia_MXN', 'Poliza_Juridica', 'Estatus_Contrato',
    'Ultimo_Mes_Pagado', 'Notas_Renta',
  ],
  [SHEETS.CONFIG]: [
    'Tipo_Catalogo', 'Clave', 'Valor', 'Orden', 'Activo', 'Meta_JSON',
  ],
};

const ACTIVE_PROPERTY_STATUSES = ['Disponible', 'Apartada'];
const HISTORIC_PROPERTY_STATUSES = ['Vendida', 'Rentada', 'Retirada'];
const DEFAULT_PORTALS = [
  'Facebook Marketplace',
  'Instagram',
  'Inmuebles24',
  'Vivanuncios',
  'Página Web',
  'Lona Física',
  'Grupos WhatsApp',
];

/**
 * Obtiene una propiedad del script (PropertiesService) con fallback opcional.
 */
function getProp_(key, fallback) {
  const val = PropertiesService.getScriptProperties().getProperty(key);
  return val !== null && val !== '' ? val : (fallback || '');
}

/**
 * Abre el Spreadsheet maestro (usa el contenedor si el script está vinculado, o SPREADSHEET_ID).
 */
function getSpreadsheet_() {
  const id = getProp_('SPREADSHEET_ID', CONFIG.DEFAULT_SPREADSHEET_ID);
  if (id) {
    return SpreadsheetApp.openById(id);
  }
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw createApiError_('CONFIG_ERROR', 'No se encontró SPREADSHEET_ID configurado.');
  }
  return active;
}

/**
 * Ejecuta esta función UNA VEZ desde el editor de Apps Script para guardar
 * tu GOOGLE_CLIENT_ID y WEBHOOK_SECRET de forma segura sin exponerlos en GitHub.
 */
function configurarSecretosIniciales() {
  const props = PropertiesService.getScriptProperties();
  props.setProperties({
    SPREADSHEET_ID: CONFIG.DEFAULT_SPREADSHEET_ID,
    PHOTOS_FOLDER_ID: CONFIG.DEFAULT_PHOTOS_FOLDER_ID,
    // Pega aquí el Client ID de OAuth 2.0 creado en Google Cloud Console (termina en .apps.googleusercontent.com)
    GOOGLE_CLIENT_ID: 'REEMPLAZAR_CON_TU_GOOGLE_CLIENT_ID.apps.googleusercontent.com',
    // Clave secreta aleatoria para proteger el webhook de WhatsApp / Kommo CRM
    WEBHOOK_SECRET: 'quorum_wh_' + Utilities.getUuid().replace(/-/g, '').slice(0, 24),
  });
  Logger.log('Propiedades guardadas correctamente. Revisa Configuración del proyecto > Propiedades de secuencia de comandos.');
}

/**
 * Utilidad de formato de fecha YYYY-MM-DD en zona horaria de México.
 */
function todayISO_() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

/**
 * Utilidad de timestamp YYYY-MM-DD HH:mm:ss en zona horaria de México.
 */
function nowISO_() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
}

/**
 * Normaliza valores booleanos provenientes de Sheets o JSON.
 */
function toBool_(value) {
  if (typeof value === 'boolean') return value;
  const s = String(value || '').trim().toUpperCase();
  return s === 'TRUE' || s === 'SI' || s === 'SÍ' || s === '1' || s === 'YES';
}

/**
 * Normaliza números (elimina $ y comas si vienen formateados).
 */
function toNumber_(value, fallback) {
  if (value === null || value === undefined || value === '') return fallback || 0;
  if (typeof value === 'number') return isNaN(value) ? (fallback || 0) : value;
  const cleaned = String(value).replace(/[$,%\s]/g, '').replace(/,/g, '');
  const n = Number(cleaned);
  return isNaN(n) ? (fallback || 0) : n;
}

/**
 * Normaliza teléfonos para México (12 dígitos 52XXXXXXXXXX cuando tienen 10 dígitos).
 */
function normalizePhoneMX_(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return '52' + digits;
  if (digits.length === 13 && digits.startsWith('521')) return '52' + digits.slice(3);
  return digits;
}

/**
 * Crea un error estructurado con código HTTP/API semántico.
 */
function createApiError_(code, message, details) {
  const err = new Error(message);
  err.apiCode = code;
  err.details = details || null;
  return err;
}
