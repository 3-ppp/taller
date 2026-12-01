// Verificación automática (smoke test):
// 1) Chequea sintaxis de server.js, db.js, public/app.js y cada archivo .js dentro de features/*/
// 2) Levanta el servidor en modo local (PGlite en memoria) en un puerto libre
// 3) Prueba salud, login, módulos, registro de features, CRUD + permisos de _ejemplo, slides y showcase.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PORT = process.env.SMOKE_PORT || "3987";
const BASE = `http://127.0.0.1:${PORT}`;

async function collectJsFiles() {
  const files = [
    path.join(ROOT, "server.js"),
    path.join(ROOT, "db.js"),
    path.join(ROOT, "public", "app.js"),
  ];
  const featDir = path.join(ROOT, "features");
  const entries = await fs.readdir(featDir, { withFileTypes: true }).catch(() => []);
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    const sub = path.join(featDir, e.name);
    const items = await fs.readdir(sub, { withFileTypes: true });
    for (const it of items) {
      if (it.isFile() && it.name.endsWith(".js")) files.push(path.join(sub, it.name));
    }
  }
  return files;
}

function checkSyntax(files) {
  for (const f of files) {
    execFileSync(process.execPath, ["--check", f], { stdio: "pipe" });
  }
  console.log(`✓ Sintaxis válida en ${files.length} archivos .js`);
}

async function waitForServer(child, logs) {
  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null) {
      throw new Error(`El servidor terminó antes de arrancar (código ${child.exitCode}):\n${logs.join("")}`);
    }
    try {
      const r = await fetch(`${BASE}/healthz`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timeout esperando a ${BASE}/healthz:\n${logs.join("")}`);
}

async function req(p, { method = "GET", body, cookie } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${BASE}${p}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, headers: res.headers, text, json };
}

async function login(email, password) {
  const r = await req("/api/login", { method: "POST", body: { email, password } });
  assert.equal(r.status, 200, `Login falló para ${email}: ${r.text}`);
  const setCookie = r.headers.get("set-cookie") || "";
  const m = setCookie.match(/session=([^;]+)/);
  assert.ok(m, "No devolvió cookie de sesión");
  return `session=${m[1]}`;
}

async function main() {
  const jsFiles = await collectJsFiles();
  checkSyntax(jsFiles);

  const logs = [];
  const child = spawn(process.execPath, ["server.js"], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT,
      NODE_ENV: "development",
      LOCAL_DB_DIR: process.env.LOCAL_DB_DIR || "memory",
      SHOW_EXAMPLE_FEATURE: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (d) => logs.push(d.toString()));
  child.stderr.on("data", (d) => logs.push(d.toString()));

  try {
    await waitForServer(child, logs);
    console.log("✓ Servidor levantado y /healthz OK");

    const anaCookie = await login("ana@taller.local", "curso1234");
    const juanCookie = await login("juan@taller.local", "curso1234");
    const docenteCookie = await login("docente@taller.local", "curso1234");
    console.log("✓ Login demo OK (ana, juan y docente)");

    const mods = await req("/api/modules", { cookie: anaCookie });
    assert.equal(mods.status, 200);
    assert.ok(mods.json.modules.some((m) => m.slug === "06-clase-3-app-en-equipo"), "Falta módulo de Clase 3");
    console.log("✓ Módulo 06-clase-3-app-en-equipo presente");

    const mod3 = await req("/api/modules/06-clase-3-app-en-equipo", { cookie: anaCookie });
    assert.equal(mod3.status, 200);
    assert.ok(mod3.json.html.includes("CONTRACT.md"), "Falta sección de CONTRACT.md en módulo Clase 3");
    assert.ok(mod3.json.html.includes("Paso 1"), "Falta Paso 1 en módulo Clase 3");
    assert.ok(mod3.json.html.includes("Paso 2"), "Falta Paso 2 en módulo Clase 3");
    assert.equal(mod3.json.tasks.find((t) => t.key === "e6-equipo")?.requiresFeatures, true);
    assert.equal(mod3.json.tasks.find((t) => t.key === "e6-cierre")?.requiresFeatures, false);

    // Switch de etapa de features: apagar -> verifica 403 para estudiantes / 200 para docente -> volver a prender
    const offRes = await req("/api/admin/state", { method: "PUT", body: { featuresActive: false }, cookie: docenteCookie });
    assert.equal(offRes.status, 200);
    assert.equal(offRes.json.courseActive, true);
    assert.equal(offRes.json.featuresActive, false);

    const meOff = await req("/api/me", { cookie: anaCookie });
    assert.equal(meOff.status, 200);
    assert.equal(meOff.json.featuresActive, false);

    assert.equal((await req("/api/features", { cookie: anaCookie })).status, 403);
    assert.equal((await req("/api/features/dudas/contract", { cookie: anaCookie })).status, 403);
    assert.equal((await req("/api/f/_ejemplo", { cookie: anaCookie })).status, 403);
    assert.equal((await req("/f/_ejemplo/panel.js", { cookie: anaCookie })).status, 403);
    assert.equal((await req("/api/tasks/e6-equipo/submit", { method: "POST", body: { content: "Pareja prueba" }, cookie: anaCookie })).status, 403);

    assert.equal((await req("/api/features", { cookie: docenteCookie })).status, 200);
    assert.equal((await req("/api/features/dudas/contract", { cookie: docenteCookie })).status, 200);
    assert.equal((await req("/api/f/_ejemplo", { cookie: docenteCookie })).status, 200);
    assert.equal((await req("/f/_ejemplo/panel.js", { cookie: docenteCookie })).status, 200);

    const onRes = await req("/api/admin/state", { method: "PUT", body: { featuresActive: true }, cookie: docenteCookie });
    assert.equal(onRes.status, 200);
    assert.equal(onRes.json.courseActive, true);
    assert.equal(onRes.json.featuresActive, true);

    assert.equal((await req("/api/tasks/e6-equipo/submit", { method: "POST", body: { content: "Ana y Juan — galeria" }, cookie: anaCookie })).status, 200);
    console.log("✓ Switch de etapa de features (bloqueo 403 / desbloqueo 200) OK");

    const feats = await req("/api/features", { cookie: anaCookie });
    assert.equal(feats.status, 200);
    const ids = feats.json.features.map((f) => f.id);
    for (const expected of ["dudas", "encuestas", "recursos", "glosario", "galeria", "_ejemplo"]) {
      assert.ok(ids.includes(expected), `Falta feature ${expected} en /api/features`);
      const item = feats.json.features.find((f) => f.id === expected);
      assert.equal(item.hasContract, true, `Falta hasContract en ${expected}`);
    }
    const ej = feats.json.features.find((f) => f.id === "_ejemplo");
    assert.equal(ej.hasApi, true);
    assert.equal(ej.hasPanel, true);
    assert.equal(ej.hasCss, true);
    console.log("✓ /api/features devuelve las 5 features y _ejemplo completo");

    const contractOk = await req("/api/features/dudas/contract", { cookie: anaCookie });
    assert.equal(contractOk.status, 200);
    assert.ok(contractOk.json.html.includes("Decisiones rápidas de la pareja"), "Falta contenido de CONTRACT.md en dudas");
    assert.equal((await req("/api/features/noexiste/contract", { cookie: anaCookie })).status, 404);
    console.log("✓ Endpoint /api/features/:id/contract OK");

    // CRUD + permisos en _ejemplo
    const created = await req("/api/f/_ejemplo", { method: "POST", body: { texto: "Nota de prueba" }, cookie: anaCookie });
    assert.equal(created.status, 201);
    const notaId = created.json.nota.id;
    assert.equal(created.json.nota.autor, "Ana");

    const listed = await req("/api/f/_ejemplo", { cookie: juanCookie });
    assert.equal(listed.status, 200);
    assert.ok(listed.json.notas.some((n) => n.id === notaId));

    const forbidden = await req(`/api/f/_ejemplo/${notaId}`, { method: "DELETE", cookie: juanCookie });
    assert.equal(forbidden.status, 403, "Juan no debería poder borrar la nota de Ana");

    const deleted = await req(`/api/f/_ejemplo/${notaId}`, { method: "DELETE", cookie: anaCookie });
    assert.equal(deleted.status, 200);
    console.log("✓ CRUD y permisos SQL en /api/f/_ejemplo OK");

    // Protección de archivos backend de features
    const panelRes = await req("/f/_ejemplo/panel.js", { cookie: anaCookie });
    assert.equal(panelRes.status, 200);
    const routesRes = await req("/f/_ejemplo/routes.js", { cookie: anaCookie });
    assert.equal(routesRes.status, 404, "routes.js nunca debe exponerse por HTTP");
    console.log("✓ /f/_ejemplo/panel.js accesible y routes.js protegido (404)");

    // Slides de Clase 3
    const deck = await req("/presentacion/clase-3/deck.json");
    assert.equal(deck.status, 200);
    assert.equal(deck.json.order.length, 24, "Se esperaban 24 slides en Clase 3");
    assert.ok(deck.json.order.includes("activar"), "Falta la slide activar en Clase 3");
    for (const id of deck.json.order) {
      const slide = await req(`/presentacion/clase-3/slides/${id}.html`);
      assert.equal(slide.status, 200, `Falta slide ${id}.html`);
    }
    console.log(`✓ Presentación Clase 3 OK (${deck.json.order.length} slides)`);

    // Regresión rápida: showcase, encuesta y transacción de subida de sitio
    const showcase = await req("/api/showcase", { cookie: anaCookie });
    assert.equal(showcase.status, 200);
    const intake = await req("/api/intake", { cookie: anaCookie });
    assert.equal(intake.status, 200);
    const siteUpload = await req("/api/tasks/e1-pagina/site", {
      method: "POST",
      cookie: anaCookie,
      body: { files: [{ name: "index.html", content: "<h1>Hola</h1>" }] },
    });
    assert.equal(siteUpload.status, 200, `Error subiendo sitio en transacción: ${siteUpload.text}`);
    console.log("✓ Regresión showcase, encuesta y subida de sitio en transacción OK");
  } finally {
    child.kill();
    await new Promise((r) => child.once("exit", r));
  }
}

main().catch((e) => {
  console.error("✗ Falló smoke test:", e);
  process.exit(1);
});
