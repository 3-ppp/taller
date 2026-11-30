# Feature 1: Foro de dudas (`features/dudas/`)

Un espacio para hacer preguntas sobre las clases, responder entre compañeros y marcar una duda como resuelta.

## Reparto de tareas

### Persona A — Datos + API (`schema.sql` y `routes.js`)
1. Crear las tablas `dudas` y `duda_respuestas` en `schema.sql` (relación 1 a N con `on delete cascade`).
2. Implementar los endpoints definidos en `CONTRACT.md` usando `db.query` con parámetros (`$1, $2`).
3. Validar título, detalle, clase permitida y longitud de texto.
4. Controlar permisos en `PATCH /api/f/dudas/:id/resolver`: solo el autor de la duda o el docente (`admin`) puede marcarla resuelta.
5. Opcional: llamar a `broadcast(...)` al crear una duda nueva para que aparezca en la pantalla de clase.

### Persona B — Frontend + UX (`panel.js` y `panel.css`)
1. Crear `panel.js` exportando `mount({ root, api, h, me, feature })` (usando `h()`, sin `innerHTML`).
2. Mostrar barra de filtros: por clase (`Todas`, `Clase 1`, `Clase 2`, `Clase 3`, `General`) y por estado (`Todas`, `Abiertas`, `Resueltas`).
3. Mostrar el formulario para abrir una duda nueva y la lista de dudas con sus respuestas desplegables.
4. Permitir responder a una duda y, si `me.id === duda.user_id || me.role === "admin"`, mostrar el botón "Marcar como resuelta".
5. Estilizar estados (`Abierta` / `Resuelta`, respuestas destacadas) en `panel.css` bajo `[data-feature="dudas"]`.

## Cómo probar en local

1. Corré `npm start` en la raíz del proyecto y abrí `http://localhost:3000`.
2. Iniciá sesión con `ana@taller.local` (clave `curso1234`) y probá crear una duda.
3. Abrí una ventana de incógnito como `juan@taller.local` (clave `curso1234`): respondé a la duda de Ana y verificá que Juan **no** pueda marcarla como resuelta (error `403`), pero Ana sí.
4. En navegador entrá a `http://localhost:3000/#/f/dudas`.

## Lista de verificación

- [ ] `CONTRACT.md` revisado y acordado entre A y B
- [ ] Persona A: `schema.sql` y `routes.js` creados, probados y subidos en PR Backend
- [ ] Persona B: `panel.js` y `panel.css` conectados a la API real y subidos en PR Frontend
- [ ] Probado flujo completo con dos usuarios distintos (`ana` y `juan`)
