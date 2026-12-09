/**
 * Error con código HTTP.
 *
 * Los controladores lanzan `new HttpError(404, 'No encontrado')` y el
 * middleware `errorHandler` lo convierte en una respuesta JSON con ese código.
 * Así ningún controlador tiene que repetir `res.status(...).json(...)` para errores.
 */
export class HttpError extends Error {
  /**
   * @param {number} status  Código HTTP (400, 401, 404, ...).
   * @param {string} message Mensaje para quien consume la API.
   * @param {object} [details] Información extra, por ejemplo errores por campo.
   */
  constructor(status, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
  }
}
