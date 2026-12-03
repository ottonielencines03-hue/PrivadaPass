import { query, withTransaction } from '../config/db.js';

/**
 * POST /api/accesos/escanear
 * Solo GUARDIA.
 * Body: { codigo_token, placas_verificadas, observaciones }
 */
export const escanear = async (req, res, next) => {
  try {
    const { id: id_guardia } = req.user;
    const rawToken = req.body.codigo_token;
    const { placas_verificadas, observaciones } = req.body;
    const codigo_token = typeof rawToken === 'string' ? rawToken.trim().toLowerCase() : '';

    if (!codigo_token) {
      return res.status(400).json({ error: 'El campo codigo_token es obligatorio' });
    }

    const resultado = await withTransaction(async (client) => {
      // 1. SELECT con FOR UPDATE sobre pases_qr (cast a text para evitar error de sintaxis UUID)
      const paseRes = await client.query(
        `SELECT p.id_pase, p.id_vivienda, p.id_visitante, p.tipo_pase, p.codigo_token,
                p.fecha_inicio_valida, p.fecha_expiracion, p.estado_pase,
                v.nombre_completo AS visitante_nombre, v.tipo_visitante,
                v.identificacion_oficial, v.placas_vehiculo, v.estatus_veto,
                viv.calle, viv.numero_exterior, viv.estatus_acceso AS vivienda_estatus
         FROM pases_qr p
         INNER JOIN visitantes v ON p.id_visitante = v.id_visitante
         INNER JOIN viviendas viv ON p.id_vivienda = viv.id_vivienda
         WHERE p.codigo_token::text = $1
         FOR UPDATE OF p`,
        [codigo_token]
      );

      // Función auxiliar para registrar denegación y devolver respuesta
      const registrarDenegado = async (motivo, paseData = null, idPase = null) => {
        const obsDenegado = observaciones
          ? `Token: ${codigo_token} | Motivo: ${motivo} | Obs: ${observaciones}`
          : `Token: ${codigo_token} | Motivo: ${motivo}`;

        await client.query(
          `INSERT INTO bitacora_accesos (id_pase, id_guardia, tipo_movimiento, placas_verificadas, fecha_hora_escaneo, observaciones)
           VALUES ($1, $2, 'DENEGADO', $3, NOW(), $4)`,
          [idPase, id_guardia, placas_verificadas || null, obsDenegado]
        );

        return {
          permitido: false,
          movimiento: 'DENEGADO',
          motivo,
          pase: paseData
            ? {
                visitante: paseData.visitante_nombre,
                tipo_visitante: paseData.tipo_visitante,
                vivienda: `${paseData.calle} #${paseData.numero_exterior}`,
                placas_registradas: paseData.placas_vehiculo,
              }
            : null,
        };
      };

      if (paseRes.rows.length === 0) {
        return await registrarDenegado('Token inexistente o inválido');
      }

      const pase = paseRes.rows[0];

      if (pase.estatus_veto) {
        return await registrarDenegado('Visitante con estatus VETADO', pase, pase.id_pase);
      }

      if (pase.vivienda_estatus === 'SUSPENDIDO') {
        return await registrarDenegado('Vivienda con estatus SUSPENDIDO', pase, pase.id_pase);
      }

      if (['CANCELADO', 'EXPIRADO', 'FINALIZADO'].includes(pase.estado_pase)) {
        return await registrarDenegado(`El pase se encuentra en estado ${pase.estado_pase}`, pase, pase.id_pase);
      }

      const now = new Date();
      const fechaInicio = new Date(pase.fecha_inicio_valida);
      const fechaFin = new Date(pase.fecha_expiracion);

      if (pase.estado_pase === 'PENDIENTE') {
        if (now > fechaFin) {
          await client.query(
            "UPDATE pases_qr SET estado_pase = 'EXPIRADO' WHERE id_pase = $1",
            [pase.id_pase]
          );
          return await registrarDenegado('El pase ha expirado', pase, pase.id_pase);
        }

        if (now < fechaInicio) {
          return await registrarDenegado('El pase aún no alcanza su fecha de inicio válida', pase, pase.id_pase);
        }

        await client.query(
          "UPDATE pases_qr SET estado_pase = 'EN_PRIVADA' WHERE id_pase = $1",
          [pase.id_pase]
        );

        await client.query(
          `INSERT INTO bitacora_accesos (id_pase, id_guardia, tipo_movimiento, placas_verificadas, fecha_hora_escaneo, observaciones)
           VALUES ($1, $2, 'ENTRADA', $3, NOW(), $4)`,
          [pase.id_pase, id_guardia, placas_verificadas || null, observaciones || null]
        );

        return {
          permitido: true,
          movimiento: 'ENTRADA',
          motivo: 'Acceso autorizado',
          pase: {
            visitante: pase.visitante_nombre,
            tipo_visitante: pase.tipo_visitante,
            vivienda: `${pase.calle} #${pase.numero_exterior}`,
            placas_registradas: pase.placas_vehiculo,
          },
        };
      }

      if (pase.estado_pase === 'EN_PRIVADA') {
        const nuevoEstado = pase.tipo_pase === 'RECURRENTE' ? 'PENDIENTE' : 'FINALIZADO';

        await client.query(
          'UPDATE pases_qr SET estado_pase = $1 WHERE id_pase = $2',
          [nuevoEstado, pase.id_pase]
        );

        await client.query(
          `INSERT INTO bitacora_accesos (id_pase, id_guardia, tipo_movimiento, placas_verificadas, fecha_hora_escaneo, observaciones)
           VALUES ($1, $2, 'SALIDA', $3, NOW(), $4)`,
          [pase.id_pase, id_guardia, placas_verificadas || null, observaciones || null]
        );

        return {
          permitido: true,
          movimiento: 'SALIDA',
          motivo: 'Salida registrada correctamente',
          pase: {
            visitante: pase.visitante_nombre,
            tipo_visitante: pase.tipo_visitante,
            vivienda: `${pase.calle} #${pase.numero_exterior}`,
            placas_registradas: pase.placas_vehiculo,
          },
        };
      }

      return await registrarDenegado(`Estado del pase no válido para movimiento (${pase.estado_pase})`, pase, pase.id_pase);
    });

    return res.json(resultado);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/accesos/presencia
 * GUARDIA y ADMIN.
 */
export const getPresencia = async (req, res, next) => {
  try {
    const { calle, numero, placas, tipo_visitante } = req.query;

    let sql = `
      SELECT p.id_pase, p.codigo_token, p.tipo_pase, p.fecha_inicio_valida, p.fecha_expiracion,
             v.nombre_completo AS visitante_nombre, v.tipo_visitante,
             v.identificacion_oficial, v.placas_vehiculo,
             viv.calle, viv.numero_exterior,
             (
               SELECT ba.fecha_hora_escaneo
               FROM bitacora_accesos ba
               WHERE ba.id_pase = p.id_pase AND ba.tipo_movimiento = 'ENTRADA'
               ORDER BY ba.fecha_hora_escaneo DESC
               LIMIT 1
             ) AS hora_entrada,
             (
               SELECT ba.placas_verificadas
               FROM bitacora_accesos ba
               WHERE ba.id_pase = p.id_pase AND ba.tipo_movimiento = 'ENTRADA'
               ORDER BY ba.fecha_hora_escaneo DESC
               LIMIT 1
             ) AS placas_verificadas_entrada
      FROM pases_qr p
      INNER JOIN visitantes v ON p.id_visitante = v.id_visitante
      INNER JOIN viviendas viv ON p.id_vivienda = viv.id_vivienda
      WHERE p.estado_pase = 'EN_PRIVADA'
    `;
    const params = [];

    if (calle) {
      params.push(`%${calle}%`);
      sql += ` AND viv.calle ILIKE $${params.length}`;
    }

    if (numero) {
      params.push(`%${numero}%`);
      sql += ` AND viv.numero_exterior ILIKE $${params.length}`;
    }

    if (placas) {
      params.push(`%${placas}%`);
      sql += ` AND (v.placas_vehiculo ILIKE $${params.length} OR EXISTS (
        SELECT 1 FROM bitacora_accesos ba2
        WHERE ba2.id_pase = p.id_pase AND ba2.placas_verificadas ILIKE $${params.length}
      ))`;
    }

    if (tipo_visitante) {
      params.push(tipo_visitante.toUpperCase());
      sql += ` AND v.tipo_visitante = $${params.length}`;
    }

    sql += ' ORDER BY hora_entrada DESC NULLS LAST';

    const { rows } = await query(sql, params);

    return res.json({
      total: rows.length,
      presencia: rows,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/accesos/bitacora
 * ADMIN. Historial con filtros: desde, hasta, tipo_visitante, calle, id_guardia.
 */
export const getBitacora = async (req, res, next) => {
  try {
    const { desde, hasta, tipo_visitante, calle, id_guardia } = req.query;

    let sql = `
      SELECT ba.id_registro AS id_bitacora, ba.id_pase, ba.id_guardia, ba.tipo_movimiento,
             ba.placas_verificadas, ba.fecha_hora_escaneo, ba.observaciones,
             u.nombre_completo AS guardia_nombre,
             v.nombre_completo AS visitante_nombre, v.tipo_visitante, v.placas_vehiculo,
             p.codigo_token, p.tipo_pase,
             viv.calle, viv.numero_exterior
      FROM bitacora_accesos ba
      LEFT JOIN usuarios u ON ba.id_guardia = u.id_usuario
      LEFT JOIN pases_qr p ON ba.id_pase = p.id_pase
      LEFT JOIN visitantes v ON p.id_visitante = v.id_visitante
      LEFT JOIN viviendas viv ON p.id_vivienda = viv.id_vivienda
      WHERE 1=1
    `;
    const params = [];

    if (desde) {
      params.push(new Date(desde).toISOString());
      sql += ` AND ba.fecha_hora_escaneo >= $${params.length}`;
    }

    if (hasta) {
      params.push(new Date(hasta).toISOString());
      sql += ` AND ba.fecha_hora_escaneo <= $${params.length}`;
    }

    if (tipo_visitante) {
      params.push(tipo_visitante.toUpperCase());
      sql += ` AND v.tipo_visitante = $${params.length}`;
    }

    if (calle) {
      params.push(`%${calle}%`);
      sql += ` AND viv.calle ILIKE $${params.length}`;
    }

    if (id_guardia) {
      params.push(id_guardia);
      sql += ` AND ba.id_guardia = $${params.length}`;
    }

    sql += ' ORDER BY ba.fecha_hora_escaneo DESC';

    const { rows } = await query(sql, params);

    return res.json({
      total: rows.length,
      bitacora: rows,
    });
  } catch (error) {
    next(error);
  }
};

export default {
  escanear,
  getPresencia,
  getBitacora,
};
