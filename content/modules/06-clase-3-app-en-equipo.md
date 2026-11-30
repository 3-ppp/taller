# Clase 3: una app real, en equipo

**La idea de hoy:** en la Clase 1 usaron un chat para hacer una página. En la Clase 2 usaron un agente, GitHub y `datos.json` en un laboratorio compartido ([lab.puaj.club](https://lab.puaj.club)). Hoy damos el paso final: **construimos juntos funciones reales para esta misma plataforma ([taller.puaj.club](https://taller.puaj.club))**, trabajando de a 2 personas con base de datos real, API y servidor.

- El repositorio del taller: [github.com/3-ppp/taller](https://github.com/3-ppp/taller)
- Las apps de la Clase 2 que vamos a mostrar en la galería: [lab.puaj.club](https://lab.puaj.club)

## Qué cambia hoy (de `datos.json` a una app real)

En la Clase 2 vimos por qué un archivo `.json` tiene un techo: no aguanta dos personas escribiendo a la vez, no sabe quién es quién, y los cambios en la página no se guardan. Hoy trabajamos sobre una aplicación completa de **4 capas**:

1. **Frontend (la cara):** lo que ves en el navegador (`panel.js` + `panel.css`).
2. **API (las puertas):** rutas en el servidor que reciben pedidos, verifican permisos y responden JSON (`routes.js`).
3. **Base de datos (PostgreSQL):** tablas conectadas entre sí donde los datos quedan guardados de verdad (`schema.sql`).
4. **Servidor (VPS):** la computadora en la nube donde corre la app, su base de datos y su entorno de pruebas (*staging*).

## Cómo nos organizamos: 5 parejas, 5 features

Cada pareja se hace cargo de **una función nueva** para el futuro del taller. Cada feature vive en su propia carpeta `features/<nombre>/`, así nadie pisa el trabajo de otro equipo.

| Pareja | Carpeta | Qué construyen | Concepto clave |
|---|---|---|---|
| **1** | `features/dudas/` | **Foro de dudas:** preguntas por clase, respuestas y marcado de solución | Relación 1 a N y permisos |
| **2** | `features/encuestas/` | **Encuestas en vivo:** votaciones rápidas con barras de resultado | Voto único (`UNIQUE`) y `GROUP BY` |
| **3** | `features/recursos/` | **Banco de recursos:** recetario de prompts, guías y botón "Me sirvió" | Búsqueda/filtros (`ILIKE`) y toggle |
| **4** | `features/glosario/` | **Glosario vivo:** diccionario del curso con analogías y ejemplos | Evitar duplicados (`23505`) |
| **5** | `features/galeria/` | **Galería del Lab:** muestra las apps de `lab.puaj.club` con reacciones y comentarios | Consumir otra API + tablas propias |

### Roles dentro de cada pareja

Para no pisarse ni dentro de la pareja, dividen archivos desde el minuto cero:

- **Persona A — Datos y API:** diseña las tablas en `schema.sql` y programa los endpoints en `routes.js`.
- **Persona B — Frontend y UX:** diseña la pantalla en `panel.js` y `panel.css`, y la conecta con `fetch` (usando `api()` y `h()`).

Los primeros **10 minutos** los dedican a leer juntos `features/<su-feature>/README.md` y acordar los detalles de `CONTRACT.md` (los endpoints y nombres exactos de los campos JSON).

## Cómo correr la app en tu compu

No necesitás instalar PostgreSQL ni Docker. Cuando falta `DATABASE_URL`, el proyecto arranca automáticamente una base PostgreSQL embebida (**PGlite**) en tu carpeta local, con 3 usuarios de prueba listos:

```bash
npm install
npm start
```

Abrí **http://localhost:3000** y entrá con cualquiera de estas cuentas (contraseña para todas: `curso1234`):

- `ana@taller.local` (estudiante)
- `juan@taller.local` (estudiante)
- `docente@taller.local` (docente)

Si querés ver la feature de ejemplo completa para copiar su estructura, abrí **http://localhost:3000/#/f/_ejemplo**.

## Pedidos listos para tu agente

Cuando el docente active la etapa de creación de features en clase, arriba te va a aparecer la pestaña **Features** (`#/features`) con el estado en vivo de cada equipo y botones para copiar cada pedido ya completo. También podés copiarlo de acá abajo reemplazando `TU-FEATURE` por `dudas`, `encuestas`, `recursos`, `glosario` o `galeria`.

### Si sos Persona A (Datos + API)

> Quiero trabajar en la feature `TU-FEATURE` del repositorio `3-ppp/taller`. Leé `AGENTS.md`, `features/_ejemplo/` y los archivos `README.md` y `CONTRACT.md` dentro de `features/TU-FEATURE/`. Hacé un fork de `3-ppp/taller`, creá la rama `feature-TU-FEATURE-backend`, implementá solo `schema.sql` y `routes.js` siguiendo el contrato, probá el servidor en local (`npm start`) y los endpoints con dos cuentas distintas, corré `npm test` y abrí un pull request.

### Si sos Persona B (Frontend + UX)

> Quiero trabajar en la feature `TU-FEATURE` del repositorio `3-ppp/taller`. Leé `AGENTS.md`, `features/_ejemplo/` y los archivos `README.md` y `CONTRACT.md` dentro de `features/TU-FEATURE/`. Hacé un fork de `3-ppp/taller`, creá la rama `feature-TU-FEATURE-frontend`, implementá solo `panel.js` y `panel.css` usando `h()` y `api()` según el contrato (sin `innerHTML`), probalo en `http://localhost:3000/#/f/TU-FEATURE`, corré `npm test` y abrí un pull request cuando esté integrado con el backend.

## Entrega y revisión (acá no hay auto-merge)

En la Clase 2, el robot incorporaba tu PR solo porque tu HTML corría encerrado en un `iframe sandbox`. Hoy escribís **código real de servidor** con acceso a la base de datos:

1. **El robot valida reglas y corre tests:** revisa que solo hayas tocado tu carpeta y los archivos de tu rol, sin funciones peligrosas (`fs`, `child_process`, `process.env`, `eval`, `innerHTML`).
2. **Tu compañero revisa:** mira la pestaña **Files changed** en GitHub y verifica que coincida con lo acordado en `CONTRACT.md`.
3. **El docente mergea y despliega:** primero pasa a *staging* para probar entre todos y, cuando funciona, a producción (`taller.puaj.club`).

## Vocabulario nuevo

- **SQL:** el lenguaje estándar para crear tablas y consultar o guardar datos en una base relacional.
- **Clave foránea (`REFERENCES`):** una columna que conecta una fila con otra tabla (por ejemplo, una respuesta apunta a una duda y a su autor).
- **Contrato de API:** el acuerdo entre frontend y backend sobre las rutas, los métodos y la forma exacta del JSON.
- **Métodos HTTP:** `GET` (leer), `POST` (crear o accionar), `PATCH` (actualizar una parte), `DELETE` (borrar).
- **Staging y producción:** dos copias de la misma app; *staging* es el campo de pruebas antes de tocar la que usan todos.
- **CI (Integración Continua):** pruebas automáticas que corren en GitHub cada vez que alguien abre o actualiza un pull request.
- **VPS:** tu propia computadora alquilada en la nube donde corren la app, PostgreSQL y el proxy HTTPS.

## Reglas de seguridad para código de servidor

- **Nunca concatenes texto del usuario en SQL:** usá siempre parámetros (`$1`, `$2`).
- **Nunca devuelvas datos privados:** de la tabla `users`, solo exponé `id` y `name` (jamás `email`, `phone` o `password_hash`).
- **Nunca uses `innerHTML` con datos de usuarios:** usá el helper `h(...)` que escapa texto automáticamente.
- **Verificá permisos en el servidor:** ocultar un botón en la pantalla no alcanza; la ruta también debe chequear quién hace el pedido (`403` si no corresponde).

## Cómo seguir después del curso

- **Para publicar rápido sin mantener servidores:** **Vercel** (frontend/APIs) + **Supabase** (PostgreSQL + login listo). Excelente punto de partida y gratuito para proyectos chicos.
- **Para tener control total y costo fijo:** una **VPS** (desde unos pocos dólares al mes) con Docker Compose y un proxy como Caddy. Podés alojar muchas apps y bases de datos en la misma máquina.
- **Cuidá los tokens y los costos:** definí siempre qué tarea necesita un modelo grande y qué tarea se resuelve con un modelo rápido y económico, y nunca subas claves de API ni archivos `.env` a GitHub.
