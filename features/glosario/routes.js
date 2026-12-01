// Backend de la feature "glosario" (Glosario vivo).
// Soporta búsqueda ILIKE, filtro por clase, índice único case-insensitive (409), ejemplos y precarga inicial.
const CLASES_VALIDAS = new Set(["Clase 1", "Clase 2", "Clase 3"]);

const TERMINOS_INICIALES = [
  {
    termino: "Agente",
    clase: "Clase 1",
    definicion: "Un modelo de IA conectado a herramientas que puede leer archivos, ejecutar comandos y completar tareas en varios pasos.",
    analogia: "Como un asistente que no solo responde preguntas, sino que también abre las carpetas y hace el trabajo en tu escritorio.",
    ejemplo: "Cuando le pedimos al agente que cree las tablas SQL y después corra npm test para verificar que todo funcione.",
  },
  {
    termino: "API",
    clase: "Clase 2",
    definicion: "Puerta de entrada para que un programa le pida datos o acciones a otro programa usando reglas claras.",
    analogia: "Como el mozo que lleva tu pedido a la cocina y vuelve con el plato sin que tengas que entrar a cocinar.",
    ejemplo: "El frontend del glosario llama a GET /api/f/glosario para traer los términos guardados en la base de datos.",
  },
  {
    termino: "Commit",
    clase: "Clase 2",
    definicion: "Una foto guardada de los cambios que hiciste en tu proyecto en un momento dado, acompañada de un mensaje breve.",
    analogia: "Como un punto de guardado en un videojuego al que siempre podés volver si algo se rompe más adelante.",
    ejemplo: "Hacer un commit chico después de terminar schema.sql y routes.js antes de pasar al frontend.",
  },
  {
    termino: "Contrato de API",
    clase: "Clase 3",
    definicion: "Acuerdo escrito entre Backend y Frontend que fija las rutas, los datos que recibe cada endpoint y el formato JSON de respuesta.",
    analogia: "Como el plano compartido entre quien construye la cocina y quien arma el salón para que todo encaje al primer intento.",
    ejemplo: "El archivo CONTRACT.md donde acordamos que POST /api/f/glosario devuelve 409 si el término ya existe.",
  },
  {
    termino: "Fork",
    clase: "Clase 2",
    definicion: "Una copia independiente de un repositorio ajeno dentro de tu propia cuenta de GitHub para trabajar sin modificar el original.",
    analogia: "Como sacar una fotocopia de un cuaderno compartido para probar cambios antes de proponerlos al grupo.",
    ejemplo: "Hacer un fork de 3-ppp/taller en nuestra cuenta para subir ramas nuevas y abrir pull requests.",
  },
  {
    termino: "Modelo",
    clase: "Clase 1",
    definicion: "El motor de inteligencia artificial entrenado con grandes volúmenes de texto y código para interpretar consignas y generar respuestas.",
    analogia: "Como el cerebro detrás de la herramienta: razona y redacta, pero necesita conectarse a herramientas para tocar archivos.",
    ejemplo: "Elegir un modelo rápido para verificaciones simples o uno más capaz para diseñar una feature completa.",
  },
  {
    termino: "Pull request",
    clase: "Clase 2",
    definicion: "Propuesta formal en GitHub para incorporar los cambios de tu rama al repositorio principal después de revisarlos.",
    analogia: "Como entregar un borrador con los cambios marcados para que el equipo lo revise antes de publicarlo.",
    ejemplo: "Abrir un PR hacia 3-ppp/taller para que el robot controle las reglas y el docente incorpore la feature.",
  },
  {
    termino: "SQL",
    clase: "Clase 3",
    definicion: "Lenguaje estándar para definir tablas, guardar registros y consultar información de forma segura en una base de datos relacional.",
    analogia: "Como un bibliotecario ultra preciso al que le decís exactamente qué fichas buscar, filtrar o contar.",
    ejemplo: "Usar CREATE UNIQUE INDEX en lower(termino) para que no se puedan cargar términos repetidos.",
  },
];

export default function register({ router, db, needUser, needCourse, wrap, broadcast }) {
  let seedDone = false;

  async function ensureSeed(fallbackUserId) {
    if (seedDone) return;
    const { rows: countRows } = await db.query("select count(*)::int as n from glosario_terminos");
    if (countRows[0].n > 0) {
      seedDone = true;
      return;
    }
    const { rows: userRows } = await db.query(
      "select id from users order by (role = 'admin') desc, id asc limit 1"
    );
    const authorId = userRows[0]?.id || fallbackUserId;
    if (!authorId) return;

    for (const item of TERMINOS_INICIALES) {
      const { rows } = await db.query(
        `insert into glosario_terminos (user_id, termino, clase, definicion, analogia)
         values ($1, $2, $3, $4, $5)
         on conflict (lower(termino)) do nothing
         returning id`,
        [authorId, item.termino, item.clase, item.definicion, item.analogia]
      );
      if (rows[0] && item.ejemplo) {
        await db.query(
          `insert into glosario_ejemplos (termino_id, user_id, ejemplo)
           values ($1, $2, $3)`,
          [rows[0].id, authorId, item.ejemplo]
        );
      }
    }
    seedDone = true;
  }

  // Precarga al iniciar si ya hay usuarios en la base (por ejemplo en desarrollo local con PGlite).
  ensureSeed(null).catch(() => {});

  // 1. Listar términos con sus ejemplos (filtros opcionales ?q=&clase=)
  router.get("/", needUser, needCourse, wrap(async (req, res) => {
    await ensureSeed(req.user.id);

    const q = String(req.query?.q ?? "").trim();
    const clase = String(req.query?.clase ?? "").trim();

    const where = [];
    const params = [];
    if (q) {
      params.push(`%${q}%`);
      const idx = params.length;
      where.push(`(t.termino ilike $${idx} or t.definicion ilike $${idx} or coalesce(t.analogia, '') ilike $${idx})`);
    }
    if (clase && CLASES_VALIDAS.has(clase)) {
      params.push(clase);
      where.push(`t.clase = $${params.length}`);
    }

    const whereSql = where.length ? `where ${where.join(" and ")}` : "";
    const { rows: terminosRows } = await db.query(
      `select t.id, t.termino, t.clase, t.definicion, t.analogia, t.user_id, u.name as autor, t.created_at
       from glosario_terminos t
       join users u on u.id = t.user_id
       ${whereSql}
       order by lower(t.termino) asc, t.id asc
       limit 200`,
      params
    );

    if (!terminosRows.length) return res.json({ terminos: [] });

    const ids = terminosRows.map((t) => t.id);
    const { rows: ejemplosRows } = await db.query(
      `select e.id, e.termino_id, e.ejemplo, e.user_id, u.name as autor, e.created_at
       from glosario_ejemplos e
       join users u on u.id = e.user_id
       where e.termino_id = any($1::int[])
       order by e.created_at asc, e.id asc`,
      [ids]
    );

    const porTermino = new Map();
    for (const ej of ejemplosRows) {
      if (!porTermino.has(ej.termino_id)) porTermino.set(ej.termino_id, []);
      porTermino.get(ej.termino_id).push(ej);
    }

    const terminos = terminosRows.map((t) => ({
      ...t,
      analogia: t.analogia || "",
      ejemplos: porTermino.get(t.id) || [],
    }));

    res.json({ terminos });
  }));

  // 2. Agregar un término nuevo (409 si ya existe sin distinguir mayúsculas/minúsculas)
  router.post("/", needUser, needCourse, wrap(async (req, res) => {
    await ensureSeed(req.user.id);

    const termino = String(req.body?.termino ?? "").trim();
    const clase = String(req.body?.clase ?? "").trim();
    const definicion = String(req.body?.definicion ?? "").trim();
    const analogia = String(req.body?.analogia ?? "").trim();

    if (!termino || termino.length > 80) {
      return res.status(400).json({ error: "Escribí un término de entre 1 y 80 caracteres" });
    }
    if (!CLASES_VALIDAS.has(clase)) {
      return res.status(400).json({ error: "Elegí una clase válida (Clase 1, Clase 2 o Clase 3)" });
    }
    if (!definicion || definicion.length > 600) {
      return res.status(400).json({ error: "Escribí una definición de entre 1 y 600 caracteres" });
    }
    if (analogia.length > 300) {
      return res.status(400).json({ error: "La analogía puede tener hasta 300 caracteres" });
    }

    try {
      const { rows } = await db.query(
        `insert into glosario_terminos (user_id, termino, clase, definicion, analogia)
         values ($1, $2, $3, $4, $5)
         returning id, termino, clase, definicion, analogia, user_id, created_at`,
        [req.user.id, termino, clase, definicion, analogia || null]
      );
      const nuevo = {
        ...rows[0],
        analogia: rows[0].analogia || "",
        autor: req.user.name,
        ejemplos: [],
      };
      broadcast({
        name: req.user.name,
        task: "Glosario vivo",
        kind: "text",
        content: `${termino} (${clase}): ${definicion}`,
        at: new Date().toISOString(),
      });
      res.status(201).json({ termino: nuevo });
    } catch (err) {
      if (err?.code === "23505") {
        return res.status(409).json({ error: "Ese término ya está en el glosario: sumale un ejemplo abajo" });
      }
      throw err;
    }
  }));

  // 3. Sumar un ejemplo a un término existente
  router.post("/:id/ejemplos", needUser, needCourse, wrap(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "ID de término inválido" });
    }
    const ejemplo = String(req.body?.ejemplo ?? "").trim();
    if (!ejemplo || ejemplo.length > 400) {
      return res.status(400).json({ error: "Escribí un ejemplo de entre 1 y 400 caracteres" });
    }

    const { rows: tRows } = await db.query(
      "select id, termino from glosario_terminos where id = $1",
      [id]
    );
    if (!tRows[0]) {
      return res.status(404).json({ error: "Término no encontrado" });
    }

    const { rows } = await db.query(
      `insert into glosario_ejemplos (termino_id, user_id, ejemplo)
       values ($1, $2, $3)
       returning id, termino_id, ejemplo, user_id, created_at`,
      [id, req.user.id, ejemplo]
    );
    res.status(201).json({ ejemplo: { ...rows[0], autor: req.user.name } });
  }));
}
