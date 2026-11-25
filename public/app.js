const $app = document.getElementById("app");
const $nav = document.getElementById("nav");
let me = null;
let courseActive = false; // fase 2 activada por el docente
async function loadMe() {
  const d = await api("/api/me");
  me = d.user;
  courseActive = d.courseActive;
}
const show = (...nodes) => $app.replaceChildren(...nodes.flat(Infinity));

async function api(url, body, method = "POST") {
  const res = await fetch(url, body === undefined ? {} : {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Error");
  return data;
}

// h("div", {class:"x", onclick: fn}, "texto", otroNodo) — siempre usa textContent, nunca innerHTML
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) el.append(kid instanceof Node ? kid : document.createTextNode(kid ?? ""));
  return el;
}
const pct = (x) => Math.round(x * 100) + "%";
const bar = (x) => h("div", { class: "bar" }, Object.assign(h("i"), { style: `width:${pct(x)}` }));

function renderNav() {
  $nav.replaceChildren();
  if (!me) return;
  $nav.append(h("span", { class: "muted" }, me.name));
  if (me.role === "admin" || courseActive) $nav.append(h("a", { href: "#/showcase" }, "Showcase"));
  $nav.append(h("a", { href: "/presentacion/?clase=2", target: "_blank" }, "Slides 2"));
  if (me.role === "admin") $nav.append(h("a", { href: "#/panel" }, "Panel"), h("a", { href: "#/encuesta" }, "Encuesta"), h("a", { href: "/presentacion", target: "_blank" }, "Slides 1"), h("a", { href: "/clase.html", target: "_blank" }, "Pantalla de clase"));
  $nav.append(h("button", { class: "ghost", onclick: async () => { await api("/api/logout", {}); me = null; route(); } }, "Salir"));
}

function authView() {
  // El QR de la pantalla inicial abre directo el registro: taller.puaj.club/#/registro
  let mode = location.hash === "#/registro" ? "register" : "login";
  const err = h("p", { class: "error" });
  const form = h("form", { class: "card" });
  const draw = () => {
    const f = (label, name, type = "text", extra = {}) => [h("label", { for: name }, label), h("input", { id: name, name, type, required: true, ...extra })];
    const reg = mode === "register";
    form.replaceChildren(...[
      h("h2", {}, reg ? "Crear cuenta" : "Iniciar sesión"),
      reg ? h("p", { class: "muted small-note" }, "Clase 1 abierta y gratuita. Te lleva un minuto.") : [],
      reg ? f("Nombre", "name", "text", { autocomplete: "name", maxlength: 80 }) : [],
      f("Mail", "email", "email", { autocomplete: "email", autocapitalize: "none", spellcheck: "false" }),
      reg ? [
        h("label", { for: "phone" }, "Celular (opcional)"),
        h("input", { id: "phone", name: "phone", type: "tel", autocomplete: "tel", inputmode: "tel", placeholder: "+54 9 11 5555 1234" }),
        h("p", { class: "muted small-note" }, "Lo usamos solo para sumarte al grupo de WhatsApp de la clase. Si preferís no darlo, dejalo vacío."),
      ] : [],
      f("Contraseña (mínimo 8 caracteres)", "password", "password", { autocomplete: reg ? "new-password" : "current-password" }),
      err,
      h("div", { class: "row between" },
        h("button", { type: "submit" }, mode === "login" ? "Entrar" : "Registrarme"),
        h("button", { type: "button", class: "ghost", onclick: () => { mode = mode === "login" ? "register" : "login"; err.textContent = ""; draw(); } },
          mode === "login" ? "Crear cuenta" : "Ya tengo cuenta"))
    ].flat(Infinity));
  };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    try {
      await api(mode === "login" ? "/api/login" : "/api/register", data);
      await loadMe();
      location.hash = "#/";
      route();
    } catch (ex) { err.textContent = ex.message; }
  });
  draw();
  // QR para que los estudiantes se registren desde el celular al llegar (se oculta en pantallas angostas,
  // porque quien ya está en el celular no lo necesita). Es un SVG fijo: ver public/qr-registro.svg.
  const qr = h("aside", { class: "card qr-card" },
    h("p", { class: "kicker" }, "Primera vez acá"),
    h("h2", {}, "Escaneá para registrarte"),
    h("img", { src: "/qr-registro.svg", alt: "Código QR que abre taller.puaj.club/#/registro, la página para crear tu cuenta", width: 264, height: 264 }),
    h("p", { class: "muted small-note" }, "Con la cámara del celular, o entrá a ", h("b", {}, "taller.puaj.club"), "."));
  show(h("div", { class: "auth" }, form, qr));
}

// Fase 1: la persona solo ve la bienvenida y la encuesta inicial
async function registroView() {
  const { task, intake } = await api("/api/intake");
  const done = task && task.submission;
  show(
    h("h1", {}, "¡Bienvenido/a, " + me.name + "!"),
    h("div", { class: "card" },
      h("strong", {}, done ? "✓ Ya completaste la encuesta. ¡Gracias!" : "Tu primer paso: completar la encuesta de nivel"),
      h("p", { class: "muted" }, "Estamos preparando la clase. Cuando esté todo listo, vas a ver acá el material y las consignas. Mientras tanto, tus respuestas nos ayudan a adaptarla a vos.")),
    task ? intakeCard(task, intake, registroView) : []
  );
}

async function homeView() {
  if (me.role !== "admin" && !courseActive) return registroView();
  const { modules, students } = await api("/api/modules");
  const banner = !courseActive
    ? h("a", { class: "card module warn", href: "#/panel" }, h("strong", {}, "Fase 1: solo registro y encuesta"), h("div", { class: "muted" }, "Los estudiantes todavía no ven el material ni las consignas. Lo que ves acá es la vista completa. Activá el curso desde el Panel."))
    : [];
  // Una sola clase: se muestra directamente, con el progreso del grupo arriba
  if (modules.length === 1) return moduleView(modules[0].slug, { banner, students, overview: modules[0] });
  show(
    h("h1", {}, "Hola, " + me.name),
    banner,
    modules.map((m) => h("a", { class: "card module", href: `#/m/${m.slug}` },
      h("div", { class: "row between" }, h("strong", {}, m.title), h("span", { class: "muted" }, m.closed ? "Cerrada (solo la ves vos)" : `${m.finishedStudents} de ${students} terminaron`)),
      bar(m.progress)))
  );
}

async function moduleView(slug, home) {
  const data = await api(`/api/modules/${slug}`);
  const prose = h("div", { class: "prose" });
  prose.innerHTML = data.html; // contenido del docente (archivos .md del repositorio), no de estudiantes
  show(
    home
      ? [home.banner, h("div", { class: "card" },
          h("div", { class: "row between" }, h("strong", {}, "Progreso del grupo"), h("span", { class: "muted" }, `${home.overview.finishedStudents} de ${home.students} terminaron`)),
          bar(home.overview.progress))]
      : h("a", { href: "#/" }, "← Volver"),
    prose,
    h("h2", {}, "Consignas"),
    data.tasks.map((t) => (t.kind === "form" ? intakeCard(t, data.intake) : t.kind === "site" ? siteCard(t) : taskCard(t)))
  );
}

// Consigna tipo formulario (encuesta de nivel): las respuestas las ve solo el docente.
function intakeCard(t, intake, onSaved) {
  const saved = t.submission ? JSON.parse(t.submission) : {};
  const err = h("p", { class: "error" });
  const status = h("span", { class: "done" }, t.submission ? "✓ Entregada" : "");
  const form = h("form", {});
  let group = null;
  for (const q of intake.questions) {
    if (q.group !== group) {
      group = q.group;
      form.append(h("h3", {}, group));
      if (group === "Experiencia previa") form.append(h("p", { class: "muted" }, intake.scaleLegend));
    }
    const field = h("fieldset", { class: "q" }, h("legend", {}, q.label + (q.required ? "" : " (opcional)")));
    if (q.type === "text") field.append(h("input", { name: q.id, value: saved[q.id] || "", maxlength: 1500 }));
    else if (q.type === "textarea") field.append(h("textarea", { name: q.id, rows: 3, maxlength: 1500 }, saved[q.id] || ""));
    else if (q.type === "scale") {
      field.append(h("div", { class: "row scale" }, [1, 2, 3, 4].map((n) =>
        h("label", { class: "opt" }, h("input", { type: "radio", name: q.id, value: n, checked: saved[q.id] === n ? "" : false }), String(n)))));
    } else {
      const multi = q.type === "multi";
      for (const o of q.options) {
        const on = multi ? (saved[q.id] || []).includes(o) : saved[q.id] === o;
        field.append(h("label", { class: "opt block" }, h("input", { type: multi ? "checkbox" : "radio", name: q.id, value: o, checked: on ? "" : false }), o));
      }
      if (multi && q.max) field.addEventListener("change", (e) => {
        const boxes = [...field.querySelectorAll("input:checked")];
        if (boxes.length > q.max) e.target.checked = false;
      });
    }
    form.append(field);
  }
  form.append(err, h("div", { class: "row" }, h("button", { type: "submit" }, t.submission ? "Actualizar" : "Entregar"), status));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const answers = {};
    for (const q of intake.questions) {
      const els = [...form.querySelectorAll(`[name="${q.id}"]`)];
      if (q.type === "multi") answers[q.id] = els.filter((x) => x.checked).map((x) => x.value);
      else if (q.type === "choice" || q.type === "scale") answers[q.id] = els.find((x) => x.checked)?.value ?? "";
      else answers[q.id] = els[0].value;
    }
    try {
      await api(`/api/tasks/${t.key}/submit`, { answers });
      err.textContent = "";
      status.textContent = "✓ Entregada";
      if (onSaved) onSaved();
    } catch (ex) { err.textContent = ex.message; }
  });
  return h("div", { class: "card" }, h("strong", {}, t.title), h("ol", { class: "steps" }, t.steps.map((s) => h("li", {}, s))), form);
}

// Resumen para el docente: cuántos respondieron cada opción (solo cuenta las preguntas actuales; las claves viejas se ignoran)
function intakeSummary(questions, students) {
  const done = students.filter((s) => s.answers);
  if (!done.length) return [];
  const rows = [];
  for (const q of questions) {
    const vals = done.map((s) => s.answers[q.id]);
    if (q.type === "choice" || q.type === "multi") {
      const counts = new Map(q.options.map((o) => [o, 0]));
      for (const v of vals) for (const o of [v].flat()) if (counts.has(o)) counts.set(o, counts.get(o) + 1);
      rows.push(h("dt", {}, q.label), h("dd", {}, [...counts].filter(([, n]) => n).map(([o, n]) => `${o}: ${n}`).join(" · ") || "—"));
    } else if (q.type === "scale") {
      const nums = vals.filter((v) => typeof v === "number");
      rows.push(h("dt", {}, q.label), h("dd", {}, nums.length ? `promedio ${(nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1)} de 4 (${nums.filter((n) => n <= 2).length} con 1 o 2)` : "—"));
    }
  }
  return h("div", { class: "card" }, h("strong", {}, `Resumen (${done.length} de ${students.length} respondieron)`), h("dl", {}, rows));
}

// Vista del docente: respuestas de la encuesta de todos los estudiantes
async function intakeAdminView() {
  const { questions, students } = await api("/api/admin/intake");
  show(
    h("a", { href: "#/" }, "← Volver"),
    h("h1", {}, "Respuestas de la encuesta"),
    students.length ? [] : h("p", { class: "muted" }, "Todavía no hay estudiantes registrados."),
    intakeSummary(questions, students),
    students.map((s) => h("div", { class: "card" },
      h("strong", {}, s.name), h("span", { class: "muted" }, ` · ${s.email}`),
      s.answers
        ? h("dl", {}, questions.map((q) => [
            h("dt", {}, q.label),
            h("dd", {}, Array.isArray(s.answers[q.id]) ? s.answers[q.id].join(", ") : String(s.answers[q.id] ?? "") || "—"),
          ]))
        : h("p", { class: "muted" }, "Todavía no la completó.")))
  );
}

function taskCard(t) {
  const err = h("p", { class: "error" });
  const input = t.kind === "link"
    ? h("input", { type: "url", placeholder: "https://...", value: t.submission || "", required: true })
    : h("textarea", { rows: 3, required: true }, t.submission || "");
  const status = h("span", { class: "done" }, t.submission ? "✓ Entregada" : "");
  const form = h("form", {}, input, err, h("div", { class: "row" }, h("button", { type: "submit" }, t.submission ? "Actualizar" : "Entregar"), status));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await api(`/api/tasks/${t.key}/submit`, { content: input.value });
      err.textContent = "";
      status.textContent = "✓ Entregada";
    } catch (ex) { err.textContent = ex.message; }
  });
  return h("div", { class: "card" }, h("strong", {}, t.title), h("ol", { class: "steps" }, t.steps.map((s) => h("li", {}, s))), form);
}

// Sitios de estudiantes: contenido NO confiable. Siempre en un iframe con sandbox SIN allow-same-origin
// (origen opaco): su script no puede leer cookies ni llamar a la API de esta app como si fuera quien la mira.
function siteFrame(url, title) {
  return h("iframe", { src: url, title, sandbox: "allow-scripts allow-forms", loading: "lazy", referrerpolicy: "no-referrer" });
}
// Vista previa reducida (se renderiza grande y se achica con CSS), no interactiva
const sitePreview = (url, title) => h("div", { class: "preview" }, siteFrame(url, title));
const openLink = (url, label = "Abrir") => h("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, label);

const SITE_LIMITS = { files: 6, file: 300 * 1024, ext: [".html", ".css", ".js"] };

// Consigna tipo página web: el estudiante sube sus archivos .html/.css/.js y la app los publica
function siteCard(t) {
  const err = h("p", { class: "error" });
  const status = h("span", { class: "done" }, t.submission ? "✓ Publicada" : "");
  const current = h("div", {});
  const showCurrent = (url) => {
    current.replaceChildren(
      h("p", { class: "muted" }, "Tu página publicada:"),
      sitePreview(url, "Vista previa de tu página"),
      h("p", {}, openLink(url, "Abrir mi página en una pestaña nueva"))
    );
  };
  if (t.submission) showCurrent(t.submission);
  const input = h("input", { type: "file", multiple: "", accept: ".html,.css,.js", required: true, id: "site-files-" + t.key });
  const button = h("button", { type: "submit" }, t.submission ? "Volver a subir" : "Subir mi página");
  const form = h("form", {},
    h("label", { for: "site-files-" + t.key }, "Tus archivos (.html, .css, .js)"),
    input,
    h("p", { class: "muted" }, "Hasta 6 archivos, de hasta 300 KB cada uno. Elegilos todos juntos. Si volvés a subir, se reemplaza tu página anterior."),
    err, h("div", { class: "row" }, button, status));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    err.textContent = "";
    status.textContent = "";
    const picked = [...input.files];
    if (!picked.length) { err.textContent = "Elegí al menos un archivo para subir"; return; }
    if (picked.length > SITE_LIMITS.files) { err.textContent = `Elegiste demasiados archivos: el máximo es ${SITE_LIMITS.files}`; return; }
    for (const f of picked) {
      const ext = f.name.slice(f.name.lastIndexOf(".")).toLowerCase();
      if (!SITE_LIMITS.ext.includes(ext)) { err.textContent = `"${f.name}" no se puede subir: solo se aceptan archivos .html, .css y .js`; return; }
      if (f.size > SITE_LIMITS.file) { err.textContent = `"${f.name}" es muy grande (${Math.ceil(f.size / 1024)} KB): el máximo es 300 KB por archivo`; return; }
    }
    button.disabled = true;
    try {
      const files = await Promise.all(picked.map(async (f) => ({ name: f.name, content: await f.text() })));
      const r = await api(`/api/tasks/${t.key}/site`, { files });
      status.textContent = "✓ Publicada";
      button.textContent = "Volver a subir";
      showCurrent(r.url + "?v=" + Date.now());
      input.value = "";
    } catch (ex) { err.textContent = ex.message; }
    button.disabled = false;
  });
  return h("div", { class: "card" }, h("strong", {}, t.title), h("ol", { class: "steps" }, t.steps.map((s) => h("li", {}, s))), current, form);
}

// Showcase: una tarjeta por página publicada
async function showcaseView() {
  const { sites } = await api("/api/showcase");
  show(
    h("a", { href: "#/" }, "← Volver"),
    h("h1", {}, "Showcase"),
    h("p", { class: "muted" }, "Las páginas web que hizo el grupo. Cada una se muestra aislada: no puede tocar tu cuenta."),
    sites.length
      ? h("div", { class: "grid" }, sites.map((s) => h("div", { class: "card tile" },
          sitePreview(s.url, "Página de " + s.name),
          h("div", { class: "row between" }, h("strong", {}, s.name), openLink(s.url)))))
      : h("div", { class: "card" }, h("strong", {}, "Todavía no hay páginas publicadas"),
          h("p", { class: "muted" }, "Cuando alguien suba la suya en la consigna \"Creá tu página web\", aparece acá."))
  );
}

// Copia al portapapeles, con plan B si el navegador no lo permite
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const ta = h("textarea", { style: "position:fixed;opacity:0" }, text);
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

// Panel del docente: estado de la clase y cada persona registrada, con su celular para el grupo de WhatsApp
async function adminPanelView() {
  const { users, maxStudents } = await api("/api/admin/users");
  const students = users.filter((u) => u.role !== "admin");
  const surveyDone = students.filter((u) => u.intakeDone).length;
  const withPhone = students.filter((u) => u.phone);
  const published = students.filter((u) => u.hasSite).length;

  const copyBtn = (label, build) => {
    const b = h("button", { type: "button", class: "ghost", onclick: async () => {
      const text = build();
      b.textContent = !text ? "No hay datos" : (await copyText(text)) ? "¡Copiado!" : "No se pudo copiar";
      setTimeout(() => (b.textContent = label), 2000);
    } }, label);
    return b;
  };

  // Interruptor de fase
  const phaseNote = h("span", { class: "error" });
  const phaseBtn = h("button", { type: "button", onclick: async () => {
    const next = !courseActive;
    const ask = next
      ? `¿Activar la clase? Los ${students.length} estudiantes van a ver el material, las consignas y el Showcase.`
      : "¿Volver a la fase 1? Los estudiantes van a ver solo la encuesta; el material y el Showcase se ocultan. No se borra nada.";
    if (!confirm(ask)) return;
    try {
      courseActive = (await api("/api/admin/state", { courseActive: next }, "PUT")).courseActive;
      adminPanelView();
    } catch (ex) { phaseNote.textContent = ex.message; }
  } }, courseActive ? "Volver a la fase 1" : "Activar la clase");
  if (courseActive) phaseBtn.classList.add("ghost");
  const phaseCard = h("div", { class: "card " + (courseActive ? "" : "warn") },
    h("div", { class: "row between" },
      h("div", {},
        h("strong", {}, courseActive ? "Fase 2: clase activa" : "Fase 1: registro y encuesta"),
        h("div", { class: "muted" }, courseActive
          ? "Los estudiantes ven el material, las consignas y el Showcase."
          : "Los estudiantes solo pueden registrarse y completar la encuesta. Vos ves todo.")),
      phaseBtn),
    h("p", { class: "muted" }, `${students.length} de ${maxStudents} lugares · ${surveyDone} con encuesta · ${published} con página publicada. `,
      h("a", { href: "#/encuesta" }, "Ver el resumen de la encuesta"), " · ", h("a", { href: "#/showcase" }, "Ver el Showcase")),
    phaseNote);

  // Contactos para armar el grupo de WhatsApp
  const contactCard = h("div", { class: "card" },
    h("strong", {}, "Grupo de WhatsApp"),
    h("p", { class: "muted" }, `${withPhone.length} de ${students.length} dejaron su celular. Los números los ves solo vos.`),
    h("div", { class: "row" },
      copyBtn("Copiar celulares", () => withPhone.map((u) => `${u.name}: ${u.phone}`).join("\n")),
      copyBtn("Copiar mails", () => students.map((u) => u.email).join(", "))));

  const rows = users.map((u) => h("div", { class: "card" },
    h("div", { class: "row between" },
      h("div", {},
        h("strong", {}, u.name), u.role === "admin" ? h("span", { class: "muted" }, " (docente)") : [],
        h("div", { class: "muted" }, u.email),
        h("div", { class: "muted" }, u.phone ? u.phone : "Sin celular")),
      h("div", { class: "col", style: "align-items:flex-end; gap:2px" },
        h("span", { class: u.intakeDone ? "done" : "muted" }, u.intakeDone ? "Encuesta ✓" : "Encuesta pendiente"),
        h("span", { class: u.hasSite ? "done" : "muted" }, u.hasSite ? "Página ✓" : "Sin página")))));

  // Clases abiertas o cerradas para los estudiantes
  const { modules: allModules } = await api("/api/modules");
  const classRows = allModules.map((m) => {
    const note = h("span", { class: "error" });
    const btn = h("button", { type: "button", class: m.closed ? "" : "ghost", onclick: async () => {
      try { await api(`/api/admin/modules/${m.slug}/closed`, { closed: !m.closed }, "PUT"); adminPanelView(); }
      catch (ex) { note.textContent = ex.message; }
    } }, m.closed ? "Abrir" : "Cerrar");
    return h("div", { class: "row between" },
      h("div", {}, h("strong", {}, m.title), h("div", { class: m.closed ? "muted" : "done" }, m.closed ? "Cerrada: los estudiantes no la ven" : "Abierta"), note),
      btn);
  });
  const classesCard = h("div", { class: "card" }, h("strong", {}, "Clases y material"), classRows);

  show(
    h("a", { href: "#/" }, "← Volver"),
    h("h1", {}, "Panel del docente"),
    phaseCard,
    classesCard,
    contactCard,
    h("h2", {}, "Personas registradas"),
    students.length ? [] : h("p", { class: "muted" }, "Todavía no se registró nadie."),
    rows
  );
}

async function route() {
  renderNav();
  if (!me) return authView();
  try {
    const m = location.hash.match(/^#\/m\/([\w-]+)/);
    if (me.role !== "admin" && !courseActive) await registroView();
    else if (m) await moduleView(m[1]);
    else if (location.hash === "#/showcase") await showcaseView();
    else if (location.hash === "#/panel" && me.role === "admin") await adminPanelView();
    else if (location.hash === "#/encuesta" && me.role === "admin") await intakeAdminView();
    else await homeView();
  } catch (ex) {
    show(h("p", { class: "error" }, ex.message), h("a", { href: "#/" }, "← Volver"));
  }
}

window.addEventListener("hashchange", route);
loadMe().then(route);
