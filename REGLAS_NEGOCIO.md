# Reglas de Negocio — PrivadaPass

Este documento formaliza el problema operativo, los estados válidos de cada entidad y las reglas de negocio implementadas en los controladores del backend:
- [`pases.controller.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/controllers/pases.controller.js)
- [`accesos.controller.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/controllers/accesos.controller.js)
- [`viviendas.controller.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/controllers/viviendas.controller.js)
- [`usuarios.controller.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/controllers/usuarios.controller.js)
- [`alertas.controller.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/controllers/alertas.controller.js)
- Complementos en [`visitantes.controller.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/controllers/visitantes.controller.js), [`auth.controller.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/controllers/auth.controller.js) y [`analitica.controller.js`](file:///c:/Users/Ottoniel/Desktop/PrivadaPass/backend/src/controllers/analitica.controller.js).

---

## 1. Definición del Problema

En fraccionamientos y privadas residenciales, el control manual de visitas mediante bitácoras en papel o autorizaciones telefónicas presenta cuatro vulnerabilidades operativas críticas:
1. **Falta de vigencia verificable**: un invitado o proveedor puede reutilizar autorizaciones pasadas o permanecer dentro del residencial fuera del horario permitido sin generar alertas.
2. **Ausencia de trazabilidad y auditoría**: resulta difícil correlacionar quién autorizó un ingreso, qué guardia lo validó, qué placas entraron y qué intentos fueron rechazados.
3. **Descontrol ante sanciones o vetos**: si una vivienda tiene su acceso suspendido o un visitante fue vetado por incidentes previos, la caseta puede carecer de información inmediata al momento del arribo.
4. **Condiciones de carrera en caseta**: dos escaneos simultáneos sobre un mismo código QR podrían permitir doble ingreso o inconsistencias de estado si no existe bloqueo transaccional.

**PrivadaPass** resuelve este problema mediante pases QR respaldados por UUID únicos, máquina de estados con bloqueo pesimista (`FOR UPDATE`), validaciones estrictas de propiedad y vigencia, y registro inmutable en bitácora.

---

## 2. Catálogos y Estados Válidos

| Entidad / Campo | Valores Válidos | Valor Inicial | Fuente en Código |
|---|---|---|---|
| `usuarios.rol` | `ADMIN`, `RESIDENTE`, `GUARDIA` | Definido al registrar | `auth.controller.js` (`ROLES_VALIDOS`) |
| `usuarios.activo` | `true`, `false` | `true` | `auth.controller.js`, `usuarios.controller.js` |
| `viviendas.estatus_acceso` | `ACTIVO`, `SUSPENDIDO` | `ACTIVO` | `viviendas.controller.js` (`ESTATUS_VIVIENDA_VALIDOS`) |
| `visitantes.tipo_visitante` | `INVITADO`, `PAQUETERIA`, `SERVICIO_TECNICO`, `TRABAJADOR` | Obligatorio | `pases.controller.js` (`TIPOS_VISITANTE_VALIDOS`) |
| `visitantes.estatus_veto` | `true`, `false` | `false` | `pases.controller.js`, `visitantes.controller.js` |
| `pases_qr.tipo_pase` | `UNICO`, `RECURRENTE` | Obligatorio | `pases.controller.js` (`TIPOS_PASE_VALIDOS`) |
| `pases_qr.estado_pase` | `PENDIENTE`, `EN_PRIVADA`, `FINALIZADO`, `EXPIRADO`, `CANCELADO` | `PENDIENTE` | `pases.controller.js`, `accesos.controller.js` |
| `bitacora_accesos.tipo_movimiento` | `ENTRADA`, `SALIDA`, `DENEGADO` | Según escaneo | `accesos.controller.js` |

### Diagrama de Transiciones de `pases_qr.estado_pase`

```mermaid
stateDiagram-v2
    [*] --> PENDIENTE: POST /api/pases (RESIDENTE)
    PENDIENTE --> CANCELADO: PATCH /api/pases/:id/cancelar (Dueño o ADMIN)
    PENDIENTE --> EXPIRADO: Escaneo con NOW() > fecha_expiracion
    PENDIENTE --> EN_PRIVADA: Escaneo válido (ENTRADA)
    EN_PRIVADA --> FINALIZADO: Escaneo SALIDA si tipo_pase = UNICO
    EN_PRIVADA --> PENDIENTE: Escaneo SALIDA si tipo_pase = RECURRENTE
    FINALIZADO --> [*]
    EXPIRADO --> [*]
    CANCELADO --> [*]
```

---

## 3. Reglas de Negocio Numeradas

### A. Control de Propiedad y Viviendas

- **RN-01 — Titularidad obligatoria al crear o editar viviendas** (`viviendas.controller.js`):
  Toda vivienda requiere un `id_residente_titular` existente en `usuarios`, `calle` y `numero_exterior`. Si alguno falta retorna `400`; si el usuario no existe retorna `404`.
  > *Nota de implementación*: `createVivienda` consulta `id_usuario, rol, activo` pero no rechaza en backend si el usuario no tiene rol `RESIDENTE`; esa filtración de selección se realiza en la interfaz (`Viviendas.jsx`).
- **RN-02 — Visibilidad segmentada de viviendas** (`viviendas.controller.js`):
  Al listar viviendas (`GET /api/viviendas`), los roles `ADMIN` y `GUARDIA` ven todas las viviendas del residencial, mientras que `RESIDENTE` únicamente recibe las viviendas donde `id_residente_titular` coincide con su `req.user.id`.
- **RN-03 — Propiedad estricta para emitir pases QR** (`pases.controller.js`):
  Solo un usuario con rol `RESIDENTE` puede crear pases (`POST /api/pases`) y únicamente para una vivienda donde `vivienda.id_residente_titular === req.user.id`. Si intenta emitir un pase para otra vivienda, la operación se aborta con `403`.
- **RN-04 — Consulta aislada de pases propios** (`pases.controller.js`):
  `GET /api/pases/mis-pases` filtra por `viv.id_residente_titular = req.user.id`, impidiendo que un residente consulte pases ajenos incluso si conoce su identificador.
- **RN-05 — Control de propiedad en cancelación de pases** (`pases.controller.js`):
  Un pase solo puede ser cancelado (`PATCH /api/pases/:id/cancelar`) por un `ADMIN` o por el `RESIDENTE` titular de la vivienda asociada (`pase.id_residente_titular === req.user.id`). Cualquier otro residente recibe `403`.

### B. Viviendas Suspendidas y Usuarios Inactivos

- **RN-06 — Bloqueo de emisión de pases en viviendas suspendidas** (`pases.controller.js`):
  Si `viviendas.estatus_acceso !== 'ACTIVO'` (es decir, `'SUSPENDIDO'`), el residente titular no puede generar nuevos pases QR para ese domicilio; el backend rechaza la solicitud con `403` antes de crear al visitante o el pase.
- **RN-07 — Denegación automática en caseta para viviendas suspendidas** (`accesos.controller.js`):
  Si una vivienda pasa a estatus `'SUSPENDIDO'` después de haber emitido pases, cualquier escaneo de dichos pases en caseta es rechazado con motivo `'Vivienda con estatus SUSPENDIDO'` y genera un registro `DENEGADO` en `bitacora_accesos`.
- **RN-08 — Bloqueo de inicio de sesión para cuentas inactivas** (`auth.controller.js`, `usuarios.controller.js`):
  Únicamente los usuarios con `activo = true` pueden autenticarse (`POST /api/auth/login`); si `activo = false`, el sistema responde `403`.
- **RN-09 — Protección contra auto-desactivación de administrador** (`usuarios.controller.js`):
  En `PATCH /api/usuarios/:id/activo`, el campo `activo` debe ser booleano estricto (`400` en caso contrario) y un `ADMIN` tiene prohibido desactivar su propia cuenta (`Number(id) === Number(req.user.id) && activo === false` $\rightarrow$ `400`).

### C. Veto de Visitantes

- **RN-10 — Precedencia del veto en caseta** (`accesos.controller.js`):
  Al escanear un código QR, si el visitante asociado tiene `visitantes.estatus_veto === true`, el acceso se deniega de inmediato (antes de evaluar el estado o la vigencia del pase) con el motivo `'Visitante con estatus VETADO'` y se registra `DENEGADO` en la bitácora.
- **RN-11 — Gestión exclusiva del veto por administración** (`visitantes.controller.js`):
  Solo el rol `ADMIN` puede modificar `estatus_veto` mediante `PATCH /api/visitantes/:id/veto` enviando un booleano explícito. Cada creación de pase (`POST /api/pases`) inserta una nueva fila en `visitantes` con `estatus_veto = false`, por lo que el veto aplica sobre el registro `id_visitante` específico vinculado al pase.

### D. Vigencia del Código QR y Horarios

- **RN-12 — Coherencia del rango de vigencia al crear el pase** (`pases.controller.js`):
  Tanto `fecha_inicio_valida` como `fecha_expiracion` deben ser fechas válidas y `fecha_expiracion` debe ser estrictamente posterior a `fecha_inicio_valida` (`fechaFin <= fechaInicio` $\rightarrow$ `400`).
- **RN-13 — Generación de token y atomicidad de creación** (`pases.controller.js`):
  Todo pase se crea dentro de `withTransaction()` con `codigo_token = crypto.randomUUID()`, `estado_pase = 'PENDIENTE'` y fechas normalizadas a ISO UTC (`timestamptz`). Si falla cualquier paso, se ejecuta `ROLLBACK` evitando visitantes huérfanos.
- **RN-14 — Normalización de token y bloqueo pesimista al escanear** (`accesos.controller.js`):
  En `POST /api/accesos/escanear`, `codigo_token` se normaliza con `trim().toLowerCase()` y se consulta dentro de `withTransaction()` usando `WHERE p.codigo_token::text = $1 FOR UPDATE OF p` para serializar escaneos concurrentes sobre el mismo pase.
- **RN-15 — Validación de ventana temporal para entradas (`PENDIENTE`)** (`accesos.controller.js`):
  Cuando un pase en estado `PENDIENTE` es escaneado (superando veto y estatus de vivienda):
  1. Si `now > fecha_expiracion`: el estado del pase se actualiza permanentemente a `'EXPIRADO'` y se registra `DENEGADO` (`'El pase ha expirado'`).
  2. Si `now < fecha_inicio_valida`: el pase conserva el estado `'PENDIENTE'` y se registra `DENEGADO` (`'El pase aún no alcanza su fecha de inicio válida'`).
  3. Si `fecha_inicio_valida <= now <= fecha_expiracion`: el pase transiciona a `'EN_PRIVADA'` y se registra `ENTRADA` en `bitacora_accesos`.
- **RN-16 — Zona horaria operativa en analítica y reportes** (`analitica.controller.js`):
  Las agrupaciones por hora (`0–23`), por día de la semana (`0–6`) y los sellos de fecha del reporte PDF se calculan convirtiendo `fecha_hora_escaneo` a `America/Mazatlan`.

### E. Pases `UNICO` vs `RECURRENTE`, Cancelación y Estados Terminales

- **RN-17 — Bifurcación al registrar salida (`EN_PRIVADA`)** (`accesos.controller.js`):
  Al escanear un pase que se encuentra en estado `'EN_PRIVADA'`, el sistema registra una `'SALIDA'` en bitácora y define el siguiente estado según `tipo_pase`:
  - **`UNICO`**: transiciona a `'FINALIZADO'`, impidiendo futuros reingresos.
  - **`RECURRENTE`**: regresa a `'PENDIENTE'`, permitiendo múltiples ciclos de entrada y salida mientras no sea cancelado ni supere `fecha_expiracion`.
- **RN-18 — Rechazo de estados terminales** (`accesos.controller.js`):
  Todo escaneo sobre un pase en estado `'CANCELADO'`, `'EXPIRADO'` o `'FINALIZADO'` es rechazado automáticamente y registrado como `'DENEGADO'` en `bitacora_accesos`.
- **RN-19 — Restricción de cancelación a estado `PENDIENTE`** (`pases.controller.js`):
  Un pase únicamente puede cancelarse (`estado_pase = 'CANCELADO'`) cuando su estado actual es `'PENDIENTE'`. Si el visitante ya ingresó (`EN_PRIVADA`) o el pase concluyó/expiró, retorna `400`.

### F. Auditoría, Presencia y Alertas

- **RN-20 — Registro inmutable de intentos denegados** (`accesos.controller.js`):
  Todo rechazo en caseta —incluyendo tokens inexistentes (`id_pase = NULL`)— se inserta en `bitacora_accesos` con `tipo_movimiento = 'DENEGADO'`, `id_guardia`, `placas_verificadas` opcionales y `observaciones` con el formato `Token: <codigo_token> | Motivo: <motivo>` (más `| Obs: <observaciones>` si existen).
- **RN-21 — Detección de exceso de permanencia** (`alertas.controller.js`):
  Se considera en **exceso de permanencia** todo pase con `estado_pase = 'EN_PRIVADA'` cuya `fecha_expiracion < NOW()`. El sistema calcula `minutos_exceso = ROUND(EXTRACT(EPOCH FROM (NOW() - p.fecha_expiracion)) / 60)::INTEGER` y ordena por los vencimientos más antiguos primero.
- **RN-22 — Ventana de alertas por intentos denegados** (`alertas.controller.js`):
  El panel de alertas (`GET /api/alertas`) agrupa exclusivamente los registros `DENEGADO` ocurridos dentro de las últimas 24 horas (`fecha_hora_escaneo >= NOW() - INTERVAL '24 hours'`), mientras que `GET /api/accesos/bitacora` conserva el historial completo auditable.
