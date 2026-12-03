import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/index.js';

/**
 * Middleware para verificar JWT en la cabecera Authorization Bearer.
 * Extrae id y rol para colocarlos en req.user = { id, rol }.
 */
export const verificarToken = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Acceso no autorizado: Token no proporcionado o con formato inválido',
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    req.user = {
      id: decoded.id,
      rol: decoded.rol,
    };
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expirado' });
    }
    return res.status(401).json({ error: 'Token inválido' });
  }
};

/**
 * Middleware para restringir acceso según el rol del usuario autenticado.
 * @param  {...string} roles - Roles permitidos (ej. 'ADMIN', 'RESIDENTE', 'GUARDIA')
 */
export const permitirRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.rol)) {
      return res.status(403).json({
        error: 'Acceso denegado: No tienes permisos para realizar esta acción',
      });
    }
    next();
  };
};

export default {
  verificarToken,
  permitirRoles,
};
