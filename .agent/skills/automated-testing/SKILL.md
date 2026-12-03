---
name: automated-testing
description: Define la estrategia de verificación y pruebas automatizadas para PrivadaPass (API Node.js/Express con PostgreSQL en Supabase y frontend React/Vite/oxlint). Úsala al validar endpoints, reglas de negocio críticas (escaneo QR, concurrencia, RBAC) y builds de frontend.
---

# Automated Testing — PrivadaPass

Esta skill establece cómo probar de forma confiable los flujos críticos de **PrivadaPass** sin romper datos productivos ni depender de pruebas manuales ad hoc.

## Herramientas y Entorno del Proyecto
- **Backend**: Node.js (ES Modules, `node --test` nativo en Node 18+/20+ o pruebas HTTP contra Express/supertest si se instala), `backend/scripts/seed.js` para datos iniciales y `backend/scripts/hash.js` para contraseñas bcrypt.
- **Frontend**: `npm run lint` (`oxlint`) y `npm run build` (`vite build`) dentro de `frontend/`.
- **Health check**: `GET /api/health` debe responder `200` con `{ status: "ok", message, timestamp }`.

## Matriz de Pruebas Críticas por Módulo

### 1. Autenticación y RBAC (`auth.controller.js`, `middlewares/auth.js`)
- `POST /api/auth/login`:
  - Rechazar con `400` si falta `correo` o `password`.
  - Rechazar con `401` si el correo no existe o la contraseña no coincide con el hash `bcrypt`.
  - Rechazar con `403` si `activo === false`.
  - Retornar `200` con `token` JWT (expiración `8h`) y `usuario` sin el campo `password`.
- `permitirRoles(...)`:
  - Verificar `401` sin header `Authorization: Bearer <token>` o con token expirado/inválido.
  - Verificar `403` cuando un `RESIDENTE` intenta consumir `/api/accesos/escanear` o `/api/usuarios`, o cuando un `GUARDIA` intenta `/api/analitica/resumen`.

### 2. Creación y Cancelación de Pases (`pases.controller.js`)
- `POST /api/pases` (solo `RESIDENTE`):
  - Verificar `403` si la vivienda pertenece a otro residente (`id_residente_titular !== req.user.id`).
  - Verificar `403` si `vivienda.estatus_acceso === 'SUSPENDIDO'`.
  - Verificar `400` si `fecha_expiracion <= fecha_inicio_valida`.
  - Confirmar atomicidad (`withTransaction`): si falla la inserción del pase, no debe quedar un visitante huérfano en `visitantes`.
- `PATCH /api/pases/:id/cancelar`:
  - Permitir solo si `estado_pase === 'PENDIENTE'` y el usuario es `ADMIN` o titular de la vivienda; retornar `400` en otro estado y `403` para otro residente.

### 3. Escaneo en Caseta y Concurrencia (`accesos.controller.js`)
- `POST /api/accesos/escanear` (solo `GUARDIA`):
  - Token inexistente -> `permitido: false`, `movimiento: 'DENEGADO'`, inserta en `bitacora_accesos` con `id_pase = NULL`.
  - Visitante con `estatus_veto = true` -> `DENEGADO`.
  - Vivienda con `estatus_acceso = 'SUSPENDIDO'` -> `DENEGADO`.
  - Pase `PENDIENTE` antes de `fecha_inicio_valida` -> `DENEGADO` (permanece `PENDIENTE`).
  - Pase `PENDIENTE` después de `fecha_expiracion` -> actualiza a `EXPIRADO` y registra `DENEGADO`.
  - Pase `PENDIENTE` vigente -> pasa a `EN_PRIVADA` y registra `ENTRADA`.
  - Pase `EN_PRIVADA` tipo `UNICO` -> pasa a `FINALIZADO` y registra `SALIDA`.
  - Pase `EN_PRIVADA` tipo `RECURRENTE` -> regresa a `PENDIENTE` y registra `SALIDA`.
  - **Concurrencia**: al enviar dos `POST /api/accesos/escanear` simultáneos sobre el mismo `codigo_token`, el bloqueo `FOR UPDATE OF p` debe serializar las transacciones de modo que no se registren dos entradas seguidas.

### 4. Verificación Rápida de Frontend y Backend
Ejecuta tras cada cambio en código:
```bash
# Frontend: análisis estático y compilación
cd frontend
npm run lint
npm run build

# Backend: comprobación de sintaxis de módulos ES
cd backend
node --check src/index.js
```
Si necesitas datos limpios en un entorno de desarrollo/pruebas, verifica `backend/scripts/seed.js` (solo inserta si `usuarios` está vacía). Nunca ejecutes scripts destructivos contra la base de datos de producción en Supabase.
