import PDFDocument from 'pdfkit';
import { query } from '../config/db.js';

const TIMEZONE = 'America/Mazatlan';

/**
 * Función auxiliar para armar condiciones y parámetros con filtros
 */
const buildFilterQuery = ({ desde, hasta, tipo_visitante, calle, id_guardia }) => {
  let where = ' WHERE 1=1';
  const params = [];

  if (desde) {
    params.push(new Date(desde).toISOString());
    where += ` AND ba.fecha_hora_escaneo >= $${params.length}`;
  }

  if (hasta) {
    params.push(new Date(hasta).toISOString());
    where += ` AND ba.fecha_hora_escaneo <= $${params.length}`;
  }

  if (tipo_visitante) {
    params.push(tipo_visitante.toUpperCase());
    where += ` AND v.tipo_visitante = $${params.length}`;
  }

  if (calle) {
    params.push(`%${calle}%`);
    where += ` AND viv.calle ILIKE $${params.length}`;
  }

  if (id_guardia) {
    params.push(id_guardia);
    where += ` AND ba.id_guardia = $${params.length}`;
  }

  return { where, params };
};

/**
 * Obtiene métricas analíticas agrupadas con zona horaria America/Mazatlan
 */
const getResumenData = async (filters) => {
  const { where, params } = buildFilterQuery(filters);

  // 1. Por hora del día (0-23) para ENTRADAS
  const sqlPorHora = `
    SELECT EXTRACT(HOUR FROM ba.fecha_hora_escaneo AT TIME ZONE '${TIMEZONE}')::INTEGER AS hora,
           COUNT(*)::INTEGER AS total
    FROM bitacora_accesos ba
    LEFT JOIN pases_qr p ON ba.id_pase = p.id_pase
    LEFT JOIN visitantes v ON p.id_visitante = v.id_visitante
    LEFT JOIN viviendas viv ON p.id_vivienda = viv.id_vivienda
    ${where} AND ba.tipo_movimiento = 'ENTRADA'
    GROUP BY hora
    ORDER BY hora ASC
  `;
  const resPorHora = await query(sqlPorHora, params);

  // Mapear las 24 horas del día
  const mapaHoras = Array.from({ length: 24 }, (_, i) => ({ hora: i, total: 0 }));
  resPorHora.rows.forEach((r) => {
    if (mapaHoras[r.hora]) mapaHoras[r.hora].total = r.total;
  });

  // 2. Por día de la semana para ENTRADAS (1=domingo o 0=domingo según dow)
  // EXTRACT(DOW FROM ...) devuelve 0=domingo, 1=lunes ... 6=sábado
  const sqlPorDia = `
    SELECT EXTRACT(DOW FROM ba.fecha_hora_escaneo AT TIME ZONE '${TIMEZONE}')::INTEGER AS dia_num,
           TO_CHAR(ba.fecha_hora_escaneo AT TIME ZONE '${TIMEZONE}', 'Day') AS dia_nombre,
           COUNT(*)::INTEGER AS total
    FROM bitacora_accesos ba
    LEFT JOIN pases_qr p ON ba.id_pase = p.id_pase
    LEFT JOIN visitantes v ON p.id_visitante = v.id_visitante
    LEFT JOIN viviendas viv ON p.id_vivienda = viv.id_vivienda
    ${where} AND ba.tipo_movimiento = 'ENTRADA'
    GROUP BY dia_num, dia_nombre
    ORDER BY dia_num ASC
  `;
  const resPorDia = await query(sqlPorDia, params);

  const diasSemana = [
    { dia: 'Domingo', dia_num: 0, total: 0 },
    { dia: 'Lunes', dia_num: 1, total: 0 },
    { dia: 'Martes', dia_num: 2, total: 0 },
    { dia: 'Miércoles', dia_num: 3, total: 0 },
    { dia: 'Jueves', dia_num: 4, total: 0 },
    { dia: 'Viernes', dia_num: 5, total: 0 },
    { dia: 'Sábado', dia_num: 6, total: 0 },
  ];
  resPorDia.rows.forEach((r) => {
    if (diasSemana[r.dia_num]) diasSemana[r.dia_num].total = r.total;
  });

  // 3. Por categoría (tipo_visitante) para ENTRADAS
  const sqlPorCategoria = `
    SELECT COALESCE(v.tipo_visitante, 'NO_REGISTRADO') AS tipo_visitante,
           COUNT(*)::INTEGER AS total
    FROM bitacora_accesos ba
    LEFT JOIN pases_qr p ON ba.id_pase = p.id_pase
    LEFT JOIN visitantes v ON p.id_visitante = v.id_visitante
    LEFT JOIN viviendas viv ON p.id_vivienda = viv.id_vivienda
    ${where} AND ba.tipo_movimiento = 'ENTRADA'
    GROUP BY v.tipo_visitante
    ORDER BY total DESC
  `;
  const resPorCategoria = await query(sqlPorCategoria, params);

  const totalEntradas = resPorCategoria.rows.reduce((acc, curr) => acc + curr.total, 0);

  const porCategoria = resPorCategoria.rows.map((row) => ({
    tipo_visitante: row.tipo_visitante,
    total: row.total,
    porcentaje: totalEntradas > 0 ? Number(((row.total / totalEntradas) * 100).toFixed(2)) : 0,
  }));

  // Totales generales de bitácora bajo el filtro
  const sqlTotales = `
    SELECT ba.tipo_movimiento, COUNT(*)::INTEGER AS total
    FROM bitacora_accesos ba
    LEFT JOIN pases_qr p ON ba.id_pase = p.id_pase
    LEFT JOIN visitantes v ON p.id_visitante = v.id_visitante
    LEFT JOIN viviendas viv ON p.id_vivienda = viv.id_vivienda
    ${where}
    GROUP BY ba.tipo_movimiento
  `;
  const resTotales = await query(sqlTotales, params);

  return {
    zona_horaria: TIMEZONE,
    total_entradas: totalEntradas,
    movimientos_resumen: resTotales.rows,
    por_hora: mapaHoras,
    por_dia: diasSemana,
    por_categoria: porCategoria,
  };
};

/**
 * GET /api/analitica/resumen
 * ADMIN.
 */
export const getResumen = async (req, res, next) => {
  try {
    const data = await getResumenData(req.query);
    return res.json(data);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/analitica/exportar-pdf
 * ADMIN. Genera reporte PDF con pdfkit conteniendo el resumen y la tabla de bitácora.
 */
export const exportarPDF = async (req, res, next) => {
  try {
    const resumen = await getResumenData(req.query);
    const { where, params } = buildFilterQuery(req.query);

    // Obtener los registros de la bitácora
    const sqlBitacora = `
      SELECT ba.id_registro AS id_bitacora, ba.tipo_movimiento, ba.placas_verificadas, ba.observaciones,
             TO_CHAR(ba.fecha_hora_escaneo AT TIME ZONE '${TIMEZONE}', 'YYYY-MM-DD HH24:MI:SS') AS fecha_hora,
             u.nombre_completo AS guardia_nombre,
             v.nombre_completo AS visitante_nombre, v.tipo_visitante,
             viv.calle, viv.numero_exterior
      FROM bitacora_accesos ba
      LEFT JOIN usuarios u ON ba.id_guardia = u.id_usuario
      LEFT JOIN pases_qr p ON ba.id_pase = p.id_pase
      LEFT JOIN visitantes v ON p.id_visitante = v.id_visitante
      LEFT JOIN viviendas viv ON p.id_vivienda = viv.id_vivienda
      ${where}
      ORDER BY ba.fecha_hora_escaneo DESC
      LIMIT 100
    `;
    const bitacoraRes = await query(sqlBitacora, params);

    const doc = new PDFDocument({ margin: 40, size: 'LETTER' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="reporte_analitica_${Date.now()}.pdf"`
    );

    doc.pipe(res);

    // --- ENCABEZADO ---
    doc.fontSize(20).font('Helvetica-Bold').text('PrivadaPass - Reporte de Accesos y Analítica', { align: 'center' });
    doc.moveDown(0.3);
    doc.fontSize(10).font('Helvetica').fillColor('#666666').text(
      `Generado: ${new Date().toLocaleString('es-MX', { timeZone: TIMEZONE })} (${TIMEZONE})`,
      { align: 'center' }
    );
    doc.moveDown(1);
    doc.strokeColor('#cccccc').lineWidth(1).moveTo(40, doc.y).lineTo(570, doc.y).stroke();
    doc.moveDown(1);

    // --- SECCIÓN 1: RESUMEN GENERAL ---
    doc.fontSize(14).font('Helvetica-Bold').fillColor('#111111').text('1. Resumen de Actividad');
    doc.moveDown(0.5);

    doc.fontSize(10).font('Helvetica');
    doc.text(`Total de entradas analizadas: ${resumen.total_entradas}`);
    resumen.movimientos_resumen.forEach((m) => {
      doc.text(`- ${m.tipo_movimiento}: ${m.total}`);
    });
    doc.moveDown(1);

    // --- SECCIÓN 2: DISTRIBUCIÓN POR CATEGORÍA ---
    doc.fontSize(14).font('Helvetica-Bold').text('2. Distribución por Categoría de Visitante');
    doc.moveDown(0.5);

    doc.fontSize(10).font('Helvetica');
    if (resumen.por_categoria.length === 0) {
      doc.text('Sin registros de visitantes en el período seleccionado.');
    } else {
      resumen.por_categoria.forEach((cat) => {
        doc.text(`• ${cat.tipo_visitante}: ${cat.total} entradas (${cat.porcentaje}%)`);
      });
    }
    doc.moveDown(1);

    // --- SECCIÓN 3: ENTRADAS POR DÍA DE LA SEMANA ---
    doc.fontSize(14).font('Helvetica-Bold').text('3. Entradas por Día de la Semana');
    doc.moveDown(0.5);
    doc.fontSize(10).font('Helvetica');
    const diasTexto = resumen.por_dia.map((d) => `${d.dia}: ${d.total}`).join(' | ');
    doc.text(diasTexto);
    doc.moveDown(1.5);

    // --- SECCIÓN 4: TABLA DE BITÁCORA ---
    doc.fontSize(14).font('Helvetica-Bold').text('4. Detalle de Bitácora de Accesos (Últimos registros)');
    doc.moveDown(0.5);

    const startX = 40;
    let currentY = doc.y;

    // Encabezado de la tabla
    doc.rect(startX, currentY, 530, 20).fill('#2c3e50');
    doc.fillColor('#ffffff').fontSize(8).font('Helvetica-Bold');
    doc.text('Fecha / Hora', startX + 5, currentY + 6, { width: 95 });
    doc.text('Tipo', startX + 105, currentY + 6, { width: 55 });
    doc.text('Visitante', startX + 165, currentY + 6, { width: 100 });
    doc.text('Categoría', startX + 270, currentY + 6, { width: 75 });
    doc.text('Vivienda', startX + 350, currentY + 6, { width: 85 });
    doc.text('Guardia', startX + 440, currentY + 6, { width: 90 });

    currentY += 20;

    // Filas de la tabla
    doc.font('Helvetica').fontSize(8);
    bitacoraRes.rows.forEach((row, i) => {
      // Salto de página si se acerca al final
      if (currentY > 710) {
        doc.addPage();
        currentY = 40;
        // Dibujar encabezado en nueva página
        doc.rect(startX, currentY, 530, 20).fill('#2c3e50');
        doc.fillColor('#ffffff').fontSize(8).font('Helvetica-Bold');
        doc.text('Fecha / Hora', startX + 5, currentY + 6, { width: 95 });
        doc.text('Tipo', startX + 105, currentY + 6, { width: 55 });
        doc.text('Visitante', startX + 165, currentY + 6, { width: 100 });
        doc.text('Categoría', startX + 270, currentY + 6, { width: 75 });
        doc.text('Vivienda', startX + 350, currentY + 6, { width: 85 });
        doc.text('Guardia', startX + 440, currentY + 6, { width: 90 });
        currentY += 20;
        doc.font('Helvetica').fontSize(8);
      }

      const bgColor = i % 2 === 0 ? '#f8f9fa' : '#ffffff';
      doc.rect(startX, currentY, 530, 18).fill(bgColor);

      const textColor = row.tipo_movimiento === 'DENEGADO' ? '#c0392b' : '#222222';
      doc.fillColor(textColor);

      doc.text(row.fecha_hora || '-', startX + 5, currentY + 5, { width: 95, height: 12, ellipsis: true });
      doc.text(row.tipo_movimiento || '-', startX + 105, currentY + 5, { width: 55, height: 12 });
      doc.text(row.visitante_nombre || '-', startX + 165, currentY + 5, { width: 100, height: 12, ellipsis: true });
      doc.text(row.tipo_visitante || '-', startX + 270, currentY + 5, { width: 75, height: 12, ellipsis: true });
      doc.text(
        row.calle ? `${row.calle} #${row.numero_exterior}` : '-',
        startX + 350,
        currentY + 5,
        { width: 85, height: 12, ellipsis: true }
      );
      doc.text(row.guardia_nombre || '-', startX + 440, currentY + 5, { width: 90, height: 12, ellipsis: true });

      currentY += 18;
    });

    doc.end();
  } catch (error) {
    next(error);
  }
};

export default {
  getResumen,
  exportarPDF,
};
