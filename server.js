// App de la Clase 1 del curso de IA (abierta y gratuita, sin instalar nada): registro (nombre, mail y celular
// opcional para el grupo de WhatsApp), encuesta de nivel, consignas con entregas, pantalla de clase en vivo y
// publicación de páginas web de los estudiantes (que se sirven aisladas en /sitios/<slug>/ y se muestran en el
// Showcase). Las claves de API por estudiante y el desbloqueo por módulos se quitaron para esta primera clase:
// están en el historial de git (commit a53749c) por si se retoman.
import express from "express";
import { marked, Marked } from "marked";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { db as pool } from "./db.js";

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Parser para CONTRACT.md: escapa HTML crudo y filtra links peligrosos por si un PR modifica el contrato.
const safeMarked = new Marked({
  renderer: {
    html(token) {
      return escapeHtml(typeof token === "string" ? token : token.raw || "");
    },
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      if (!/^(https?:\/\/|\/|#)/i.test(href || "")) return text;
      const t = title ? ` title="${escapeHtml(title)}"` : "";
      return `<a href="${escapeHtml(href)}"${t} target="_blank" rel="noopener noreferrer">${text}</a>`;
    },
  },
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const IS_PROD = process.env.NODE_ENV === "production";
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || (pool.isLocal ? "docente@taller.local" : "")).toLowerCase();
// Registro abierto a cualquiera que tenga el link. Este tope solo evita que alguien llene la base con cuentas falsas:
// con la clase abierta se espera mucha menos gente. Se cambia con la variable MAX_STUDENTS.
const MAX_STUDENTS = Number(process.env.MAX_STUDENTS || 60);
const SESSION_DAYS = 30;
const FEATURES_DIR = path.join(__dirname, "features");
const FEATURE_ID_RE = /^[a-z0-9_-]{1,30}$/;
const LAB_API_URL = (process.env.LAB_API_URL || "https://lab.puaj.club").replace(/\/$/, "");

const INTAKE = JSON.parse(await fs.readFile(path.join(__dirname, "content", "intake.json"), "utf8"));

// Valida las respuestas de la encuesta y devuelve solo las preguntas conocidas, ya normalizadas.
function cleanIntake(raw) {
  const out = {};
  for (const q of INTAKE.questions) {
    let v = raw?.[q.id];
    if (q.type === "multi") {
      v = Array.isArray(v) ? v.filter((x) => q.options.includes(x)) : [];
      if (q.max) v = v.slice(0, q.max);
      if (q.required && !v.length) throw new Error(`Falta responder: ${q.label}`);
    } else if (q.type === "choice") {
      if (v && !q.options.includes(v)) v = "";
      if (q.required && !v) throw new Error(`Falta responder: ${q.label}`);
    } else if (q.type === "scale") {
      v = Number(v);
      if (![1, 2, 3, 4].includes(v)) {
        if (q.required) throw new Error(`Falta responder: ${q.label}`);
        v = null;
      }
    } else {
      v = String(v || "").trim().slice(0, 1500);
      if (q.required && !v) throw new Error(`Falta responder: ${q.label}`);
    }
    out[q.id] = v;
  }
  return out;
}

// ---------- Base de datos ----------
async function initDb() {
  if (!pool.isLocal) {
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
  }
  await pool.exec(`
    create table if not exists users (
      id serial primary key,
      name text not null,
      email text not null unique,
      password_hash text not null,
      role text not null default 'student',
      created_at timestamptz not null default now()
    );
    create table if not exists settings (key text primary key, value text not null);
    insert into settings (key, value) values ('course_active', 'false') on conflict (key) do nothing;
    insert into settings (key, value) values ('features_active', 'false') on conflict (key) do nothing;
    insert into settings (key, value) values ('closed_modules', '[]') on conflict (key) do nothing;
    alter table users add column if not exists phone text;
    create table if not exists sessions (
      token text primary key,
      user_id int not null references users(id) on delete cascade,
      expires_at timestamptz not null
    );
    create table if not exists modules (
      slug text primary key,
      position int not null,
      title text not null,
      body_md text not null
    );
    create table if not exists tasks (
      key text primary key,
      module_slug text not null references modules(slug) on delete cascade,
      position int not null,
      title text not null,
      kind text not null default 'text',
      steps jsonb not null default '[]'
    );
    alter table tasks add column if not exists requires_features boolean not null default false;
    create table if not exists sites (
      id serial primary key,
      user_id int not null unique references users(id) on delete cascade,
      slug text not null unique,
      updated_at timestamptz not null default now()
    );
    create table if not exists site_files (
      site_id int not null references sites(id) on delete cascade,
      name text not null,
      content text not null,
      unique (site_id, name)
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
  await seedDevData();
}

// Datos de prueba para desarrollo local (solo cuando la base arranca vacía con PGlite o SEED_DEMO=1)
async function seedDevData() {
  if (!pool.isLocal && process.env.SEED_DEMO !== "1") return;
  const { rows } = await pool.query("select count(*)::int n from users");
  if (rows[0].n > 0) return;
  const demoUsers = [
    ["Pedro (docente)", "docente@taller.local", "admin"],
    ["Ana", "ana@taller.local", "student"],
    ["Juan", "juan@taller.local", "student"],
  ];
  for (const [name, email, role] of demoUsers) {
    await pool.query(
      `insert into users (name, email, password_hash, role) values ($1,$2,$3,$4) on conflict (email) do nothing`,
      [name, email, hashPassword("curso1234"), role]
    );
  }
  await pool.query("update settings set value='true' where key in ('course_active', 'features_active')");
  console.log("Base local inicializada con usuarios de prueba (clave: curso1234):");
  console.log("  - docente@taller.local (docente)");
  console.log("  - ana@taller.local (estudiante)");
  console.log("  - juan@taller.local (estudiante)");
}

// Lee content/ y lo sincroniza con la base. Editar los .md y reiniciar actualiza el material.
async function seedContent() {
  const dir = path.join(__dirname, "content", "modules");
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith(".md")).sort();
  const tasks = JSON.parse(await fs.readFile(path.join(__dirname, "content", "tasks.json"), "utf8"));
  const slugs = files.map((f) => f.replace(/\.md$/, ""));
  // Borra las consignas que ya no están en tasks.json (sus entregas se borran en cascada)
  const keys = Object.values(tasks).flat().map((t) => t.key);
  await pool.query("delete from tasks where key <> all($1::text[])", [keys]);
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
        `insert into tasks (key, module_slug, position, title, kind, steps, requires_features) values ($1,$2,$3,$4,$5,$6,$7)
         on conflict (key) do update set module_slug=$2, position=$3, title=$4, kind=$5, steps=$6, requires_features=$7`,
        [t.key, slug, j, t.title, t.kind || "text", JSON.stringify(t.steps || []), Boolean(t.requiresFeatures)]
      );
    }
  }
  // Borra los módulos que ya no tienen archivo. Va DESPUÉS de actualizar las consignas: así una consigna
  // que cambió de módulo (mismo key) ya apunta al módulo nuevo y conserva sus entregas; lo que quede
  // colgando del módulo viejo se borra primero (tasks tiene clave foránea a modules).
  await pool.query("delete from tasks where module_slug <> all($1::text[])", [slugs]);
  await pool.query("delete from modules where slug <> all($1::text[])", [slugs]);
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

// Límites de intentos (en memoria). En el aula todos entran por el mismo wifi, o sea la misma IP: por eso los
// inicios de sesión fallidos se cuentan por IP + mail (una persona que se equivoca no bloquea a las demás) y
// el tope por IP es alto.
const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map();
const recent = (key) => {
  const list = (hits.get(key) || []).filter((t) => Date.now() - t < WINDOW_MS);
  hits.set(key, list);
  return list;
};
const record = (key) => {
  const list = recent(key);
  list.push(Date.now());
  return list.length;
};
setInterval(() => { for (const k of [...hits.keys()]) if (!recent(k).length) hits.delete(k); }, WINDOW_MS).unref();
const TOO_MANY = { error: "Demasiados intentos. Esperá unos minutos y probá de nuevo." };

// Celular opcional: se guarda solo con dígitos (y un + inicial si lo puso), para armar el grupo de WhatsApp.
function cleanPhone(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  if (text.length > 30 || !/^[+\d\s().-]+$/.test(text)) throw new Error("El celular solo puede tener números, espacios, + y guiones");
  const digits = text.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) throw new Error("El celular no parece válido: revisá que tenga el código de área");
  return (text.startsWith("+") ? "+" : "") + digits;
}

// ---------- App ----------
const app = express();
app.set("trust proxy", 1);
// Las páginas de estudiantes se sirven ANTES de cualquier otra cosa (sin sesión, sin cookies, sin parseo).
// Es contenido NO confiable: ver el comentario de la sección "Sitios de estudiantes" más abajo.
const SITE_CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};
app.use("/sitios", (req, res, next) => {
  // sandbox sin allow-same-origin: aunque la página se abra directo en una pestaña, su origen es opaco
  // y no puede leer cookies ni llamar a la API de la app como si fuera quien la mira.
  res.set({
    "Content-Security-Policy": "sandbox allow-scripts allow-forms allow-popups allow-modals",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-cache",
  });
  next();
});
// Sin la barra final los links relativos (style.css) se romperían: se redirige a /sitios/<slug>/
app.all("/sitios/:slug", (req, res, next) =>
  req.path.endsWith("/") ? next() : res.redirect(301, `/sitios/${req.params.slug}/`));
app.all("/sitios/:slug/*", async (req, res) => {
  try {
    const text = (code, msg) => res.status(code).type("text/plain; charset=utf-8").send(msg);
    if (req.method !== "GET" && req.method !== "HEAD") return text(405, "Método no permitido");
    const name = (req.params[0] || "index.html").toLowerCase();
    const type = SITE_CONTENT_TYPES[path.extname(name)];
    if (!type || !/^[0-9a-f]{32}$/.test(req.params.slug)) return text(404, "No encontrado");
    const { rows } = await pool.query(
      `select f.content from site_files f join sites s on s.id=f.site_id where s.slug=$1 and f.name=$2`,
      [req.params.slug, name]
    );
    if (!rows[0]) return text(404, "No encontrado");
    res.set("Content-Type", type).send(Buffer.from(rows[0].content, "utf8")); // tipo fijado por extensión, nunca del cliente
  } catch (e) {
    console.error(e);
    res.status(500).type("text/plain; charset=utf-8").send("Error del servidor");
  }
});

// JSON de la API: 20kb. La subida de sitios tiene su propio límite (ver más abajo).
const smallJson = express.json({ limit: "20kb" });
app.use((req, res, next) => (/^\/api\/tasks\/[^/]+\/site$/.test(req.path) ? next() : smallJson(req, res, next)));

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
  if (record("reg|" + req.ip) > 60) return res.status(429).json(TOO_MANY);
  const name = String(req.body?.name ?? "").trim();
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const password = String(req.body?.password ?? "");
  if (!name || name.length > 80) return res.status(400).json({ error: "Escribí tu nombre (hasta 80 caracteres)" });
  if (email.length > 200 || !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: "Revisá el mail: no parece válido" });
  let phone;
  try {
    phone = cleanPhone(req.body?.phone);
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
  if (password.length < 8) return res.status(400).json({ error: "La contraseña necesita al menos 8 caracteres" });
  const role = email === ADMIN_EMAIL ? "admin" : "student";
  if (role === "student") {
    const { rows } = await pool.query("select count(*)::int n from users where role='student'");
    if (rows[0].n >= MAX_STUDENTS) return res.status(403).json({ error: "El cupo de la clase está completo. Escribile al docente." });
  }
  try {
    const { rows } = await pool.query(
      `insert into users (name, email, phone, password_hash, role) values ($1,$2,$3,$4,$5) returning id`,
      [name, email, phone, hashPassword(password), role]
    );
    await startSession(res, rows[0].id);
    res.json({ ok: true });
  } catch (e) {
    if (e.code === "23505") return res.status(409).json({ error: "Ese mail ya está registrado: tocá \"Ya tengo cuenta\" para entrar" });
    throw e;
  }
}));

app.post("/api/login", wrap(async (req, res) => {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const password = String(req.body?.password ?? "");
  const perAccount = "login|" + req.ip + "|" + email, perIp = "loginip|" + req.ip;
  if (recent(perAccount).length >= 10 || recent(perIp).length >= 100) return res.status(429).json(TOO_MANY);
  const { rows } = await pool.query("select id, password_hash from users where email=$1", [email]);
  if (!rows[0] || !verifyPassword(password, rows[0].password_hash)) {
    record(perAccount);
    record(perIp);
    return res.status(401).json({ error: "Mail o contraseña incorrectos" });
  }
  await startSession(res, rows[0].id);
  res.json({ ok: true });
}));

app.post("/api/logout", wrap(async (req, res) => {
  const token = parseCookies(req).session;
  if (token) await pool.query("delete from sessions where token=$1", [token]);
  res.clearCookie("session");
  res.json({ ok: true });
}));

// ---------- Fases de la app ----------
// Fase 1 ("registro"): solo registro y encuesta. Fase 2 ("curso activo"): todo lo demás.
// Se cambia desde el panel del docente; el docente siempre ve todo para poder revisarlo.
async function isCourseActive() {
  const { rows } = await pool.query("select value from settings where key='course_active'");
  return rows[0]?.value === "true";
}
async function isFeaturesActive() {
  const { rows } = await pool.query("select value from settings where key='features_active'");
  return rows[0]?.value === "true";
}
// Clases cerradas: el docente las cierra/abre desde el panel. Un estudiante no las ve ni puede entregar en ellas.
async function closedModules() {
  const { rows } = await pool.query("select value from settings where key='closed_modules'");
  try { return JSON.parse(rows[0]?.value || "[]"); } catch { return []; }
}
const needCourse = wrap(async (req, res, next) => {
  if (req.user?.role === "admin" || (await isCourseActive())) return next();
  res.status(403).json({ error: "El curso todavía no está activo", phase: "registro" });
});
const needFeatures = wrap(async (req, res, next) => {
  if (req.user?.role === "admin" || (await isFeaturesActive())) return next();
  res.status(403).json({ error: "La etapa de creación de features todavía no está activa", phase: "features_locked" });
});

app.get("/api/me", wrap(async (req, res) => {
  const closed = await closedModules();
  res.json({
    user: req.user,
    courseActive: await isCourseActive(),
    featuresActive: await isFeaturesActive(),
    clase3Open: !closed.includes("06-clase-3-app-en-equipo"),
  });
}));

app.get("/api/admin/state", needAdmin, wrap(async (req, res) => res.json({
  courseActive: await isCourseActive(),
  featuresActive: await isFeaturesActive(),
})));
app.put("/api/admin/state", needAdmin, wrap(async (req, res) => {
  if (typeof req.body?.courseActive === "boolean") {
    await pool.query("update settings set value=$1 where key='course_active'", [String(req.body.courseActive)]);
  }
  if (typeof req.body?.featuresActive === "boolean") {
    await pool.query("update settings set value=$1 where key='features_active'", [String(req.body.featuresActive)]);
  }
  res.json({ courseActive: await isCourseActive(), featuresActive: await isFeaturesActive() });
}));

app.put("/api/admin/modules/:slug/closed", needAdmin, wrap(async (req, res) => {
  const { rows } = await pool.query("select 1 from modules where slug=$1", [req.params.slug]);
  if (!rows.length) return res.status(404).json({ error: "No existe la clase" });
  const set = new Set(await closedModules());
  if (req.body?.closed === true) set.add(req.params.slug); else set.delete(req.params.slug);
  await pool.query("update settings set value=$1 where key='closed_modules'", [JSON.stringify([...set])]);
  res.json({ closed: set.has(req.params.slug) });
}));

// La encuesta de nivel está disponible en las dos fases
app.get("/api/intake", needUser, wrap(async (req, res) => {
  const { rows } = await pool.query(
    `select t.key, t.title, t.kind, t.steps, s.content as submission
     from tasks t left join submissions s on s.task_key=t.key and s.user_id=$1
     where t.kind='form' order by t.module_slug, t.position limit 1`,
    [req.user.id]
  );
  res.json({ task: rows[0] || null, intake: INTAKE });
}));

// --- Módulos y progreso
// Por ahora hay una sola clase y está siempre abierta (cuando el curso está activo). El progreso es del grupo.
async function moduleOverview() {
  const { rows: students } = await pool.query("select count(*)::int n from users where role='student'");
  const S = students[0].n;
  const { rows } = await pool.query(`
    select m.slug, m.position, m.title,
      (select count(*)::int from tasks t where t.module_slug=m.slug) as task_count,
      (select count(*)::int from submissions s join tasks t on t.key=s.task_key join users u on u.id=s.user_id
         where t.module_slug=m.slug and u.role='student') as done_count,
      (select count(*)::int from users u where u.role='student' and
         (select count(*) from submissions s join tasks t on t.key=s.task_key
            where s.user_id=u.id and t.module_slug=m.slug) = (select count(*) from tasks t where t.module_slug=m.slug)
         and (select count(*) from tasks t where t.module_slug=m.slug) > 0) as finished_students
    from modules m order by m.position`);
  return rows.map((m) => ({
    slug: m.slug,
    title: m.title,
    taskCount: m.task_count,
    progress: m.task_count && S ? m.done_count / (m.task_count * S) : 0,
    finishedStudents: m.finished_students,
  }));
}

app.get("/api/modules", needUser, needCourse, wrap(async (req, res) => {
  const closed = await closedModules();
  const isAdmin = req.user.role === "admin";
  const overview = (await moduleOverview())
    .map((m) => ({ ...m, closed: closed.includes(m.slug) }))
    .filter((m) => isAdmin || !m.closed);
  const { rows: students } = await pool.query("select count(*)::int n from users where role='student'");
  res.json({ modules: overview, students: students[0].n });
}));

app.get("/api/modules/:slug", needUser, needCourse, wrap(async (req, res) => {
  const overview = (await moduleOverview()).find((m) => m.slug === req.params.slug);
  if (!overview || (req.user.role !== "admin" && (await closedModules()).includes(req.params.slug)))
    return res.status(404).json({ error: "No existe" });
  const { rows } = await pool.query("select title, body_md from modules where slug=$1", [req.params.slug]);
  const { rows: tasks } = await pool.query(
    `select t.key, t.title, t.kind, t.steps, t.requires_features, s.content as submission
     from tasks t left join submissions s on s.task_key=t.key and s.user_id=$2
     where t.module_slug=$1 order by t.position`,
    [req.params.slug, req.user.id]
  );
  const intake = tasks.some((t) => t.kind === "form") ? INTAKE : undefined;
  res.json({
    title: rows[0].title,
    html: marked.parse(rows[0].body_md),
    tasks: tasks.map((t) => ({
      key: t.key,
      title: t.title,
      kind: t.kind,
      steps: t.steps,
      requiresFeatures: Boolean(t.requires_features),
      submission: t.submission,
    })),
    intake,
  });
}));

app.post("/api/tasks/:key/submit", needUser, wrap(async (req, res) => {
  const { rows } = await pool.query("select key, kind, title, module_slug, requires_features from tasks where key=$1", [req.params.key]);
  const task = rows[0];
  if (!task) return res.status(404).json({ error: "No existe la consigna" });
  if (task.kind !== "form") {
  if (req.user.role !== "admin" && (await closedModules()).includes(task.module_slug))
    return res.status(403).json({ error: "Esta clase está cerrada" });
  }
  if (task.kind === "site") return res.status(400).json({ error: "Esta consigna se entrega subiendo los archivos de tu página" });
  if (task.kind !== "form" && req.user.role !== "admin" && !(await isCourseActive()))
    return res.status(403).json({ error: "El curso todavía no está activo" });
  if (task.requires_features && req.user.role !== "admin" && !(await isFeaturesActive()))
    return res.status(403).json({ error: "La etapa de creación de features todavía no está activa" });
  let content;
  if (task.kind === "form") {
    try {
      content = JSON.stringify(cleanIntake(req.body?.answers));
    } catch (e) {
      return res.status(400).json({ error: e.message });
    }
  } else {
    content = String(req.body?.content || "").trim().slice(0, 4000);
    if (!content) return res.status(400).json({ error: "Falta el contenido" });
  }
  if (task.kind === "link" && !/^https?:\/\/\S+$/i.test(content))
    return res.status(400).json({ error: "Pegá un link que empiece con http:// o https://" });
  await pool.query(
    `insert into submissions (user_id, task_key, content) values ($1,$2,$3)
     on conflict (user_id, task_key) do update set content=$3, created_at=now()`,
    [req.user.id, task.key, content]
  );
  // Las respuestas de la encuesta son privadas: no van a la pantalla de clase
  if (task.kind !== "form") broadcast({ name: req.user.name, task: task.title, kind: task.kind, content, at: new Date().toISOString() });
  res.json({ ok: true });
}));

// ---------- Sitios de estudiantes ----------
// El HTML/JS que suben los estudiantes es contenido NO confiable. Si corriera en el origen de la app, su script
// podría actuar como quien lo mira (por ejemplo el docente, que puede ver los mails y celulares de todos).
// Defensas: (1) se sirve desde /sitios/<slug>/ con un slug aleatorio, sin leer la sesión; (2) toda respuesta lleva
// "Content-Security-Policy: sandbox" SIN allow-same-origin (origen opaco); (3) la app lo incrusta en un
// <iframe sandbox="allow-scripts allow-forms"> también sin allow-same-origin.
const SITE_MAX_FILES = 6;
const SITE_MAX_FILE = 300 * 1024;
const SITE_MAX_TOTAL = 1024 * 1024;
const SITE_EXT = [".html", ".css", ".js"];

// Valida y normaliza los archivos subidos. Lanza Error con un mensaje en español para mostrar tal cual.
function cleanSiteFiles(raw) {
  if (!Array.isArray(raw) || !raw.length) throw new Error("Elegí al menos un archivo para subir");
  if (raw.length > SITE_MAX_FILES) throw new Error(`Subiste demasiados archivos: el máximo es ${SITE_MAX_FILES}`);
  const files = raw.map((f) => ({ name: typeof f?.name === "string" ? f.name.trim().toLowerCase() : "", content: f?.content }));
  for (const f of files) {
    if (!f.name) throw new Error("Hay un archivo sin nombre");
    if (typeof f.content !== "string") throw new Error(`No se pudo leer el contenido de "${f.name.slice(0, 60)}"`);
    if (!SITE_EXT.includes(path.extname(f.name)))
      throw new Error(`"${f.name.slice(0, 60)}" no se puede subir: solo se aceptan archivos .html, .css y .js`);
  }
  // Un único .html con otro nombre pasa a ser index.html
  if (!files.some((f) => f.name === "index.html")) {
    const htmls = files.filter((f) => f.name.endsWith(".html"));
    if (htmls.length === 1) htmls[0].name = "index.html";
  }
  const seen = new Set();
  for (const f of files) {
    if (!/^[a-z0-9._-]{1,60}$/.test(f.name) || f.name.includes("..") || f.name.startsWith("."))
      throw new Error(`El nombre "${f.name.slice(0, 60)}" no es válido: usá solo letras sin acentos, números, punto, guion y guion bajo (por ejemplo style.css)`);
    if (seen.has(f.name)) throw new Error(`Subiste dos veces el archivo "${f.name}"`);
    seen.add(f.name);
  }
  let total = 0;
  for (const f of files) {
    const size = Buffer.byteLength(f.content, "utf8");
    if (f.content.includes("\0")) throw new Error(`"${f.name}" no parece un archivo de texto`);
    if (size > SITE_MAX_FILE) throw new Error(`"${f.name}" es muy grande (${Math.ceil(size / 1024)} KB): el máximo es ${SITE_MAX_FILE / 1024} KB por archivo`);
    total += size;
  }
  if (total > SITE_MAX_TOTAL) throw new Error(`Los archivos pesan ${Math.ceil(total / 1024)} KB en total: el máximo es ${SITE_MAX_TOTAL / 1024} KB`);
  const index = files.find((f) => f.name === "index.html");
  if (!index || !index.content.trim()) throw new Error("Falta el archivo index.html: es la página principal y tiene que tener contenido");
  return files;
}

app.post("/api/tasks/:key/site", needUser, express.json({ limit: "2mb" }), wrap(async (req, res) => {
  const { rows } = await pool.query("select key, kind, title, module_slug from tasks where key=$1", [req.params.key]);
  const task = rows[0];
  if (!task) return res.status(404).json({ error: "No existe la consigna" });
  if (task.kind !== "site") return res.status(400).json({ error: "Esta consigna no es de subir una página" });
  if (req.user.role !== "admin" && (await closedModules()).includes(task.module_slug))
    return res.status(403).json({ error: "Esta clase está cerrada" });

  // Igual que las otras entregas: solo con el curso activo (el docente siempre puede)
  if (req.user.role !== "admin" && !(await isCourseActive()))
    return res.status(403).json({ error: "El curso todavía no está activo" });
  let files;
  try {
    files = cleanSiteFiles(req.body?.files);
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
  const client = await pool.connect();
  let url;
  try {
    await client.query("begin");
    // Volver a subir reemplaza todo el sitio y conserva el slug
    const { rows: s } = await client.query(
      `insert into sites (user_id, slug) values ($1,$2)
       on conflict (user_id) do update set updated_at=now() returning id, slug`,
      [req.user.id, crypto.randomBytes(16).toString("hex")]
    );
    await client.query("delete from site_files where site_id=$1", [s[0].id]);
    for (const f of files) await client.query("insert into site_files (site_id, name, content) values ($1,$2,$3)", [s[0].id, f.name, f.content]);
    url = `/sitios/${s[0].slug}/`;
    await client.query(
      `insert into submissions (user_id, task_key, content) values ($1,$2,$3)
       on conflict (user_id, task_key) do update set content=$3, created_at=now()`,
      [req.user.id, task.key, url]
    );
    await client.query("commit");
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
  broadcast({ name: req.user.name, task: task.title, kind: "site", content: url, at: new Date().toISOString() });
  res.json({ ok: true, url, files: files.map((f) => f.name) });
}));

// Showcase: las páginas publicadas (solo nombre y URL; nada de mails)
app.get("/api/showcase", needUser, needCourse, wrap(async (req, res) => {
  const { rows } = await pool.query(
    `select u.name, s.slug, s.updated_at from sites s join users u on u.id=s.user_id order by s.updated_at desc`
  );
  res.set("Cache-Control", "no-store");
  res.json({ sites: rows.map((r) => ({ name: r.name, url: `/sitios/${r.slug}/`, updatedAt: r.updated_at })) });
}));

// --- Panel del docente: todas las personas registradas (con celular, para armar el grupo de WhatsApp)
app.get("/api/admin/users", needAdmin, wrap(async (req, res) => {
  const { rows } = await pool.query(
    `select u.id, u.name, u.email, u.phone, u.role, u.created_at,
       exists(select 1 from submissions s join tasks t on t.key=s.task_key where s.user_id=u.id and t.kind='form') as intake_done,
       exists(select 1 from sites si where si.user_id=u.id) as has_site
     from users u order by (u.role='admin') desc, u.created_at`
  );
  res.set("Cache-Control", "no-store");
  res.json({
    maxStudents: MAX_STUDENTS,
    users: rows.map((r) => ({
      id: r.id, name: r.name, email: r.email, phone: r.phone, role: r.role, createdAt: r.created_at,
      intakeDone: r.intake_done, hasSite: r.has_site,
    })),
  });
}));

// Respuestas de la encuesta de nivel (solo docente)
app.get("/api/admin/intake", needAdmin, wrap(async (req, res) => {
  const { rows } = await pool.query(
    `select u.name, u.email, s.content, s.created_at as at
     from users u left join submissions s on s.user_id=u.id
       and s.task_key in (select key from tasks where kind='form')
     where u.role='student' order by u.name`
  );
  res.json({
    questions: INTAKE.questions,
    students: rows.map((r) => ({ name: r.name, email: r.email, at: r.at, answers: r.content ? JSON.parse(r.content) : null })),
  });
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
     where u.role='student' and t.kind <> 'form' order by s.created_at desc limit 20`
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

// --- Presentación (carpeta presentacion/, fuera de public/): pública. Las notas del docente (<aside>) solo
// se entregan con sesión de docente; para el resto se quitan de cada slide.
app.use(
  "/presentacion",
  (req, res, next) => {
    if (req.user?.role === "admin") return next();
    // Slides de cualquier clase: /slides/<id>.html (Clase 1) o /clase-N/slides/<id>.html
    const m = req.path.match(/^(?:\/(clase-[a-z0-9-]{1,20}))?\/slides\/([\w.-]+\.html)$/);
    if (!m) return next();
    fs.readFile(path.join(__dirname, "presentacion", m[1] || "", "slides", m[2]), "utf8")
      .then((html) => res.set("Cache-Control", "public, no-cache").type("html").send(html.replace(/<aside[\s\S]*?<\/aside>/gi, "")))
      .catch(() => next());
  },
  express.static(path.join(__dirname, "presentacion"), { setHeaders: (res) => res.setHeader("Cache-Control", "private, no-cache") })
);

// ---------- Features enchufables (features/*/) ----------
let loadedFeatures = [];

async function fileExists(p) {
  try { return (await fs.stat(p)).isFile(); } catch { return false; }
}

async function loadFeatures() {
  let entries = [];
  try {
    entries = await fs.readdir(FEATURES_DIR, { withFileTypes: true });
  } catch {
    loadedFeatures = [];
    return;
  }
  const list = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !FEATURE_ID_RE.test(entry.name)) continue;
    const dir = path.join(FEATURES_DIR, entry.name);
    let manifest;
    try {
      manifest = JSON.parse(await fs.readFile(path.join(dir, "manifest.json"), "utf8"));
    } catch {
      continue;
    }
    const id = entry.name;
    if (!manifest || typeof manifest.title !== "string") continue;
    if (manifest.devOnly && !pool.isLocal && process.env.SHOW_EXAMPLE_FEATURE !== "1") continue;

    const meta = {
      id,
      title: String(manifest.title).slice(0, 80),
      navLabel: String(manifest.navLabel || manifest.title).slice(0, 30),
      description: String(manifest.description || "").slice(0, 240),
      order: Number.isFinite(Number(manifest.order)) ? Number(manifest.order) : 50,
      hasApi: false,
      error: false,
    };

    try {
      const schemaPath = path.join(dir, "schema.sql");
      if (await fileExists(schemaPath)) {
        const sql = await fs.readFile(schemaPath, "utf8");
        if (sql.trim()) await pool.exec(sql);
      }
      const routesPath = path.join(dir, "routes.js");
      if (await fileExists(routesPath)) {
        const mod = await import(pathToFileURL(routesPath).href);
        if (typeof mod.default !== "function") {
          throw new Error(`features/${id}/routes.js debe exportar una función por defecto (export default function ...)`);
        }
        const router = express.Router();
        await mod.default({
          router,
          db: pool,
          needUser,
          needAdmin,
          needCourse,
          broadcast,
          wrap,
          labUrl: LAB_API_URL,
        });
        app.use(`/api/f/${id}`, needUser, needCourse, needFeatures, router);
        meta.hasApi = true;
      }
    } catch (e) {
      console.error(`[feature:${id}] Error:`, e);
      if (!IS_PROD) throw e;
      meta.error = true;
    }
    list.push(meta);
  }
  list.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  loadedFeatures = list;
}

app.get("/api/features", needUser, needCourse, needFeatures, wrap(async (req, res) => {
  const out = await Promise.all(loadedFeatures.filter((f) => !f.error).map(async (f) => {
    const dir = path.join(FEATURES_DIR, f.id);
    return {
      id: f.id,
      title: f.title,
      navLabel: f.navLabel,
      description: f.description,
      order: f.order,
      hasApi: f.hasApi,
      hasPanel: await fileExists(path.join(dir, "panel.js")),
      hasCss: await fileExists(path.join(dir, "panel.css")),
      hasContract: await fileExists(path.join(dir, "CONTRACT.md")),
    };
  }));
  res.set("Cache-Control", "no-store");
  res.json({ features: out });
}));

app.get("/api/features/:id/contract", needUser, needCourse, needFeatures, wrap(async (req, res) => {
  const { id } = req.params;
  if (!FEATURE_ID_RE.test(id)) return res.status(404).json({ error: "Función no encontrada" });
  const feat = loadedFeatures.find((f) => f.id === id && !f.error);
  if (!feat) return res.status(404).json({ error: "Función no encontrada" });
  const target = path.join(FEATURES_DIR, id, "CONTRACT.md");
  if (!(await fileExists(target))) return res.status(404).json({ error: "Esta feature todavía no tiene CONTRACT.md" });
  const md = await fs.readFile(target, "utf8");
  res.set("Cache-Control", "no-store");
  res.json({
    id: feat.id,
    title: feat.title,
    path: `features/${feat.id}/CONTRACT.md`,
    html: safeMarked.parse(md),
  });
}));

// Solo sirve panel.js y panel.css de features registradas (nunca routes.js ni schema.sql).
app.get("/f/:id/:file", needUser, needCourse, needFeatures, wrap(async (req, res) => {
  const { id, file } = req.params;
  if (!FEATURE_ID_RE.test(id) || (file !== "panel.js" && file !== "panel.css")) {
    return res.status(404).type("text/plain; charset=utf-8").send("No encontrado");
  }
  const feat = loadedFeatures.find((f) => f.id === id && !f.error);
  if (!feat) return res.status(404).type("text/plain; charset=utf-8").send("No encontrado");
  const target = path.join(FEATURES_DIR, id, file);
  if (!(await fileExists(target))) return res.status(404).type("text/plain; charset=utf-8").send("No encontrado");
  const body = await fs.readFile(target);
  res.set({
    "Content-Type": file.endsWith(".js") ? "text/javascript; charset=utf-8" : "text/css; charset=utf-8",
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
  });
  res.send(body);
}));

app.get("/healthz", (req, res) => res.send("ok"));
// no-cache = el navegador revalida siempre; así los cambios en vivo se ven al recargar
app.use(express.static(path.join(__dirname, "public"), { setHeaders: (res) => res.setHeader("Cache-Control", "no-cache") }));
app.use((err, req, res, next) => {
  if (err.status === 413) return res.status(413).json({ error: "Lo que mandaste es demasiado grande" });
  if (err.status === 400 && err.type === "entity.parse.failed") return res.status(400).json({ error: "No se entendió lo que mandaste" });
  console.error(err);
  res.status(500).json({ error: "Error del servidor" });
});

await initDb();
await loadFeatures();
const server = app.listen(PORT, () => console.log(`App del curso escuchando en :${PORT}`));
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, async () => {
    server.close();
    await pool.close().catch(() => {});
    process.exit(0);
  });
}
