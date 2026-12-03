import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { getJwtSecret } from '../config/index.js';

const ROLES_VALIDOS = ['ADMIN', 'RESIDENTE', 'GUARDIA'];

/**
 * POST /api/auth/login
 * Busca en tabla usuarios por correo, valida activo = true,
 * compara password con bcrypt, devuelve { token, usuario: { id_usuario, nombre_completo, correo, rol } }.
 * JWT con expiración de 8h.
 */
export const login = async (req, res, next) => {
  try {
    const { correo, password } = req.body;

    if (!correo || !password) {
      return res.status(400).json({ error: 'Correo y contraseña requeridos' });
    }

    const { rows } = await query(
      'SELECT id_usuario, nombre_completo, correo, password, rol, activo FROM usuarios WHERE correo = $1',
      [correo]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const usuario = rows[0];

    if (!usuario.activo) {
      return res.status(403).json({ error: 'Usuario inactivo. Contacte al administrador.' });
    }

    const passwordValida = await bcrypt.compare(password, usuario.password);
    if (!passwordValida) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const token = jwt.sign(
      {
        id: usuario.id_usuario,
        rol: usuario.rol,
      },
      getJwtSecret(),
      { expiresIn: '8h' }
    );

    return res.json({
      token,
      usuario: {
        id_usuario: usuario.id_usuario,
        nombre_completo: usuario.nombre_completo,
        correo: usuario.correo,
        rol: usuario.rol,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/me
 * Requiere token de autenticación. Devuelve la información del usuario autenticado.
 */
export const me = async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT id_usuario, nombre_completo, correo, telefono, rol, activo FROM usuarios WHERE id_usuario = $1',
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    return res.json({ usuario: rows[0] });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/register
 * Solo ADMIN. Hashea password con bcrypt e inserta en usuarios.
 * Valida que rol sea ADMIN, RESIDENTE o GUARDIA.
 */
export const register = async (req, res, next) => {
  try {
    const { nombre_completo, correo, password, telefono, rol } = req.body;

    if (!nombre_completo || !correo || !password || !rol) {
      return res.status(400).json({
        error: 'nombre_completo, correo, password y rol son obligatorios',
      });
    }

    const rolNormalizado = rol.toUpperCase();
    if (!ROLES_VALIDOS.includes(rolNormalizado)) {
      return res.status(400).json({
        error: `Rol inválido. Los roles permitidos son: ${ROLES_VALIDOS.join(', ')}`,
      });
    }

    // Verificar si el correo ya existe
    const existente = await query(
      'SELECT id_usuario FROM usuarios WHERE correo = $1',
      [correo]
    );

    if (existente.rows.length > 0) {
      return res.status(409).json({ error: 'El correo electrónico ya está registrado' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const { rows } = await query(
      `INSERT INTO usuarios (nombre_completo, correo, password, telefono, rol, activo)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id_usuario, nombre_completo, correo, telefono, rol, activo`,
      [nombre_completo, correo, hashedPassword, telefono || '', rolNormalizado, true]
    );

    return res.status(201).json({
      mensaje: 'Usuario registrado exitosamente',
      usuario: rows[0],
    });
  } catch (error) {
    next(error);
  }
};

export default {
  login,
  me,
  register,
};
