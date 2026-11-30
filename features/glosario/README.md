# Feature 4: Glosario vivo (`features/glosario/`)

Diccionario colaborativo del curso: términos técnicos explicados con palabras simples, una analogía y ejemplos reales del grupo.

## Reparto de tareas

### Persona A — Datos + API (`schema.sql` y `routes.js`)
1. Crear las tablas `glosario_terminos` (con índice único case-insensitive `create unique index if not exists glosario_termino_unico on glosario_terminos (lower(termino))`) y `glosario_ejemplos` en `schema.sql`.
2. Implementar `GET /api/f/glosario?q=&clase=` devolviendo cada término ordenado alfabéticamente junto con su lista de `ejemplos`.
3. Implementar `POST /api/f/glosario` validando `termino`, `clase`, `definicion` y `analogia` (opcional), devolviendo `409` si el término ya existe (código PostgreSQL `23505`).
4. Implementar `POST /api/f/glosario/:id/ejemplos` para que cualquier compañero pueda sumar un ejemplo a un término existente.

### Persona B — Frontend + UX (`panel.js` y `panel.css`)
1. Crear `panel.js` exportando `mount({ root, api, h, me, feature })` (usando `h()`, sin `innerHTML`).
2. Construir buscador instantáneo, filtro por clase (`Todas`, `Clase 1`, `Clase 2`, `Clase 3`) e índice rápido por letra inicial (A–Z con las letras que tienen términos).
3. Mostrar cada término en una tarjeta clara con su definición, su analogía (si tiene), sus ejemplos y un formulario inline corto para agregar un ejemplo nuevo.
4. Armar el formulario para proponer un término nuevo y mostrar un error claro si el término ya existe (`409`).
5. Estilizar el índice de letras y las tarjetas de término/analogía en `panel.css` bajo `[data-feature="glosario"]`.

## Cómo probar en local

1. Corré `npm start` y entrá a `http://localhost:3000/#/f/glosario` como `ana@taller.local` (clave `curso1234`).
2. Cargá `"API"` y `"Pull request"`, probá crear `"api"` en minúsculas y verificá que devuelva `409` (no duplica).
3. Entrá como `juan@taller.local` y sumale un ejemplo real a `"API"`.

## Lista de verificación

- [ ] `CONTRACT.md` revisado y acordado entre A y B
- [ ] Persona A: `schema.sql` y `routes.js` creados, probados y subidos en PR Backend
- [ ] Persona B: `panel.js` y `panel.css` conectados a la API real y subidos en PR Frontend
- [ ] Probados búsqueda, filtro, detección de duplicados (`409`) y alta de ejemplos
