# Feature 5: Galería del Lab (`features/galeria/`)

Muestra todas las apps reales que hicieron en la Clase 2 en [lab.puaj.club](https://lab.puaj.club) (consumiendo su API pública) y permite dejar reacciones y comentarios guardados en la base de datos del taller.

## Reparto de tareas

### Persona A — Datos + API (`schema.sql` y `routes.js`)
1. Crear las tablas `lab_reacciones` (`unique(project_id, user_id, tipo)`) y `lab_comentarios` en `schema.sql`.
2. En `routes.js`, recibir `labUrl` desde `register({ router, db, needUser, needCourse, wrap, broadcast, labUrl })` y consultar `${labUrl}/api/proyectos` con `fetch` (usando `AbortSignal.timeout(5000)` y un caché en memoria de ~60 segundos). Si el Lab no responde, usar el último caché o devolver `sin_conexion: true` con lista vacía sin romper el servidor.
3. Combinar los proyectos del Lab con los conteos de reacciones, `mis_reacciones` y los comentarios desde PostgreSQL.
4. Implementar `POST /api/f/galeria/:projectId/reaccion` (toggle de `"creativo" | "util" | "prolijo"`) y `POST /api/f/galeria/:projectId/comentarios`.
5. Implementar `DELETE /api/f/galeria/comentarios/:id` permitiendo borrar solo al autor del comentario o al docente (`admin`).

### Persona B — Frontend + UX (`panel.js` y `panel.css`)
1. Crear `panel.js` exportando `mount({ root, api, h, me, feature })` (usando `h()`, sin `innerHTML`).
2. Mostrar una grilla con los proyectos del Lab: vista previa segura en `<iframe src="${p.url}" sandbox="allow-scripts allow-forms" loading="lazy" referrerpolicy="no-referrer">`, título, autor (`@id`), descripción, cantidad de commits y link "Abrir".
3. Incluir botones de reacción (`Creativo`, `Útil`, `Prolijo`) con el contador al lado y resaltando los que el usuario ya marcó.
4. Mostrar los comentarios de cada proyecto, formulario para dejar un comentario nuevo y botón "Borrar" en los comentarios propios (o siendo docente).
5. Agregar un buscador o filtro rápido arriba y estilizar la grilla, los previews y los botones activos en `panel.css` bajo `[data-feature="galeria"]`.

## Cómo probar en local

1. Corré `npm start` y entrá a `http://localhost:3000/#/f/galeria` como `ana@taller.local` (clave `curso1234`).
2. Si tenés internet, vas a ver los proyectos reales de `lab.puaj.club` cargados desde su API. (Si probás sin red, podés probar apuntando `LAB_API_URL` a un mock o verificando el mensaje de estado).
3. Marcá reacciones, dejá un comentario y entrá como `juan@taller.local` para ver que las reacciones y comentarios se comparten entre usuarios.

## Lista de verificación

- [ ] `CONTRACT.md` revisado y acordado entre A y B
- [ ] Persona A: `schema.sql` y `routes.js` creados (consumiendo `labUrl + "/api/proyectos"` con caché) y subidos en PR Backend
- [ ] Persona B: `panel.js` y `panel.css` conectados a la API real (con `iframe sandbox`) y subidos en PR Frontend
- [ ] Probados reacciones (toggle), comentarios y borrado con permisos
