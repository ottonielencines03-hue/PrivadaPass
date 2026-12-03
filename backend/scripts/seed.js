import bcrypt from 'bcryptjs';
import db from '../src/config/db.js';

const { withTransaction, pool } = db;

async function ensureSchemaBestEffort() {
  // DDL opcional: si se ejecuta con rol operativo DML (privadapass_rw), omite cambios de esquema sin abortar la transacción.
  try {
    await pool.query(`
      ALTER TABLE bitacora_accesos
      DROP CONSTRAINT IF EXISTS bitacora_accesos_tipo_movimiento_check;
    `);
    await pool.query(`
      ALTER TABLE bitacora_accesos
      ADD CONSTRAINT bitacora_accesos_tipo_movimiento_check
      CHECK (tipo_movimiento IN ('ENTRADA', 'SALIDA', 'DENEGADO'));
    `);
    await pool.query(`
      ALTER TABLE bitacora_accesos
      ALTER COLUMN id_pase DROP NOT NULL;
    `);
    await pool.query(`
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
  } catch (err) {
    console.log(
      `[seed] Omitiendo DDL opcional (rol sin privilegios de esquema): ${err.message}`
    );
  }
}

async function seed() {
  await ensureSchemaBestEffort();

  await withTransaction(async (client) => {
    // 1. Limpiar las 5 tablas (TRUNCATE si tiene permiso; fallback a DELETE para roles DML como privadapass_rw)
    await client.query('SAVEPOINT sp_truncate');
    try {
      await client.query(`
        TRUNCATE TABLE bitacora_accesos, pases_qr, visitantes, viviendas, usuarios
        RESTART IDENTITY CASCADE
      `);
      await client.query('RELEASE SAVEPOINT sp_truncate');
    } catch (err) {
      await client.query('ROLLBACK TO SAVEPOINT sp_truncate');
      console.log(
        `[seed] TRUNCATE sin privilegio (${err.message}); limpiando con DELETE en orden referencial.`
      );
      await client.query('DELETE FROM bitacora_accesos');
      await client.query('DELETE FROM pases_qr');
      await client.query('DELETE FROM visitantes');
      await client.query('DELETE FROM viviendas');
      await client.query('DELETE FROM usuarios');
    }

    // 2. Insertar usuarios iniciales (1 ADMIN, 2 GUARDIA, 3 RESIDENTE)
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

    const guardia1Res = await client.query(
      `INSERT INTO usuarios (nombre_completo, correo, password, telefono, rol, activo)
       VALUES ($1, $2, $3, $4, 'GUARDIA', true)
       RETURNING id_usuario`,
      ['Roberto Guardia', 'guardia@privadapass.com', guardiaHash, '6691000002']
    );

    const guardia2Res = await client.query(
      `INSERT INTO usuarios (nombre_completo, correo, password, telefono, rol, activo)
       VALUES ($1, $2, $3, $4, 'GUARDIA', true)
       RETURNING id_usuario`,
      ['Luis Turno Noche', 'guardia.noche@privadapass.com', guardiaHash, '6691000003']
    );

    const residente1Res = await client.query(
      `INSERT INTO usuarios (nombre_completo, correo, password, telefono, rol, activo)
       VALUES ($1, $2, $3, $4, 'RESIDENTE', true)
       RETURNING id_usuario`,
      ['María López', 'residente1@privadapass.com', residenteHash, '6691000004']
    );

    const residente2Res = await client.query(
      `INSERT INTO usuarios (nombre_completo, correo, password, telefono, rol, activo)
       VALUES ($1, $2, $3, $4, 'RESIDENTE', true)
       RETURNING id_usuario`,
      ['Alejandro Méndez', 'residente2@privadapass.com', residenteHash, '6691000005']
    );

    const residente3Res = await client.query(
      `INSERT INTO usuarios (nombre_completo, correo, password, telefono, rol, activo)
       VALUES ($1, $2, $3, $4, 'RESIDENTE', true)
       RETURNING id_usuario`,
      ['Sofía Navarro', 'residente3@privadapass.com', residenteHash, '6691000006']
    );

    const idAdmin = adminRes.rows[0].id_usuario;
    const idGuardia1 = guardia1Res.rows[0].id_usuario;
    const idGuardia2 = guardia2Res.rows[0].id_usuario;
    const idResidente1 = residente1Res.rows[0].id_usuario;
    const idResidente2 = residente2Res.rows[0].id_usuario;
    const idResidente3 = residente3Res.rows[0].id_usuario;

    // 3. Insertar viviendas (3 ACTIVAS para los 3 residentes + 1 SUSPENDIDO)
    const viv1Res = await client.query(
      `INSERT INTO viviendas (id_residente_titular, calle, numero_exterior, estatus_acceso)
       VALUES ($1, 'Av. Los Pinos', '104', 'ACTIVO')
       RETURNING id_vivienda`,
      [idResidente1]
    );
    const viv2Res = await client.query(
      `INSERT INTO viviendas (id_residente_titular, calle, numero_exterior, estatus_acceso)
       VALUES ($1, 'Calle Roble', '22', 'ACTIVO')
       RETURNING id_vivienda`,
      [idResidente2]
    );
    const viv3Res = await client.query(
      `INSERT INTO viviendas (id_residente_titular, calle, numero_exterior, estatus_acceso)
       VALUES ($1, 'Privada Cedro', '15', 'ACTIVO')
       RETURNING id_vivienda`,
      [idResidente3]
    );
    const viv4Res = await client.query(
      `INSERT INTO viviendas (id_residente_titular, calle, numero_exterior, estatus_acceso)
       VALUES ($1, 'Privada Cedro', '18', 'SUSPENDIDO')
       RETURNING id_vivienda`,
      [idResidente3]
    );

    const idViv1 = viv1Res.rows[0].id_vivienda;
    const idViv2 = viv2Res.rows[0].id_vivienda;
    const idViv3 = viv3Res.rows[0].id_vivienda;
    const idViv4Suspendida = viv4Res.rows[0].id_vivienda;

    // 4. Insertar visitantes de las 4 categorías (incluyendo 1 con estatus_veto = true)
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
    const vis5Vetado = await client.query(
      `INSERT INTO visitantes (nombre_completo, tipo_visitante, identificacion_oficial, placas_vehiculo, estatus_veto)
       VALUES ('Marcos Vega (Vetado)', 'INVITADO', 'INE', 'VET-666-X', true)
       RETURNING id_visitante`
    );
    const vis6 = await client.query(
      `INSERT INTO visitantes (nombre_completo, tipo_visitante, identificacion_oficial, placas_vehiculo, estatus_veto)
       VALUES ('Laura Electricista', 'SERVICIO_TECNICO', 'Licencia', 'ELC-412-D', false)
       RETURNING id_visitante`
    );

    // 5. Insertar pases_qr (UNICO y RECURRENTE en estados PENDIENTE, EN_PRIVADA y FINALIZADO)
    const pasePendienteUnico = await client.query(
      `INSERT INTO pases_qr (id_residente, id_vivienda, id_visitante, fecha_inicio_valida, fecha_expiracion, tipo_pase, estado_pase)
       VALUES ($1, $2, $3, NOW() - INTERVAL '1 hour', NOW() + INTERVAL '6 hours', 'UNICO', 'PENDIENTE')
       RETURNING id_pase, codigo_token`,
      [idResidente1, idViv1, vis1.rows[0].id_visitante]
    );

    const pasePendienteRecurrente = await client.query(
      `INSERT INTO pases_qr (id_residente, id_vivienda, id_visitante, fecha_inicio_valida, fecha_expiracion, tipo_pase, estado_pase)
       VALUES ($1, $2, $3, NOW() - INTERVAL '2 hours', NOW() + INTERVAL '7 days', 'RECURRENTE', 'PENDIENTE')
       RETURNING id_pase, codigo_token`,
      [idResidente2, idViv2, vis4.rows[0].id_visitante]
    );

    const paseEnPrivadaVigente = await client.query(
      `INSERT INTO pases_qr (id_residente, id_vivienda, id_visitante, fecha_inicio_valida, fecha_expiracion, tipo_pase, estado_pase)
       VALUES ($1, $2, $3, NOW() - INTERVAL '1 hour', NOW() + INTERVAL '4 hours', 'UNICO', 'EN_PRIVADA')
       RETURNING id_pase, codigo_token`,
      [idResidente1, idViv1, vis2.rows[0].id_visitante]
    );

    const paseEnPrivadaExceso = await client.query(
      `INSERT INTO pases_qr (id_residente, id_vivienda, id_visitante, fecha_inicio_valida, fecha_expiracion, tipo_pase, estado_pase)
       VALUES ($1, $2, $3, NOW() - INTERVAL '5 hours', NOW() - INTERVAL '45 minutes', 'UNICO', 'EN_PRIVADA')
       RETURNING id_pase, codigo_token`,
      [idResidente2, idViv2, vis3.rows[0].id_visitante]
    );

    const paseFinalizado = await client.query(
      `INSERT INTO pases_qr (id_residente, id_vivienda, id_visitante, fecha_inicio_valida, fecha_expiracion, tipo_pase, estado_pase)
       VALUES ($1, $2, $3, NOW() - INTERVAL '2 days', NOW() - INTERVAL '1 day', 'UNICO', 'FINALIZADO')
       RETURNING id_pase, codigo_token`,
      [idResidente3, idViv3, vis6.rows[0].id_visitante]
    );

    const paseVetado = await client.query(
      `INSERT INTO pases_qr (id_residente, id_vivienda, id_visitante, fecha_inicio_valida, fecha_expiracion, tipo_pase, estado_pase)
       VALUES ($1, $2, $3, NOW() - INTERVAL '1 hour', NOW() + INTERVAL '5 hours', 'UNICO', 'PENDIENTE')
       RETURNING id_pase, codigo_token`,
      [idResidente1, idViv1, vis5Vetado.rows[0].id_visitante]
    );

    const paseViviendaSuspendida = await client.query(
      `INSERT INTO pases_qr (id_residente, id_vivienda, id_visitante, fecha_inicio_valida, fecha_expiracion, tipo_pase, estado_pase)
       VALUES ($1, $2, $3, NOW() - INTERVAL '1 hour', NOW() + INTERVAL '5 hours', 'RECURRENTE', 'PENDIENTE')
       RETURNING id_pase, codigo_token`,
      [idResidente3, idViv4Suspendida, vis1.rows[0].id_visitante]
    );

    // 6. Insertar registros históricos en bitacora_accesos
    await client.query(
      `INSERT INTO bitacora_accesos (id_pase, id_guardia, tipo_movimiento, placas_verificadas, fecha_hora_escaneo, observaciones)
       VALUES
       ($1, $6, 'ENTRADA', 'PQT-109-B', NOW() - INTERVAL '45 minutes', 'Entrega de paquetería en domicilio'),
       ($2, $6, 'ENTRADA', 'TEC-551-C', NOW() - INTERVAL '4 hours', 'Mantenimiento de aire acondicionado'),
       ($3, $7, 'ENTRADA', 'ELC-412-D', NOW() - INTERVAL '36 hours', 'Revisión de tablero eléctrico'),
       ($3, $7, 'SALIDA',  'ELC-412-D', NOW() - INTERVAL '33 hours', 'Trabajo concluido'),
       ($4, $6, 'ENTRADA', 'JRD-309-A', NOW() - INTERVAL '20 hours', 'Acceso recurrente jardinería'),
       ($4, $7, 'SALIDA',  'JRD-309-A', NOW() - INTERVAL '16 hours', 'Salida de turno'),
       ($5, $6, 'DENEGADO', 'VET-666-X', NOW() - INTERVAL '3 hours', 'Token: ${paseVetado.rows[0].codigo_token} | Motivo: Visitante con estatus VETADO'),
       (NULL, $7, 'DENEGADO', 'XYZ-999-Z', NOW() - INTERVAL '1 hour', 'Token: token-inexistente-prueba | Motivo: Token inexistente o inválido')`,
      [
        paseEnPrivadaVigente.rows[0].id_pase,
        paseEnPrivadaExceso.rows[0].id_pase,
        paseFinalizado.rows[0].id_pase,
        pasePendienteRecurrente.rows[0].id_pase,
        paseVetado.rows[0].id_pase,
        idGuardia1,
        idGuardia2,
      ]
    );

    console.log('Seed completado exitosamente en Supabase.');
    console.log(`Admin creado (ID ${idAdmin}): admin@privadapass.com`);
    console.log('Token PENDIENTE (UNICO):', pasePendienteUnico.rows[0].codigo_token);
    console.log('Token PENDIENTE (RECURRENTE):', pasePendienteRecurrente.rows[0].codigo_token);
    console.log('Token VISITANTE VETADO:', paseVetado.rows[0].codigo_token);
    console.log('Token VIVIENDA SUSPENDIDA:', paseViviendaSuspendida.rows[0].codigo_token);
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
