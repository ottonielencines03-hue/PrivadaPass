import { Router } from 'express';
import { escanear, getPresencia, getBitacora } from '../controllers/accesos.controller.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.js';

const router = Router();

// Todas las rutas requieren verificarToken
router.use(verificarToken);

// POST /api/accesos/escanear: Solo GUARDIA
router.post('/escanear', permitirRoles('GUARDIA'), escanear);

// GET /api/accesos/presencia: GUARDIA y ADMIN
router.get('/presencia', permitirRoles('GUARDIA', 'ADMIN'), getPresencia);

// GET /api/accesos/bitacora: ADMIN
router.get('/bitacora', permitirRoles('ADMIN'), getBitacora);

export default router;
