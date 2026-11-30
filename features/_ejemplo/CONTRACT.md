# Contrato de API — `_ejemplo` (Notas rápidas)

Base de la ruta: `/api/f/_ejemplo`

## 1. Listar notas

`GET /api/f/_ejemplo`

- Respuesta `200`:

```json
{
  "notas": [
    {
      "id": 1,
      "texto": "Primer apunte de prueba",
      "user_id": 2,
      "autor": "Ana",
      "created_at": "2026-11-30T20:00:00.000Z"
    }
  ]
}
```

## 2. Crear una nota

`POST /api/f/_ejemplo`

- Body: `{ "texto": "string (1..280)" }`
- Respuesta `201`: `{ "nota": { ... } }`
- Error `400`: `{ "error": "..." }` si falta texto o supera 280 caracteres.

## 3. Borrar una nota

`DELETE /api/f/_ejemplo/:id`

- Solo el autor de la nota o el docente (`admin`).
- Respuesta `200`: `{ "ok": true }`
- Error `403`: si pertenece a otra persona.
- Error `404`: si la nota no existe.
