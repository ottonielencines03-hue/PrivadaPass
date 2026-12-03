---
name: architecture-sync
description: Mantiene sincronizada la arquitectura de PrivadaPass entre backend (Node.js/Express/PostgreSQL en Supabase), frontend (React/Vite/Tailwind) y la documentación técnica (DOCUMENTACION.md, AGENTS.md, REGLAS_NEGOCIO.md, SEGURIDAD_NUBE.md). Úsala al agregar endpoints, rutas, tablas, roles o pantallas nuevas.
---

# Architecture Sync — PrivadaPass

Esta skill guía cualquier cambio estructural en **PrivadaPass** para garantizar coherencia entre la API REST, la base de datos en Supabase, la SPA en React y la documentación viva del repositorio.

## Stack de Referencia
- **Backend (`/backend`)**: Node.js (ES Modules `"type": "module"`), Express `^5.3.0`, `pg` `^8.23.1` (PostgreSQL en Supabase), `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `pdfkit`, `dotenv`.
- **Frontend (`/frontend`)**: React `^19.3.1`, Vite `^8.4.0`, Tailwind CSS `^4.3.5` (`@tailwindcss/vite`), `react-router-dom` `^7.18.7`, `axios` `^1.21.1`, `qrcode.react`, `html5-qrcode`, `recharts`, `lucide-react`.

## Flujo Obligatorio al Modificar la Arquitectura

### 1. Nuevo Endpoint o Cambio de Contrato en Backend
1. **Controlador** (`backend/src/controllers/<modulo>.controller.js`):
   - Usa consultas parametrizadas con `query(sql, params)` de `../config/db.js`.
   - Si la operación escribe en múltiples tablas o requiere bloqueo de fila (`FOR UPDATE`), envuélvela en `withTransaction(async (client) => { ... })`.
   - Delega errores inesperados con `next(error)` hacia `middlewares/errorHandler.js`.
2. **Enrutador** (`backend/src/routes/<modulo>.routes.js`):
   - Aplica `verificarToken` y `permitirRoles(...)` de `../middlewares/auth.js`.
   - Monta el router en `backend/src/index.js` bajo `/api/<modulo>`.
3. **Sincronización con Frontend**:
   - Consume el endpoint desde `frontend/src/services/api.js` (instancia Axios con `VITE_API_URL` e interceptores JWT/401).
   - Si agregas una vista nueva en `frontend/src/pages/`, regístrala en `frontend/src/App.jsx` envuelta en `<RutaProtegida roles={[...]}>` y agrégala al menú correspondiente en `frontend/src/components/Layout.jsx`.

### 2. Cambio en Variables de Entorno
- Si añades una variable en `backend/src/config/index.js` o `backend/src/index.js`, actualiza:
  - `backend/.env.example`
  - `.env.example` (raíz)
  - `README.md` y `SEGURIDAD_NUBE.md` (si afecta CORS, SSL o secretos).
- Si añades una variable `VITE_*`, actualiza `frontend/.env.example` y `.env.example`.

### 3. Checklist de Sincronización Documental
Antes de dar por terminada una tarea arquitectónica, verifica y actualiza si aplica:
- [ ] `AGENTS.md`: tabla de permisos por rol, inventario de endpoints y diagrama `erDiagram`.
- [ ] `REGLAS_NEGOCIO.md`: nuevas validaciones, transiciones de `estado_pase` o reglas `RN-*`.
- [ ] `DOCUMENTACION.md`: estructura de carpetas y referencia técnica.
- [ ] `SEGURIDAD_NUBE.md`: cambios en middlewares, RBAC, CORS, Helmet o conexión SSL.
