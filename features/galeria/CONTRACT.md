# Contrato de API — `galeria` (Galería del Lab)

Base de la ruta: `/api/f/galeria`

## Decisiones rápidas de la pareja (10 min)

Antes de empezar, pónganse de acuerdo en estos 3 puntos:
1. **Reacciones:** ¿Dejamos `["creativo", "util", "prolijo"]` o eligen otros nombres/etiquetas?
2. **Orden de la galería:** ¿Por más reacciones, por más commits, o como vienen del Lab?
3. **Vista previa:** ¿Iframe en todas las tarjetas (como el Showcase) o botón para expandir?

### Lo que acordamos

1. **Reacciones:** las 3 originales más 2 nuevas: `["creativo", "util", "prolijo", "defectuoso", "mal_diseno"]`. En pantalla: **Creativo**, **Útil**, **Prolijo**, **Defectuoso** y **Mal diseño**.
2. **Orden de la galería:** como vienen del Lab (sin reordenar).
3. **Vista previa:** cada tarjeta tiene un botón **"Ver vista previa"** que muestra u oculta el `<iframe sandbox>`. El iframe se crea solo cuando se expande.
4. **Proyecto propio:** nadie puede votar su propio proyecto, y cuando el creador comenta en su proyecto, al lado de su nombre aparece **(creador de la app)**.
   - El proyecto del Lab de cada alumno se llama como su usuario de GitHub. Ese usuario se toma de la tarea de Clase 2 **"Tu usuario de GitHub y tu agente"** (`e5-usuario` en `submissions`): la primera palabra de lo que escribió (ej. `"maria-lopez, Antigravity"` → `maria-lopez`).
   - El texto de esa tarea nunca se devuelve; solo se usa en el servidor para calcular `es_mio` y `es_creador`.
   - Si alguien no completó esa tarea, no se lo reconoce como creador.
5. **Responder comentarios:** cada comentario tiene un botón **Responder**. La respuesta guarda `parent_id` (el comentario respondido, del mismo proyecto) y se muestra debajo del comentario que inició la charla, con "en respuesta a Nombre".
   - Si se borra el comentario original, sus respuestas no se borran: quedan como comentarios sueltos (`on delete set null`).
6. **Comentarios del docente:** cuando comenta el docente (`role = "admin"`), al lado de su nombre aparece **(docente)**.
   - Se guarda en `lab_comentarios.es_docente` al crear el comentario, usando `req.user.role`. Así no se lee el rol de otras personas en `users` (de ahí solo se lee `id` y `name`).

---

## Fuente externa: API del Lab

El servidor recibe `labUrl` en `register({ ..., labUrl })` (por defecto `https://lab.puaj.club`).

`GET ${labUrl}/api/proyectos` devuelve:
```json
{
  "proyectos": [
    {
      "id": "3-ppp",
      "titulo": "Lugares que me gustan",
      "nombre": "3-ppp",
      "descripcion": "...",
      "archivos": 3,
      "commits": 4
    }
  ],
  "repo": "https://github.com/3-ppp/lab"
}
```

- La URL de cada app en vivo es `${labUrl}/p/${p.id}/`.
- Cachear esta respuesta ~60 segundos en memoria para no pedirla en cada clic. Si `fetch` falla, devolver el último caché (o `proyectos: []` y `sin_conexion: true`).

---

## Tablas sugeridas (`schema.sql`)

- `lab_reacciones`: `id serial primary key`, `project_id text not null`, `user_id int not null references users(id) on delete cascade`, `tipo text not null`, `created_at timestamptz not null default now()`, `unique (project_id, user_id, tipo)`
- `lab_comentarios`: `id serial primary key`, `project_id text not null`, `user_id int not null references users(id) on delete cascade`, `texto text not null`, `created_at timestamptz not null default now()`, `parent_id int references lab_comentarios(id) on delete set null` y `es_docente boolean not null default false` (agregadas con `alter table ... add column if not exists`)

---

## Endpoints

### 1. Listar proyectos del Lab con reacciones y comentarios

`GET /api/f/galeria`

- Respuesta `200`:

```json
{
  "sin_conexion": false,
  "proyectos": [
    {
      "id": "zipigonzalez",
      "titulo": "Probá tu sabiduría futbolera",
      "descripcion": "Un juego de preguntas sobre fútbol...",
      "commits": 5,
      "url": "https://lab.puaj.club/p/zipigonzalez/",
      "es_mio": false,
      "reacciones": { "creativo": 3, "util": 1, "prolijo": 2, "defectuoso": 0, "mal_diseno": 1 },
      "mis_reacciones": ["creativo"],
      "comentarios": [
        {
          "id": 4,
          "project_id": "zipigonzalez",
          "texto": "Muy buenas las preguntas de mundiales.",
          "user_id": 2,
          "autor": "Ana",
          "parent_id": null,
          "respuesta_a": null,
          "es_docente": false,
          "es_creador": false,
          "created_at": "2026-11-30T20:00:00.000Z"
        }
      ]
    }
  ]
}
```

### 2. Dar o quitar una reacción

`POST /api/f/galeria/:projectId/reaccion`

- Validar `projectId` (`^[a-z0-9][a-z0-9-]{0,38}$`).
- Body: `{ "tipo": "creativo" }` (`"creativo" | "util" | "prolijo" | "defectuoso" | "mal_diseno"`).
- Toggle: si ya existe `(projectId, req.user.id, tipo)` la borra; si no existe la inserta.
- Respuesta `200`: `{ "ok": true, "activa": true, "reacciones": { "creativo": 4, "util": 1, "prolijo": 2, "defectuoso": 0, "mal_diseno": 1 }, "mis_reacciones": ["creativo"] }`
- Error `400`: `projectId` o `tipo` inválido.
- Error `403`: si es el proyecto propio y la reacción no existía (quitar una reacción vieja sí se permite).

### 3. Comentar un proyecto

`POST /api/f/galeria/:projectId/comentarios`

- Validar `projectId` (`^[a-z0-9][a-z0-9-]{0,38}$`).
- Body: `{ "texto": "string (1..400)", "parent_id": 4 }` (`parent_id` es opcional: el id del comentario que se responde).
- Respuesta `201`: `{ "comentario": { ... } }` (incluye `es_creador`, `es_docente`, `parent_id` y `respuesta_a`, el nombre de quien escribió el comentario respondido).
- Error `400`: `projectId` inválido, texto vacío / mayor a 400 caracteres, o `parent_id` que no existe o es de otro proyecto.

### 4. Borrar un comentario

`DELETE /api/f/galeria/comentarios/:id`

- Permisos: solo el autor del comentario (`comentario.user_id === req.user.id`) o `req.user.role === "admin"`.
- Respuesta `200`: `{ "ok": true }`
- Error `403`: si pertenece a otra persona.
- Error `404`: comentario no encontrado.
