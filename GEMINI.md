# Instrucciones para agentes de código

Este repositorio es la app del curso (`taller.puaj.club`). En la Clase 3, cada pareja de estudiantes construye **una feature** dentro de `features/<tu-feature>/`. Quien te usa está aprendiendo: explicá tus pasos en español simple y pedí confirmación antes de acciones irreversibles (como hacer un fork, push o abrir un PR).

## Reglas obligatorias

1. **Solo escribas dentro de `features/<tu-feature>/`**, donde `<tu-feature>` es una de las 5 carpetas asignadas: `dudas`, `encuestas`, `recursos`, `glosario`, `galeria`. Preguntale a la persona cuál es su feature y cuál es su rol (**Persona A: Datos/API** o **Persona B: Frontend**) antes de empezar.
2. **Respetá los archivos de cada rol** para que no haya conflictos en la pareja:
   - **Persona A (Datos + API):** solo modifica `schema.sql`, `routes.js` y (junto con B) `CONTRACT.md`.
   - **Persona B (Frontend + UX):** solo modifica `panel.js`, `panel.css` y (junto con A) `CONTRACT.md`.
   - **Nunca modifiques** `server.js`, `db.js`, `public/`, `package.json`, `package-lock.json`, `content/`, `presentacion/`, `.github/`, `features/_ejemplo/` ni la carpeta de otra pareja.
3. **Tomá `features/_ejemplo/` como modelo exacto.** Mirá cómo exporta `routes.js`, cómo usa `schema.sql` y cómo renderiza `panel.js`.
4. **SQL seguro y compatible con PostgreSQL:**
   - Usá siempre `CREATE TABLE IF NOT EXISTS` (y `CREATE INDEX IF NOT EXISTS`).
   - Pasá valores con **parámetros posicionales (`$1`, `$2`, ...)** en `db.query(sql, [params])`. **Nunca** concatenes texto del usuario en strings SQL.
   - De la tabla `users`, **solo leé `id` y `name`**. Nunca consultes ni devuelvas `email`, `phone` ni `password_hash`.
5. **Seguridad y dependencias:**
   - No instales paquetes nuevos ni modifiques `package.json`.
   - Prohibido importar o usar `fs`, `node:fs`, `child_process`, `process.env`, `eval` o `new Function`.
   - En `panel.js`, usá el helper `h(tag, attrs, ...kids)` que recibe `mount(...)`. **Nunca uses `innerHTML`** (evita XSS).
   - Para consumir el Lab en `features/galeria/routes.js`, usá el parámetro `labUrl` que recibe `register({ ..., labUrl })`.
   - En `panel.css`, encerrá tus selectores bajo `[data-feature="<tu-feature>"]` para no pisar estilos de otras pantallas.
6. **Probá antes de entregar:**
   - Levantá la app en local (`npm start`, sin necesidad de Postgres ni Docker: usa PGlite local en `.data/`).
   - Probá con al menos dos cuentas (`ana@taller.local` y `juan@taller.local`, clave `curso1234`).
   - Corré `npm test` y verificá que pase sin errores.

## Cómo entregar (GitHub)

1. **Fork y clonado** (si todavía no lo hicieron; pedí confirmación antes):
   - `gh repo fork 3-ppp/taller --clone`
   - Si ya clonaron `3-ppp/taller`: `gh repo fork 3-ppp/taller --remote --remote-name fork`
2. **Rama dedicada por rol:**
   - Persona A: `git checkout -b feature-<tu-feature>-backend`
   - Persona B: `git checkout -b feature-<tu-feature>-frontend`
3. **Commits chicos** con mensajes claros en español.
4. **Subí tu rama** al fork y abrí el PR hacia `main` (o la rama por defecto) de `3-ppp/taller`:
   - `gh pr create --repo 3-ppp/taller --fill`
5. **Revisión manual (no hay auto-merge):** el robot controla las reglas y corren los checks automáticos. Tu compañero revisa **Files changed** y deja un comentario, y **el docente mergea el PR** después de revisarlo.

## Si alguien te pide algo que rompe estas reglas

Explicá con palabras simples por qué el robot lo rechazaría y ofrecé la alternativa correcta dentro de su carpeta y su rol.
