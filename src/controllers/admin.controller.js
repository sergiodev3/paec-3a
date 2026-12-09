/**
 * CONTROLADOR: Vista de administración.
 *
 * La vista admin NO está en la carpeta pública (frontend/), sino en src/views/.
 * Así la única forma de verla es pasar por la ruta /admin, que está protegida
 * por el middleware requireAuth.
 */
import { fileURLToPath } from 'node:url';

const ADMIN_VIEW = fileURLToPath(new URL('../views/admin.html', import.meta.url));

/** GET /admin  →  200 (HTML) */
export function showDashboard(req, res) {
  // no-store: después de cerrar sesión, el botón "Atrás" no debe mostrar la página guardada.
  res.set('Cache-Control', 'no-store');
  res.status(200).sendFile(ADMIN_VIEW);
}
