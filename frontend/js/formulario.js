/**
 * formulario.js: envía la encuesta a la API (POST /api/responses).
 *
 * Flujo:
 *  1. Validar en el navegador (respuesta rápida para el usuario).
 *  2. Enviar como JSON con fetch.
 *  3. Leer el código HTTP de la respuesta:
 *       201 → guardado
 *       400 → el servidor encontró errores (los mostramos en cada campo)
 *       otro → error inesperado
 */
const form = document.getElementById('form-encuesta');
const statusBox = document.getElementById('estado');
const comment = document.getElementById('comentario');
const counter = document.getElementById('contador');
const submitButton = form.querySelector('button[type="submit"]');

const FIELDS = ['semestre', 'traslado', 'momento', 'miedo', 'conoceIncidente', 'sabeNumero', 'comentario'];
const REQUIRED = {
  semestre: 'Elige tu semestre.',
  traslado: 'Elige cómo llegas al plantel.',
  momento: 'Elige en qué momento sientes más riesgo.',
  miedo: 'Responde si has sentido miedo.',
  conoceIncidente: 'Responde si conoces a alguien a quien hayan robado o agredido.',
  sabeNumero: 'Responde si sabes a qué número llamar.',
};
const COMMENT_MAX = 200;

comment.addEventListener('input', () => {
  counter.textContent = `${comment.value.length} / ${COMMENT_MAX}`;
});

function readForm() {
  const formData = new FormData(form);
  const data = {};
  for (const field of FIELDS) data[field] = (formData.get(field) ?? '').toString().trim();
  return data;
}

function validate(data) {
  const errors = {};
  for (const [field, message] of Object.entries(REQUIRED)) {
    if (!data[field]) errors[field] = message;
  }
  if (data.comentario.length > COMMENT_MAX) errors.comentario = `Máximo ${COMMENT_MAX} caracteres.`;
  return errors;
}

function showErrors(errors) {
  for (const field of FIELDS) {
    const box = document.getElementById(`err-${field}`);
    const message = errors[field];
    box.textContent = message ?? '';
    box.hidden = !message;

    // Marca el control (select/textarea) o los radios del grupo.
    const controls = form.querySelectorAll(`[name="${field}"]`);
    controls.forEach((control) => control.setAttribute('aria-invalid', message ? 'true' : 'false'));
  }

  const first = FIELDS.find((field) => errors[field]);
  if (first) form.querySelector(`[name="${first}"]`)?.focus();
}

function setStatus(message) {
  statusBox.textContent = message;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  setStatus('');

  const data = readForm();
  const errors = validate(data);
  showErrors(errors);
  if (Object.keys(errors).length > 0) {
    setStatus('Revisa los campos marcados.');
    return;
  }

  submitButton.disabled = true;
  try {
    const response = await fetch('/api/responses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (response.status === 201) {
      form.reset();
      counter.textContent = `0 / ${COMMENT_MAX}`;
      showErrors({});
      setStatus('¡Gracias! Tu respuesta se guardó.');
      return;
    }

    const body = await response.json().catch(() => ({}));
    if (response.status === 400 && body.error?.details) {
      showErrors(body.error.details);
    }
    setStatus(body.error?.message ?? `No se pudo guardar (error ${response.status}).`);
  } catch {
    // fetch solo lanza error si no hubo respuesta: servidor apagado o sin red.
    setStatus('No hay conexión con el servidor. Intenta más tarde.');
  } finally {
    submitButton.disabled = false;
  }
});
