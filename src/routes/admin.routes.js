/**
 * RUTAS: /admin (página protegida)
 */
import { Router } from 'express';
import { showDashboard } from '../controllers/admin.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

router.get('/', requireAuth, showDashboard);

export default router;
