import express from "express";
import pg from "pg";
import { marked } from "marked";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const IS_PROD = process.env.NODE_ENV === "production";
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "").toLowerCase();
const INVITE_CODE = process.env.INVITE_CODE || ""; // si está vacío, el registro es abierto
const UNLOCK_THRESHOLD = Number(process.env.UNLOCK_THRESHOLD || 4);
const SESSION_DAYS = 30;

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL || "postgres://curso:curso@localhost:5432/curso",
});

// ---------- Base de datos ----------
async function initDb() {
  for (let i = 0; i < 30; i++) {
    try {
      await pool.query("select 1");
      break;
    } catch (e) {
      if (i === 29) throw e;
      console.log("Esperando a la base de datos...");
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  await pool.query(`
    create table if not exists users (
      id serial primary key,
      name text not null,
      email text not null unique,
      password_hash text not null,
      role text not null default 'student',
      created_at timestamptz not null default now()
    );
    create table if not exists sessions (
      token text primary key,
      user_id int not null references users(id) on delete cascade,
      expires_at timestamptz not null
    );
    create table if not exists modules (
      slug text primary key,
      position int not null,
      title text not null,
      body_md text not null,
      forced_open boolean not null default false
    );
    create table if not exists tasks (
      key text primary key,
      module_slug text not null references modules(slug) on delete cascade,
      position int not null,
      title text not null,
      kind text not null default 'text',
      steps jsonb not null default '[]'
    );
    create table if not exists submissions (
      id serial primary key,
      user_id int not null references users(id) on delete cascade,
      task_key text not null references tasks(key) on delete cascade,
      content text not null,
      created_at timestamptz not null default now(),
      unique (user_id, task_key)
    );
  `);
  await seedContent();
}

// Lee content/ y lo sincroniza con la base. Editar los .md y reiniciar actualiza el material.
async function seedContent() {
  const dir = path.join(__dirname, "content", "modules");
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith(".md")).sort();
  const tasks = JSON.parse(await fs.readFile(path.join(__dirname, "content", "tasks.json"), "utf8"));
  for (const [i, file] of files.entries()) {
    const slug = file.replace(/\.md$/, "");
    const md = await fs.readFile(path.join(dir, file), "utf8");
    const title = (md.match(/^#\s+(.+)$/m) || [, slug])[1];
    await pool.query(
      `insert into modules (slug, position, title, body_md) values ($1,$2,$3,$4)
       on conflict (slug) do update set position=$2, title=$3, body_md=$4`,
      [slug, i, title, md]
    );
    for (const [j, t] of (tasks[slug] || []).entries()) {
      await pool.query(
        `insert into tasks (key, module_slug, position, title, kind, steps) values ($1,$2,$3,$4,$5,$6)
         on conflict (key) do update set module_slug=$2, position=$3, title=$4, kind=$5, steps=$6`,
        [t.key, slug, j, t.title, t.kind || "text", JSON.stringify(t.steps || [])]
      );
    }
  }
}

// ---------- Contraseñas y sesiones ----------
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}
function verifyPassword(pw, stored) {
  const [saltHex, hashHex] = stored.split(":");
  const hash = crypto.scryptSync(pw, Buffer.from(saltHex, "hex"), 64);
  return crypto.timingSafeEqual(hash, Buffer.from(hashHex, "hex"));
}
function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
async function startSession(res, userId) {
  const token = crypto.randomBytes(32).toString("hex");
  await pool.query(
    `insert into sessions (token, user_id, expires_at) values ($1,$2, now() + ($3 || ' days')::interval)`,
    [token, userId, String(SESSION_DAYS)]
  );
  res.cookie("session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: IS_PROD,
    maxAge: SESSION_DAYS * 86400 * 1000,
  });
}

// Límite simple de intentos de login por IP (en memoria; alcanza para 5 estudiantes)
const attempts = new Map();
function tooManyAttempts(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  list.push(now);
  attempts.set(ip, list);
  return list.length > 20;
}

// ---------- App ----------
const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "20kb" }));

app.use(async (req, res, next) => {
  const token = parseCookies(req).session;
  req.user = null;
  if (token) {
    const { rows } = await pool.query(
      `select u.id, u.name, u.email, u.role from sessions s join users u on u.id=s.user_id
       where s.token=$1 and s.expires_at > now()`,
      [token]
    );
    req.user = rows[0] || null;
  }
  next();
});
const needUser = (req, res, next) => (req.user ? next() : res.status(401).json({ error: "Iniciá sesión" }));
const needAdmin = (req, res, next) =>
  req.user?.role === "admin" ? next() : res.status(403).json({ error: "Solo el docente" });
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

// --- Autenticación
app.post("/api/register", wrap(async (req, res) => {
  if (tooManyAttempts(req.ip)) return res.status(429).json({ error: "Demasiados intentos" });
  const { name = "", email = "", password = "", invite = "" } = req.body || {};
  if (INVITE_CODE && invite !== INVITE_CODE) return res.status(403).json({ error: "Código de invitación incorrecto" });
  if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: "Nombre o mail inválido" });
  if (password.length < 8) return res.status(400).json({ error: "La contraseña necesita al menos 8 caracteres" });
  const role = email.toLowerCase() === ADMIN_EMAIL ? "admin" : "student";
  try {
    const { rows } = await pool.query(
      `insert into users (name, email, password_hash, role) values ($1,$2,$3,$4) returning id`,
      [name.trim().slice(0, 80), email.toLowerCase(), hashPassword(password), role]
    );
    await startSession(res, rows[0].id);
    res.json({ ok: true });
  } catch (e) {
    if (e.code === "23505") return res.status(409).json({ error: "Ese mail ya está registrado" });
    throw e;
  }
}));

app.post("/api/login", wrap(async (req, res) => {
  if (tooManyAttempts(req.ip)) return res.status(429).json({ error: "Demasiados intentos" });
  const { email = "", password = "" } = req.body || {};
  const { rows } = await pool.query("select id, password_hash from users where email=$1", [email.toLowerCase()]);
  if (!rows[0] || !verifyPassword(password, rows[0].password_hash))
    return res.status(401).json({ error: "Mail o contraseña incorrectos" });
  await startSession(res, rows[0].id);
  res.json({ ok: true });
}));

app.post("/api/logout", wrap(async (req, res) => {
  const token = parseCookies(req).session;
  if (token) await pool.query("delete from sessions where token=$1", [token]);
  res.clearCookie("session");
  res.json({ ok: true });
}));

app.get("/api/me", (req, res) => res.json({ user: req.user }));

// --- Módulos y progreso
// Un módulo se desbloquea si es el primero, si el docente lo abrió, o si suficientes
// estudiantes terminaron todas las consignas del módulo anterior.
async function moduleOverview() {
  const { rows: students } = await pool.query("select count(*)::int n from users where role='student'");
  const S = students[0].n;
  const { rows } = await pool.query(`
    select m.slug, m.position, m.title, m.forced_open,
      (select count(*)::int from tasks t where t.module_slug=m.slug) as task_count,
      (select count(*)::int from submissions s join tasks t on t.key=s.task_key join users u on u.id=s.user_id
         where t.module_slug=m.slug and u.role='student') as done_count,
      (select count(*)::int from users u where u.role='student' and
         (select count(*) from submissions s join tasks t on t.key=s.task_key
            where s.user_id=u.id and t.module_slug=m.slug) = (select count(*) from tasks t where t.module_slug=m.slug)
         and (select count(*) from tasks t where t.module_slug=m.slug) > 0) as finished_students
    from modules m order by m.position`);
  const needed = Math.max(1, Math.min(UNLOCK_THRESHOLD, S));
  return rows.map((m, i) => ({
    slug: m.slug,
    title: m.title,
    taskCount: m.task_count,
    progress: m.task_count && S ? m.done_count / (m.task_count * S) : 0,
    finishedStudents: m.finished_students,
    unlocked: i === 0 || m.forced_open || rows[i - 1].finished_students >= needed,
    forcedOpen: m.forced_open,
    needed,
  }));
}

app.get("/api/modules", needUser, wrap(async (req, res) => {
  const overview = await moduleOverview();
  const { rows: students } = await pool.query("select count(*)::int n from users where role='student'");
  res.json({ modules: overview, students: students[0].n });
}));

app.get("/api/modules/:slug", needUser, wrap(async (req, res) => {
  const overview = (await moduleOverview()).find((m) => m.slug === req.params.slug);
  if (!overview) return res.status(404).json({ error: "No existe" });
  if (!overview.unlocked && req.user.role !== "admin") return res.status(403).json({ error: "Módulo bloqueado todavía" });
  const { rows } = await pool.query("select title, body_md from modules where slug=$1", [req.params.slug]);
  const { rows: tasks } = await pool.query(
    `select t.key, t.title, t.kind, t.steps, s.content as submission
     from tasks t left join submissions s on s.task_key=t.key and s.user_id=$2
     where t.module_slug=$1 order by t.position`,
    [req.params.slug, req.user.id]
  );
  res.json({ title: rows[0].title, html: marked.parse(rows[0].body_md), tasks });
}));

app.post("/api/tasks/:key/submit", needUser, wrap(async (req, res) => {
  const content = String(req.body?.content || "").trim().slice(0, 4000);
  if (!content) return res.status(400).json({ error: "Falta el contenido" });
  const { rows } = await pool.query("select key, kind, title, module_slug from tasks where key=$1", [req.params.key]);
  const task = rows[0];
  if (!task) return res.status(404).json({ error: "No existe la consigna" });
  if (task.kind === "link" && !/^https?:\/\/\S+$/i.test(content))
    return res.status(400).json({ error: "Pegá un link que empiece con http:// o https://" });
  const mod = (await moduleOverview()).find((m) => m.slug === task.module_slug);
  if (!mod.unlocked && req.user.role !== "admin") return res.status(403).json({ error: "Módulo bloqueado" });
  await pool.query(
    `insert into submissions (user_id, task_key, content) values ($1,$2,$3)
     on conflict (user_id, task_key) do update set content=$3, created_at=now()`,
    [req.user.id, task.key, content]
  );
  broadcast({ name: req.user.name, task: task.title, kind: task.kind, content, at: new Date().toISOString() });
  res.json({ ok: true });
}));

// --- Docente
app.post("/api/admin/modules/:slug/open", needAdmin, wrap(async (req, res) => {
  const open = req.body?.open !== false;
  await pool.query("update modules set forced_open=$2 where slug=$1", [req.params.slug, open]);
  res.json({ ok: true });
}));

// --- Pantalla de clase (solo docente): entregas recientes + eventos en vivo
const clients = new Set();
function broadcast(event) {
  const data = `data: ${JSON.stringify(event)}\n\n`;
  for (const c of clients) c.write(data);
}
app.get("/api/class/recent", needAdmin, wrap(async (req, res) => {
  const { rows } = await pool.query(
    `select u.name, t.title as task, t.kind, s.content, s.created_at as at
     from submissions s join users u on u.id=s.user_id join tasks t on t.key=s.task_key
     where u.role='student' order by s.created_at desc limit 20`
  );
  res.json({ submissions: rows.reverse(), modules: await moduleOverview() });
}));
app.get("/api/class/stream", needAdmin, (req, res) => {
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
  res.flushHeaders();
  res.write(": conectado\n\n");
  clients.add(res);
  const ping = setInterval(() => res.write(": ping\n\n"), 25000);
  req.on("close", () => {
    clearInterval(ping);
    clients.delete(res);
  });
});

app.get("/healthz", (req, res) => res.send("ok"));
// no-cache = el navegador revalida siempre; así los cambios en vivo se ven al recargar
app.use(express.static(path.join(__dirname, "public"), { setHeaders: (res) => res.setHeader("Cache-Control", "no-cache") }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Error del servidor" });
});

await initDb();
app.listen(PORT, () => console.log(`App del curso escuchando en :${PORT}`));
