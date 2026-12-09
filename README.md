# Cuidémonos · Encuesta con API REST (Express + MVC)

Sitio informativo del proyecto PAEC con una **encuesta anónima** que se guarda en un servidor
y un **panel de administración protegido** para ver, filtrar y graficar los resultados.

Es un proyecto **didáctico**: está pensado para entender cómo se organiza un backend con el
patrón **MVC**, cómo funciona una **API REST** con sus **códigos HTTP** y cómo se protege una
ruta con una **sesión** sencilla (sin OAuth ni JWT).

---

## Inicio rápido

Requisitos: **Node.js 20.12 o superior** (`node --version`).

```bash
# 1. Instalar dependencias
npm install

# 2. Crear el archivo de configuración a partir del ejemplo
cp .env.example .env        # En Windows (PowerShell): Copy-Item .env.example .env

# 3. Arrancar el servidor (se reinicia solo al guardar cambios)
npm run dev
```

Abre en el navegador:

| Página | URL |
|--------|-----|
| Sitio | http://localhost:3000 |
| Encuesta | http://localhost:3000/formulario.html |
| Login admin | http://localhost:3000/login.html |
| Panel admin (protegido) | http://localhost:3000/admin |

Credenciales por defecto (cámbialas en `.env`): usuario `useradmin`, contraseña `password`.

---

## Estructura del proyecto

```text
paec/
├── .env.example          ← plantilla de configuración (sí se sube al repo)
├── .env                  ← configuración real con contraseñas (NO se sube)
├── package.json
├── frontend/             ← archivos PÚBLICOS: cualquiera puede verlos
│   ├── index.html, formulario.html, login.html, ...
│   ├── css/              ← estilos (estilos.css, formulario.css, admin.css)
│   ├── js/               ← formulario.js, login.js, admin.js
│   └── img/
└── src/                  ← el BACKEND (servidor)
    ├── server.js         ← arranca: carga .env y abre el puerto
    ├── app.js            ← arma la app: middlewares + rutas + errores
    ├── routes/           ← qué URL va a qué controlador
    ├── controllers/      ← qué hacer con cada petición y qué responder
    ├── models/           ← reglas de los datos y acceso al archivo JSON
    ├── middlewares/      ← funciones que se ejecutan antes/después (auth, 404, errores)
    ├── data/             ← responses.json: nuestra "base de datos"
    ├── views/            ← admin.html: vista PRIVADA (fuera de frontend/ a propósito)
    └── utils/            ← HttpError: un error que lleva su código HTTP
```

> **¿Por qué `admin.html` no está en `frontend/`?** Todo lo que está en `frontend/` se sirve
> a cualquiera. Si la vista admin estuviera ahí, bastaría con escribir `/admin.html` para verla.
> En `src/views/` solo se puede llegar por la ruta `/admin`, que pasa por el guardia `requireAuth`.

---

## La arquitectura MVC en este proyecto

MVC separa el código según **su responsabilidad**. Piensa en un restaurante:

| Pieza | Analogía | En este proyecto | Archivo |
|-------|----------|------------------|---------|
| **Ruta** | El menú: qué puedes pedir | `POST /api/responses` | `routes/responses.routes.js` |
| **Middleware** | El guardia de la puerta | ¿Tiene sesión de admin? | `middlewares/requireAuth.js` |
| **Controlador** | El mesero: toma el pedido y lo entrega | Valida, pide al modelo, responde `201` | `controllers/responses.controller.js` |
| **Modelo** | La cocina: sabe preparar y guardar | Reglas de validación y lectura/escritura del JSON | `models/response.model.js` |
| **Vista** | El plato servido | Páginas HTML y JSON de respuesta | `frontend/`, `views/admin.html` |

La regla de oro: **cada capa solo habla con la de al lado**. El controlador no sabe que los
datos viven en un archivo JSON; si mañana usamos una base de datos real, solo cambia el modelo.

### Recorrido de una petición

Así viaja el envío de la encuesta desde el navegador hasta el archivo JSON:

```text
Navegador (formulario.js)
   │  POST /api/responses   { "semestre": "3", "traslado": "a-pie", ... }
   ▼
app.js ── express.json()   convierte el cuerpo a objeto JS (si no es JSON válido → 400)
   │
   ▼
routes/responses.routes.js   router.post('/', createResponse)
   │
   ▼
controllers/responses.controller.js
   │  1. ¿Es JSON?                 no → 415
   │  2. Response.validateResponse  errores → 400 con detalle por campo
   │  3. Response.create(data)
   ▼
models/response.model.js   agrega id y fecha → escribe data/responses.json
   │
   ▼
Respuesta:  201 Created  + el registro guardado en JSON
```

Si algo falla en cualquier punto, el error viaja a `middlewares/errorHandler.js`, que siempre
responde con el mismo formato:

```json
{ "error": { "status": 400, "message": "Revisa los campos marcados.", "details": { "semestre": "Elige tu semestre." } } }
```

---

## API REST

| Método | Ruta | Protegida | Qué hace | Códigos posibles |
|--------|------|:---------:|----------|------------------|
| `POST` | `/api/responses` | No | Guarda una respuesta de la encuesta | `201`, `400`, `415` |
| `GET` | `/api/responses` | Sí | Lista respuestas (acepta filtros) | `200`, `400`, `401` |
| `GET` | `/api/responses/summary` | Sí | Conteos por pregunta para las gráficas | `200`, `400`, `401` |
| `GET` | `/api/responses/:id` | Sí | Una respuesta por id | `200`, `401`, `404` |
| `DELETE` | `/api/responses/:id` | Sí | Elimina una respuesta | `204`, `401`, `404` |
| `POST` | `/api/auth/login` | No | Inicia sesión | `200`, `400`, `401` |
| `POST` | `/api/auth/logout` | No | Cierra sesión | `204` |
| `GET` | `/api/auth/session` | No | ¿Hay sesión activa? | `200` |
| `GET` | `/admin` | Sí | Página del panel | `200`, o `302` al login |

### Filtros (query string)

Todos son opcionales y se combinan: `/api/responses?semestre=3&miedo=si&desde=2026-12-01`

| Parámetro | Valores |
|-----------|---------|
| `semestre` | `1` a `6` |
| `traslado` | `a-pie`, `transporte-publico`, `vehiculo`, `bicicleta`, `otro` |
| `momento` | `entrada`, `salida`, `ambos`, `ninguno` |
| `miedo`, `conoceIncidente`, `sabeNumero` | `si`, `no` |
| `desde`, `hasta` | Fecha ISO, por ejemplo `2026-12-01` o `2026-12-01T06:00:00.000Z` |

Un valor desconocido responde `400` con el detalle del filtro inválido.

### Códigos HTTP usados

| Código | Nombre | Cuándo lo devolvemos |
|--------|--------|----------------------|
| `200` | OK | Lectura correcta, login correcto |
| `201` | Created | Se guardó una respuesta nueva (incluye cabecera `Location`) |
| `204` | No Content | Se eliminó algo o se cerró sesión: no hay nada que devolver |
| `302` | Found (redirección) | Quisiste ver `/admin` sin sesión → te mandamos al login |
| `400` | Bad Request | Datos inválidos o JSON mal formado |
| `401` | Unauthorized | Credenciales incorrectas, o pediste datos protegidos sin sesión |
| `404` | Not Found | La ruta o el id no existen |
| `415` | Unsupported Media Type | Enviaste el cuerpo sin `Content-Type: application/json` |
| `500` | Internal Server Error | Falla nuestra (por ejemplo, el JSON de datos está dañado) |

> **Regla práctica:** `4xx` = el cliente se equivocó · `5xx` = el servidor se equivocó.
> En los `500` nunca mostramos el detalle al usuario (podría revelar información interna);
> se imprime en la consola del servidor.

### Probar la API sin navegador

```bash
# Crear una respuesta → 201
curl -i -X POST http://localhost:3000/api/responses \
  -H "Content-Type: application/json" \
  -d '{"semestre":"3","traslado":"a-pie","momento":"salida","miedo":"si","conoceIncidente":"no","sabeNumero":"si"}'

# Leer sin sesión → 401
curl -i http://localhost:3000/api/responses

# Iniciar sesión guardando la cookie, y después leer → 200
curl -i -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" -d '{"user":"useradmin","password":"password"}'
curl -i -b cookies.txt "http://localhost:3000/api/responses?miedo=si"
```

> En PowerShell usa `curl.exe` en lugar de `curl`, o prueba con la extensión Thunder Client / Postman.

---

## Autenticación sencilla con sesión

No usamos OAuth ni JWT. La idea es la más básica que existe:

```text
1. login.html envía { user, password }  ──►  POST /api/auth/login
2. El controlador compara con ADMIN_USER y ADMIN_PASSWORD del .env
      ✗ no coinciden → 401
      ✓ coinciden    → req.session.isAdmin = true  → 200 { redirectTo: "/admin" }
3. express-session guarda la sesión EN EL SERVIDOR y manda al navegador
   una cookie "paec.sid" que solo contiene un identificador.
4. login.js redirige a /admin. El navegador manda la cookie automáticamente.
5. requireAuth revisa req.session.isAdmin:
      ✓ true → deja pasar
      ✗ no   → /admin redirige al login (302) · /api/... responde 401
6. "Cerrar sesión" → POST /api/auth/logout → la sesión se destruye (204).
```

Detalles de seguridad que sí aplicamos (y por qué):

| Medida | Dónde | Por qué |
|--------|-------|---------|
| Credenciales en `.env`, fuera del repo | `.gitignore` | Las contraseñas nunca deben subirse a GitHub |
| Cookie `httpOnly` | `app.js` | JavaScript del navegador no puede robar la cookie |
| Cookie `sameSite: 'lax'` | `app.js` | Otro sitio no puede hacer peticiones con tu sesión |
| `req.session.regenerate()` al entrar | `auth.controller.js` | Evita reutilizar un id de sesión anterior (fijación de sesión) |
| Comparación en tiempo constante | `auth.controller.js` | Medir tiempos de respuesta no revela la contraseña |
| Mismo mensaje si falla usuario o contraseña | `auth.controller.js` | No ayudamos a adivinar qué usuarios existen |
| `Cache-Control: no-store` en `/admin` | `admin.controller.js` | Tras cerrar sesión, "Atrás" no muestra datos guardados |
| `textContent` en lugar de `innerHTML` | `admin.js` | Un comentario con HTML no se ejecuta en el panel |

---

## La "base de datos" JSON

`src/data/responses.json` es un arreglo. Cada respuesta se ve así:

```json
{
  "id": "7916e03e-d75e-44b7-adf5-dfe5448c17f2",
  "fecha": "2026-12-07T18:30:00.000Z",
  "semestre": 3,
  "traslado": "a-pie",
  "momento": "salida",
  "miedo": "si",
  "conoceIncidente": "no",
  "sabeNumero": "si",
  "comentario": "Más alumbrado en la calle"
}
```

- `id` y `fecha` los pone el **servidor**, nunca el cliente.
- El modelo usa una **cola de escritura**: si dos personas envían al mismo tiempo, las
  escrituras se hacen una por una y ninguna respuesta se pierde.
- Para empezar de cero, deja el archivo con `[]`.

---

## Panel de administración

En `/admin` puedes:

- **Filtrar** por semestre, traslado, momento, cada pregunta de sí/no y rango de fechas.
- Ver **indicadores**: total de respuestas y porcentaje de "sí" en cada pregunta.
- Ver **gráficas** (Chart.js): sí/no por pregunta, respuestas por semestre, por traslado y por momento.
- Consultar la **tabla resumen** y la **tabla de respuestas**, quitar respuestas y **descargar el JSON** filtrado.

> Las gráficas cargan Chart.js desde internet (CDN). Sin conexión, el panel sigue
> funcionando con las tablas.

---

## Limitaciones (a propósito, por ser un ejemplo)

| Limitación | En un proyecto real usarías |
|------------|-----------------------------|
| Un solo usuario admin en `.env` | Tabla de usuarios con contraseñas cifradas (bcrypt/argon2) |
| Sesiones en memoria: se pierden al reiniciar | Un almacén de sesiones (Redis, base de datos) |
| Archivo JSON como base de datos | SQLite, PostgreSQL, MongoDB... |
| Sin límite de intentos de login | Rate limiting (por ejemplo `express-rate-limit`) |
| HTTP sin cifrar en desarrollo | HTTPS (la cookie se marca `secure` con `NODE_ENV=production`) |

---

## Ejercicios sugeridos

1. Agrega una pregunta nueva al formulario y recórrela por todas las capas: HTML → `formulario.js` → modelo (`OPTIONS`) → panel admin.
2. Crea `PUT /api/responses/:id` para editar una respuesta. ¿Qué códigos debería devolver?
3. Agrega una gráfica de "momento de riesgo" separada por semestre.
4. Cambia el modelo para guardar en SQLite sin tocar controladores ni rutas. ¿Qué archivos cambiaron?
5. Limita el login a 5 intentos por minuto y responde `429 Too Many Requests`.
