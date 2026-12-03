import { Router } from 'express';
import { getVisitantes, updateVetoVisitante } from '../controllers/visitantes.controller.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.js';

const router = Router();

// Todas las rutas de visitantes requieren verificarToken
router.use(verificarToken);

// GET /api/visitantes: ADMIN y GUARDIA
router.get('/', permitirRoles('ADMIN', 'GUARDIA'), getVisitantes);

// PATCH /api/visitantes/:id/veto: Solo ADMIN
router.patch('/:id/veto', permitirRoles('ADMIN'), updateVetoVisitante);

export default router;
