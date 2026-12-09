/**
 * MIDDLEWARE: Ruta no encontrada (404).
 *
 * Se registra DESPUÉS de todas las rutas. Si la petición llegó hasta aquí,
 * es porque ninguna ruta ni archivo estático la atendió.
 */
import { HttpError } from '../utils/HttpError.js';

export function notFound(req, res, next) {
  next(new HttpError(404, `No existe la ruta ${req.method} ${req.originalUrl}`));
}
