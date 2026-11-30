# Feature 3: Banco de recursos (`features/recursos/`)

Recetario colaborativo de mejores prompts, herramientas y guías útiles que cada estudiante comparte con el grupo.

## Reparto de tareas

### Persona A — Datos + API (`schema.sql` y `routes.js`)
1. Crear las tablas `recursos` y `recurso_votos` (`unique(recurso_id, user_id)`) en `schema.sql`.
2. Implementar `GET /api/f/recursos?q=&categoria=` filtrando por texto (`ILIKE`) y por categoría cuando se envíen en la query string.
3. Implementar `POST /api/f/recursos` validando categoría (`prompt`, `herramienta`, `guia`), título, contenido y URL opcional (`https://...` o `http://...`).
4. Implementar `POST /api/f/recursos/:id/util` como toggle: si ya votó, borra el voto; si no votó, lo inserta, devolviendo `{ util: boolean, votos: number }`.
5. Implementar `DELETE /api/f/recursos/:id` dejando borrar solo al autor o al docente (`admin`).

### Persona B — Frontend + UX (`panel.js` y `panel.css`)
1. Crear `panel.js` exportando `mount({ root, api, h, me, feature })` (usando `h()`, sin `innerHTML`).
2. Armar barra de búsqueda por texto (`q`) y selector/botones de categoría (`Todas`, `Prompt`, `Herramienta`, `Guía`).
3. Mostrar tarjetas con el contenido (si es prompt, en bloque fácil de leer), un botón **"Copiar"** que copie al portapapeles y muestre "¡Copiado!", y el botón **"Me sirvió (N)"** que llama a `/util`.
4. Agregar formulario para publicar un recurso nuevo y botón **"Borrar"** solo si `r.user_id === me.id || me.role === "admin"`.
5. Estilizar categorías, bloque de prompt y botón activo en `panel.css` bajo `[data-feature="recursos"]`.

## Cómo probar en local

1. Corré `npm start` y entrá a `http://localhost:3000/#/f/recursos` como `ana@taller.local` (clave `curso1234`).
2. Cargá 2 recursos de categorías distintas, probá buscar por palabra clave y filtrar por categoría.
3. Probá el botón "Me sirvió" dos veces (suma y resta) y el botón "Copiar".
4. Entrá como `juan@taller.local` y verificá que no aparezca (y si se llama por API devuelva `403`) el borrado sobre el recurso de Ana.

## Lista de verificación

- [ ] `CONTRACT.md` revisado y acordado entre A y B
- [ ] Persona A: `schema.sql` y `routes.js` creados, probados y subidos en PR Backend
- [ ] Persona B: `panel.js` y `panel.css` conectados a la API real y subidos en PR Frontend
- [ ] Probados búsqueda, filtro, toggle "Me sirvió" y permisos de borrado
