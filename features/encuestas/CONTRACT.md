# Contrato de API — `encuestas` (Encuestas en vivo)

Base de la ruta: `/api/f/encuestas`

## Decisiones rápidas de la pareja (10 min)

Antes de empezar, pónganse de acuerdo en estos 3 puntos:
1. **¿El voto es único y definitivo o se puede cambiar?** (Por defecto: único y definitivo con `409` si ya votaste).
2. **¿Quién puede crear encuestas?** ¿Cualquier estudiante o solo el docente? (Por defecto: cualquier persona logueada).
3. **¿Se ven los porcentajes antes de votar?** (Por defecto: sí, siempre visibles).

---

## Tablas sugeridas (`schema.sql`)

- `encuestas`: `id serial primary key`, `user_id int not null references users(id) on delete cascade`, `pregunta text not null`, `cerrada boolean not null default false`, `created_at timestamptz not null default now()`
- `encuesta_opciones`: `id serial primary key`, `encuesta_id int not null references encuestas(id) on delete cascade`, `texto text not null`, `position int not null`
- `encuesta_votos`: `id serial primary key`, `encuesta_id int not null references encuestas(id) on delete cascade`, `opcion_id int not null references encuesta_opciones(id) on delete cascade`, `user_id int not null references users(id) on delete cascade`, `created_at timestamptz not null default now()`, `unique (encuesta_id, user_id)`

---

## Endpoints

### 1. Listar encuestas con opciones y conteos

`GET /api/f/encuestas`

- Respuesta `200`:

```json
{
  "encuestas": [
    {
      "id": 1,
      "pregunta": "¿Qué tema te gustaría profundizar?",
      "cerrada": false,
      "user_id": 1,
      "autor": "Pedro (docente)",
      "total_votos": 5,
      "mi_voto": 12,
      "created_at": "2026-11-30T20:00:00.000Z",
      "opciones": [
        { "id": 11, "texto": "Automatizaciones", "votos": 2 },
        { "id": 12, "texto": "Bases de datos", "votos": 3 }
      ]
    }
  ]
}
```

### 2. Crear una encuesta

`POST /api/f/encuestas`

- Body: `{ "pregunta": "string (1..180)", "opciones": ["Opción 1", "Opción 2"] }` (entre 2 y 6 opciones de hasta 100 caracteres cada una).
- Respuesta `201`: `{ "encuesta": { ... } }`
- Error `400`: si falta la pregunta o la cantidad/texto de opciones no es válida.

### 3. Votar una opción

`POST /api/f/encuestas/:id/votar`

- Body: `{ "opcion_id": 12 }`
- Respuesta `200`: `{ "ok": true }`
- Error `400`: encuesta cerrada o `opcion_id` inválido / no pertenece a la encuesta `:id`.
- Error `404`: encuesta no encontrada.
- Error `409`: `{ "error": "Ya votaste en esta encuesta" }` (por restricción `unique(encuesta_id, user_id)`).

### 4. Cerrar o reabrir una encuesta

`PATCH /api/f/encuestas/:id/cerrar`

- Body (opcional): `{ "cerrada": true }`
- Permisos: solo quien creó la encuesta (`encuesta.user_id === req.user.id`) o `req.user.role === "admin"`.
- Respuesta `200`: `{ "ok": true, "cerrada": true }`
- Error `403`: si la intenta cerrar otra persona.
- Error `404`: encuesta no encontrada.
