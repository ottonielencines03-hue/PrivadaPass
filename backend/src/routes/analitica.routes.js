import { Router } from 'express';
import { getResumen, exportarPDF } from '../controllers/analitica.controller.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.js';

const router = Router();

// Todas las rutas de analítica requieren ser ADMIN
router.use(verificarToken, permitirRoles('ADMIN'));

// GET /api/analitica/resumen
router.get('/resumen', getResumen);

// GET /api/analitica/exportar-pdf
router.get('/exportar-pdf', exportarPDF);

export default router;
