# Contrato de API — `glosario` (Glosario vivo)

Base de la ruta: `/api/f/glosario`

## Decisiones acordadas

1. **Tarjeta de término con analogía destacada:** cada tarjeta muestra el término, badge de clase y autor, su definición, un bloque destacado de **Analogía** (si tiene) arriba de los ejemplos, y debajo los ejemplos del grupo con formulario inline para sumar uno nuevo.
2. **Términos iniciales precargados:** si `glosario_terminos` está vacía, el backend inserta 8 términos semilla del curso (`API`, `Agente`, `Commit`, `Contrato de API`, `Fork`, `Modelo`, `Pull request`, `SQL`) con `ON CONFLICT DO NOTHING` y un ejemplo inicial por término.
3. **Filtro por letra inicial (A–Z):** además de la búsqueda instantánea (`q`) y el filtro por clase (`Clase 1`, `Clase 2`, `Clase 3`), la pantalla incluye un índice rápido A–Z con las letras que tienen términos.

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
