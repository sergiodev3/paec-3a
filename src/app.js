/**
 * app.js: ARMA la aplicación (no la arranca).
 *
 * Aquí se registran, EN ORDEN, todas las piezas por las que pasa una petición:
 *
 *   petición → parsers (JSON/form) → sesión → archivos estáticos → rutas
 *            → 404 (si nada respondió) → manejador de errores → respuesta
 *
 * Separar app.js de server.js permite probar la app sin abrir un puerto.
 */
import express from 'express';
import session from 'express-session';
import { fileURLToPath } from 'node:url';

import responsesRoutes from './routes/responses.routes.js';
import authRoutes from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import { SESSION_COOKIE_NAME } from './controllers/auth.controller.js';
import { notFound } from './middlewares/notFound.js';
import { errorHandler } from './middlewares/errorHandler.js';

const FRONTEND_DIR = fileURLToPath(new URL('../frontend', import.meta.url));

export function createApp() {
  const app = express();

  // 1. Leer el cuerpo de las peticiones (JSON y formularios HTML clásicos).
  app.use(express.json({ limit: '10kb' }));
  app.use(express.urlencoded({ extended: false, limit: '10kb' }));

  // 2. Sesiones: guardan en el servidor quién inició sesión.
  //    MemoryStore (el de por defecto) se borra al reiniciar el servidor;
  //    suficiente para clase, no para producción.
  app.use(
    session({
      name: SESSION_COOKIE_NAME,
      secret: process.env.SESSION_SECRET,
      resave: false,
      saveUninitialized: false, // No crear sesión hasta que alguien inicie sesión.
      cookie: {
        httpOnly: true, // JavaScript del navegador no puede leer la cookie.
        sameSite: 'lax', // Otros sitios no pueden enviar formularios usando tu sesión.
        secure: process.env.NODE_ENV === 'production', // Solo HTTPS en producción.
        maxAge: 1000 * 60 * 60, // 1 hora.
      },
    }),
  );

  // 3. Archivos públicos: páginas, estilos, imágenes y scripts del sitio.
  app.use(express.static(FRONTEND_DIR));

  // 4. Rutas de la API y de la vista admin.
  app.use('/api/auth', authRoutes);
  app.use('/api/responses', responsesRoutes);
  app.use('/admin', adminRoutes);

  // 5. Si nada respondió: 404. Después, el manejador de errores (siempre al final).
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
