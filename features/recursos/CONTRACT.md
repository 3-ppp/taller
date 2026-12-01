# Contrato de API — `recursos` (Banco de recursos)

Base de la ruta: `/api/f/recursos`

## Decisiones rápidas de la pareja (10 min)

Antes de empezar, pónganse de acuerdo en estos 3 puntos:
1. **Categorías:** ¿Dejamos `["prompt", "herramienta", "guia"]` o suman `"articulo"` / `"video"`?
2. **Orden de la lista:** ¿Ordenamos primero por más votos ("Me sirvió") o por los más recientes?
3. **URL:** ¿Opcional para todos, o obligatoria cuando la categoría es `"herramienta"` / `"guia"`?

**Lo que acordamos:**
1. Categorías: solo `"prompt"`, `"herramienta"` y `"guia"`.
2. Orden: los más recientes primero (`created_at desc`).
3. URL: opcional para todas las categorías; si viene, debe empezar con `http://` o `https://`.

---

## Tablas sugeridas (`schema.sql`)

- `recursos`: `id serial primary key`, `user_id int not null references users(id) on delete cascade`, `categoria text not null`, `titulo text not null`, `contenido text not null`, `url text`, `created_at timestamptz not null default now()`
- `recurso_votos`: `id serial primary key`, `recurso_id int not null references recursos(id) on delete cascade`, `user_id int not null references users(id) on delete cascade`, `created_at timestamptz not null default now()`, `unique (recurso_id, user_id)`

---

## Endpoints

### 1. Listar y buscar recursos

`GET /api/f/recursos?q=&categoria=`

- `q` (opcional): busca en `titulo` y `contenido` (case-insensitive con `ILIKE`).
- `categoria` (opcional): `"prompt" | "herramienta" | "guia"`
- Orden: los más recientes primero.
- Error `400`: si `categoria` no es una de las 3 permitidas.
- Respuesta `200`:

```json
{
  "recursos": [
    {
      "id": 1,
      "categoria": "prompt",
      "titulo": "Pedir preguntas antes de armar algo",
      "contenido": "Antes de empezar, haceme las 5 preguntas que necesites para hacerlo bien.",
      "url": null,
      "user_id": 2,
      "autor": "Ana",
      "votos": 4,
      "yo_vote": true,
      "created_at": "2026-11-30T20:00:00.000Z"
    }
  ]
}
```

### 2. Publicar un recurso

`POST /api/f/recursos`

- Body: `{ "categoria": "prompt", "titulo": "string (1..120)", "contenido": "string (1..2000)", "url": "https://... (opcional, hasta 500)" }`
- Si `url` viene no vacía, debe empezar con `http://` o `https://`.
- Respuesta `201`: `{ "recurso": { ... } }`
- Error `400`: categoría inválida, falta título/contenido o URL inválida.

### 3. Marcar o desmarcar "Me sirvió"

`POST /api/f/recursos/:id/util`

- Toggle: si `(id, req.user.id)` ya está en `recurso_votos` lo borra; si no está lo agrega.
- Respuesta `200`: `{ "ok": true, "util": true, "votos": 5 }`
- Error `404`: recurso no encontrado.

### 4. Borrar un recurso

`DELETE /api/f/recursos/:id`

- Permisos: solo el autor (`recurso.user_id === req.user.id`) o `req.user.role === "admin"`.
- Respuesta `200`: `{ "ok": true }`
- Error `403`: si pertenece a otra persona.
- Error `404`: recurso no encontrado.
