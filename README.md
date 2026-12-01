# App del Curso de IA (`taller.puaj.club`)

Plataforma del curso y proyecto colaborativo de la **Clase 3**: construida en Node.js + Express + PostgreSQL, con carga modular de features en `features/*/`.

## Correr en tu computadora (2 comandos)

No necesitás instalar PostgreSQL ni Docker. Si no configurás `DATABASE_URL`, la app usa **PGlite** (PostgreSQL embebido guardado en `.data/pg`).

```bash
npm install
npm start
```

Abrí **http://localhost:3000** y entrá con cualquiera de las cuentas de prueba (contraseña para todas: `curso1234`):

- **Docente:** `docente@taller.local`
- **Estudiante 1:** `ana@taller.local`
- **Estudiante 2:** `juan@taller.local`

Para probar si todo funciona antes de subir un pull request:

```bash
npm test
```

## Trabajo en equipo (Clase 3)

Cada pareja construye **una feature completa** dentro de su carpeta `features/<tu-feature>/`, repartiendo archivos para no pisarse:

| Pareja | Carpeta | Feature | Qué resuelve |
|---|---|---|---|
| 1 | `features/dudas/` | Foro de dudas | Preguntas por clase, respuestas y marcado de solución |
| 2 | `features/encuestas/` | Encuestas en vivo | Votaciones con 1 voto por persona y barras en tiempo real |
| 3 | `features/recursos/` | Banco de recursos | Recetario de prompts/herramientas con búsqueda y votos |
| 4 | `features/glosario/` | Glosario vivo | Términos del curso sin duplicados y con ejemplos del grupo |
| 5 | `features/galeria/` | Galería del Lab | Apps de la Clase 2 (`lab.puaj.club`) con reacciones y comentarios |

Además existe `features/_ejemplo/` (solo visible en local) como modelo de referencia.

### Roles dentro de cada pareja

- **Persona A — Datos + API:** edita `schema.sql` y `routes.js` (y acuerda `CONTRACT.md` con B).
- **Persona B — Frontend + UX:** edita `panel.js` y `panel.css` (y acuerda `CONTRACT.md` con A).

## Cómo trabajar y entregar (Contrato + Fork + PR)

1. Hacé un **fork** de `3-ppp/taller` y creá la rama de tu rol (`feature-<id>-backend` o `feature-<id>-frontend`).
2. Leé `features/<tu-feature>/README.md` y revisá `CONTRACT.md` en pareja (**Paso 1**, antes de escribir código).
3. Una vez acordado el contrato, implementá **únicamente** los archivos de tu rol dentro de `features/<tu-feature>/` (**Paso 2**).
4. Corré `npm test` y probalo en el navegador con dos cuentas distintas.
5. Abrí el **Pull Request** hacia `3-ppp/taller`:
   - Un robot verifica las reglas de carpeta, seguridad y tests.
   - **No hay auto-merge** porque ahora escribís código de servidor: tu compañero revisa el código y el docente lo incorpora a mano para desplegarlo en vivo.

## Producción / Staging (VPS con Docker)

En el servidor la app corre junto a PostgreSQL 16 (producción + staging) con `docker compose`:

```bash
cp .env.example .env
# completar DB_PASSWORD y ADMIN_EMAIL en .env
docker compose up -d --build
```

Ver [backup.sh](backup.sh) para respaldos diarios y [compose.dev.yml](compose.dev.yml) para probar con PostgreSQL en contenedor.
