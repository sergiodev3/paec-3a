/**
 * server.js: ARRANCA la aplicación.
 *
 * 1. Carga las variables del archivo .env.
 * 2. Verifica que existan las que necesitamos.
 * 3. Crea la app (app.js) y la pone a escuchar en un puerto.
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ENV_FILE = fileURLToPath(new URL('../.env', import.meta.url));

// process.loadEnvFile() viene incluido en Node 20.12+ (no hace falta instalar dotenv).
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const REQUIRED_VARS = ['ADMIN_USER', 'ADMIN_PASSWORD', 'SESSION_SECRET'];
const missing = REQUIRED_VARS.filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.error(`Faltan variables en .env: ${missing.join(', ')}. Copia .env.example como .env y complétalo.`);
  process.exit(1);
}

// Se importa DESPUÉS de cargar .env para que app.js ya vea las variables.
const { createApp } = await import('./app.js');

const PORT = Number(process.env.PORT) || 3000;
const app = createApp();

const server = app.listen(PORT, () => {
  console.log(`Servidor listo en http://localhost:${PORT}`);
  console.log(`Encuesta:  http://localhost:${PORT}/formulario.html`);
  console.log(`Admin:     http://localhost:${PORT}/admin`);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`El puerto ${PORT} ya está en uso. Cambia PORT en .env o cierra el otro proceso.`);
  } else {
    console.error(error);
  }
  process.exit(1);
});
