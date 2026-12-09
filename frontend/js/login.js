/**
 * login.js: envía usuario y contraseña a POST /api/auth/login.
 *
 *   200 → credenciales correctas: el servidor creó la sesión → ir a /admin
 *   400 → faltan datos
 *   401 → usuario o contraseña incorrectos
 */
const form = document.getElementById('form-login');
const statusBox = document.getElementById('estado');

// Si ya hay sesión abierta, no tiene caso volver a pedir credenciales.
fetch('/api/auth/session')
  .then((response) => response.json())
  .then((session) => {
    if (session.authenticated) window.location.assign('/admin');
  })
  .catch(() => {});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  statusBox.textContent = '';

  const user = form.user.value.trim();
  const password = form.password.value;
  if (!user || !password) {
    statusBox.textContent = 'Escribe tu usuario y tu contraseña.';
    return;
  }

  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user, password }),
    });
    const body = await response.json().catch(() => ({}));

    if (response.ok) {
      window.location.assign(body.redirectTo ?? '/admin');
      return;
    }
    statusBox.textContent = body.error?.message ?? `No se pudo iniciar sesión (error ${response.status}).`;
    form.password.value = '';
    form.password.focus();
  } catch {
    statusBox.textContent = 'No hay conexión con el servidor.';
  }
});
