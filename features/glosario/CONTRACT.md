# Contrato de API — `glosario` (Glosario vivo)

Base de la ruta: `/api/f/glosario`

## Decisiones rápidas de la pareja (10 min)

Antes de empezar, pónganse de acuerdo en estos 3 puntos:
1. **¿Qué campos muestra la tarjeta de un término?** ¿Mostramos la `analogia` destacada arriba de los ejemplos?
2. **¿Cargamos 3 o 4 términos iniciales si la tabla está vacía?** (ej. *Modelo*, *Agente*, *Pull request*, *API*) — si sí, Persona A puede insertarlos con `ON CONFLICT DO NOTHING` al final de `schema.sql` o al iniciar.
3. **¿Permitimos filtrar por letra además de buscar por texto?**

---

## Tablas sugeridas (`schema.sql`)

- `glosario_terminos`: `id serial primary key`, `user_id int not null references users(id) on delete cascade`, `termino text not null`, `clase text not null`, `definicion text not null`, `analogia text`, `created_at timestamptz not null default now()`
- Índice único: `create unique index if not exists glosario_termino_unico on glosario_terminos (lower(termino));`
- `glosario_ejemplos`: `id serial primary key`, `termino_id int not null references glosario_terminos(id) on delete cascade`, `user_id int not null references users(id) on delete cascade`, `ejemplo text not null`, `created_at timestamptz not null default now()`

---

## Endpoints

### 1. Listar términos con sus ejemplos

`GET /api/f/glosario?q=&clase=`

- `q` (opcional): busca en `termino`, `definicion` y `analogia` (`ILIKE`).
- `clase` (opcional): `"Clase 1" | "Clase 2" | "Clase 3"`
- Respuesta `200`:

```json
{
  "terminos": [
    {
      "id": 1,
      "termino": "API",
      "clase": "Clase 2",
      "definicion": "Puerta para que un programa le pida datos o acciones a otro programa.",
      "analogia": "Como el mozo que lleva tu pedido a la cocina y vuelve con el plato.",
      "user_id": 2,
      "autor": "Ana",
      "created_at": "2026-11-30T20:00:00.000Z",
      "ejemplos": [
        {
          "id": 5,
          "termino_id": 1,
          "ejemplo": "El taller pide la lista de apps a lab.puaj.club/api/proyectos.",
          "user_id": 3,
          "autor": "Juan",
          "created_at": "2026-11-30T20:10:00.000Z"
        }
      ]
    }
  ]
}
```

### 2. Agregar un término

`POST /api/f/glosario`

- Body: `{ "termino": "string (1..80)", "clase": "Clase 2", "definicion": "string (1..600)", "analogia": "string (0..300, opcional)" }`
- Respuesta `201`: `{ "termino": { ... } }`
- Error `400`: campos faltantes o clase inválida.
- Error `409`: `{ "error": "Ese término ya está en el glosario: sumale un ejemplo abajo" }` (cuando falla el índice único `23505`).

### 3. Sumar un ejemplo a un término

`POST /api/f/glosario/:id/ejemplos`

- Body: `{ "ejemplo": "string (1..400)" }`
- Respuesta `201`: `{ "ejemplo": { ... } }`
- Error `400`: ejemplo vacío o demasiado largo.
- Error `404`: término `:id` no encontrado.
