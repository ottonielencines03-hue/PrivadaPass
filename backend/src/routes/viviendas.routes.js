import { Router } from 'express';
import {
  getViviendas,
  createVivienda,
  updateVivienda,
  updateEstatusVivienda,
} from '../controllers/viviendas.controller.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.js';

const router = Router();

// Todas las rutas de viviendas requieren verificarToken
router.use(verificarToken);

// GET /api/viviendas: ADMIN, GUARDIA y RESIDENTE
router.get('/', permitirRoles('ADMIN', 'GUARDIA', 'RESIDENTE'), getViviendas);

// POST /api/viviendas: Solo ADMIN
router.post('/', permitirRoles('ADMIN'), createVivienda);

// PUT /api/viviendas/:id: Solo ADMIN
router.put('/:id', permitirRoles('ADMIN'), updateVivienda);

// PATCH /api/viviendas/:id/estatus: Solo ADMIN
router.patch('/:id/estatus', permitirRoles('ADMIN'), updateEstatusVivienda);

export default router;
