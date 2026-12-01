// Banco de recursos (Persona A): endpoints según CONTRACT.md.
// Todos los valores van como parámetros ($1, $2, ...) y de `users` solo se lee `id` y `name`.
const CATEGORIAS = ["prompt", "herramienta", "guia"];

// Consulta base de un recurso con su autor, la cantidad de votos y si quien mira ya votó ($1 = id del usuario).
const SELECT_RECURSOS = `
  select r.id, r.categoria, r.titulo, r.contenido, r.url, r.user_id, u.name as autor,
         (select count(*)::int from recurso_votos v where v.recurso_id = r.id) as votos,
         exists (select 1 from recurso_votos v where v.recurso_id = r.id and v.user_id = $1) as yo_vote,
         r.created_at
  from recursos r
  join users u on u.id = r.user_id`;

// Para que `%` y `_` escritos en la búsqueda se tomen como texto y no como comodines de ILIKE.
const escaparLike = (texto) => texto.replace(/[\\%_]/g, (c) => `\\${c}`);

function leerId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "ID inválido" });
    return null;
  }
  return id;
}

export default function register({ router, db, needUser, needCourse, wrap, broadcast }) {
  // 1. Listar y buscar: GET /api/f/recursos?q=&categoria=
  router.get("/", needUser, needCourse, wrap(async (req, res) => {
    const q = String(req.query.q ?? "").trim().slice(0, 100);
    const categoria = String(req.query.categoria ?? "").trim();
    if (categoria && !CATEGORIAS.includes(categoria)) {
      return res.status(400).json({ error: "Categoría inválida" });
    }
    const { rows } = await db.query(
      `${SELECT_RECURSOS}
       where ($2::text is null or r.titulo ilike $2::text or r.contenido ilike $2::text)
         and ($3::text is null or r.categoria = $3::text)
       order by r.created_at desc, r.id desc
       limit 100`,
      [req.user.id, q ? `%${escaparLike(q)}%` : null, categoria || null]
    );
    res.json({ recursos: rows });
  }));

  // 2. Publicar: POST /api/f/recursos
  router.post("/", needUser, needCourse, wrap(async (req, res) => {
    const categoria = String(req.body?.categoria ?? "").trim();
    const titulo = String(req.body?.titulo ?? "").trim();
    const contenido = String(req.body?.contenido ?? "").trim();
    const url = String(req.body?.url ?? "").trim();

    if (!CATEGORIAS.includes(categoria)) {
      return res.status(400).json({ error: "Elegí una categoría: prompt, herramienta o guía" });
    }
    if (!titulo || titulo.length > 120) {
      return res.status(400).json({ error: "El título es obligatorio (hasta 120 caracteres)" });
    }
    if (!contenido || contenido.length > 2000) {
      return res.status(400).json({ error: "El contenido es obligatorio (hasta 2000 caracteres)" });
    }
    if (url && (url.length > 500 || !/^https?:\/\/\S+$/i.test(url))) {
      return res.status(400).json({ error: "La URL debe empezar con http:// o https:// (hasta 500 caracteres)" });
    }

    const { rows } = await db.query(
      `insert into recursos (user_id, categoria, titulo, contenido, url) values ($1, $2, $3, $4, $5)
       returning id, categoria, titulo, contenido, url, user_id, created_at`,
      [req.user.id, categoria, titulo, contenido, url || null]
    );
    const { created_at, ...datos } = rows[0];
    const recurso = { ...datos, autor: req.user.name, votos: 0, yo_vote: false, created_at };
    broadcast({ name: req.user.name, task: "Banco de recursos", kind: "text", content: titulo, at: new Date().toISOString() });
    res.status(201).json({ recurso });
  }));

  // 3. Marcar o desmarcar "Me sirvió" (toggle): POST /api/f/recursos/:id/util
  router.post("/:id/util", needUser, needCourse, wrap(async (req, res) => {
    const id = leerId(req, res);
    if (id === null) return;
    const { rows: encontrados } = await db.query("select id from recursos where id = $1", [id]);
    if (!encontrados[0]) return res.status(404).json({ error: "Recurso no encontrado" });

    // Si ya había votado, se borra el voto; si no, se agrega.
    const { rows: borrados } = await db.query(
      "delete from recurso_votos where recurso_id = $1 and user_id = $2 returning id",
      [id, req.user.id]
    );
    const util = borrados.length === 0;
    if (util) {
      await db.query(
        "insert into recurso_votos (recurso_id, user_id) values ($1, $2) on conflict (recurso_id, user_id) do nothing",
        [id, req.user.id]
      );
    }
    const { rows } = await db.query("select count(*)::int as votos from recurso_votos where recurso_id = $1", [id]);
    res.json({ ok: true, util, votos: rows[0].votos });
  }));

  // 4. Borrar (solo autor o docente): DELETE /api/f/recursos/:id
  router.delete("/:id", needUser, needCourse, wrap(async (req, res) => {
    const id = leerId(req, res);
    if (id === null) return;
    const { rows } = await db.query("select id, user_id from recursos where id = $1", [id]);
    const recurso = rows[0];
    if (!recurso) return res.status(404).json({ error: "Recurso no encontrado" });
    if (recurso.user_id !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({ error: "Solo podés borrar tus propios recursos" });
    }
    await db.query("delete from recursos where id = $1", [id]);
    res.json({ ok: true });
  }));
}
