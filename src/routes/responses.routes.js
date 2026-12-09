/**
 * RUTAS: /api/responses
 *
 * Una ruta solo conecta "método + URL" con un controlador
 * (y, si hace falta, con middlewares como requireAuth).
 */
import { Router } from 'express';
import {
  createResponse,
  listResponses,
  getSummary,
  getResponse,
  deleteResponse,
} from '../controllers/responses.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

// Pública: cualquiera puede contestar la encuesta.
router.post('/', createResponse);

// Protegidas: solo el administrador puede leer o borrar respuestas.
router.get('/', requireAuth, listResponses);
router.get('/summary', requireAuth, getSummary); // Antes de '/:id' para que "summary" no se tome como id.
router.get('/:id', requireAuth, getResponse);
router.delete('/:id', requireAuth, deleteResponse);

export default router;
