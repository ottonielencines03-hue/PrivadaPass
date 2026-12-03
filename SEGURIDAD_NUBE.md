# Auditoría de Seguridad y Despliegue en la Nube — PrivadaPass

Este documento presenta la auditoría técnica de seguridad en la nube realizada directamente sobre los archivos de infraestructura y middlewares de **PrivadaPass**:
- [`backend/src/config/db.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/config/db.js)
- [`backend/src/middlewares/auth.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/middlewares/auth.js)
- [`backend/src/middlewares/errorHandler.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/middlewares/errorHandler.js)
- [`backend/src/index.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/index.js)
- [`.gitignore`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/.gitignore)

---

## 1. Conexión SSL y Pool hacia PostgreSQL en Supabase (`db.js`)

En [`backend/src/config/db.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/config/db.js), la conexión se gestiona mediante `pg.Pool`:

```js
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false,
});
```

### Controles Implementados
1. **Cifrado en tránsito (TLS/SSL)**: Siempre que `DATABASE_URL` está definida, el pool activa `ssl` para cifrar la comunicación entre el servidor Node.js y Supabase en la nube.
2. **Consultas parametrizadas (`query`)**: Todas las operaciones SQL utilizan placeholders (`$1, $2, ...`), previniendo inyección SQL.
3. **Transacciones ACID (`withTransaction`)**: Adquiere una conexión del pool (`pool.connect()`), ejecuta `BEGIN`, aplica `COMMIT` al concluir o `ROLLBACK` en caso de excepción, y garantiza `client.release()` dentro del bloque `finally` evitando fugas de conexiones en Supabase.

### Observación de Auditoría y Endurecimiento Recomendado
- El parámetro `rejectUnauthorized: false` evita errores de cadena de certificación en entornos PaaS/Supabase pooler, pero desactiva la validación de identidad del certificado del servidor frente a ataques *Man-in-the-Middle*. Para producción estricta se recomienda cargar el certificado raíz (CA) de Supabase y establecer `rejectUnauthorized: true`.
- Se recomienda añadir un listener `pool.on('error', ...)` para capturar desconexiones inesperadas de clientes inactivos en el pooler de Supabase.

---

## 2. Manejo de Variables de Entorno y `.gitignore`

### Estado Actual
- El archivo [`.gitignore`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/.gitignore) raíz excluye correctamente:
  - `node_modules/`
  - `.env` y `.env.*` (manteniendo `!.env.example`)
  - `dist/`, `build/`, `*.log`, `.vscode/`, `.idea/`, `.DS_Store`, `Thumbs.db`.
- En el backend, `dotenv.config()` carga `PORT`, `DATABASE_URL`, `JWT_SECRET` y `FRONTEND_URL` (centralizadas también en [`backend/src/config/index.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/config/index.js)).
- En el frontend, Vite consume exclusivamente `VITE_API_URL`, la cual es pública por naturaleza al compilarse dentro del bundle estático.

### Hallazgos de Auditoría
1. **Fallback inseguro de `JWT_SECRET` (Riesgo Alto si falta la variable)**: Tanto [`auth.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/middlewares/auth.js#L19) como [`auth.controller.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/controllers/auth.controller.js#L46) utilizan `process.env.JWT_SECRET || 'secret'`. Si en un despliegue cloud se omite `JWT_SECRET`, la API firmará y verificará tokens con el secreto literal `'secret'`.
   - *Recomendación*: Validar al inicio de `index.js` que `JWT_SECRET` exista cuando `NODE_ENV === 'production'` y eliminar el fallback `'secret'`.
2. **`.gitignore` independiente en `frontend/`**: [`frontend/.gitignore`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/frontend/.gitignore) ignora `*.local` y `dist`, pero no menciona `.env`. Aunque el `.gitignore` de la raíz protege todo el repositorio, si `frontend/` se desplegara como repositorio separado debería incluir `.env` y `.env.*`.

---

## 3. Seguridad HTTP: Helmet y CORS (`index.js`)

En [`backend/src/index.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/index.js):

```js
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
```

### Controles Implementados
- **Helmet (`helmet ^8.3.0`)**: Se monta antes que las rutas y configura cabeceras de seguridad HTTP estándar (oculta `X-Powered-By`, agrega `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Strict-Transport-Security`, `Referrer-Policy` y `Content-Security-Policy` base).
- **CORS (`cors ^2.8.6`)**: Restringe el acceso desde navegadores únicamente al origen definido en `FRONTEND_URL` (con fallback a `http://localhost:5173` en desarrollo) y permite credenciales (`credentials: true`).
- **404 controlado**: Las rutas no registradas responden `{ error: 'Ruta no encontrada' }` con código `404` sin reflejar entrada del usuario.

### Recomendaciones para Nube
- Configurar `FRONTEND_URL` en el servidor cloud con la URL exacta del frontend en **HTTPS** y **sin barra diagonal final** (p. ej. `https://privadapass.vercel.app`), ya que una discrepancia exacta de origen bloqueará las peticiones del navegador.
- Mantener el frontend servido sobre **HTTPS** en producción: además de proteger el token JWT en tránsito, `html5-qrcode` requiere contexto seguro (`HTTPS`) para acceder a la cámara trasera del dispositivo en caseta.

---

## 4. Autenticación JWT y Control de Acceso Basado en Roles (RBAC)

El sistema RBAC se implementa en [`backend/src/middlewares/auth.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/middlewares/auth.js):

1. **`verificarToken`**:
   - Exige cabecera `Authorization: Bearer <token>`; en caso contrario responde `401`.
   - Verifica la firma del JWT mediante `jwt.verify(...)`.
   - Distingue explícitamente `TokenExpiredError` (`401: 'Token expirado'`) de tokens manipulados o malformados (`401: 'Token inválido'`).
   - Adjunta al objeto de petición únicamente `{ id: decoded.id, rol: decoded.rol }` en `req.user`.
2. **`permitirRoles(...roles)`**:
   - Comprueba que exista `req.user` y que `roles.includes(req.user.rol)` sea verdadero; de lo contrario retorna `403: 'Acceso denegado: No tienes permisos para realizar esta acción'`.
3. **Aplicación en Rutas (`backend/src/routes/*.routes.js`)**:
   - Todas las rutas de negocio (`usuarios`, `viviendas`, `visitantes`, `pases`, `accesos`, `alertas`, `analitica`) aplican `router.use(verificarToken)` de forma global.
   - `auth.routes.js` deja público únicamente `POST /api/auth/login` (y `index.js` deja público `GET /api/health`); `GET /api/auth/me` exige `verificarToken` y `POST /api/auth/register` exige `verificarToken` + `permitirRoles('ADMIN')`.
4. **Protección de Contraseñas y Vigencia**:
   - Las contraseñas se almacenan con `bcryptjs` (10 rondas de salt) y se excluyen explícitamente en todas las respuestas.
   - Los JWT expiran a las `8h`.

### Observación de Auditoría sobre Revocación de Sesión
- `verificarToken` valida la firma y expiración del JWT sin consultar la tabla `usuarios` en cada petición. Por ello, si un `ADMIN` desactiva a un usuario (`activo = false`), los tokens emitidos previamente seguirán siendo válidos hasta cumplir sus `8h` (aunque el usuario no podrá volver a iniciar sesión ni refrescar `/api/auth/me` si falla o cierra sesión).

---

## 5. Manejo Centralizado de Errores (`errorHandler.js`)

En [`backend/src/middlewares/errorHandler.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/middlewares/errorHandler.js):
- **Registro en servidor**: Toda excepción se registra en `stderr` con método y URL (`[Error] ${req.method} ${req.url}`).
- **Mapeo seguro de errores PostgreSQL**:
  - Código `23505` (llave única duplicada) $\rightarrow$ `409 Conflict`.
  - Código `23503` (violación de llave foránea) $\rightarrow$ `400 Bad Request`.
- **Protección de *Stack Traces***: La propiedad `stack` únicamente se incluye en la respuesta JSON cuando `process.env.NODE_ENV === 'development'`.

### Observación de Auditoría
- En los códigos PostgreSQL `23505` y `23503`, el JSON incluye `detalle: err.detail`. Para minimizar la exposición de nombres de restricciones o datos internos en producción, se recomienda enviar `detalle` únicamente cuando `process.env.NODE_ENV === 'development'`.

---

## 6. Resumen de Cumplimiento

| Control | Archivo Auditado | Estado | Nota Principal |
|---|---|---|---|
| Cifrado SSL a Supabase | `backend/src/config/db.js` | Implementado | `rejectUnauthorized: false`; considerar CA explícito en producción |
| Transacciones y SQL parametrizado | `backend/src/config/db.js` | Implementado | `query()` parametrizado y `withTransaction()` con `ROLLBACK` |
| Protección de secretos `.env` | `.gitignore` | Implementado | `.env` y `.env.*` ignorados; `!.env.example` permitido |
| Cabeceras HTTP | `backend/src/index.js` | Implementado | `helmet()` activo antes de las rutas |
| Política CORS | `backend/src/index.js` | Implementado | Restringido a `FRONTEND_URL` con `credentials: true` |
| RBAC y JWT | `backend/src/middlewares/auth.js` | Implementado (con alerta) | Eliminar fallback `'secret'` en `JWT_SECRET` para producción |
| Manejo de errores | `backend/src/middlewares/errorHandler.js` | Implementado (con alerta) | Oculta `stack` fuera de `development`; restringir `err.detail` |
