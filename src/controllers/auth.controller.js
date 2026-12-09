/**
 * CONTROLADOR: Autenticación sencilla con sesión.
 *
 * Idea general (sin OAuth ni JWT):
 *  1. El usuario envía usuario y contraseña.
 *  2. Los comparamos con los valores del archivo .env.
 *  3. Si coinciden, marcamos su sesión como "admin" (req.session.isAdmin = true).
 *  4. express-session guarda la sesión en el servidor y le da al navegador
 *     una cookie con un identificador. En cada petición siguiente el navegador
 *     manda esa cookie y así sabemos que ya inició sesión.
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import { HttpError } from '../utils/HttpError.js';

export const SESSION_COOKIE_NAME = 'paec.sid';

/**
 * Compara dos textos en tiempo constante.
 * Un `===` normal se detiene en la primera letra distinta; midiendo cuánto
 * tarda, un atacante podría adivinar la contraseña letra por letra.
 * Convertimos ambos a un hash del mismo tamaño y usamos timingSafeEqual.
 */
function safeEqual(a, b) {
  const hashA = createHash('sha256').update(String(a)).digest();
  const hashB = createHash('sha256').update(String(b)).digest();
  return timingSafeEqual(hashA, hashB);
}

/** POST /api/auth/login  →  200 | 400 | 401 */
export function login(req, res, next) {
  const { user, password } = req.body ?? {};

  if (!user || !password) {
    throw new HttpError(400, 'Escribe tu usuario y tu contraseña.');
  }

  const validUser = safeEqual(user, process.env.ADMIN_USER);
  const validPassword = safeEqual(password, process.env.ADMIN_PASSWORD);
  if (!validUser || !validPassword) {
    // No decimos cuál de los dos falló: así no ayudamos a adivinar usuarios.
    throw new HttpError(401, 'Usuario o contraseña incorrectos.');
  }

  // regenerate() crea una sesión nueva con un id nuevo al iniciar sesión.
  // Evita el ataque de "fijación de sesión" (reusar un id viejo).
  req.session.regenerate((error) => {
    if (error) return next(error);
    req.session.isAdmin = true;
    req.session.user = String(user);
    res.status(200).json({ message: 'Sesión iniciada.', redirectTo: '/admin' });
  });
}

/** POST /api/auth/logout  →  204 */
export function logout(req, res, next) {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie(SESSION_COOKIE_NAME);
    res.status(204).end();
  });
}

/** GET /api/auth/session  →  200 { authenticated, user } */
export function sessionStatus(req, res) {
  const authenticated = req.session?.isAdmin === true;
  res.status(200).json({ authenticated, user: authenticated ? req.session.user : null });
}
