import { Router } from 'express';
import { getUsuarios, updateActivoUsuario } from '../controllers/usuarios.controller.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.js';

const router = Router();

// Todas las rutas de usuarios requieren ser ADMIN
router.use(verificarToken, permitirRoles('ADMIN'));

// GET /api/usuarios
router.get('/', getUsuarios);

// PATCH /api/usuarios/:id/activo
router.patch('/:id/activo', updateActivoUsuario);

export default router;
