/**
 * MIDDLEWARE: Manejo centralizado de errores.
 *
 * Express reconoce un middleware de errores porque recibe 4 parámetros
 * (err, req, res, next). Todos los errores del sistema terminan aquí y
 * se responden con el mismo formato:
 *
 *   { "error": { "status": 400, "message": "...", "details": { ... } } }
 */
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  // express.json() lanza este error cuando el cuerpo no es JSON válido.
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: { status: 400, message: 'El cuerpo de la petición no es JSON válido.' },
    });
  }

  let status = Number(err.status ?? err.statusCode ?? 500);
  if (!Number.isInteger(status) || status < 400 || status > 599) status = 500;

  // Los errores 5xx son fallas nuestras: se registran en consola y NO se
  // muestran al usuario (podrían revelar rutas, código o datos internos).
  if (status >= 500) console.error(err);

  const body = {
    status,
    message: status >= 500 ? 'Error interno del servidor.' : err.message,
  };
  if (err.details && status < 500) body.details = err.details;

  res.status(status).json({ error: body });
}
