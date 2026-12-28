# Quorum Inmobiliaria — Plataforma Interna Web

Aplicación web interna de **Quorum Inmobiliaria Morelia** diseñada con estética minimalista estilo Apple (macOS/iOS), conectada a **Google Sheets** (base de datos maestra de 11 pestañas) mediante **Google Apps Script** (backend API) y alojada en **GitHub Pages**.

## Módulos Incluidos

- **Menú Principal:** Accesos rápidos a Propiedades, Ubicación, Fotos, Clientes, Dashboard, Histórico y captura instantánea de leads WhatsApp.
- **Dashboard Analítico y Comisiones:** Filtros por periodo y asesor, Resumen General, Operaciones por asesor, Ventas por asesor (comisión total) y Qué se vende más por tipo de inmueble. **Privacidad estricta en servidor:** `ADMIN` ve métricas globales y comisión inmobiliaria; `ASESOR` únicamente ve sus operaciones, sus clientes y su propia comisión.
- **Catálogo de Propiedades + Histórico:** Tarjetas con foto, badges, cobertura de portales, % expediente legal, ficha completa, cambio rápido de estatus y asistente CRUD de 3 pasos con minimapa Leaflet interactivo.
- **Ubicación (Mapa Interactivo):** Mapa de Morelia y alrededores con alternador **Mapa / Satélite**, filtros y pines personalizados.
- **Galería de Fotos:** Agrupada por propiedad, vista previa a pantalla completa, portada en un clic y subida directa (con compresión automática) a Google Drive.
- **CRM de Clientes y WhatsApp:** Listado de prospectos, botones de un clic (Llamar, WhatsApp con ficha dinámica, Correo), bitácora de seguimientos, modal rápido de captura de leads WhatsApp y endpoint webhook listo para Kommo CRM / WhatsApp API.
- **Cierres y Comisiones:** Modal guiado para marcar como `Vendida` o `Rentada`, vincular al cliente comprador/arrendatario del CRM, calcular comisiones en vivo, crear registro automático en `Control_Rentas` y alertar sobre anuncios pendientes de retirar.
- **Control Visual de Portales:** Checklist por canal (`Facebook Marketplace`, `Instagram`, `Inmuebles24`, `Vivanuncios`, `Página Web`, `Lona Física`, `Grupos WhatsApp`) y retiro masivo al cerrar.
- **Control de Acceso (Lista Blanca Google Sign-In):** Solo pueden ingresar los correos registrados en la pestaña `Asesores` con `UserActive = TRUE`.

## Estructura del Repositorio

```text
quorum-inmobiliaria-app/
├── docs/                   # Frontend servido directamente por GitHub Pages
│   ├── index.html
│   ├── manifest.json       # Soporte PWA (instalar como app en iOS/Android)
│   ├── assets/
│   │   ├── css/styles.css
│   │   └── img/            # Iconos oficiales de Quorum Inmobiliaria
│   └── js/
│       ├── config.js       # URL de Google Apps Script y Google Client ID
│       ├── api.js
│       ├── auth.js
│       ├── state.js
│       ├── ui.js
│       ├── app.js
│       └── modules/        # home, dashboard, properties, map, photos, crm, closing, portals, advisors, whatsapp
└── apps-script/            # Backend Google Apps Script (copiar a Extensiones > Apps Script)
    ├── appsscript.json
    ├── Config.gs
    ├── Auth.gs
    ├── Cache.gs
    ├── ServicesProperties.gs
    ├── ServicesCRM.gs
    ├── ServicesClosing.gs
    └── Code.gs
```

## Activación de Inicio de Sesión con Google (OAuth 2.0)

1. Crea un **ID de cliente de OAuth 2.0** (tipo *Aplicación web*) en [Google Cloud Console → Credenciales](https://console.cloud.google.com/apis/credentials).
2. En **Orígenes de JavaScript autorizados**, agrega:
   - `https://charlysmtz2311.github.io`
3. Pega ese `GOOGLE_CLIENT_ID` en:
   - `Config.gs` → `configurarSecretosIniciales()` (en Google Apps Script) y ejecútala una vez.
   - `docs/js/config.js` (o directamente desde el panel *"Configurar Google Client ID"* en la pantalla de inicio de sesión).
