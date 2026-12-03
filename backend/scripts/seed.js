import bcrypt from 'bcryptjs';
import db from '../src/config/db.js';

const { withTransaction, pool } = db;

async function seed() {
  await withTransaction(async (client) => {
    // 1. Asegurar que bitacora_accesos permita tipo_movimiento = 'DENEGADO' y id_pase NULL
    await client.query(`
      ALTER TABLE bitacora_accesos
      DROP CONSTRAINT IF EXISTS bitacora_accesos_tipo_movimiento_check;
    `);
    await client.query(`
      ALTER TABLE bitacora_accesos
      ADD CONSTRAINT bitacora_accesos_tipo_movimiento_check
      CHECK (tipo_movimiento IN ('ENTRADA', 'SALIDA', 'DENEGADO'));
    `);
    await client.query(`
      ALTER TABLE bitacora_accesos
      ALTER COLUMN id_pase DROP NOT NULL;
    `);

    // Asegurar columnas timestamptz para evitar desfases de zona horaria
    await client.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'pases_qr' AND column_name = 'fecha_inicio_valida' AND data_type = 'timestamp without time zone'
        ) THEN
          ALTER TABLE pases_qr
            ALTER COLUMN fecha_inicio_valida TYPE timestamptz USING fecha_inicio_valida AT TIME ZONE 'UTC',
            ALTER COLUMN fecha_expiracion TYPE timestamptz USING fecha_expiracion AT TIME ZONE 'UTC';
        END IF;
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'bitacora_accesos' AND column_name = 'fecha_hora_escaneo' AND data_type = 'timestamp without time zone'
        ) THEN
          ALTER TABLE bitacora_accesos
            ALTER COLUMN fecha_hora_escaneo TYPE timestamptz USING fecha_hora_escaneo AT TIME ZONE 'UTC';
        END IF;
      END $$;
    `);

    // 2. Evitar duplicar datos si ya existen usuarios
    const existing = await client.query('SELECT COUNT(*)::int AS total FROM usuarios');
    if (existing.rows[0].total > 0) {
      console.log('La tabla usuarios ya contiene registros. Omitiendo inserción semilla.');
      return;
    }

    // 3. Insertar usuarios iniciales (ADMIN, GUARDIA, RESIDENTE)
    const [adminHash, guardiaHash, residenteHash] = await Promise.all([
      bcrypt.hash('Admin123!', 10),
      bcrypt.hash('Guardia123!', 10),
      bcrypt.hash('Residente123!', 10),
    ]);

    const adminRes = await client.query(
      `INSERT INTO usuarios (nombre_completo, correo, password, telefono, rol, activo)
       VALUES ($1, $2, $3, $4, 'ADMIN', true)
       RETURNING id_usuario`,
      ['Carlos Administrador', 'admin@privadapass.com', adminHash, '6691000001']
    );
    const guardiaRes = await client.query(
      `INSERT INTO usuarios (nombre_completo, correo, password, telefono, rol, activo)
       VALUES ($1, $2, $3, $4, 'GUARDIA', true)
       RETURNING id_usuario`,
      ['Roberto Guardia', 'guardia@privadapass.com', guardiaHash, '6691000002']
    );
    const residenteRes = await client.query(
      `INSERT INTO usuarios (nombre_completo, correo, password, telefono, rol, activo)
       VALUES ($1, $2, $3, $4, 'RESIDENTE', true)
       RETURNING id_usuario`,
      ['María Residente', 'residente@privadapass.com', residenteHash, '6691000003']
    );

    const idGuardia = guardiaRes.rows[0].id_usuario;
    const idResidente = residenteRes.rows[0].id_usuario;

    // 4. Insertar viviendas para el residente
    const viv1Res = await client.query(
      `INSERT INTO viviendas (id_residente_titular, calle, numero_exterior, estatus_acceso)
       VALUES ($1, 'Av. Los Pinos', '104', 'ACTIVO')
       RETURNING id_vivienda`,
      [idResidente]
    );
    const viv2Res = await client.query(
      `INSERT INTO viviendas (id_residente_titular, calle, numero_exterior, estatus_acceso)
       VALUES ($1, 'Calle Roble', '22', 'ACTIVO')
       RETURNING id_vivienda`,
      [idResidente]
    );

    const idViv1 = viv1Res.rows[0].id_vivienda;
    const idViv2 = viv2Res.rows[0].id_vivienda;

    // 5. Insertar visitantes
    const vis1 = await client.query(
      `INSERT INTO visitantes (nombre_completo, tipo_visitante, identificacion_oficial, placas_vehiculo, estatus_veto)
       VALUES ('Ana Sofía Pérez', 'INVITADO', 'INE', 'VSL-824-A', false)
       RETURNING id_visitante`
    );
    const vis2 = await client.query(
      `INSERT INTO visitantes (nombre_completo, tipo_visitante, identificacion_oficial, placas_vehiculo, estatus_veto)
       VALUES ('Paquetería Express MX', 'PAQUETERIA', 'Gafete', 'PQT-109-B', false)
       RETURNING id_visitante`
    );
    const vis3 = await client.query(
      `INSERT INTO visitantes (nombre_completo, tipo_visitante, identificacion_oficial, placas_vehiculo, estatus_veto)
       VALUES ('Jorge Técnico Climas', 'SERVICIO_TECNICO', 'Licencia', 'TEC-551-C', false)
       RETURNING id_visitante`
    );
    const vis4 = await client.query(
      `INSERT INTO visitantes (nombre_completo, tipo_visitante, identificacion_oficial, placas_vehiculo, estatus_veto)
       VALUES ('Pedro Jardinería', 'TRABAJADOR', 'INE', 'JRD-309-A', false)
       RETURNING id_visitante`
    );

    // 6. Insertar pases_qr
    const pasePendiente = await client.query(
      `INSERT INTO pases_qr (id_residente, id_vivienda, id_visitante, fecha_inicio_valida, fecha_expiracion, tipo_pase, estado_pase)
       VALUES ($1, $2, $3, NOW() - INTERVAL '1 hour', NOW() + INTERVAL '6 hours', 'UNICO', 'PENDIENTE')
       RETURNING id_pase, codigo_token`,
      [idResidente, idViv1, vis1.rows[0].id_visitante]
    );
    const paseEnPrivada = await client.query(
      `INSERT INTO pases_qr (id_residente, id_vivienda, id_visitante, fecha_inicio_valida, fecha_expiracion, tipo_pase, estado_pase)
       VALUES ($1, $2, $3, NOW() - INTERVAL '2 hours', NOW() + INTERVAL '3 hours', 'UNICO', 'EN_PRIVADA')
       RETURNING id_pase, codigo_token`,
      [idResidente, idViv1, vis2.rows[0].id_visitante]
    );
    const paseExceso = await client.query(
      `INSERT INTO pases_qr (id_residente, id_vivienda, id_visitante, fecha_inicio_valida, fecha_expiracion, tipo_pase, estado_pase)
       VALUES ($1, $2, $3, NOW() - INTERVAL '5 hours', NOW() - INTERVAL '45 minutes', 'UNICO', 'EN_PRIVADA')
       RETURNING id_pase, codigo_token`,
      [idResidente, idViv2, vis3.rows[0].id_visitante]
    );
    const paseFinalizado = await client.query(
      `INSERT INTO pases_qr (id_residente, id_vivienda, id_visitante, fecha_inicio_valida, fecha_expiracion, tipo_pase, estado_pase)
       VALUES ($1, $2, $3, NOW() - INTERVAL '1 day', NOW() + INTERVAL '5 days', 'RECURRENTE', 'FINALIZADO')
       RETURNING id_pase, codigo_token`,
      [idResidente, idViv1, vis4.rows[0].id_visitante]
    );

    // 7. Insertar registros iniciales en bitacora_accesos
    await client.query(
      `INSERT INTO bitacora_accesos (id_pase, id_guardia, tipo_movimiento, placas_verificadas, fecha_hora_escaneo, observaciones)
       VALUES
       ($1, $4, 'ENTRADA', 'PQT-109-B', NOW() - INTERVAL '45 minutes', 'Entrega en domicilio'),
       ($2, $4, 'ENTRADA', 'TEC-551-C', NOW() - INTERVAL '4 hours', 'Mantenimiento de clima'),
       ($3, $4, 'ENTRADA', 'JRD-309-A', NOW() - INTERVAL '20 hours', NULL),
       ($3, $4, 'SALIDA',  'JRD-309-A', NOW() - INTERVAL '16 hours', NULL),
       (NULL, $4, 'DENEGADO', 'XYZ-999-Z', NOW() - INTERVAL '2 hours', 'Token: prueba-invalida | Motivo: Token inexistente o inválido')`,
      [
        paseEnPrivada.rows[0].id_pase,
        paseExceso.rows[0].id_pase,
        paseFinalizado.rows[0].id_pase,
        idGuardia,
      ]
    );

    console.log('Seed completado exitosamente.');
    console.log('Token PENDIENTE de ejemplo:', pasePendiente.rows[0].codigo_token);
  });
}

seed()
  .catch((err) => {
    console.error('Error ejecutando seed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
