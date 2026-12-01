// Backend de la feature "encuestas" (Encuestas en vivo).
// Acuerdos: voto único y definitivo (409), creación solo docente (admin) y resultados ocultos hasta votar o cerrar.
export default function register({ router, db, needUser, needAdmin, needCourse, wrap, broadcast }) {
  // 1. Listar encuestas con opciones, conteos (GROUP BY / COUNT) y mi_voto
  router.get("/", needUser, needCourse, wrap(async (req, res) => {
    const { rows: encuestasRows } = await db.query(
      `select e.id, e.pregunta, e.cerrada, e.user_id, u.name as autor, e.created_at,
              mv.opcion_id as mi_voto
       from encuestas e
       join users u on u.id = e.user_id
       left join encuesta_votos mv on mv.encuesta_id = e.id and mv.user_id = $1
       order by e.cerrada asc, e.created_at desc, e.id desc
       limit 50`,
      [req.user.id]
    );

    if (!encuestasRows.length) return res.json({ encuestas: [] });

    const ids = encuestasRows.map((e) => e.id);
    const { rows: opcionesRows } = await db.query(
      `select o.id, o.encuesta_id, o.texto, o.position, count(v.id)::int as votos
       from encuesta_opciones o
       left join encuesta_votos v on v.opcion_id = o.id
       where o.encuesta_id = any($1::int[])
       group by o.id, o.encuesta_id, o.texto, o.position
       order by o.encuesta_id, o.position, o.id`,
      [ids]
    );

    const porEncuesta = new Map();
    for (const o of opcionesRows) {
      if (!porEncuesta.has(o.encuesta_id)) porEncuesta.set(o.encuesta_id, []);
      porEncuesta.get(o.encuesta_id).push(o);
    }

    const isAdmin = req.user.role === "admin";
    const encuestas = encuestasRows.map((e) => {
      const opts = porEncuesta.get(e.id) || [];
      const totalVotos = opts.reduce((acc, o) => acc + o.votos, 0);
      const miVoto = e.mi_voto ?? null;
      const visibles = Boolean(e.cerrada) || miVoto !== null || isAdmin;
      return {
        id: e.id,
        pregunta: e.pregunta,
        cerrada: Boolean(e.cerrada),
        user_id: e.user_id,
        autor: e.autor,
        total_votos: totalVotos,
        mi_voto: miVoto,
        resultados_visibles: visibles,
        created_at: e.created_at,
        opciones: opts.map((o) => ({
          id: o.id,
          texto: o.texto,
          votos: visibles ? o.votos : null,
        })),
      };
    });

    res.json({ encuestas });
  }));

  // 2. Crear una encuesta (solo docente)
  router.post("/", needUser, needCourse, needAdmin, wrap(async (req, res) => {
    const pregunta = String(req.body?.pregunta ?? "").trim();
    if (!pregunta || pregunta.length > 180) {
      return res.status(400).json({ error: "Escribí una pregunta de entre 1 y 180 caracteres" });
    }

    const rawOpciones = req.body?.opciones;
    if (!Array.isArray(rawOpciones) || rawOpciones.length < 2 || rawOpciones.length > 6) {
      return res.status(400).json({ error: "La encuesta debe tener entre 2 y 6 opciones" });
    }

    const opciones = rawOpciones.map((x) => String(x ?? "").trim());
    if (opciones.some((t) => !t || t.length > 100)) {
      return res.status(400).json({ error: "Cada opción debe tener entre 1 y 100 caracteres" });
    }
    const lower = new Set(opciones.map((t) => t.toLowerCase()));
    if (lower.size !== opciones.length) {
      return res.status(400).json({ error: "Las opciones no pueden estar repetidas" });
    }

    const client = await db.connect();
    let encuesta;
    try {
      await client.query("begin");
      const { rows } = await client.query(
        `insert into encuestas (user_id, pregunta) values ($1, $2)
         returning id, pregunta, cerrada, user_id, created_at`,
        [req.user.id, pregunta]
      );
      const e = rows[0];
      const opcionesCreadas = [];
      for (let i = 0; i < opciones.length; i++) {
        const { rows: opRows } = await client.query(
          `insert into encuesta_opciones (encuesta_id, texto, position) values ($1, $2, $3)
           returning id, texto`,
          [e.id, opciones[i], i]
        );
        opcionesCreadas.push({ id: opRows[0].id, texto: opRows[0].texto, votos: 0 });
      }
      await client.query("commit");
      encuesta = {
        id: e.id,
        pregunta: e.pregunta,
        cerrada: Boolean(e.cerrada),
        user_id: e.user_id,
        autor: req.user.name,
        total_votos: 0,
        mi_voto: null,
        resultados_visibles: true,
        created_at: e.created_at,
        opciones: opcionesCreadas,
      };
    } catch (err) {
      await client.query("rollback").catch(() => {});
      throw err;
    } finally {
      client.release();
    }

    broadcast({
      name: req.user.name,
      task: "Nueva encuesta",
      kind: "text",
      content: pregunta,
      at: new Date().toISOString(),
    });
    res.status(201).json({ encuesta });
  }));

  // 3. Votar una opción (voto único y definitivo)
  router.post("/:id/votar", needUser, needCourse, wrap(async (req, res) => {
    const id = Number(req.params.id);
    const opcionId = Number(req.body?.opcion_id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "ID de encuesta inválido" });
    }
    if (!Number.isInteger(opcionId) || opcionId <= 0) {
      return res.status(400).json({ error: "Elegí una opción válida para votar" });
    }

    const { rows: encRows } = await db.query(
      "select id, cerrada from encuestas where id = $1",
      [id]
    );
    const encuesta = encRows[0];
    if (!encuesta) return res.status(404).json({ error: "Encuesta no encontrada" });
    if (encuesta.cerrada) return res.status(400).json({ error: "La encuesta está cerrada" });

    const { rows: optRows } = await db.query(
      "select id from encuesta_opciones where id = $1 and encuesta_id = $2",
      [opcionId, id]
    );
    if (!optRows[0]) {
      return res.status(400).json({ error: "La opción no pertenece a esta encuesta" });
    }

    try {
      await db.query(
        `insert into encuesta_votos (encuesta_id, opcion_id, user_id)
         values ($1, $2, $3)`,
        [id, opcionId, req.user.id]
      );
    } catch (err) {
      if (err?.code === "23505") {
        return res.status(409).json({ error: "Ya votaste en esta encuesta" });
      }
      throw err;
    }

    res.json({ ok: true });
  }));

  // 4. Cerrar o reabrir una encuesta (solo creador o docente)
  router.patch("/:id/cerrar", needUser, needCourse, wrap(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "ID de encuesta inválido" });
    }

    const { rows } = await db.query(
      "select id, user_id, pregunta, cerrada from encuestas where id = $1",
      [id]
    );
    const encuesta = rows[0];
    if (!encuesta) return res.status(404).json({ error: "Encuesta no encontrada" });
    if (encuesta.user_id !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({ error: "Solo quien creó la encuesta o el docente puede cerrarla" });
    }

    const cerrada = typeof req.body?.cerrada === "boolean" ? req.body.cerrada : true;
    await db.query("update encuestas set cerrada = $1 where id = $2", [cerrada, id]);

    if (cerrada && !encuesta.cerrada) {
      broadcast({
        name: req.user.name,
        task: "Encuesta cerrada",
        kind: "text",
        content: encuesta.pregunta,
        at: new Date().toISOString(),
      });
    }

    res.json({ ok: true, cerrada });
  }));
}
