import { Router } from 'express';
import { getAlertas } from '../controllers/alertas.controller.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.js';

const router = Router();

// Todas las rutas requieren verificarToken
router.use(verificarToken);

// GET /api/alertas: GUARDIA y ADMIN
router.get('/', permitirRoles('GUARDIA', 'ADMIN'), getAlertas);

export default router;
