import { query } from '../config/db.js';

/**
 * GET /api/visitantes
 * ADMIN y GUARDIA. Lista de visitantes registrados.
 */
export const getVisitantes = async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id_visitante, nombre_completo, tipo_visitante, identificacion_oficial,
              placas_vehiculo, estatus_veto
       FROM visitantes
       ORDER BY nombre_completo ASC`
    );

    return res.json({ visitantes: rows });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/visitantes/:id/veto
 * Solo ADMIN. Body: { estatus_veto: boolean }
 */
export const updateVetoVisitante = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { estatus_veto } = req.body;

    if (typeof estatus_veto !== 'boolean') {
      return res.status(400).json({
        error: 'El campo estatus_veto es obligatorio y debe ser un booleano (true/false)',
      });
    }

    const { rows } = await query(
      `UPDATE visitantes
       SET estatus_veto = $1
       WHERE id_visitante = $2
       RETURNING id_visitante, nombre_completo, tipo_visitante, identificacion_oficial, placas_vehiculo, estatus_veto`,
      [estatus_veto, id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Visitante no encontrado' });
    }

    return res.json({
      mensaje: `Estatus de veto actualizado a ${estatus_veto ? 'VETADO' : 'NO VETADO'}`,
      visitante: rows[0],
    });
  } catch (error) {
    next(error);
  }
};

export default {
  getVisitantes,
  updateVetoVisitante,
};
