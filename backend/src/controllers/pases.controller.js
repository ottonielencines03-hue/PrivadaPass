import crypto from 'crypto';
import { query, withTransaction } from '../config/db.js';

const TIPOS_VISITANTE_VALIDOS = ['INVITADO', 'PAQUETERIA', 'SERVICIO_TECNICO', 'TRABAJADOR'];
const TIPOS_PASE_VALIDOS = ['UNICO', 'RECURRENTE'];

/**
 * POST /api/pases
 * Solo RESIDENTE.
 */
export const createPase = async (req, res, next) => {
  try {
    const { id: id_residente } = req.user;
    const { id_vivienda, tipo_pase, fecha_inicio_valida, fecha_expiracion, visitante } = req.body;

    if (!id_vivienda || !tipo_pase || !fecha_inicio_valida || !fecha_expiracion || !visitante) {
      return res.status(400).json({
        error: 'id_vivienda, tipo_pase, fecha_inicio_valida, fecha_expiracion y datos de visitante son obligatorios',
      });
    }

    const { nombre_completo, tipo_visitante, identificacion_oficial, placas_vehiculo } = visitante;

    if (!nombre_completo || !tipo_visitante) {
      return res.status(400).json({
        error: 'El visitante debe incluir al menos nombre_completo y tipo_visitante',
      });
    }

    const tipoPaseUpper = tipo_pase.toUpperCase();
    if (!TIPOS_PASE_VALIDOS.includes(tipoPaseUpper)) {
      return res.status(400).json({
        error: `tipo_pase inválido. Valores permitidos: ${TIPOS_PASE_VALIDOS.join(', ')}`,
      });
    }

    const tipoVisitanteUpper = tipo_visitante.toUpperCase();
    if (!TIPOS_VISITANTE_VALIDOS.includes(tipoVisitanteUpper)) {
      return res.status(400).json({
        error: `tipo_visitante inválido. Valores permitidos: ${TIPOS_VISITANTE_VALIDOS.join(', ')}`,
      });
    }

    const fechaInicio = new Date(fecha_inicio_valida);
    const fechaFin = new Date(fecha_expiracion);

    if (isNaN(fechaInicio.getTime()) || isNaN(fechaFin.getTime())) {
      return res.status(400).json({ error: 'Formato de fecha inválido' });
    }

    if (fechaFin <= fechaInicio) {
      return res.status(400).json({
        error: 'fecha_expiracion debe ser estrictamente posterior a fecha_inicio_valida',
      });
    }

    const resultado = await withTransaction(async (client) => {
      // 1. Validar que la vivienda pertenezca al residente y esté ACTIVO
      const vivRes = await client.query(
        'SELECT id_vivienda, estatus_acceso AS estatus, id_residente_titular FROM viviendas WHERE id_vivienda = $1',
        [id_vivienda]
      );

      if (vivRes.rows.length === 0) {
        const error = new Error('La vivienda especificada no existe');
        error.statusCode = 404;
        throw error;
      }

      const vivienda = vivRes.rows[0];

      if (vivienda.id_residente_titular !== id_residente) {
        const error = new Error('No tienes permisos sobre esta vivienda');
        error.statusCode = 403;
        throw error;
      }

      if (vivienda.estatus !== 'ACTIVO') {
        const error = new Error('La vivienda se encuentra SUSPENDIDA. No puede generar pases.');
        error.statusCode = 403;
        throw error;
      }

      // 2. Insertar el visitante
      const visRes = await client.query(
        `INSERT INTO visitantes (nombre_completo, tipo_visitante, identificacion_oficial, placas_vehiculo, estatus_veto)
         VALUES ($1, $2, $3, $4, false)
         RETURNING id_visitante, nombre_completo, tipo_visitante, identificacion_oficial, placas_vehiculo, estatus_veto`,
        [nombre_completo, tipoVisitanteUpper, identificacion_oficial || null, placas_vehiculo || null]
      );

      const nuevoVisitante = visRes.rows[0];

      // 3. Generar token único y registrar el pase con estado PENDIENTE en pases_qr
      const codigo_token = crypto.randomUUID();

      const paseRes = await client.query(
        `INSERT INTO pases_qr (
          id_residente, id_vivienda, id_visitante, tipo_pase, codigo_token,
          fecha_inicio_valida, fecha_expiracion, estado_pase
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'PENDIENTE')
        RETURNING id_pase, id_residente, id_vivienda, id_visitante, tipo_pase, codigo_token,
                  fecha_inicio_valida, fecha_expiracion, estado_pase`,
        [
          id_residente,
          id_vivienda,
          nuevoVisitante.id_visitante,
          tipoPaseUpper,
          codigo_token,
          fechaInicio.toISOString(),
          fechaFin.toISOString(),
        ]
      );

      const nuevoPase = paseRes.rows[0];

      return {
        ...nuevoPase,
        visitante: nuevoVisitante,
      };
    });

    return res.status(201).json({
      mensaje: 'Pase creado exitosamente',
      pase: resultado,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/pases/mis-pases
 * RESIDENTE: sus pases con datos del visitante, filtro opcional ?estado=.
 */
export const getMisPases = async (req, res, next) => {
  try {
    const { id: id_residente } = req.user;
    const { estado } = req.query;

    let sql = `
      SELECT p.id_pase, p.id_residente, p.id_vivienda, p.id_visitante, p.tipo_pase, p.codigo_token,
             p.fecha_inicio_valida, p.fecha_expiracion, p.estado_pase,
             v.nombre_completo AS visitante_nombre, v.tipo_visitante,
             v.identificacion_oficial, v.placas_vehiculo, v.estatus_veto,
             viv.calle, viv.numero_exterior
      FROM pases_qr p
      INNER JOIN viviendas viv ON p.id_vivienda = viv.id_vivienda
      INNER JOIN visitantes v ON p.id_visitante = v.id_visitante
      WHERE viv.id_residente_titular = $1
    `;
    const params = [id_residente];

    if (estado) {
      params.push(estado.toUpperCase());
      sql += ` AND p.estado_pase = $${params.length}`;
    }

    sql += ' ORDER BY p.id_pase DESC';

    const { rows } = await query(sql, params);
    return res.json({ pases: rows });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/pases
 * ADMIN: todos los pases con datos del visitante y vivienda, filtro opcional ?estado=.
 */
export const getAllPases = async (req, res, next) => {
  try {
    const { estado } = req.query;

    let sql = `
      SELECT p.id_pase, p.id_residente, p.id_vivienda, p.id_visitante, p.tipo_pase, p.codigo_token,
             p.fecha_inicio_valida, p.fecha_expiracion, p.estado_pase,
             v.nombre_completo AS visitante_nombre, v.tipo_visitante,
             v.identificacion_oficial, v.placas_vehiculo, v.estatus_veto,
             viv.calle, viv.numero_exterior,
             u.nombre_completo AS residente_titular
      FROM pases_qr p
      INNER JOIN viviendas viv ON p.id_vivienda = viv.id_vivienda
      LEFT JOIN usuarios u ON viv.id_residente_titular = u.id_usuario
      INNER JOIN visitantes v ON p.id_visitante = v.id_visitante
    `;
    const params = [];

    if (estado) {
      params.push(estado.toUpperCase());
      sql += ` WHERE p.estado_pase = $1`;
    }

    sql += ' ORDER BY p.id_pase DESC';

    const { rows } = await query(sql, params);
    return res.json({ pases: rows });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/pases/:id/cancelar
 * RESIDENTE dueño o ADMIN, solo si estado_pase = PENDIENTE.
 */
export const cancelarPase = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rol, id: id_usuario } = req.user;

    const { rows } = await query(
      `SELECT p.id_pase, p.estado_pase, viv.id_residente_titular
       FROM pases_qr p
       INNER JOIN viviendas viv ON p.id_vivienda = viv.id_vivienda
       WHERE p.id_pase = $1`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Pase no encontrado' });
    }

    const pase = rows[0];

    if (rol !== 'ADMIN' && pase.id_residente_titular !== id_usuario) {
      return res.status(403).json({
        error: 'No tienes permisos para cancelar este pase',
      });
    }

    if (pase.estado_pase !== 'PENDIENTE') {
      return res.status(400).json({
        error: `Solo se pueden cancelar pases en estado PENDIENTE. Estado actual: ${pase.estado_pase}`,
      });
    }

    const updateRes = await query(
      `UPDATE pases_qr
       SET estado_pase = 'CANCELADO'
       WHERE id_pase = $1
       RETURNING id_pase, estado_pase`,
      [id]
    );

    return res.json({
      mensaje: 'Pase cancelado exitosamente',
      pase: updateRes.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

export default {
  createPase,
  getMisPases,
  getAllPases,
  cancelarPase,
};
