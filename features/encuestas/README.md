# Feature 2: Encuestas en vivo (`features/encuestas/`)

Votaciones rápidas en clase para elegir temas, medir si se entendió algo o decidir en grupo, con barras de resultados.

## Reparto de tareas

### Persona A — Datos + API (`schema.sql` y `routes.js`)
1. Crear las tablas `encuestas`, `encuesta_opciones` y `encuesta_votos` en `schema.sql`, con `unique(encuesta_id, user_id)` para impedir que alguien vote dos veces en la misma encuesta.
2. Implementar los endpoints definidos en `CONTRACT.md` usando `GROUP BY` / `COUNT` para devolver los conteos reales por opción.
3. Validar que al crear haya entre 2 y 6 opciones no vacías, y que al votar la encuesta esté abierta y la opción pertenezca a esa encuesta.
4. Controlar permisos en `PATCH /api/f/encuestas/:id/cerrar`: solo quien creó la encuesta o el docente (`admin`).
5. Opcional: llamar a `broadcast(...)` al crear o cerrar una encuesta.

### Persona B — Frontend + UX (`panel.js` y `panel.css`)
1. Crear `panel.js` exportando `mount({ root, api, h, me, feature })` (usando `h()`, sin `innerHTML`).
2. Construir el formulario para crear una encuesta (pregunta + botones "+ Agregar opción" / quitar opción entre 2 y 6).
3. Mostrar cada encuesta con sus opciones para votar (si está abierta) y barras de porcentaje (`.bar`) con el total de votos.
4. Indicar visualmente qué opción votó el usuario (`mi_voto`) y mostrar "Encuesta cerrada" cuando `cerrada === true`.
5. Estilizar las barras, porcentajes y opción elegida en `panel.css` bajo `[data-feature="encuestas"]`.

## Cómo probar en local

1. Corré `npm start` y entrá a `http://localhost:3000/#/f/encuestas` como `ana@taller.local` (clave `curso1234`).
2. Creá una encuesta con 3 opciones y votá una.
3. Probá votar otra vez con el mismo usuario: debe responder `409` (o cambiar el voto si acordaron permitir cambio en `CONTRACT.md`).
4. Entrá en incógnito como `juan@taller.local` y votá otra opción para ver cómo cambian los porcentajes.

## Lista de verificación

- [ ] `CONTRACT.md` revisado y acordado entre A y B
- [ ] Persona A: `schema.sql` y `routes.js` creados, probados y subidos en PR Backend
- [ ] Persona B: `panel.js` y `panel.css` conectados a la API real y subidos en PR Frontend
- [ ] Probado voto único, porcentajes y cierre de encuesta
