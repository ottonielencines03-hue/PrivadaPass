import { query } from '../config/db.js';

/**
 * GET /api/usuarios
 * Solo ADMIN. Lista todos los usuarios sin devolver password.
 * Soporta filtro opcional ?rol=
 */
export const getUsuarios = async (req, res, next) => {
  try {
    const { rol } = req.query;

    let sql = `
      SELECT id_usuario, nombre_completo, correo, telefono, rol, activo
      FROM usuarios
    `;
    const params = [];

    if (rol) {
      params.push(rol.toUpperCase());
      sql += ' WHERE rol = $1';
    }

    sql += ' ORDER BY nombre_completo ASC';

    const { rows } = await query(sql, params);
    return res.json({ usuarios: rows });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/usuarios/:id/activo
 * Solo ADMIN. Body: { activo: boolean }
 */
export const updateActivoUsuario = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { activo } = req.body;

    if (typeof activo !== 'boolean') {
      return res.status(400).json({
        error: 'El campo activo es obligatorio y debe ser un booleano (true/false)',
      });
    }

    if (Number(id) === Number(req.user.id) && activo === false) {
      return res.status(400).json({
        error: 'No puedes desactivar tu propia cuenta de administrador',
      });
    }

    const { rows } = await query(
      `UPDATE usuarios
       SET activo = $1
       WHERE id_usuario = $2
       RETURNING id_usuario, nombre_completo, correo, telefono, rol, activo`,
      [activo, id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    return res.json({
      mensaje: `Usuario ${activo ? 'activado' : 'desactivado'} exitosamente`,
      usuario: rows[0],
    });
  } catch (error) {
    next(error);
  }
};

export default {
  getUsuarios,
  updateActivoUsuario,
};
