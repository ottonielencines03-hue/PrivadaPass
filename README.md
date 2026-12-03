# PrivadaPass

Plataforma web de control de accesos y seguridad residencial mediante códigos QR con vigencia temporal, bitácora auditable, monitoreo de presencia en tiempo real, alertas de permanencia y analítica operativa con exportación a PDF.

---

## Datos del Proyecto Académico

- **Carrera**: `Ingeniería en Tecnologías de la Información e Innovación Digital`
- **Integrantes**:
  - `Alvaro Eleazar Montoya Gerardo `
  - `Ottoniel Encines Félix`
  - `Glenn Aldair Gonzales Bojorquez`
  - `Cristhian Durán Villarreal`
  - `Martín Emmanuel Camacho Morales `

---

## Despliegue en la Nube

- **Frontend (Web App)**: https://privada-pass.vercel.app
- **Backend (API REST)**: https://privadapass.onrender.com
- **Health Check API**: https://privadapass.onrender.com/api/health
- **Base de Datos**: PostgreSQL administrado en Supabase (Session Pooler con principio de menor privilegio)

### Credenciales de Prueba

| Rol | Correo | Contraseña |
| :--- | :--- | :--- |
| **Administrador** | `admin@privadapass.com` | `Admin123!` |
| **Guardia** | `guardia@privadapass.com` | `Guardia123!` |
| **Residente** | `residente1@privadapass.com` | `Residente123!` |

## Stack Tecnológico

- **Backend (`/backend`)**: Node.js (ES Modules), Express 5 (`^5.3.0`), PostgreSQL en Supabase (`pg ^8.23.1`), `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `pdfkit`, `dotenv`.
- **Frontend (`/frontend`)**: React 19 (`^19.3.1`), Vite 8 (`^8.4.0`), Tailwind CSS 4 (`^4.3.5`), React Router 7, Axios, `qrcode.react`, `html5-qrcode`, Recharts, Lucide React, `oxlint`.

---

## Estructura del Repositorio

```text
PrivadaPass/
├── .env.example                 # Plantilla unificada de variables de entorno
├── .gitignore                   # Exclusión de .env, node_modules, dist y logs
├── .agent/skills/               # 6 skills técnicas adaptadas al stack del proyecto
├── AGENTS.md                    # Arquitectura, permisos RBAC, diagrama ER y endpoints
├── DOCUMENTACION.md             # Documentación técnica y funcional completa
├── REGLAS_NEGOCIO.md            # Reglas de negocio (RN-01 a RN-22) auditadas en código
├── SEGURIDAD_NUBE.md            # Auditoría SSL Supabase, CORS, Helmet, JWT y RBAC
├── backend/                     # API REST Node.js + Express + Supabase
└── frontend/                    # SPA React + Vite + Tailwind CSS
```

---

## Credenciales de Prueba (`backend/scripts/seed.js`)

Al ejecutar el script semilla sobre una base de datos vacía, se crean tres cuentas iniciales (una por cada rol del sistema):

| Rol | Correo | Contraseña | Vista Inicial |
|---|---|---|---|
| `ADMIN` | `admin@privadapass.com` | `Admin123!` | `/presencia` |
| `GUARDIA` | `guardia@privadapass.com` | `Guardia123!` | `/escaner` |
| `RESIDENTE` | `residente@privadapass.com` | `Residente123!` | `/mis-pases` |

> Además, `seed.js` carga 2 viviendas activas para el residente de prueba, 4 visitantes, 4 pases en distintos estados (`PENDIENTE`, `EN_PRIVADA`, `FINALIZADO`) y 5 movimientos iniciales en `bitacora_accesos`.

---

## Instrucciones de Ejecución Local

### 1. Requisitos Previos
- **Node.js** (v18+ o v20+ recomendado) y **npm**.
- Instancia de **PostgreSQL** (proyecto en **Supabase**) con las 5 tablas creadas (`usuarios`, `viviendas`, `visitantes`, `pases_qr`, `bitacora_accesos`).

### 2. Configurar Variables de Entorno
Consulta [`.env.example`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/.env.example) como referencia unificada y crea los archivos locales en cada carpeta:

- En `backend/.env`:
  ```env
  PORT=3000
  NODE_ENV=development
  DATABASE_URL=postgresql://usuario:password@host:5432/postgres
  JWT_SECRET=tu_secreto_jwt_seguro
  FRONTEND_URL=http://localhost:5173
  ```
- En `frontend/.env`:
  ```env
  VITE_API_URL=http://localhost:3000/api
  ```

### 3. Levantar el Backend (`/backend`)

```bash
cd backend
npm install

# (Opcional, primera ejecución con tabla usuarios vacía)
# Ajusta constraints/timestamptz y carga datos de prueba:
node scripts/seed.js

# Iniciar en modo desarrollo con recarga automática (http://localhost:3000)
npm run dev
```

Comprobación rápida del servidor:
- `GET http://localhost:3000/api/health` $\rightarrow$ `{ "status": "ok", "message": "PrivadaPass API is running", ... }`
- Utilidad para generar hashes bcrypt desde CLI: `node scripts/hash.js <contraseña>`

### 4. Levantar el Frontend (`/frontend`)

En otra terminal:

```bash
cd frontend
npm install
npm run dev            # http://localhost:5173
```

Otros comandos útiles en `/frontend`:
```bash
npm run lint           # Análisis estático con oxlint
npm run build          # Genera el bundle de producción en frontend/dist
```

---

## Documentación Adicional

- [DOCUMENTACION.md](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/DOCUMENTACION.md) — Referencia técnica general del sistema.
- [AGENTS.md](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/AGENTS.md) — Stack, matriz de permisos, diagrama ER en Mermaid, inventario de endpoints y skills activas.
- [REGLAS_NEGOCIO.md](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/REGLAS_NEGOCIO.md) — Reglas de negocio numeradas extraídas de los controladores.
- [SEGURIDAD_NUBE.md](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/SEGURIDAD_NUBE.md) — Auditoría de seguridad SSL en Supabase, variables de entorno, CORS, Helmet, RBAC y manejo de errores.
