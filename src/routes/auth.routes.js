/**
 * RUTAS: /api/auth
 */
import { Router } from 'express';
import { login, logout, sessionStatus } from '../controllers/auth.controller.js';

const router = Router();

router.post('/login', login);
router.post('/logout', logout);
router.get('/session', sessionStatus);

export default router;
