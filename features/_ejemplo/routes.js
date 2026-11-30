// Feature modelo: muestra cómo definir endpoints Express con PostgreSQL (db.query con $1, $2),
// verificación de usuario y permisos sin exponer datos privados de `users`.
export default function register({ router, db, needUser, needCourse, wrap, broadcast }) {
  router.get("/", needUser, needCourse, wrap(async (req, res) => {
    const { rows } = await db.query(
      `select n.id, n.texto, n.user_id, u.name as autor, n.created_at
       from ejemplo_notas n
       join users u on u.id = n.user_id
       order by n.created_at desc, n.id desc
       limit 50`
    );
    res.json({ notas: rows });
  }));

  router.post("/", needUser, needCourse, wrap(async (req, res) => {
    const texto = String(req.body?.texto ?? "").trim();
    if (!texto || texto.length > 280) {
      return res.status(400).json({ error: "Escribí una nota de hasta 280 caracteres" });
    }
    const { rows } = await db.query(
      `insert into ejemplo_notas (user_id, texto) values ($1, $2)
       returning id, texto, user_id, created_at`,
      [req.user.id, texto]
    );
    const nota = { ...rows[0], autor: req.user.name };
    broadcast({ name: req.user.name, task: "Nota de ejemplo", kind: "text", content: texto, at: new Date().toISOString() });
    res.status(201).json({ nota });
  }));

  router.delete("/:id", needUser, needCourse, wrap(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "ID inválido" });
    const { rows } = await db.query("select id, user_id from ejemplo_notas where id = $1", [id]);
    const nota = rows[0];
    if (!nota) return res.status(404).json({ error: "Nota no encontrada" });
    if (nota.user_id !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({ error: "Solo podés borrar tus propias notas" });
    }
    await db.query("delete from ejemplo_notas where id = $1", [id]);
    res.json({ ok: true });
  }));
}
