import { Router } from 'express';
import { login, me, register } from '../controllers/auth.controller.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.js';

const router = Router();

// POST /api/auth/login
router.post('/login', login);

// GET /api/auth/me (requiere token)
router.get('/me', verificarToken, me);

// POST /api/auth/register (solo ADMIN)
router.post('/register', verificarToken, permitirRoles('ADMIN'), register);

export default router;
