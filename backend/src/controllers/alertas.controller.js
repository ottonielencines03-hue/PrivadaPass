import { query } from '../config/db.js';

/**
 * GET /api/alertas
 * GUARDIA y ADMIN.
 */
export const getAlertas = async (req, res, next) => {
  try {
    const excesoRes = await query(
      `SELECT p.id_pase, p.codigo_token, p.tipo_pase, p.fecha_inicio_valida, p.fecha_expiracion,
              v.nombre_completo AS visitante, v.tipo_visitante, v.placas_vehiculo,
              viv.calle, viv.numero_exterior,
              ROUND(EXTRACT(EPOCH FROM (NOW() - p.fecha_expiracion)) / 60)::INTEGER AS minutos_exceso,
              (
                SELECT ba.fecha_hora_escaneo
                FROM bitacora_accesos ba
                WHERE ba.id_pase = p.id_pase AND ba.tipo_movimiento = 'ENTRADA'
                ORDER BY ba.fecha_hora_escaneo DESC
                LIMIT 1
              ) AS hora_entrada
       FROM pases_qr p
       INNER JOIN visitantes v ON p.id_visitante = v.id_visitante
       INNER JOIN viviendas viv ON p.id_vivienda = viv.id_vivienda
       WHERE p.estado_pase = 'EN_PRIVADA'
         AND p.fecha_expiracion < NOW()
       ORDER BY p.fecha_expiracion ASC`
    );

    const denegadosRes = await query(
      `SELECT ba.id_registro AS id_bitacora, ba.id_pase, ba.id_guardia, ba.tipo_movimiento,
              ba.placas_verificadas, ba.fecha_hora_escaneo, ba.observaciones,
              u.nombre_completo AS guardia_nombre,
              v.nombre_completo AS visitante_nombre, v.tipo_visitante,
              viv.calle, viv.numero_exterior
       FROM bitacora_accesos ba
       LEFT JOIN usuarios u ON ba.id_guardia = u.id_usuario
       LEFT JOIN pases_qr p ON ba.id_pase = p.id_pase
       LEFT JOIN visitantes v ON p.id_visitante = v.id_visitante
       LEFT JOIN viviendas viv ON p.id_vivienda = viv.id_vivienda
       WHERE ba.tipo_movimiento = 'DENEGADO'
         AND ba.fecha_hora_escaneo >= NOW() - INTERVAL '24 hours'
       ORDER BY ba.fecha_hora_escaneo DESC`
    );

    return res.json({
      exceso_permanencia: {
        total: excesoRes.rows.length,
        items: excesoRes.rows.map((row) => ({
          ...row,
          vivienda: `${row.calle} #${row.numero_exterior}`,
        })),
      },
      intentos_denegados: {
        total: denegadosRes.rows.length,
        items: denegadosRes.rows,
      },
    });
  } catch (error) {
    next(error);
  }
};

export default {
  getAlertas,
};
