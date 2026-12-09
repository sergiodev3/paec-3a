/**
 * CONTROLADOR: Respuestas de la encuesta.
 *
 * Un controlador recibe la petición (req), le pide al modelo lo que necesita
 * y decide qué responder (res): código HTTP + JSON.
 * No sabe nada del archivo JSON; eso es trabajo del modelo.
 *
 * En Express 5, si una función async lanza un error, Express lo manda
 * automáticamente al middleware de errores. Por eso basta con `throw`.
 */
import * as Response from '../models/response.model.js';
import { HttpError } from '../utils/HttpError.js';

function readFiltersOrFail(query) {
  const { filters, errors } = Response.parseFilters(query);
  if (errors) throw new HttpError(400, 'Hay filtros no válidos.', errors);
  return filters;
}

/** POST /api/responses  →  201 Created | 400 | 415 */
export async function createResponse(req, res) {
  if (!req.is('application/json')) {
    throw new HttpError(415, 'Envía los datos como JSON (Content-Type: application/json).');
  }

  const { data, errors } = Response.validateResponse(req.body);
  if (errors) throw new HttpError(400, 'Revisa los campos marcados.', errors);

  const record = await Response.create(data);
  res.status(201).location(`/api/responses/${record.id}`).json(record);
}

/** GET /api/responses?semestre=3&miedo=si...  →  200 | 400 | 401 */
export async function listResponses(req, res) {
  const filters = readFiltersOrFail(req.query);
  const list = await Response.findAll(filters);
  res.status(200).json({ total: list.length, data: list });
}

/** GET /api/responses/summary?...  →  200 | 400 | 401 */
export async function getSummary(req, res) {
  const filters = readFiltersOrFail(req.query);
  const list = await Response.findAll(filters);
  res.status(200).json(Response.summarize(list));
}

/** GET /api/responses/:id  →  200 | 404 | 401 */
export async function getResponse(req, res) {
  const record = await Response.findById(req.params.id);
  if (!record) throw new HttpError(404, 'No existe una respuesta con ese id.');
  res.status(200).json(record);
}

/** DELETE /api/responses/:id  →  204 No Content | 404 | 401 */
export async function deleteResponse(req, res) {
  const removed = await Response.remove(req.params.id);
  if (!removed) throw new HttpError(404, 'No existe una respuesta con ese id.');
  res.status(204).end();
}
