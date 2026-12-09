/**
 * admin.js: consume la API protegida y dibuja tabla, indicadores y gráficas.
 *
 *   GET    /api/responses?filtros          → lista de respuestas
 *   GET    /api/responses/summary?filtros  → conteos para las gráficas
 *   DELETE /api/responses/:id              → quitar una respuesta
 *   POST   /api/auth/logout                → cerrar sesión
 *
 * Si la API responde 401 (la sesión expiró), regresamos al login.
 */
const LABELS = {
  traslado: {
    'a-pie': 'A pie',
    'transporte-publico': 'Transporte público',
    vehiculo: 'Vehículo particular',
    bicicleta: 'Bicicleta',
    otro: 'Otro',
  },
  momento: { entrada: 'Al entrar', salida: 'Al salir', ambos: 'En ambos', ninguno: 'En ninguno' },
  semestre: { 1: '1.º', 2: '2.º', 3: '3.º', 4: '4.º', 5: '5.º', 6: '6.º' },
  siNo: { si: 'Sí', no: 'No' },
};
const YES_NO_QUESTIONS = {
  miedo: '¿Ha sentido miedo?',
  conoceIncidente: '¿Conoce un incidente?',
  sabeNumero: '¿Sabe a qué número llamar?',
};

// Colores de las gráficas (paleta validada para daltonismo). Sí = azul, No = naranja.
const COLOR = { serie1: '#257de0', serie2: '#f47230', texto: '#666666', rejilla: '#e5e7eb', superficie: '#ffffff' };

const filtersForm = document.getElementById('form-filtros');
const statusBox = document.getElementById('estado');
const tableBody = document.getElementById('cuerpo-respuestas');
const summaryBody = document.getElementById('cuerpo-resumen');
const charts = {};
let currentResponses = [];

/* ------------------------------------------------------------------ */
/* Comunicación con la API                                             */
/* ------------------------------------------------------------------ */

async function api(url, options = {}) {
  const response = await fetch(url, options);
  if (response.status === 401) {
    window.location.assign('/login.html');
    throw new Error('Sesión expirada.');
  }
  if (response.status === 204) return null;

  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message ?? `Error ${response.status}`);
  return body;
}

/** Convierte el formulario de filtros en "?semestre=3&miedo=si...". */
function buildQuery() {
  const params = new URLSearchParams();
  for (const [key, value] of new FormData(filtersForm)) {
    if (!value) continue;
    if (key === 'desde') params.set(key, new Date(`${value}T00:00:00`).toISOString());
    else if (key === 'hasta') params.set(key, new Date(`${value}T23:59:59.999`).toISOString());
    else params.set(key, value);
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

async function loadData() {
  statusBox.textContent = 'Cargando…';
  try {
    const query = buildQuery();
    const [list, summary] = await Promise.all([
      api(`/api/responses${query}`),
      api(`/api/responses/summary${query}`),
    ]);
    currentResponses = list.data;
    renderTable(list.data);
    renderIndicators(summary);
    renderSummaryTable(summary);
    renderCharts(summary);
    statusBox.textContent = `Mostrando ${summary.total} respuesta(s).`;
  } catch (error) {
    statusBox.textContent = error.message;
  }
}

/* ------------------------------------------------------------------ */
/* Tabla e indicadores                                                 */
/* ------------------------------------------------------------------ */

function cell(text) {
  const td = document.createElement('td');
  td.textContent = text; // textContent (no innerHTML): un comentario malicioso no puede inyectar HTML.
  return td;
}

function renderTable(list) {
  document.getElementById('total-tabla').textContent = list.length;
  tableBody.replaceChildren();

  if (list.length === 0) {
    const row = document.createElement('tr');
    const td = cell('No hay respuestas con estos filtros.');
    td.colSpan = 9;
    td.className = 'vacio';
    row.append(td);
    tableBody.append(row);
    return;
  }

  for (const record of list) {
    const row = document.createElement('tr');
    row.append(
      cell(new Date(record.fecha).toLocaleString('es-MX')),
      cell(record.semestre),
      cell(LABELS.traslado[record.traslado] ?? record.traslado),
      cell(LABELS.momento[record.momento] ?? record.momento),
      cell(LABELS.siNo[record.miedo]),
      cell(LABELS.siNo[record.conoceIncidente]),
      cell(LABELS.siNo[record.sabeNumero]),
      cell(record.comentario || '—'),
    );

    const actions = document.createElement('td');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn-quitar';
    button.textContent = 'Quitar';
    button.addEventListener('click', () => removeResponse(record.id));
    actions.append(button);
    row.append(actions);
    tableBody.append(row);
  }
}

function percent(part, total) {
  return total === 0 ? '0%' : `${Math.round((part / total) * 100)}%`;
}

function renderIndicators(summary) {
  document.getElementById('k-total').textContent = summary.total;
  document.getElementById('k-miedo').textContent = percent(summary.miedo.si, summary.total);
  document.getElementById('k-incidente').textContent = percent(summary.conoceIncidente.si, summary.total);
  document.getElementById('k-numero').textContent = percent(summary.sabeNumero.si, summary.total);
}

function renderSummaryTable(summary) {
  summaryBody.replaceChildren();
  for (const [field, question] of Object.entries(YES_NO_QUESTIONS)) {
    const row = document.createElement('tr');
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = question;
    row.append(th, cell(summary[field].si), cell(summary[field].no));
    summaryBody.append(row);
  }
}

/* ------------------------------------------------------------------ */
/* Gráficas (Chart.js)                                                 */
/* ------------------------------------------------------------------ */

function baseOptions({ horizontal = false, stacked = false, percentAxis = false } = {}) {
  const valueAxis = {
    beginAtZero: true,
    stacked,
    max: percentAxis ? 100 : undefined,
    ticks: { color: COLOR.texto, precision: 0, callback: percentAxis ? (v) => `${v}%` : undefined },
    grid: { color: COLOR.rejilla },
    border: { display: false },
  };
  const categoryAxis = { stacked, ticks: { color: COLOR.texto }, grid: { display: false } };

  return {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: horizontal ? 'y' : 'x',
    scales: horizontal ? { x: valueAxis, y: categoryAxis } : { x: categoryAxis, y: valueAxis },
    plugins: {
      legend: { display: stacked, labels: { color: COLOR.texto, boxWidth: 12 } },
      tooltip: { enabled: true },
    },
  };
}

/** Crea la gráfica la primera vez; después solo actualiza sus datos. */
function drawChart(id, config) {
  if (charts[id]) {
    charts[id].data = config.data;
    charts[id].update();
    return;
  }
  charts[id] = new Chart(document.getElementById(id), config);
}

function singleSeries(id, counts, labels, horizontal = false) {
  drawChart(id, {
    type: 'bar',
    data: {
      labels: Object.keys(counts).map((key) => labels[key] ?? key),
      datasets: [{
        label: 'Respuestas',
        data: Object.values(counts),
        backgroundColor: COLOR.serie1,
        borderRadius: 4,
        maxBarThickness: 36,
      }],
    },
    options: baseOptions({ horizontal }),
  });
}

function renderCharts(summary) {
  if (typeof Chart === 'undefined') {
    statusBox.textContent += ' (Las gráficas no cargaron: revisa tu conexión a internet; la tabla sí está disponible.)';
    return;
  }

  // Sí / No en porcentaje, barras apiladas al 100 %.
  const fields = Object.keys(YES_NO_QUESTIONS);
  const pct = (field, answer) => (summary.total === 0 ? 0 : Math.round((summary[field][answer] / summary.total) * 100));
  const tooltipPercent = { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.x}%` } };
  const segment = { borderColor: COLOR.superficie, borderWidth: 1, borderRadius: 4, borderSkipped: false, maxBarThickness: 36 };

  const yesNoOptions = baseOptions({ horizontal: true, stacked: true, percentAxis: true });
  yesNoOptions.plugins.tooltip = tooltipPercent;
  drawChart('g-sino', {
    type: 'bar',
    data: {
      labels: Object.values(YES_NO_QUESTIONS),
      datasets: [
        { label: 'Sí', data: fields.map((f) => pct(f, 'si')), backgroundColor: COLOR.serie1, ...segment },
        { label: 'No', data: fields.map((f) => pct(f, 'no')), backgroundColor: COLOR.serie2, ...segment },
      ],
    },
    options: yesNoOptions,
  });

  singleSeries('g-semestre', summary.semestre, LABELS.semestre);
  singleSeries('g-traslado', summary.traslado, LABELS.traslado, true);
  singleSeries('g-momento', summary.momento, LABELS.momento);
}

/* ------------------------------------------------------------------ */
/* Acciones                                                            */
/* ------------------------------------------------------------------ */

async function removeResponse(id) {
  if (!window.confirm('¿Quitar esta respuesta? No se puede deshacer.')) return;
  try {
    await api(`/api/responses/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await loadData();
  } catch (error) {
    statusBox.textContent = error.message;
  }
}

function downloadJson() {
  const blob = new Blob([JSON.stringify(currentResponses, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'respuestas.json';
  link.click();
  URL.revokeObjectURL(link.href);
}

filtersForm.addEventListener('submit', (event) => {
  event.preventDefault();
  loadData();
});
// "reset" ocurre ANTES de que el formulario se limpie; esperamos un ciclo.
filtersForm.addEventListener('reset', () => setTimeout(loadData));
document.getElementById('btn-descargar').addEventListener('click', downloadJson);
document.getElementById('btn-salir').addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
  window.location.assign('/login.html');
});

loadData();
