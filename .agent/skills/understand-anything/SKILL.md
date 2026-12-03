---
name: understand-anything
description: Guía de exploración rápida y comprensión integral de PrivadaPass para agentes nuevos en el repositorio. Mapea dónde vive cada flujo (Backend Express/Supabase y Frontend React/Vite) antes de editar código.
---

# Understand Anything — PrivadaPass

Usa esta skill para orientarte en segundos dentro de **PrivadaPass** y localizar exactamente los archivos involucrados antes de proponer o implementar cambios.

## Mapa Mental del Sistema

### ¿Qué hace PrivadaPass?
Plataforma de control de accesos y seguridad residencial basada en **pases QR con vigencia temporal**, con 3 roles diferenciados:
1. **`RESIDENTE`**: Crea y cancela pases QR (`UNICO` o `RECURRENTE`) para sus viviendas activas (`/mis-pases`, `/nuevo-pase`).
2. **`GUARDIA`**: Escanea códigos QR con cámara o token manual en caseta (`/escaner`), consulta quién está dentro (`/presencia`) y revisa alertas (`/alertas`).
3. **`ADMIN`**: Supervisa presencia, alertas, bitácora auditable (`/bitacora`), analítica con exportación PDF (`/analitica`), usuarios (`/usuarios`) y viviendas (`/viviendas`).

### ¿Dónde está cada pieza?
- **Entrada del servidor y middlewares globales**: `backend/src/index.js` (`helmet`, `cors`, montaje de `/api/*`, 404 y `errorHandler`).
- **Conexión y transacciones PostgreSQL (Supabase)**: `backend/src/config/db.js` (`Pool`, `query`, `withTransaction`).
- **Seguridad JWT y RBAC**: `backend/src/middlewares/auth.js` (`verificarToken`, `permitirRoles`).
- **Lógica de negocio y validaciones**: `backend/src/controllers/*.controller.js`:
  - `auth.controller.js` -> login (`8h`), `me`, registro (`ADMIN`).
  - `pases.controller.js` -> creación atómica de visitante + pase UUID, consulta y cancelación.
  - `accesos.controller.js` -> máquina de estados QR con `FOR UPDATE`, presencia y bitácora.
  - `alertas.controller.js` -> excesos de permanencia y denegados últimas 24 h.
  - `analitica.controller.js` -> métricas en zona `America/Mazatlan` y PDF con `pdfkit`.
  - `viviendas.controller.js`, `usuarios.controller.js`, `visitantes.controller.js` -> catálogos y estatus.
- **Seed inicial**: `backend/scripts/seed.js` (constraints, `timestamptz` y cuentas de prueba).
- **Frontend SPA**:
  - Sesión y JWT: `frontend/src/context/AuthContext.jsx` y `frontend/src/services/api.js`.
  - Enrutamiento y guardas: `frontend/src/App.jsx` y `frontend/src/components/RutaProtegida.jsx`.
  - Shell visual (sidebar navy + barra móvil + polling de alertas): `frontend/src/components/Layout.jsx` y `frontend/src/components/UI.jsx`.

## Orden Recomendado de Lectura ante una Tarea
1. Consulta `AGENTS.md` (mapa de roles, ER y endpoints) y `REGLAS_NEGOCIO.md` (reglas `RN-*`).
2. Lee la ruta en `backend/src/routes/` y el controlador en `backend/src/controllers/`.
3. Si toca interfaz, lee la página correspondiente en `frontend/src/pages/` y verifica `App.jsx` / `Layout.jsx`.
4. Si toca seguridad o despliegue, revisa `SEGURIDAD_NUBE.md`.
