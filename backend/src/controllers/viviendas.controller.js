import { query } from '../config/db.js';

const ESTATUS_VIVIENDA_VALIDOS = ['ACTIVO', 'SUSPENDIDO'];

/**
 * GET /api/viviendas
 * ADMIN y GUARDIA ven todas; RESIDENTE solo donde id_residente_titular = su id.
 */
export const getViviendas = async (req, res, next) => {
  try {
    const { rol, id } = req.user;

    let sql = `
      SELECT v.id_vivienda, v.id_residente_titular, v.calle, v.numero_exterior, v.estatus_acceso AS estatus,
             u.nombre_completo AS nombre_residente, u.correo AS correo_residente, u.telefono AS telefono_residente
      FROM viviendas v
      LEFT JOIN usuarios u ON v.id_residente_titular = u.id_usuario
    `;
    const params = [];

    if (rol === 'RESIDENTE') {
      sql += ' WHERE v.id_residente_titular = $1';
      params.push(id);
    }

    sql += ' ORDER BY v.calle ASC, v.numero_exterior ASC';

    const { rows } = await query(sql, params);
    return res.json({ viviendas: rows });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/viviendas
 * Solo ADMIN (id_residente_titular, calle, numero_exterior).
 */
export const createVivienda = async (req, res, next) => {
  try {
    const { id_residente_titular, calle, numero_exterior } = req.body;

    if (!id_residente_titular || !calle || !numero_exterior) {
      return res.status(400).json({
        error: 'id_residente_titular, calle y numero_exterior son obligatorios',
      });
    }

    const usuarioRes = await query(
      'SELECT id_usuario, rol, activo FROM usuarios WHERE id_usuario = $1',
      [id_residente_titular]
    );

    if (usuarioRes.rows.length === 0) {
      return res.status(404).json({ error: 'El usuario especificado como residente titular no existe' });
    }

    const { rows } = await query(
      `INSERT INTO viviendas (id_residente_titular, calle, numero_exterior, estatus_acceso)
       VALUES ($1, $2, $3, 'ACTIVO')
       RETURNING id_vivienda, id_residente_titular, calle, numero_exterior, estatus_acceso AS estatus`,
      [id_residente_titular, calle, numero_exterior]
    );

    return res.status(201).json({
      mensaje: 'Vivienda creada exitosamente',
      vivienda: rows[0],
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/viviendas/:id
 * Solo ADMIN (id_residente_titular, calle, numero_exterior).
 */
export const updateVivienda = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { id_residente_titular, calle, numero_exterior } = req.body;

    if (!id_residente_titular || !calle || !numero_exterior) {
      return res.status(400).json({
        error: 'id_residente_titular, calle y numero_exterior son obligatorios',
      });
    }

    const usuarioRes = await query(
      'SELECT id_usuario FROM usuarios WHERE id_usuario = $1',
      [id_residente_titular]
    );

    if (usuarioRes.rows.length === 0) {
      return res.status(404).json({ error: 'El usuario especificado como residente titular no existe' });
    }

    const { rows } = await query(
      `UPDATE viviendas
       SET id_residente_titular = $1, calle = $2, numero_exterior = $3
       WHERE id_vivienda = $4
       RETURNING id_vivienda, id_residente_titular, calle, numero_exterior, estatus_acceso AS estatus`,
      [id_residente_titular, calle, numero_exterior, id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Vivienda no encontrada' });
    }

    return res.json({
      mensaje: 'Vivienda actualizada exitosamente',
      vivienda: rows[0],
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/viviendas/:id/estatus
 * Solo ADMIN, valor ACTIVO o SUSPENDIDO.
 */
export const updateEstatusVivienda = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { estatus } = req.body;

    if (!estatus) {
      return res.status(400).json({ error: 'El campo estatus es obligatorio' });
    }

    const estatusUpper = estatus.toUpperCase();
    if (!ESTATUS_VIVIENDA_VALIDOS.includes(estatusUpper)) {
      return res.status(400).json({
        error: `Estatus inválido. Valores permitidos: ${ESTATUS_VIVIENDA_VALIDOS.join(', ')}`,
      });
    }

    const { rows } = await query(
      `UPDATE viviendas
       SET estatus_acceso = $1
       WHERE id_vivienda = $2
       RETURNING id_vivienda, id_residente_titular, calle, numero_exterior, estatus_acceso AS estatus`,
      [estatusUpper, id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Vivienda no encontrada' });
    }

    return res.json({
      mensaje: 'Estatus de la vivienda actualizado exitosamente',
      vivienda: rows[0],
    });
  } catch (error) {
    next(error);
  }
};

export default {
  getViviendas,
  createVivienda,
  updateVivienda,
  updateEstatusVivienda,
};
