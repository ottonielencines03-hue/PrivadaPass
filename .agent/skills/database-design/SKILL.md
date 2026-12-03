---
name: database-design
description: Estándares de diseño, integridad referencial, transacciones ACID y consultas SQL en PostgreSQL (Supabase) para PrivadaPass. Úsala al modificar tablas, constraints, índices o queries en backend/src/controllers/ y backend/scripts/seed.js.
---

# Database Design — PrivadaPass (PostgreSQL / Supabase)

Esta skill define las convenciones del esquema relacional de **PrivadaPass** sobre PostgreSQL alojado en Supabase, consumido mediante el pool `pg` (`backend/src/config/db.js`).

## Modelo de 5 Tablas Existente
1. **`usuarios`**: `id_usuario` (PK, `IDENTITY ALWAYS`), `nombre_completo`, `correo` (UNIQUE), `password` (hash bcrypt), `telefono`, `rol` (`'ADMIN' | 'RESIDENTE' | 'GUARDIA'`), `activo` (`boolean`, default `true`).
2. **`viviendas`**: `id_vivienda` (PK), `id_residente_titular` (FK -> `usuarios.id_usuario`), `calle`, `numero_exterior`, `estatus_acceso` (`'ACTIVO' | 'SUSPENDIDO'`, default `'ACTIVO'`).
3. **`visitantes`**: `id_visitante` (PK), `nombre_completo`, `tipo_visitante` (`'INVITADO' | 'PAQUETERIA' | 'SERVICIO_TECNICO' | 'TRABAJADOR'`), `identificacion_oficial` (nullable), `placas_vehiculo` (nullable), `estatus_veto` (`boolean`, default `false`).
4. **`pases_qr`**: `id_pase` (PK), `codigo_token` (`uuid`, UNIQUE, `gen_random_uuid()`), `id_residente` (FK -> `usuarios`), `id_vivienda` (FK -> `viviendas`), `id_visitante` (FK -> `visitantes`), `fecha_inicio_valida` (`timestamptz`), `fecha_expiracion` (`timestamptz`), `tipo_pase` (`'UNICO' | 'RECURRENTE'`), `estado_pase` (`'PENDIENTE' | 'EN_PRIVADA' | 'FINALIZADO' | 'EXPIRADO' | 'CANCELADO'`).
5. **`bitacora_accesos`**: `id_registro` (PK), `id_pase` (FK -> `pases_qr`, **nullable** para tokens inválidos), `id_guardia` (FK -> `usuarios`), `tipo_movimiento` (`'ENTRADA' | 'SALIDA' | 'DENEGADO'`), `placas_verificadas` (nullable), `fecha_hora_escaneo` (`timestamptz`, default `CURRENT_TIMESTAMP`), `observaciones` (nullable).

## Reglas Obligatorias de SQL y Transacciones

### 1. Fechas y Zonas Horarias (`timestamptz`)
- Todas las columnas temporales deben ser `timestamptz` (con zona horaria). `backend/scripts/seed.js` incluye migración idempotente de `timestamp without time zone` a `timestamptz`.
- En Node.js, envía fechas convertidas con `.toISOString()`.
- En analítica y reportes (`analitica.controller.js`), agrupa y formatea siempre usando `AT TIME ZONE 'America/Mazatlan'`.

### 2. Concurrencia y Bloqueos
- Toda lectura previa a una transición de estado de un pase (como `POST /api/accesos/escanear`) debe ejecutarse dentro de `withTransaction()` usando `SELECT ... FROM pases_qr p ... FOR UPDATE OF p`.
- Compara `p.codigo_token::text = $1` tras normalizar el token (`trim().toLowerCase()`) para evitar errores de parseo UUID en PostgreSQL cuando un guardia ingresa manualmente un texto mal formado.

### 3. Consultas Seguras y Rendimiento
- **Prohibido** concatenar entradas del usuario en SQL; usa siempre placeholders `$1, $2, ...`.
- Usa `ILIKE` con parámetros `%valor%` para búsquedas parciales (`calle`, `numero_exterior`, `placas`).
- Al consultar `usuarios`, excluye explícitamente la columna `password` del `SELECT`.
- En reportes masivos como `GET /api/analitica/exportar-pdf`, mantén el límite (`LIMIT 100`) o paginación para evitar saturar la memoria del servidor y de Supabase.

### 4. Evolución del Esquema
- Cualquier `ALTER TABLE` o `CHECK` nuevo debe escribirse de forma idempotente (`IF EXISTS`, `DROP CONSTRAINT IF EXISTS`) y documentarse en `AGENTS.md` y `DOCUMENTACION.md`.
- Verifica que los códigos PostgreSQL `23505` (unicidad) y `23503` (llave foránea) sean manejados limpiamente por `errorHandler.js` o validados previamente en el controlador.
