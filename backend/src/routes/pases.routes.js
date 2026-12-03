import { Router } from 'express';
import {
  createPase,
  getMisPases,
  getAllPases,
  cancelarPase,
} from '../controllers/pases.controller.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.js';

const router = Router();

// Todas las rutas de pases requieren verificarToken
router.use(verificarToken);

// GET /api/pases/mis-pases: RESIDENTE
router.get('/mis-pases', permitirRoles('RESIDENTE'), getMisPases);

// GET /api/pases: ADMIN (todos con filtro opcional)
router.get('/', permitirRoles('ADMIN'), getAllPases);

// POST /api/pases: Solo RESIDENTE
router.post('/', permitirRoles('RESIDENTE'), createPase);

// PATCH /api/pases/:id/cancelar: RESIDENTE dueño o ADMIN (verificación fina en controlador)
router.patch('/:id/cancelar', permitirRoles('RESIDENTE', 'ADMIN'), cancelarPase);

export default router;
