/**
 * MIDDLEWARE: Protege rutas que solo puede ver el administrador.
 *
 * Un middleware es una función que se ejecuta ANTES del controlador.
 * Puede dejar pasar la petición (next()) o cortarla.
 *
 * - Si la sesión es de admin → next().
 * - Si es una petición a la API (/api/...) → 401 en JSON.
 * - Si es una página (por ejemplo /admin) → redirige al login.
 */
import { HttpError } from '../utils/HttpError.js';

export function requireAuth(req, res, next) {
  if (req.session?.isAdmin === true) return next();

  if (req.originalUrl.startsWith('/api/')) {
    return next(new HttpError(401, 'Debes iniciar sesión como administrador.'));
  }

  return res.redirect(302, '/login.html');
}
