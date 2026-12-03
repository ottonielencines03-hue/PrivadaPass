---
name: security-best-practices
description: Controles de seguridad aplicativa para PrivadaPass: JWT, bcryptjs, RBAC por rol y propiedad (IDOR), prevención de inyección SQL, validación de entrada y manejo seguro de errores en Express y React.
---

# Security Best Practices — PrivadaPass

Esta skill define las prácticas obligatorias de seguridad al desarrollar o auditar código en **PrivadaPass**.

## 1. Autenticación y Contraseñas (`auth.controller.js`, `middlewares/auth.js`)
- **Hash de contraseñas**: Usa `bcryptjs` con al menos `10` rondas de salt (`bcrypt.genSalt(10)` / `bcrypt.hash(password, 10)`). Nunca almacenes ni devuelvas la columna `password` en respuestas JSON.
- **Estado de cuenta**: `login` debe validar `usuario.activo === true` antes de emitir el token (`403` si está inactiva).
- **JWT**:
  - Firma con `expiresIn: '8h'` y payload mínimo (`{ id, rol }`).
  - Valida en cada ruta protegida mediante `verificarToken`.
  - **Regla crítica**: No dejar secretos por defecto débiles (`|| 'secret'`) en entornos productivos; valida que `process.env.JWT_SECRET` exista al arrancar.

## 2. Autorización RBAC y Control de Propiedad (Anti-IDOR)
- **Nivel de ruta**: Toda ruta privada debe usar `verificarToken` y `permitirRoles(...)` en `backend/src/routes/*.routes.js`.
- **Nivel de recurso (Propiedad)**:
  - Un `RESIDENTE` **solo** puede consultar sus viviendas (`WHERE v.id_residente_titular = $1`), ver sus pases (`WHERE viv.id_residente_titular = $1`), crear pases en viviendas propias (`vivienda.id_residente_titular === id_residente`) y cancelar pases propios.
  - Un `ADMIN` **no** puede desactivar su propia cuenta (`Number(id) === Number(req.user.id) && activo === false`).
- **Frontend**: `RutaProtegida.jsx` mejora la UX ocultando pantallas por rol, pero **la seguridad real reside exclusivamente en el backend**.

## 3. Integridad del Acceso Físico y Reglas de Caseta
- En `POST /api/accesos/escanear` (`accesos.controller.js`):
  - Aplica `FOR UPDATE OF p` dentro de `withTransaction` para impedir condiciones de carrera (*double-scan* / *TOCTOU*).
  - Verifica **veto** (`estatus_veto`), **suspensión de vivienda** (`estatus_acceso === 'SUSPENDIDO'`) y **ventana temporal** (`fecha_inicio_valida` / `fecha_expiracion`) antes de autorizar.
  - Registra **todo** intento fallido en `bitacora_accesos` con `tipo_movimiento = 'DENEGADO'` (incluso si `id_pase` es `NULL` por token inexistente).

## 4. Protección de Datos, SQL y Errores
- **SQL Injection**: Usa exclusivamente consultas parametrizadas (`$1, $2...`) en `pg`.
- **Validación de entrada**: Valida tipos (`typeof activo === 'boolean'`, `typeof estatus_veto === 'boolean'`), listas cerradas (`ROLES_VALIDOS`, `TIPOS_PASE_VALIDOS`, `TIPOS_VISITANTE_VALIDOS`, `ESTATUS_VIVIENDA_VALIDOS`) y fechas válidas antes de operar en BD.
- **Manejo de errores (`errorHandler.js`)**: Nunca devuelvas `err.stack` fuera de `NODE_ENV === 'development'`. Maneja `23505` (409) y `23503` (400) sin exponer información sensible de infraestructura.
- **Cliente HTTP (`frontend/src/services/api.js`)**: Si una petición responde `401`, limpia `token` y `usuario` de `localStorage` y redirige a `/login`.
