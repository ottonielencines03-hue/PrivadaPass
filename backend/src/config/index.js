import dotenv from 'dotenv';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

if (isProduction) {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL es obligatorio cuando NODE_ENV=production');
  }
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET es obligatorio cuando NODE_ENV=production');
  }
}

/**
 * Obtiene el secreto JWT validando que en producción nunca exista un fallback inseguro.
 * @returns {string}
 */
export function getJwtSecret() {
  if (process.env.JWT_SECRET) {
    return process.env.JWT_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET es obligatorio en producción');
  }
  return 'privadapass_dev_fallback_secret';
}

export default {
  port: process.env.PORT || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  getJwtSecret,
};
