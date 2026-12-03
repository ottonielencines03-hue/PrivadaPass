---
name: deployment-hardening
description: Guía de endurecimiento para despliegue en la nube de PrivadaPass (Backend Node.js/Express, PostgreSQL en Supabase y Frontend React/Vite). Úsala al preparar variables de entorno, SSL, CORS, Helmet y builds de producción.
---

# Deployment Hardening — PrivadaPass

Esta skill asegura que **PrivadaPass** se despliegue en la nube sin fugas de secretos, errores de CORS, fallos de TLS/SSL hacia Supabase o inconsistencias entre entornos locales y productivos.

## Checklist de Pre-Despliegue

### 1. Variables de Entorno y Secretos
- **Backend**:
  - `PORT`: puerto asignado por el proveedor cloud (fallback `3000`).
  - `DATABASE_URL`: cadena de conexión PostgreSQL de Supabase (preferentemente Connection Pooler / Transaction o Session mode según el hosting, con credenciales rotables).
  - `JWT_SECRET`: secreto criptográfico largo y aleatorio (`>= 32` bytes). **Nunca** depender del fallback `'secret'` en producción.
  - `FRONTEND_URL`: origen exacto del frontend desplegado (sin barra final `/`, p. ej. `https://privadapass.vercel.app`).
  - `NODE_ENV=production`: desactiva la exposición de `err.stack` en `backend/src/middlewares/errorHandler.js`.
- **Frontend**:
  - `VITE_API_URL`: URL pública completa de la API incluyendo `/api` (p. ej. `https://privadapass-api.onrender.com/api`). Recuerda que Vite incrusta `VITE_*` en tiempo de compilación (`npm run build`), nunca pongas secretos aquí.

### 2. Conexión Segura a Supabase (`backend/src/config/db.js`)
- `pg.Pool` activa `ssl: { rejectUnauthorized: false }` cuando `DATABASE_URL` está definida.
- Verifica que el proveedor de hosting backend permita salida TCP hacia el puerto del pooler de Supabase (5432 o 6543).
- Si se requiere validación estricta del certificado raíz de Supabase en producción, provee el certificado CA en `ssl: { rejectUnauthorized: true, ca: ... }`.

### 3. Red, Cabeceras y CORS (`backend/src/index.js`)
- `helmet()` debe ejecutarse antes que las rutas para proteger cabeceras HTTP.
- `cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true })` restringe el consumo desde orígenes no autorizados en navegador.
- Verifica que el endpoint `GET /api/health` responda `200 OK` para los health checks de la plataforma cloud.

### 4. Compilación y SPA Routing en Frontend (`frontend/`)
- Ejecuta `npm run lint` (`oxlint`) y `npm run build` (`vite build`) para generar `frontend/dist`.
- Configura el hosting estático (Vercel, Netlify, Cloudflare Pages, etc.) con fallback de rutas SPA hacia `/index.html`, de lo contrario recargar rutas como `/mis-pases`, `/escaner` o `/analitica` devolverá `404`.
- Confirma que la cámara trasera (`html5-qrcode`) en `/escaner` se sirva siempre bajo **HTTPS** en producción (los navegadores bloquean `getUserMedia` en orígenes HTTP no locales).

### 5. Higiene de Repositorio
- Verifica que `.gitignore` cubra `.env` y `.env.*` (con excepción `!.env.example`) y que ningún archivo `.env` real o credencial de Supabase esté rastreado en el control de versiones.
- En `frontend/.gitignore`, asegúrate de no subir `dist/` ni `.env` locales si se despliega desde Git.
