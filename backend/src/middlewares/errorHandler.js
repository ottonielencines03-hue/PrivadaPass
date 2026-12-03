/**
 * Middleware global para el manejo centralizado de errores.
 */
export const errorHandler = (err, req, res, next) => {
  console.error(`[Error] ${req.method} ${req.url}:`, err);

  // Error de clave duplicada en PostgreSQL
  if (err.code === '23505') {
    return res.status(409).json({
      error: 'Conflicto: ya existe un registro con esos datos únicos',
      detalle: err.detail,
    });
  }

  // Error de clave foránea en PostgreSQL
  if (err.code === '23503') {
    return res.status(400).json({
      error: 'Violación de clave foránea: el registro referenciado no existe',
      detalle: err.detail,
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || 'Error interno del servidor';

  return res.status(statusCode).json({
    error: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

export default errorHandler;
