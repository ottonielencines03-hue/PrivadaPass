# AGENTS.md — Guía Técnica para Agentes de PrivadaPass

**PrivadaPass** es una plataforma web para el control de accesos y seguridad residencial mediante códigos QR con vigencia temporal, bitácora auditable, monitoreo de presencia en vivo, alertas operativas y analítica con exportación a PDF.

---

## 1. Stack Tecnológico

### Backend (`/backend`)
| Capa | Tecnología / Paquete | Versión (`package.json`) | Propósito en el proyecto |
|---|---|---|---|
| Entorno y Lenguaje | Node.js (ES Modules `"type": "module"`) | — | Ejecución del servidor (`src/index.js`) y scripts (`scripts/seed.js`, `scripts/hash.js`) |
| Framework HTTP | `express` | `^5.3.0` | Enrutamiento REST, parseo JSON/URL-encoded y cadena de middlewares |
| Base de datos | PostgreSQL (Supabase) + `pg` | `^8.23.1` | Pool de conexiones con SSL y transacciones ACID (`withTransaction`) |
| Autenticación y Hash | `jsonwebtoken` / `bcryptjs` | `^9.0.3` / `^3.0.3` | Tokens JWT (`8h`) y hash de contraseñas (10 rondas) |
| Seguridad HTTP | `helmet` / `cors` | `^8.3.0` / `^2.8.6` | Cabeceras de seguridad y control de origen cruzado (`FRONTEND_URL`) |
| Reportes PDF | `pdfkit` | `^0.21.0` | Generación streaming de reportes de analítica y bitácora |
| Utilidades | `dotenv` / `uuid` / `nodemon` | `^18.0.10` / `^14.0.3` / `^3.1.14` | Variables de entorno, tokens UUID (y `crypto.randomUUID()`) y recarga en desarrollo |

### Frontend (`/frontend`)
| Capa | Tecnología / Paquete | Versión (`package.json`) | Propósito en el proyecto |
|---|---|---|---|
| UI y Build | `react` / `react-dom` + `vite` | `^19.3.1` + `^8.4.0` | SPA modular con Vite (`@vitejs/plugin-react` `^6.3.0`) |
| Estilos | `tailwindcss` + `@tailwindcss/vite` | `^4.3.5` | Diseño responsivo, fuentes `Inter` y `Plus Jakarta Sans` |
| Navegación y HTTP | `react-router-dom` / `axios` | `^7.18.7` / `^1.21.1` | Rutas protegidas por rol e interceptor JWT con manejo automático de `401` |
| Códigos QR | `qrcode.react` / `html5-qrcode` | `^4.2.0` / `^2.3.8` | Renderizado `QRCodeCanvas` (descarga/compartir PNG) y lectura con cámara trasera |
| Gráficas e Iconos | `recharts` / `lucide-react` | `^3.11.3` / `^1.84.0` | Gráficas de barras/dona en analítica e iconografía |
| Linter | `oxlint` | `^1.94.0` | Análisis estático (`npm run lint`) |

---

## 2. Tabla de Permisos por Rol (`ADMIN`, `RESIDENTE`, `GUARDIA`)

El control de acceso se aplica en el backend con `verificarToken` + `permitirRoles(...)` (`backend/src/middlewares/auth.js`) y en el frontend con `RutaProtegida.jsx` y `Layout.jsx`.

| Módulo / Capacidad | `ADMIN` | `RESIDENTE` | `GUARDIA` | Alcance y restricciones reales |
|---|---|---|---|---|
| Iniciar sesión y consultar perfil (`/login`, `/api/auth/login`, `/api/auth/me`) | Sí | Sí | Sí | Requiere `usuarios.activo = true`. |
| Registrar usuarios (`/usuarios`, `POST /api/auth/register`) | Sí | No | No | Solo `ADMIN` crea cuentas `ADMIN`, `RESIDENTE` o `GUARDIA`. |
| Listar y activar/desactivar usuarios (`GET /api/usuarios`, `PATCH /api/usuarios/:id/activo`) | Sí | No | No | `ADMIN` no puede desactivar su propia cuenta. |
| Ver viviendas (`GET /api/viviendas`) | Todas | Solo propias | Todas | `RESIDENTE` filtrado por `id_residente_titular = req.user.id`. |
| Crear, editar y suspender/activar viviendas (`/viviendas`, `POST/PUT/PATCH /api/viviendas`) | Sí | No | No | Estatus válidos: `ACTIVO`, `SUSPENDIDO`. |
| Listar visitantes (`GET /api/visitantes`) | Sí | No | Sí | — |
| Vetar o quitar veto a visitante (`PATCH /api/visitantes/:id/veto`) | Sí | No | No | — |
| Crear pase QR (`/nuevo-pase`, `POST /api/pases`) | No | Sí | No | Solo sobre vivienda propia con `estatus_acceso = 'ACTIVO'`. |
| Consultar pases propios (`/mis-pases`, `GET /api/pases/mis-pases`) | No | Sí | No | Filtra por `viv.id_residente_titular = req.user.id`. |
| Consultar todos los pases (`GET /api/pases`) | Sí | No | No | Soporta filtro `?estado=`. |
| Cancelar pase QR (`PATCH /api/pases/:id/cancelar`) | Cualquiera | Solo propios | No | Solo si `estado_pase = 'PENDIENTE'`. |
| Escanear QR / registrar entrada o salida (`/escaner`, `POST /api/accesos/escanear`) | No | No | Sí | Transacción con bloqueo `FOR UPDATE OF p`. |
| Monitorear presencia en vivo (`/presencia`, `GET /api/accesos/presencia`) | Sí | No | Sí | Ruta raíz `/` por defecto para `ADMIN`. Auto-refresco cada `10 s`. |
| Consultar alertas de seguridad (`/alertas`, `GET /api/alertas`) | Sí | No | Sí | Excesos de permanencia y denegados (`24 h`). Polling cada `15 s`. |
| Consultar bitácora auditable (`/bitacora`, `GET /api/accesos/bitacora`) | Sí | No | No | 5 filtros combinables y paginación en frontend (`12` por página). |
| Consultar analítica y exportar PDF (`/analitica`, `GET /api/analitica/*`) | Sí | No | No | Zona horaria `America/Mazatlan`; PDF limitado a últimos `100` registros. |

**Rutas iniciales en Frontend (`App.jsx` -> `RedireccionRaiz`):**
- `RESIDENTE` $\rightarrow$ `/mis-pases`
- `GUARDIA` $\rightarrow$ `/escaner`
- `ADMIN` $\rightarrow$ `/presencia`

---

## 3. Diagrama Entidad-Relación (PostgreSQL / Supabase)

El esquema de base de datos consta de **5 tablas** principales:

```mermaid
erDiagram
    usuarios {
        integer id_usuario PK "IDENTITY ALWAYS"
        varchar nombre_completo "NOT NULL"
        varchar correo UK "NOT NULL"
        varchar password "NOT NULL, bcrypt"
        varchar telefono "NOT NULL"
        varchar rol "ADMIN | RESIDENTE | GUARDIA"
        boolean activo "DEFAULT true"
    }

    viviendas {
        integer id_vivienda PK "IDENTITY ALWAYS"
        integer id_residente_titular FK "usuarios.id_usuario"
        varchar calle "NOT NULL"
        varchar numero_exterior "NOT NULL"
        varchar estatus_acceso "ACTIVO | SUSPENDIDO"
    }

    visitantes {
        integer id_visitante PK "IDENTITY ALWAYS"
        varchar nombre_completo "NOT NULL"
        varchar tipo_visitante "INVITADO | PAQUETERIA | SERVICIO_TECNICO | TRABAJADOR"
        varchar identificacion_oficial "nullable"
        varchar placas_vehiculo "nullable"
        boolean estatus_veto "DEFAULT false"
    }

    pases_qr {
        integer id_pase PK "IDENTITY ALWAYS"
        uuid codigo_token UK "gen_random_uuid()"
        integer id_residente FK "usuarios.id_usuario"
        integer id_vivienda FK "viviendas.id_vivienda"
        integer id_visitante FK "visitantes.id_visitante"
        timestamptz fecha_inicio_valida "NOT NULL"
        timestamptz fecha_expiracion "NOT NULL"
        varchar tipo_pase "UNICO | RECURRENTE"
        varchar estado_pase "PENDIENTE | EN_PRIVADA | FINALIZADO | EXPIRADO | CANCELADO"
    }

    bitacora_accesos {
        integer id_registro PK "IDENTITY ALWAYS"
        integer id_pase FK "pases_qr.id_pase, nullable"
        integer id_guardia FK "usuarios.id_usuario"
        varchar tipo_movimiento "ENTRADA | SALIDA | DENEGADO"
        varchar placas_verificadas "nullable"
        timestamptz fecha_hora_escaneo "DEFAULT CURRENT_TIMESTAMP"
        varchar observaciones "nullable"
    }

    usuarios ||--o{ viviendas : "es titular de"
    usuarios ||--o{ pases_qr : "genera"
    viviendas ||--o{ pases_qr : "recibe visitas"
    visitantes ||--o{ pases_qr : "asociado a"
    pases_qr ||--o{ bitacora_accesos : "registra movimientos"
    usuarios ||--o{ bitacora_accesos : "escanea como guardia"
```

---

## 4. Inventario Completo de Endpoints REST

Base URL local: `http://localhost:3000/api`. Todas las rutas privadas exigen `Authorization: Bearer <token_jwt>`.

| Recurso | Método | Ruta | Acceso / Roles | Parámetros / Body | Respuesta / Comportamiento |
|---|---|---|---|---|---|
| Salud | `GET` | `/api/health` | Pública | — | `200`: `{ status: "ok", message, timestamp }` |
| Auth | `POST` | `/api/auth/login` | Pública | Body: `{ correo, password }` | Valida `activo = true` y bcrypt; devuelve `{ token, usuario }` (`8h`) |
| Auth | `GET` | `/api/auth/me` | Autenticado | Header `Bearer` | Devuelve `{ usuario }` del token actual sin `password` |
| Auth | `POST` | `/api/auth/register` | `ADMIN` | Body: `{ nombre_completo, correo, password, telefono?, rol }` | Crea usuario con hash bcrypt (`201`); `409` si correo duplicado |
| Usuarios | `GET` | `/api/usuarios` | `ADMIN` | Query: `?rol=` | Lista `{ usuarios }` ordenados por nombre sin `password` |
| Usuarios | `PATCH` | `/api/usuarios/:id/activo` | `ADMIN` | Body: `{ activo: boolean }` | Activa/desactiva cuenta; impide auto-desactivación del admin |
| Viviendas | `GET` | `/api/viviendas` | `ADMIN`, `GUARDIA`, `RESIDENTE` | — | Lista `{ viviendas }` con datos del titular; `RESIDENTE` solo ve las suyas |
| Viviendas | `POST` | `/api/viviendas` | `ADMIN` | Body: `{ id_residente_titular, calle, numero_exterior }` | Crea vivienda con `estatus_acceso = 'ACTIVO'` (`201`) |
| Viviendas | `PUT` | `/api/viviendas/:id` | `ADMIN` | Body: `{ id_residente_titular, calle, numero_exterior }` | Reasigna titular y actualiza dirección |
| Viviendas | `PATCH` | `/api/viviendas/:id/estatus` | `ADMIN` | Body: `{ estatus }` (`ACTIVO` \| `SUSPENDIDO`) | Actualiza `estatus_acceso` |
| Visitantes | `GET` | `/api/visitantes` | `ADMIN`, `GUARDIA` | — | Lista `{ visitantes }` ordenada alfabéticamente |
| Visitantes | `PATCH` | `/api/visitantes/:id/veto` | `ADMIN` | Body: `{ estatus_veto: boolean }` | Actualiza veto del visitante |
| Pases QR | `POST` | `/api/pases` | `RESIDENTE` | Body: `{ id_vivienda, tipo_pase, fecha_inicio_valida, fecha_expiracion, visitante }` | Transacción: valida vivienda propia y `ACTIVO`, inserta visitante y pase `PENDIENTE` (`201`) |
| Pases QR | `GET` | `/api/pases/mis-pases` | `RESIDENTE` | Query: `?estado=` | Lista `{ pases }` del residente con datos de visitante y vivienda |
| Pases QR | `GET` | `/api/pases` | `ADMIN` | Query: `?estado=` | Lista `{ pases }` globales del residencial |
| Pases QR | `PATCH` | `/api/pases/:id/cancelar` | `RESIDENTE` (dueño), `ADMIN` | — | Cambia `estado_pase` a `CANCELADO` solo si estaba `PENDIENTE` |
| Accesos | `POST` | `/api/accesos/escanear` | `GUARDIA` | Body: `{ codigo_token, placas_verificadas?, observaciones? }` | Transacción con `FOR UPDATE OF p`; registra `ENTRADA`, `SALIDA` o `DENEGADO` |
| Accesos | `GET` | `/api/accesos/presencia` | `GUARDIA`, `ADMIN` | Query: `calle`, `numero`, `placas`, `tipo_visitante` | Pases en `EN_PRIVADA` con `hora_entrada` y `placas_verificadas_entrada` |
| Accesos | `GET` | `/api/accesos/bitacora` | `ADMIN` | Query: `desde`, `hasta`, `tipo_visitante`, `calle`, `id_guardia` | Historial completo de `bitacora_accesos` ordenado descendente |
| Alertas | `GET` | `/api/alertas` | `GUARDIA`, `ADMIN` | — | `{ exceso_permanencia, intentos_denegados }` (`EN_PRIVADA` vencidos + rechazos `24 h`) |
| Analítica | `GET` | `/api/analitica/resumen` | `ADMIN` | Query: `desde`, `hasta`, `tipo_visitante`, `calle`, `id_guardia` | Métricas `por_hora`, `por_dia`, `por_categoria` y `movimientos_resumen` (`America/Mazatlan`) |
| Analítica | `GET` | `/api/analitica/exportar-pdf` | `ADMIN` | Mismos filtros que `/resumen` | Stream `application/pdf` (`pdfkit`) con resumen y últimos `100` registros |

---

## 5. Skills Activas del Proyecto (`.agent/skills/`)

Antes de realizar cambios complejos, consulta la skill correspondiente en `.agent/skills/`:

1. **`understand-anything`** ([SKILL.md](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/.agent/skills/understand-anything/SKILL.md)) — Mapa rápido de módulos backend/frontend y orden recomendado de lectura para orientarse en el proyecto.
2. **`architecture-sync`** ([SKILL.md](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/.agent/skills/architecture-sync/SKILL.md)) — Flujo para mantener alineados controladores, rutas Express, páginas React, variables `.env` y documentación.
3. **`database-design`** ([SKILL.md](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/.agent/skills/database-design/SKILL.md)) — Convenciones de PostgreSQL/Supabase: `timestamptz`, bloqueos `FOR UPDATE`, consultas parametrizadas y evolución de constraints.
4. **`security-best-practices`** ([SKILL.md](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/.agent/skills/security-best-practices/SKILL.md)) — Controles de JWT, `bcryptjs`, RBAC, prevención de IDOR, concurrencia en caseta y sanitización de errores.
5. **`automated-testing`** ([SKILL.md](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/.agent/skills/automated-testing/SKILL.md)) — Matriz de pruebas críticas (RBAC, transacciones, máquina de estados QR) y verificación de lint/build (`oxlint`, `vite build`).
6. **`deployment-hardening`** ([SKILL.md](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/.agent/skills/deployment-hardening/SKILL.md)) — Checklist de despliegue cloud: SSL con Supabase, CORS, Helmet, secretos, HTTPS para cámara QR y routing SPA.

---

## 6. Roles de Base de Datos en Supabase (Menor Privilegio)

| Rol | Alcance | Privilegios | Uso |
|---|---|---|---|
| `postgres` | Full Admin / Owner | DDL, propietario de tablas, gestión de RLS y políticas (`BYPASSRLS`) | Administración de esquema y migraciones en Supabase |
| `privadapass_rw` | Read-Write (App) | DML (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) sobre las 5 tablas | `DATABASE_URL` de la API Express (Session Pooler) |
| `privadapass_ro` | Read-Only (Auditoría) | Únicamente `SELECT` sobre tablas públicas | Auditoría y consultas de reportes externos |

---

## 7. Convenciones Operativas para Agentes

- **Idioma del dominio y respuestas**: Los mensajes de error de la API, etiquetas de UI y documentación están en **español**.
- **ES Modules obligatorios**: En `backend/`, todos los `import`/`export` usan extensión explícita `.js` (p. ej. `import { query } from '../config/db.js'`).
- **Transacciones críticas**: Cualquier flujo multi-tabla o sensible a concurrencia debe usar `withTransaction` de `backend/src/config/db.js`.
- **Zona horaria**: Almacenar en UTC (`timestamptz`) y presentar/agrupar analítica en `America/Mazatlan`.
- **No exponer secretos**: Nunca escribir credenciales reales en archivos versionados ni omitir el `.gitignore` para `.env`.
