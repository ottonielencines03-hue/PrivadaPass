# Documentación Técnica y Funcional — PrivadaPass

**PrivadaPass** es una plataforma web para el control de accesos y seguridad residencial mediante códigos QR con vigencia temporal, bitácora auditable, monitoreo en tiempo real, alertas de permanencia y analítica operativa con exportación a PDF.

---

## 1. Stack Tecnológico

### Backend (`/backend`)
- **Entorno y Framework**: Node.js (ES Modules) + Express `^5.3.0`
- **Base de datos**: PostgreSQL (alojado en Supabase) mediante `pg` (`^8.23.1`) con pool de conexiones y soporte transaccional (`withTransaction`)
- **Seguridad y Autenticación**: `jsonwebtoken` (`^9.0.3`, expiración `8h`), `bcryptjs` (`^3.0.3`), `helmet` (`^8.3.0`), `cors` (`^2.8.6`)
- **Reportes PDF**: `pdfkit` (`^0.21.0`)
- **Utilidades**: `dotenv` (`^18.0.10`), `uuid` (`^14.0.3`), `nodemon` (`^3.1.14`)

### Frontend (`/frontend`)
- **Framework**: React `^19.3.1` + Vite `^8.4.0`
- **Estilos e Iconos**: Tailwind CSS `^4.3.5` (`@tailwindcss/vite`), tipografía **Inter**, `lucide-react` (`^1.84.0`)
- **Enrutamiento y HTTP**: `react-router-dom` (`^7.18.7`), `axios` (`^1.21.1`)
- **QR y Gráficas**: `qrcode.react` (`^4.2.0`), `html5-qrcode` (`^2.3.8`), `recharts` (`^3.11.3`)

---

## 2. Estructura del Proyecto

```text
PrivadaPass/
├── .gitignore
├── README.md
├── DOCUMENTACION.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── scripts/
│   │   ├── hash.js                  # Genera hash bcrypt desde CLI
│   │   └── seed.js                  # Ajusta constraints y carga datos iniciales en Supabase
│   └── src/
│       ├── index.js                 # App Express, middlewares globales y montaje de rutas
│       ├── config/
│       │   ├── db.js                # Pool pg (SSL), query() y withTransaction()
│       │   └── index.js             # Exporta variables de configuración
│       ├── middlewares/
│       │   ├── auth.js              # verificarToken() y permitirRoles(...roles)
│       │   └── errorHandler.js      # Manejador global de errores y códigos PostgreSQL
│       ├── controllers/
│       │   ├── auth.controller.js
│       │   ├── usuarios.controller.js
│       │   ├── viviendas.controller.js
│       │   ├── visitantes.controller.js
│       │   ├── pases.controller.js
│       │   ├── accesos.controller.js
│       │   ├── alertas.controller.js
│       │   └── analitica.controller.js
│       └── routes/
│           ├── auth.routes.js
│           ├── usuarios.routes.js
│           ├── viviendas.routes.js
│           ├── visitantes.routes.js
│           ├── pases.routes.js
│           ├── accesos.routes.js
│           ├── alertas.routes.js
│           └── analitica.routes.js
└── frontend/
    ├── .env.example
    ├── index.html                   # Fuente Inter y título
    ├── package.json
    ├── vite.config.js               # React + plugin Tailwind CSS
    └── src/
        ├── App.jsx                  # Definición de rutas y redirección por rol
        ├── index.css                # Directivas Tailwind y estilos base
        ├── context/
        │   └── AuthContext.jsx      # Estado global de sesión, login() y logout()
        ├── services/
        │   └── api.js               # Cliente Axios con interceptor JWT y manejo de 401
        ├── components/
        │   ├── Layout.jsx           # Sidebar fija (desktop), barra inferior (móvil), cabecera y badge de alertas
        │   ├── RutaProtegida.jsx    # Control de acceso por autenticación y rol
        │   └── UI.jsx               # PageHeader, StatusBadge, EmptyState, SkeletonTable, SkeletonCards
        └── pages/
            ├── Login.jsx
            ├── MisPases.jsx
            ├── NuevoPase.jsx
            ├── Escaner.jsx
            ├── Presencia.jsx
            ├── Alertas.jsx
            ├── Bitacora.jsx
            ├── Analitica.jsx
            ├── Usuarios.jsx
            └── Viviendas.jsx
```

---

## 3. Configuración e Instalación

### Variables de Entorno

**`backend/.env`**
```env
PORT=3000
DATABASE_URL=postgresql://usuario:password@host:5432/postgres
JWT_SECRET=tu_secreto_jwt
FRONTEND_URL=http://localhost:5173
```

**`frontend/.env`**
```env
VITE_API_URL=http://localhost:3000/api
```

### Comandos Principales

| Ubicación | Comando | Descripción |
|---|---|---|
| `backend/` | `npm install` | Instala dependencias del servidor |
| `backend/` | `npm run dev` | Levanta API con recarga automática (`nodemon`) |
| `backend/` | `npm start` | Ejecuta el servidor en modo estándar |
| `backend/` | `node scripts/hash.js <clave>` | Genera un hash `bcrypt` (10 rondas) |
| `backend/` | `node scripts/seed.js` | Aplica constraint de bitácora y carga datos iniciales si `usuarios` está vacía |
| `frontend/` | `npm install` | Instala dependencias de React/Vite |
| `frontend/` | `npm run dev` | Inicia el servidor de desarrollo (`http://localhost:5173`) |
| `frontend/` | `npm run build` | Genera compilación de producción en `frontend/dist` |
| `frontend/` | `npm run lint` | Ejecuta análisis estático con `oxlint` |

### Cuentas Iniciales Cargadas por `seed.js`

| Rol | Correo | Contraseña |
|---|---|---|
| `ADMIN` | `admin@privadapass.com` | `Admin123!` |
| `GUARDIA` | `guardia@privadapass.com` | `Guardia123!` |
| `RESIDENTE` | `residente@privadapass.com` | `Residente123!` |

---

## 4. Modelo de Base de Datos (PostgreSQL / Supabase)

### Tablas y Columnas Principales

1. **`usuarios`**
   - `id_usuario` (`integer`, PK, `IDENTITY ALWAYS`)
   - `nombre_completo` (`varchar`, NOT NULL)
   - `correo` (`varchar`, UNIQUE, NOT NULL)
   - `password` (`varchar`, NOT NULL, hash bcrypt)
   - `telefono` (`varchar`, NOT NULL)
   - `rol` (`varchar`, NOT NULL, CHECK: `'ADMIN'`, `'RESIDENTE'`, `'GUARDIA'`)
   - `activo` (`boolean`, default `true`)

2. **`viviendas`**
   - `id_vivienda` (`integer`, PK, `IDENTITY ALWAYS`)
   - `id_residente_titular` (`integer`, FK $\rightarrow$ `usuarios.id_usuario`)
   - `calle` (`varchar`, NOT NULL)
   - `numero_exterior` (`varchar`, NOT NULL)
   - `estatus_acceso` (`varchar`, default `'ACTIVO'`, CHECK: `'ACTIVO'`, `'SUSPENDIDO'`)

3. **`visitantes`**
   - `id_visitante` (`integer`, PK, `IDENTITY ALWAYS`)
   - `nombre_completo` (`varchar`, NOT NULL)
   - `tipo_visitante` (`varchar`, NOT NULL, CHECK: `'INVITADO'`, `'PAQUETERIA'`, `'SERVICIO_TECNICO'`, `'TRABAJADOR'`)
   - `identificacion_oficial` (`varchar`, nullable)
   - `placas_vehiculo` (`varchar`, nullable)
   - `estatus_veto` (`boolean`, default `false`)

4. **`pases_qr`**
   - `id_pase` (`integer`, PK, `IDENTITY ALWAYS`)
   - `codigo_token` (`uuid`, UNIQUE, NOT NULL, default `gen_random_uuid()`)
   - `id_residente` (`integer`, FK $\rightarrow$ `usuarios.id_usuario`, NOT NULL)
   - `id_vivienda` (`integer`, FK $\rightarrow$ `viviendas.id_vivienda`, NOT NULL)
   - `id_visitante` (`integer`, FK $\rightarrow$ `visitantes.id_visitante`, NOT NULL)
   - `fecha_inicio_valida` (`timestamptz`, NOT NULL)
   - `fecha_expiracion` (`timestamptz`, NOT NULL)
   - `tipo_pase` (`varchar`, NOT NULL, CHECK: `'UNICO'`, `'RECURRENTE'`)
   - `estado_pase` (`varchar`, default `'PENDIENTE'`, CHECK: `'PENDIENTE'`, `'EN_PRIVADA'`, `'FINALIZADO'`, `'EXPIRADO'`, `'CANCELADO'`)

5. **`bitacora_accesos`**
   - `id_registro` (`integer`, PK, `IDENTITY ALWAYS`)
   - `id_pase` (`integer`, FK $\rightarrow$ `pases_qr.id_pase`, nullable para intentos con token inexistente)
   - `id_guardia` (`integer`, FK $\rightarrow$ `usuarios.id_usuario`, NOT NULL)
   - `tipo_movimiento` (`varchar`, NOT NULL, CHECK: `'ENTRADA'`, `'SALIDA'`, `'DENEGADO'`)
   - `placas_verificadas` (`varchar`, nullable)
   - `fecha_hora_escaneo` (`timestamptz`, default `CURRENT_TIMESTAMP`)
   - `observaciones` (`varchar`, nullable)

---

## 5. Referencia de la API REST

Todas las rutas protegidas requieren el encabezado HTTP:
```http
Authorization: Bearer <token_jwt>
```

### Salud del Servidor
- `GET /api/health` *(Pública)*: Devuelve `{ status: "ok", message, timestamp }`.

### Autenticación (`/api/auth`)
| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| `POST` | `/api/auth/login` | Pública | Valida `correo`, `activo = true` y `password` con bcrypt. Retorna `{ token, usuario }` (JWT expira en `8h`). |
| `GET` | `/api/auth/me` | Autenticado | Devuelve los datos del usuario del token actual. |
| `POST` | `/api/auth/register` | `ADMIN` | Registra un nuevo usuario (`nombre_completo`, `correo`, `password`, `telefono`, `rol`), hashea la contraseña y valida rol. |

### Usuarios (`/api/usuarios`)
| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| `GET` | `/api/usuarios` | `ADMIN` | Lista usuarios sin exponer `password`. Filtro opcional `?rol=`. |
| `PATCH` | `/api/usuarios/:id/activo` | `ADMIN` | Activa o desactiva una cuenta (`{ activo: boolean }`). Impide desactivar la propia cuenta del admin actual. |

### Viviendas (`/api/viviendas`)
| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| `GET` | `/api/viviendas` | `ADMIN`, `GUARDIA`, `RESIDENTE` | `ADMIN` y `GUARDIA` obtienen todas; `RESIDENTE` solo aquellas donde es titular. |
| `POST` | `/api/viviendas` | `ADMIN` | Crea una vivienda (`id_residente_titular`, `calle`, `numero_exterior`) con `estatus_acceso = 'ACTIVO'`. |
| `PUT` | `/api/viviendas/:id` | `ADMIN` | Actualiza titular, calle y número exterior. |
| `PATCH` | `/api/viviendas/:id/estatus` | `ADMIN` | Cambia `estatus_acceso` a `ACTIVO` o `SUSPENDIDO`. |

### Visitantes (`/api/visitantes`)
| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| `GET` | `/api/visitantes` | `ADMIN`, `GUARDIA` | Lista de visitantes registrados. |
| `PATCH` | `/api/visitantes/:id/veto` | `ADMIN` | Cambia `estatus_veto` (`{ estatus_veto: boolean }`). |

### Pases QR (`/api/pases`)
| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| `POST` | `/api/pases` | `RESIDENTE` | Transacción atómica: valida propiedad de vivienda y estatus `ACTIVO`, valida fechas, inserta visitante y crea pase en `pases_qr` con `codigo_token` UUID y estado `PENDIENTE`. |
| `GET` | `/api/pases/mis-pases` | `RESIDENTE` | Pases del residente con datos de visitante y vivienda. Filtro opcional `?estado=`. |
| `GET` | `/api/pases` | `ADMIN` | Todos los pases registrados. Filtro opcional `?estado=`. |
| `PATCH` | `/api/pases/:id/cancelar` | `RESIDENTE` (dueño), `ADMIN` | Cambia a `CANCELADO` únicamente si `estado_pase = 'PENDIENTE'`. |

### Control de Accesos (`/api/accesos`)
| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| `POST` | `/api/accesos/escanear` | `GUARDIA` | Ejecuta validación y transición de estado bajo bloqueo `FOR UPDATE` en una transacción. Registra `ENTRADA`, `SALIDA` o `DENEGADO` en `bitacora_accesos`. |
| `GET` | `/api/accesos/presencia` | `GUARDIA`, `ADMIN` | Pases en estado `EN_PRIVADA` con hora de entrada. Filtros: `calle`, `numero`, `placas`, `tipo_visitante`. |
| `GET` | `/api/accesos/bitacora` | `ADMIN` | Historial completo de escaneos. Filtros: `desde`, `hasta`, `tipo_visitante`, `calle`, `id_guardia`. |

### Alertas y Analítica (`/api/alertas`, `/api/analitica`)
| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| `GET` | `/api/alertas` | `GUARDIA`, `ADMIN` | Devuelve `exceso_permanencia` (pases `EN_PRIVADA` vencidos con minutos de exceso) e `intentos_denegados` (últimas 24 h). |
| `GET` | `/api/analitica/resumen` | `ADMIN` | Agrupa entradas en zona horaria `America/Mazatlan`: `por_hora`, `por_dia`, `por_categoria` y totales. Mismos filtros que bitácora. |
| `GET` | `/api/analitica/exportar-pdf` | `ADMIN` | Genera y transmite un reporte PDF (`pdfkit`) con el resumen y los últimos 100 registros de bitácora filtrados. |

---

## 6. Flujo de Estados de un Pase QR (`POST /api/accesos/escanear`)

```mermaid
flowchart TD
    A[Escaneo de codigo_token] --> B{Existe y no está vetado/suspendido/cancelado?}
    B -- No --> D[Registrar DENEGADO en bitácora]
    B -- Sí --> C{Estado del pase}
    C -- PENDIENTE --> E{NOW entre inicio y expiración?}
    E -- Expirado --> F[Marcar EXPIRADO + Registrar DENEGADO]
    E -- Aún no inicia --> D
    E -- Válido --> G[Cambiar a EN_PRIVADA + Registrar ENTRADA]
    C -- EN_PRIVADA --> H{Tipo de pase}
    H -- UNICO --> I[Cambiar a FINALIZADO + Registrar SALIDA]
    H -- RECURRENTE --> J[Regresar a PENDIENTE + Registrar SALIDA]
    C -- FINALIZADO / EXPIRADO / CANCELADO --> D
```

---

## 7. Arquitectura del Frontend y Permisos por Rol

### Gestión de Sesión (`AuthContext.jsx` y `api.js`)
- Al iniciar sesión, el token y el objeto `usuario` se almacenan en `localStorage`.
- Al recargar la aplicación, `AuthProvider` valida la sesión llamando `GET /api/auth/me`.
- El interceptor de `Axios` adjunta `Authorization: Bearer <token>` en cada petición; si el backend responde `401`, limpia la sesión y redirige a `/login`.

### Mapa de Rutas y Roles (`App.jsx` + `RutaProtegida.jsx`)

| Ruta | Página | Roles Permitidos | Funcionalidad Principal |
|---|---|---|---|
| `/login` | `Login.jsx` | Pública | Inicio de sesión y redirección automática según rol |
| `/mis-pases` | `MisPases.jsx` | `RESIDENTE` | Filtros por estado, tarjetas, modal **Ver QR** y cancelación |
| `/nuevo-pase` | `NuevoPase.jsx` | `RESIDENTE` | Creación de pases QR, descarga PNG y compartir nativo |
| `/escaner` | `Escaner.jsx` | `GUARDIA` | Cámara trasera (`html5-qrcode`), token manual y resultado a pantalla completa |
| `/presencia` | `Presencia.jsx` | `GUARDIA`, `ADMIN` | Visitantes dentro actualmente, tiempo transcurrido y auto-refresco cada 10 s |
| `/alertas` | `Alertas.jsx` | `GUARDIA`, `ADMIN` | Excesos de permanencia, rechazos 24 h y contador vivo en menú cada 15 s |
| `/bitacora` | `Bitacora.jsx` | `ADMIN` | Historial auditable con 5 filtros combinables y paginación |
| `/analitica` | `Analitica.jsx` | `ADMIN` | KPIs, gráficas Recharts (hora, día, categoría) y descarga de PDF |
| `/usuarios` | `Usuarios.jsx` | `ADMIN` | Listado, registro de cuentas y activación/desactivación |
| `/viviendas` | `Viviendas.jsx` | `ADMIN` | Alta y asignación de domicilios a residentes, edición y suspensión |
