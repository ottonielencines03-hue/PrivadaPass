import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false,
});

/**
 * Ejecuta una consulta SQL en el pool.
 * @param {string} text - Query SQL
 * @param {Array} params - Parámetros de la consulta
 * @returns {Promise<pg.QueryResult>}
 */
export const query = (text, params) => pool.query(text, params);

/**
 * Ejecuta un callback dentro de una transacción con BEGIN/COMMIT/ROLLBACK.
 * @param {Function} callback - Función que recibe el cliente de la transacción: async (client) => { ... }
 * @returns {Promise<any>}
 */
export const withTransaction = async (callback) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export default {
  query,
  withTransaction,
  pool,
};
