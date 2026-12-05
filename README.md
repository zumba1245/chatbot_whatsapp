# InnovVentas – Chatbot WhatsApp con Inteligencia Artificial

Sistema de atención al cliente y gestión de productos que integra un chatbot con inteligencia artificial, un catálogo web público y un panel administrativo.

El proyecto utiliza Google Gemini para responder consultas, Firebase Firestore para almacenar información y OpenWA Gateway para conectar el asistente con WhatsApp.

## Características principales

### 1. Chatbot con inteligencia artificial
- Integración con Google Gemini.
- Conversaciones naturales y contextuales.
- Personalidad configurable mediante instrucciones del sistema.
- Consulta de productos desde Firebase Firestore.
- Búsqueda de productos por nombre y categoría.
- Manejo de preguntas frecuentes.
- Detección de consultas que requieren atención humana.

### 2. Integración con WhatsApp
- Conexión mediante OpenWA Gateway.
- Recepción y envío de mensajes.
- Procesamiento de consultas mediante el chatbot.
- Verificación de firmas HMAC-SHA256 en webhooks.
- Sistema de deduplicación para evitar respuestas repetidas.
- Monitoreo de disponibilidad del gateway mediante watchdog.

La conexión requiere configurar OpenWA y autorizar una sesión de WhatsApp.

### 3. Catálogo web público
- Visualización de productos activos.
- Búsqueda por nombre.
- Filtros por categoría.
- Visualización de precios y stock.
- Imágenes de productos.
- Diseño adaptable a computadoras y dispositivos móviles.
- Estados de carga, error y catálogo vacío.

### 4. Panel de administración
- Inicio de sesión mediante Firebase Authentication.
- Protección de operaciones administrativas.
- Registro de productos.
- Edición de productos.
- Activación y desactivación de productos.
- Eliminación con confirmación.
- Validación de precios, stock e imágenes.
- Consulta de estadísticas del catálogo.

### 5. Gestión de información
- Almacenamiento de productos en Firebase Firestore.
- Persistencia de sesiones de conversación mediante Firestore o memoria local.
- Gestión de preguntas frecuentes.
- Registro de solicitudes de atención al cliente.
- Control de sesiones y expiración por inactividad.

## Tecnologías utilizadas

| Área | Tecnologías |
|---|---|
| Backend | Node.js, Express 5, TypeScript |
| Frontend | Astro, React, Tailwind CSS |
| Base de datos | Firebase Firestore |
| Autenticación | Firebase Authentication |
| Inteligencia artificial | Google Gemini |
| Integración WhatsApp | OpenWA, WhatsApp WebJS, Puppeteer |
| Gateway | NestJS |
| Validación | Zod |
| Pruebas | Vitest |
| Contenedores | Docker Compose |

## Estructura del proyecto

```text
chatbot-whatsapp/
│
├── bot/
│   ├── src/
│   │   ├── ai/                 # Integración con Gemini
│   │   ├── products/           # Gestión y consulta de productos
│   │   ├── faq/                # Preguntas frecuentes
│   │   ├── support/            # Atención al cliente
│   │   ├── webhook/            # Procesamiento de mensajes
│   │   ├── openwa/             # Cliente OpenWA
│   │   ├── session/            # Gestión de conversaciones
│   │   ├── firebase/           # Conexión con Firebase
│   │   ├── web/                # API y autenticación administrativa
│   │   └── ops/                # Monitoreo y operaciones
│   └── test/                   # Pruebas automatizadas
│
├── web/
│   └── src/
│       ├── components/
│       │   └── admin/          # Panel de administración
│       ├── lib/                # Firebase y servicios API
│       └── pages/              # Páginas del catálogo
│
├── openwa-gateway/             # Gateway de WhatsApp
│
├── .env.example                # Ejemplo de configuración general
└── README.md
```

## Requisitos previos

Antes de instalar el proyecto necesitas:

- Node.js 20 o superior.
- npm.
- Git.
- Una cuenta de Firebase.
- Un proyecto de Firebase con Firestore y Authentication.
- Una API Key de Google Gemini.
- Docker Desktop, si deseas ejecutar OpenWA mediante Docker.
- Google Chrome o el entorno de navegador requerido por OpenWA.

## Instalación para nuevos usuarios

### Paso 1. Clonar el repositorio

Abre una terminal y ejecuta:

```bash
git clone URL_DEL_REPOSITORIO
```

Entra a la carpeta:

```bash
cd chatbot-whatsapp
```

Reemplaza `URL_DEL_REPOSITORIO` por la dirección HTTPS o SSH del repositorio de GitHub.

### Paso 2. Instalar las dependencias

Instala las dependencias del backend:

```bash
cd bot
npm install
```

Instala las dependencias del frontend:

```bash
cd ../web
npm install
```

Instala las dependencias del gateway:

```bash
cd ../openwa-gateway
npm install
```

Regresa a la carpeta principal:

```bash
cd ..
```

### Paso 3. Configurar las variables de entorno

Crea los archivos de configuración locales a partir de los archivos de ejemplo disponibles.

En PowerShell:

```powershell
Copy-Item .env.example .env
Copy-Item .\web\.env.example .\web\.env
```

Si el repositorio no incluye alguno de esos archivos de ejemplo, revisa la documentación del módulo correspondiente antes de crear su configuración.

Completa las variables con tus propias credenciales.

**Configuración general:**

| Variable | Descripción |
|---|---|
| `OWNER_PHONE` | Número autorizado para el asistente |
| `GEMINI_API_KEY` | API Key de Google Gemini |
| `GEMINI_MODEL` | Modelo de Gemini |
| `AI_PERSONALITY` | Personalidad del asistente |
| `AI_NAME` | Nombre del asistente |
| `AI_MAX_HISTORY` | Cantidad de mensajes de contexto |
| `OPENWA_URL` | Dirección del gateway |
| `OPENWA_API_KEY` | Clave de acceso de OpenWA |
| `OPENWA_SESSION_NAME` | Nombre de la sesión |
| `WEBHOOK_SECRET` | Secreto para verificar webhooks |
| `FIREBASE_SERVICE_ACCOUNT` | Ruta de credenciales de Firebase Admin |
| `FIREBASE_PROJECT_ID` | Identificador del proyecto Firebase |
| `ADMIN_EMAILS` | Correos autorizados para administrar |
| `ADMIN_UIDS` | UID de administradores autorizados |
| `SESSION_INACTIVITY_MINUTES` | Tiempo de inactividad de la sesión |
| `OPS_WATCHDOG_ENABLED` | Activación del monitoreo |

**Configuración del frontend (`web/.env`):**

| Variable | Descripción |
|---|---|
| `PUBLIC_API_URL` | Dirección del backend |
| `PUBLIC_FIREBASE_API_KEY` | API Key de Firebase Web |
| `PUBLIC_FIREBASE_AUTH_DOMAIN` | Dominio de autenticación |
| `PUBLIC_FIREBASE_PROJECT_ID` | ID del proyecto Firebase |
| `PUBLIC_FIREBASE_STORAGE_BUCKET` | Almacenamiento de Firebase |
| `PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Identificador de mensajería |
| `PUBLIC_FIREBASE_APP_ID` | Identificador de la aplicación web |

Cada persona debe utilizar sus propias credenciales y configurar los permisos correspondientes en Firebase.

### Paso 4. Configurar Firebase

1. Crear un proyecto en Firebase.
2. Habilitar Cloud Firestore.
3. Habilitar Firebase Authentication.
4. Activar el método de autenticación por correo electrónico y contraseña.
5. Registrar una aplicación web y configurar sus variables.
6. Generar las credenciales de Firebase Admin para el backend.
7. Configurar el correo o UID del administrador en las variables de entorno.

No se deben reutilizar las credenciales privadas del propietario del repositorio.

### Paso 5. Ejecutar el backend

Desde la carpeta principal:

```bash
cd bot
npm run dev
```

El backend utiliza el puerto `3000` en la configuración de desarrollo actual.

### Paso 6. Ejecutar el frontend

Abre otra terminal:

```bash
cd web
npm run dev
```

El frontend utiliza el puerto `4321` en la configuración de desarrollo actual.

Accede desde el navegador:

- Catálogo público: http://localhost:4321/
- Panel administrativo: http://localhost:4321/admin

### Paso 7. Ejecutar OpenWA

Si deseas utilizar WhatsApp, configura y levanta el servicio OpenWA mediante las instrucciones y archivos Docker del directorio `openwa-gateway`.

Después, configura la dirección y credenciales del gateway en el entorno del backend y autoriza tu propia sesión de WhatsApp.

Esta parte es independiente del funcionamiento del catálogo web.

## Pruebas y compilación

Para ejecutar las pruebas del backend:

```bash
cd bot
npm test
```

Para compilar el backend:

```bash
npm run build
```

Para compilar el frontend:

```bash
cd ../web
npm run build
```

Para ejecutar las pruebas del gateway, utiliza los scripts definidos en su `package.json`.

## Seguridad

- No publicar archivos `.env`.
- No subir claves privadas ni archivos JSON de cuentas de servicio.
- No compartir tokens de Firebase.
- Mantener protegidas las rutas administrativas.
- Utilizar un secreto propio para los webhooks.
- Configurar los dominios permitidos para el acceso a la API.
- No utilizar credenciales de producción en pruebas públicas.

Los archivos sensibles deben permanecer fuera del repositorio mediante `.gitignore`.

## Estado del proyecto

El proyecto cuenta con:

- Chatbot integrado con Gemini.
- Backend con Express y TypeScript.
- Catálogo público conectado a Firebase.
- Panel administrativo con autenticación.
- Gestión de productos mediante operaciones CRUD.
- Módulos de preguntas frecuentes y atención al cliente.
- Integración con OpenWA para WhatsApp.

La disponibilidad de WhatsApp depende de que el gateway y la sesión estén correctamente configurados.

## Autor

Proyecto desarrollado como parte de la formación en Ingeniería de Software con Inteligencia Artificial.

