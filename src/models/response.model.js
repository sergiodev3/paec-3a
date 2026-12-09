/**
 * MODELO: Respuesta de la encuesta.
 *
 * El modelo es la única parte del sistema que sabe:
 *  1. Qué forma tiene una respuesta válida (reglas de validación).
 *  2. Dónde y cómo se guardan los datos (aquí, un archivo JSON).
 *
 * Si mañana cambiamos el archivo JSON por una base de datos real,
 * solo cambia este archivo: controladores y rutas quedan igual.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DATA_FILE = fileURLToPath(new URL('../data/responses.json', import.meta.url));

/** Valores permitidos para cada campo del formulario (mismos `value` que formulario.html). */
export const OPTIONS = Object.freeze({
  semestre: ['1', '2', '3', '4', '5', '6'],
  traslado: ['a-pie', 'transporte-publico', 'vehiculo', 'bicicleta', 'otro'],
  momento: ['entrada', 'salida', 'ambos', 'ninguno'],
  miedo: ['si', 'no'],
  conoceIncidente: ['si', 'no'],
  sabeNumero: ['si', 'no'],
});

export const COMMENT_MAX_LENGTH = 200;

const REQUIRED_MESSAGES = {
  semestre: 'Elige tu semestre.',
  traslado: 'Elige cómo llegas al plantel.',
  momento: 'Elige en qué momento sientes más riesgo.',
  miedo: 'Responde si has sentido miedo.',
  conoceIncidente: 'Responde si conoces a alguien a quien hayan robado o agredido.',
  sabeNumero: 'Responde si sabes a qué número llamar.',
};

/* ------------------------------------------------------------------ */
/* Validación                                                          */
/* ------------------------------------------------------------------ */

/**
 * Valida el cuerpo recibido y devuelve solo los campos conocidos.
 * Nunca confíes en lo que manda el navegador: aunque el formulario
 * valide en el cliente, cualquiera puede mandar una petición a mano.
 *
 * @returns {{ data: object|null, errors: object|null }}
 */
export function validateResponse(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = {};
  const data = {};

  for (const [field, allowed] of Object.entries(OPTIONS)) {
    const value = String(input[field] ?? '').trim();
    if (!value) {
      errors[field] = REQUIRED_MESSAGES[field];
    } else if (!allowed.includes(value)) {
      errors[field] = `Valor no permitido. Opciones: ${allowed.join(', ')}.`;
    } else {
      data[field] = value;
    }
  }

  const comment = input.comentario;
  if (comment !== undefined && comment !== null && typeof comment !== 'string') {
    errors.comentario = 'El comentario debe ser texto.';
  } else {
    const text = (comment ?? '').trim();
    if (text.length > COMMENT_MAX_LENGTH) {
      errors.comentario = `Máximo ${COMMENT_MAX_LENGTH} caracteres.`;
    } else {
      data.comentario = text;
    }
  }

  if (Object.keys(errors).length > 0) return { data: null, errors };

  data.semestre = Number(data.semestre);
  return { data, errors: null };
}

/**
 * Convierte los parámetros de la URL (?semestre=3&miedo=si...) en filtros.
 * Un parámetro vacío se ignora; uno con valor desconocido es un error 400.
 *
 * @returns {{ filters: object, errors: object|null }}
 */
export function parseFilters(query = {}) {
  const filters = {};
  const errors = {};

  for (const [field, allowed] of Object.entries(OPTIONS)) {
    const value = query[field];
    if (value === undefined || value === '') continue;
    if (!allowed.includes(String(value))) {
      errors[field] = `Filtro no válido. Opciones: ${allowed.join(', ')}.`;
    } else {
      filters[field] = String(value);
    }
  }

  for (const field of ['desde', 'hasta']) {
    const value = query[field];
    if (value === undefined || value === '') continue;
    const date = new Date(String(value));
    if (Number.isNaN(date.getTime())) {
      errors[field] = 'Fecha no válida. Usa formato ISO, por ejemplo 2026-12-01.';
    } else {
      filters[field] = date;
    }
  }

  return { filters, errors: Object.keys(errors).length > 0 ? errors : null };
}

/* ------------------------------------------------------------------ */
/* Acceso a datos ("base de datos" en un archivo JSON)                 */
/* ------------------------------------------------------------------ */

async function readAll() {
  try {
    const text = await readFile(DATA_FILE, 'utf8');
    const list = JSON.parse(text || '[]');
    if (!Array.isArray(list)) throw new Error('responses.json debe contener un arreglo.');
    return list;
  } catch (error) {
    if (error.code === 'ENOENT') return []; // El archivo aún no existe: no hay datos.
    throw error; // JSON dañado u otro problema: que lo maneje errorHandler (500).
  }
}

async function saveAll(list) {
  await writeFile(DATA_FILE, JSON.stringify(list, null, 2) + '\n', 'utf8');
}

/**
 * Cola de escritura. Si dos personas envían el formulario al mismo tiempo,
 * ambas leerían el archivo, agregarían su respuesta y la última escritura
 * borraría a la otra. La cola hace que las escrituras ocurran una por una.
 */
let writeQueue = Promise.resolve();
function enqueueWrite(task) {
  const run = writeQueue.then(task);
  writeQueue = run.catch(() => {}); // Un error no debe bloquear las siguientes escrituras.
  return run;
}

function matches(record, filters) {
  for (const field of Object.keys(OPTIONS)) {
    if (filters[field] !== undefined && String(record[field]) !== filters[field]) return false;
  }
  const date = new Date(record.fecha);
  if (filters.desde && date < filters.desde) return false;
  if (filters.hasta && date > filters.hasta) return false;
  return true;
}

/** Devuelve las respuestas que cumplen los filtros, de la más reciente a la más antigua. */
export async function findAll(filters = {}) {
  const list = await readAll();
  return list.filter((record) => matches(record, filters)).reverse();
}

export async function findById(id) {
  const list = await readAll();
  return list.find((record) => record.id === id) ?? null;
}

/** Guarda una respuesta YA validada y devuelve el registro con id y fecha. */
export function create(data) {
  return enqueueWrite(async () => {
    const list = await readAll();
    const record = { id: randomUUID(), fecha: new Date().toISOString(), ...data };
    list.push(record);
    await saveAll(list);
    return record;
  });
}

/** Elimina por id. Devuelve true si existía. */
export function remove(id) {
  return enqueueWrite(async () => {
    const list = await readAll();
    const next = list.filter((record) => record.id !== id);
    if (next.length === list.length) return false;
    await saveAll(next);
    return true;
  });
}

/* ------------------------------------------------------------------ */
/* Estadísticas para las gráficas                                      */
/* ------------------------------------------------------------------ */

function countBy(list, field) {
  const counts = Object.fromEntries(OPTIONS[field].map((option) => [option, 0]));
  for (const record of list) {
    const key = String(record[field]);
    if (key in counts) counts[key] += 1;
  }
  return counts;
}

/** Cuenta cuántas respuestas hay por cada opción de cada pregunta. */
export function summarize(list) {
  const summary = { total: list.length };
  for (const field of Object.keys(OPTIONS)) summary[field] = countBy(list, field);
  return summary;
}
