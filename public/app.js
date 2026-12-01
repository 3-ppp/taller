const $app = document.getElementById("app");
const $nav = document.getElementById("nav");
let me = null;
let courseActive = false; // fase 2 activada por el docente
let featuresActive = false; // etapa de creación de features (Clase 3)
let features = [];
async function loadMe() {
  const d = await api("/api/me");
  me = d.user;
  courseActive = Boolean(d.courseActive);
  featuresActive = Boolean(d.featuresActive);
  features = me && (me.role === "admin" || (courseActive && featuresActive))
    ? (await api("/api/features").catch(() => ({ features: [] }))).features
    : [];
}
const show = (...nodes) => $app.replaceChildren(...nodes.flat(Infinity));

async function api(url, body, method) {
  const opts = { method: method || (body === undefined ? "GET" : "POST") };
  if (body !== undefined) {
    opts.headers = { "Content-Type": "application/json" };
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(url, opts);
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

// Menú desplegable con las slides de cada clase (públicas)
function slidesMenu() {
  const menu = h("details", { class: "menu" });
  const link = (label, href) => h("a", { href, target: "_blank", onclick: () => { menu.open = false; } }, label);
  menu.append(
    h("summary", {}, "Slides"),
    h("div", { class: "menu-list" },
      link("Clase 1", "/presentacion/"),
      link("Clase 2", "/presentacion/?clase=2"),
      link("Clase 3", "/presentacion/?clase=3")));
  // Si al abrirse se sale por la derecha (celular con la barra llena), se alinea al otro lado
  menu.addEventListener("toggle", () => {
    const list = menu.lastChild;
    list.style.left = list.style.right = "";
    if (menu.open && list.getBoundingClientRect().right > innerWidth) { list.style.left = "auto"; list.style.right = "0"; }
  });
  return menu;
}
// El menú se cierra al hacer clic afuera o con Escape
document.addEventListener("click", (e) => {
  for (const m of document.querySelectorAll("details.menu[open]")) if (!m.contains(e.target)) m.open = false;
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  for (const m of document.querySelectorAll("details.menu[open]")) { m.open = false; m.querySelector("summary").focus(); }
});

function renderNav() {
  $nav.replaceChildren();
  if (!me) return;
  $nav.append(h("span", { class: "muted" }, me.name));
  if (me.role === "admin" || courseActive) {
    $nav.append(h("a", { href: "#/showcase" }, "Showcase"));
    if (me.role === "admin" || featuresActive) {
      $nav.append(h("a", { href: "#/features" }, "Features"));
      for (const f of features) {
        if (f.hasPanel) $nav.append(h("a", { href: `#/f/${f.id}` }, f.navLabel || f.title));
      }
    }
  }
  $nav.append(slidesMenu());
  if (me.role === "admin") $nav.append(h("a", { href: "#/panel" }, "Panel"), h("a", { href: "#/encuesta" }, "Encuesta"), h("a", { href: "/clase.html", target: "_blank" }, "Pantalla de clase"));
  $nav.append(h("button", { class: "ghost", onclick: async () => { await api("/api/logout", {}); me = null; featuresActive = false; features = []; route(); } }, "Salir"));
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

function lockedFeaturesCard(title, message) {
  return h("div", { class: "card locked" },
    h("div", { class: "row between" },
      h("div", {},
        h("strong", {}, title),
        h("p", { class: "muted", style: "margin:6px 0 0" }, message)),
      h("button", { type: "button", class: "ghost", onclick: () => loadMe().then(route) }, "Comprobar ahora")));
}

async function moduleView(slug, home) {
  const data = await api(`/api/modules/${slug}`);
  const prose = h("div", { class: "prose" });
  prose.innerHTML = data.html; // contenido del docente (archivos .md del repositorio), no de estudiantes
  const clase3Card = slug === "06-clase-3-app-en-equipo"
    ? (featuresActive || me.role === "admin"
        ? h("div", { class: "card warn" },
            h("div", { class: "row between" },
              h("div", {},
                h("strong", {}, featuresActive ? "Etapa de creación de features activa" : "Vista previa de docente (etapa desactivada)"),
                h("div", { class: "muted" }, "Mirá el estado de cada equipo y copiá el pedido listo para tu agente.")),
              h("a", { href: "#/features" }, "Abrir tablero de Features →")))
        : lockedFeaturesCard("Etapa de creación de features en espera", "El docente la va a activar durante la clase. Mientras tanto podés leer la guía."))
    : [];
  show(
    home
      ? [home.banner, h("div", { class: "card" },
          h("div", { class: "row between" }, h("strong", {}, "Progreso del grupo"), h("span", { class: "muted" }, `${home.overview.finishedStudents} de ${home.students} terminaron`)),
          bar(home.overview.progress))]
      : h("a", { href: "#/" }, "← Volver"),
    prose,
    clase3Card,
    h("h2", {}, "Consignas"),
    data.tasks.map((t) => {
      if (t.requiresFeatures && !featuresActive && me.role !== "admin") {
        return lockedFeaturesCard(t.title, "Se desbloquea cuando el docente active la etapa de creación de features.");
      }
      return t.kind === "form" ? intakeCard(t, data.intake) : t.kind === "site" ? siteCard(t) : taskCard(t);
    })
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
  const [{ users, maxStudents }, state, featData, { modules: allModules }] = await Promise.all([
    api("/api/admin/users"),
    api("/api/admin/state"),
    api("/api/features").catch(() => ({ features: [] })),
    api("/api/modules"),
  ]);
  courseActive = Boolean(state.courseActive);
  featuresActive = Boolean(state.featuresActive);
  features = featData.features || [];
  const clase3Mod = allModules.find((m) => m.slug === "06-clase-3-app-en-equipo");
  renderNav();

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
      const res = await api("/api/admin/state", { courseActive: next }, "PUT");
      courseActive = res.courseActive;
      renderNav();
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

  // Switch de etapa de creación de features (Clase 3)
  const featNote = h("span", { class: "error" });
  const featSwitch = h("button", {
    type: "button",
    role: "switch",
    class: "switch",
    "aria-checked": String(featuresActive),
    "aria-label": "Activar etapa de creación de features",
    onclick: async () => {
      const next = !featuresActive;
      const ask = next
        ? "¿Activar la etapa de creación de features? Los estudiantes verán el tablero Features, los pedidos listos y las consignas de la Clase 3."
        : "¿Desactivar la etapa de creación de features? Se ocultarán /#/features, las consignas de equipo y las APIs de features para los estudiantes.";
      if (!confirm(ask)) return;
      try {
        const res = await api("/api/admin/state", { featuresActive: next }, "PUT");
        featuresActive = res.featuresActive;
        features = (await api("/api/features").catch(() => ({ features: [] }))).features;
        renderNav();
        adminPanelView();
      } catch (ex) { featNote.textContent = ex.message; }
    },
  });
  const featStatusRows = features.map((f) => h("div", { class: "row between feat-row" },
    h("div", {},
      h("strong", {}, f.title), " ",
      h("code", {}, `features/${f.id}/`)),
    h("div", { class: "row" },
      h("span", { class: "badge " + (f.hasApi ? "ok" : "off") }, f.hasApi ? "API ✓" : "API pendiente"),
      h("span", { class: "badge " + (f.hasPanel ? "ok" : "off") }, f.hasPanel ? "Pantalla ✓" : "Pantalla pendiente"),
      f.hasPanel ? h("a", { href: `#/f/${f.id}` }, "Abrir") : [])));
  const clase3ClosedAlert = clase3Mod && clase3Mod.closed
    ? h("div", { class: "row between feat-row" },
        h("span", { class: "muted" }, "El módulo de la Clase 3 está cerrado para los estudiantes."),
        h("button", { type: "button", class: "ghost", onclick: async () => {
          try {
            await api("/api/admin/modules/06-clase-3-app-en-equipo/closed", { closed: false }, "PUT");
            adminPanelView();
          } catch (ex) { featNote.textContent = ex.message; }
        } }, "Abrir módulo Clase 3"))
    : [];
  const featuresCard = h("div", { class: "card " + (featuresActive ? "" : "warn") },
    h("div", { class: "row between" },
      h("div", {},
        h("strong", {}, "Etapa de creación de features (Clase 3)"),
        h("div", { class: "muted" }, featuresActive
          ? "Activada: los estudiantes ven el tablero Features, los pedidos listos y las consignas de equipo."
          : "Desactivada: el tablero Features, las consignas de equipo y /api/f/* están bloqueados para estudiantes.")),
      h("div", { class: "switch-wrap" },
        featSwitch,
        h("span", { class: featuresActive ? "done" : "muted" }, featuresActive ? "Activada" : "Desactivada"))),
    featNote,
    clase3ClosedAlert,
    featStatusRows,
    h("p", { class: "small-note" }, h("a", { href: "#/features" }, "Abrir tablero de Features →")));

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
    featuresCard,
    classesCard,
    contactCard,
    h("h2", {}, "Personas registradas"),
    students.length ? [] : h("p", { class: "muted" }, "Todavía no se registró nadie."),
    rows
  );
}

function buildAgentPrompt(featureId, role, step) {
  if (step === 1) {
    if (role === "A") {
      return `Quiero trabajar en la feature ${featureId} del repositorio 3-ppp/taller como Persona A (Datos + API). Hacé un fork de 3-ppp/taller, clonalo y creá la rama feature-${featureId}-backend (pedime confirmación antes de hacer el fork). Después leé AGENTS.md, features/_ejemplo/ y los archivos README.md y CONTRACT.md dentro de features/${featureId}/. Todavía no escribas código: explicame en español simple qué hace esta feature, qué me toca construir a mí como Persona A (schema.sql y routes.js) y mostrame el resumen de CONTRACT.md, incluyendo las 3 decisiones rápidas que tengo que acordar con mi compañero/a antes de empezar.`;
    }
    return `Quiero trabajar en la feature ${featureId} del repositorio 3-ppp/taller como Persona B (Frontend + UX). Hacé un fork de 3-ppp/taller, clonalo y creá la rama feature-${featureId}-frontend (pedime confirmación antes de hacer el fork). Después leé AGENTS.md, features/_ejemplo/ y los archivos README.md y CONTRACT.md dentro de features/${featureId}/. Todavía no escribas código: explicame en español simple qué hace esta feature, qué me toca construir a mí como Persona B (panel.js y panel.css) y mostrame el resumen de CONTRACT.md, incluyendo las 3 decisiones rápidas que tengo que acordar con mi compañero/a antes de empezar.`;
  }
  if (role === "A") {
    return `Ya acordamos CONTRACT.md en pareja (aplicá los ajustes que te indiqué recién, o seguí el contrato tal cual está si no cambiamos nada). Ahora sí, ponete a trabajar en la rama feature-${featureId}-backend: implementá solo schema.sql y routes.js dentro de features/${featureId}/ respetando el contrato y las reglas de AGENTS.md. Probá el servidor en local (npm start) y los endpoints con dos cuentas distintas (ana@taller.local y juan@taller.local, clave curso1234), corré npm test y pedime confirmación antes de subir la rama y abrir el pull request.`;
  }
  return `Ya acordamos CONTRACT.md en pareja (tené en cuenta los ajustes que te indiqué recién, o seguí el contrato tal cual está si no cambiamos nada). Ahora sí, ponete a trabajar en la rama feature-${featureId}-frontend: implementá solo panel.js y panel.css dentro de features/${featureId}/ usando h() y api() según el contrato (sin innerHTML) y siguiendo AGENTS.md. Probalo en http://localhost:3000/#/f/${featureId} (con datos de muestra mientras el backend no esté mergeado, y contra la API real apenas se integre), corré npm test y pedime confirmación antes de subir la rama y abrir el pull request.`;
}

async function featuresHubView() {
  if (!featuresActive && me.role !== "admin") {
    show(
      h("a", { href: "#/" }, "← Volver"),
      lockedFeaturesCard("Etapa de creación de features en espera", "El docente va a activar esta etapa cuando empiece la práctica de la Clase 3.")
    );
    return;
  }
  const fresh = await api("/api/features").catch(() => ({ features }));
  features = fresh.features || [];
  renderNav();

  const banner = !featuresActive && me.role === "admin"
    ? h("a", { class: "card module warn", href: "#/panel" },
        h("strong", {}, "Etapa de features desactivada"),
        h("div", { class: "muted" }, "Los estudiantes todavía no ven esta sección ni pueden entregar las consignas de equipo. Activala desde el Panel."))
    : [];

  const featureCards = features.map((f) => h("div", { class: "card" },
    h("div", { class: "row between" },
      h("div", {},
        h("strong", {}, f.title), " ",
        h("code", {}, `features/${f.id}/`),
        h("p", { class: "muted", style: "margin:6px 0 0" }, f.description)),
      h("div", { class: "row" },
        f.hasContract ? h("a", { href: `#/f/${f.id}/contrato` }, "Ver contrato") : [],
        f.hasPanel ? h("a", { href: `#/f/${f.id}` }, "Abrir →") : [])),
    h("div", { class: "row", style: "margin-top:12px" },
      h("span", { class: "badge " + (f.hasApi ? "ok" : "off") }, f.hasApi ? "Backend (API) ✓" : "Backend pendiente"),
      h("span", { class: "badge " + (f.hasPanel ? "ok" : "off") }, f.hasPanel ? "Frontend (Pantalla) ✓" : "Frontend pendiente"))));

  const assignable = features.filter((f) => f.id !== "_ejemplo");
  const options = assignable.length ? assignable : [
    { id: "dudas", title: "Foro de dudas" },
    { id: "encuestas", title: "Encuestas en vivo" },
    { id: "recursos", title: "Banco de recursos" },
    { id: "glosario", title: "Glosario vivo" },
    { id: "galeria", title: "Galería del Lab" },
  ];
  const select = h("select", { id: "feat-prompt-select" },
    options.map((f) => h("option", { value: f.id }, `${f.id} — ${f.title}`)));

  let selectedRole = "A";
  const roleInputs = [
    ["A", "Persona A — Datos + API"],
    ["B", "Persona B — Frontend + UX"],
  ].map(([val, label]) => {
    const input = h("input", { type: "radio", name: "feat-role", value: val, checked: val === selectedRole ? "" : false });
    input.addEventListener("change", () => {
      if (input.checked) { selectedRole = val; updatePrompts(); }
    });
    return h("label", { class: "opt" }, input, label);
  });

  const branchCode = h("code");
  const filesCode = h("code");
  const contractLink = h("a", { href: `#/f/${options[0].id}/contrato` }, "Ver CONTRACT.md →");
  const metaLine = h("p", { class: "muted small-note" },
    "Rama: ", branchCode, " · Archivos: ", filesCode, " · ", contractLink);

  const step1Box = h("p", { class: "prompt-box" });
  const step2Box = h("p", { class: "prompt-box" });

  const updatePrompts = () => {
    const id = select.value;
    branchCode.textContent = `feature-${id}-${selectedRole === "A" ? "backend" : "frontend"}`;
    filesCode.textContent = selectedRole === "A" ? "schema.sql, routes.js" : "panel.js, panel.css";
    contractLink.setAttribute("href", `#/f/${id}/contrato`);
    step1Box.textContent = buildAgentPrompt(id, selectedRole, 1);
    step2Box.textContent = buildAgentPrompt(id, selectedRole, 2);
  };

  const copyPromptBtn = (label, step, ghost) => {
    const b = h("button", { type: "button", class: ghost ? "ghost" : "", onclick: async () => {
      const ok = await copyText(buildAgentPrompt(select.value, selectedRole, step));
      b.textContent = ok ? "¡Copiado!" : "No se pudo copiar";
      setTimeout(() => (b.textContent = label), 2000);
    } }, label);
    return b;
  };

  select.addEventListener("change", updatePrompts);
  updatePrompts();

  const promptsCard = h("div", { class: "card" },
    h("strong", {}, "Pedidos listos para tu agente"),
    h("p", { class: "muted" }, "Trabajá en 2 pasos en la misma conversación con tu agente: primero el fork, entender tu feature según tu rol y ver CONTRACT.md; después, ponerse a trabajar."),
    h("label", { for: "feat-prompt-select" }, "Feature asignada"),
    select,
    h("label", {}, "Tu rol"),
    h("div", { class: "row scale" }, roleInputs),
    metaLine,
    h("div", { class: "prompt-step" },
      h("p", { class: "kicker" }, "Paso 1 · Fork, entender la feature y ver el contrato"),
      h("p", { class: "muted small-note" }, "Todavía no escribe código: prepara el fork y la rama, te explica tu rol y repasa las 3 decisiones rápidas de CONTRACT.md."),
      step1Box,
      copyPromptBtn("Copiar Paso 1", 1, false)),
    h("div", { class: "prompt-step" },
      h("p", { class: "kicker" }, "Paso 2 · Ponerse a trabajar"),
      h("p", { class: "muted small-note" }, "Mandalo en la misma conversación cuando ya acordaron CONTRACT.md en pareja y cargaron la consigna."),
      step2Box,
      copyPromptBtn("Copiar Paso 2", 2, true)));

  show(
    h("a", { href: "#/" }, "← Volver"),
    banner,
    h("div", { class: "row between", style: "align-items:center; margin-bottom:8px" },
      h("h1", { style: "margin:0" }, "Features de la Clase 3"),
      h("button", { type: "button", class: "ghost", onclick: () => featuresHubView() }, "Actualizar estado")),
    h("p", { class: "muted" }, "Cada pareja trabaja en su carpeta dentro de ", h("code", {}, "3-ppp/taller"), ". Cuando se incorporan los cambios, los estados pasan a verde."),
    featureCards,
    promptsCard
  );
}

async function featureContractView(id) {
  if (!featuresActive && me.role !== "admin") {
    show(
      h("a", { href: "#/" }, "← Volver"),
      lockedFeaturesCard("Etapa de creación de features en espera", "El docente va a activar esta etapa cuando empiece la práctica de la Clase 3.")
    );
    return;
  }
  const data = await api(`/api/features/${id}/contract`);
  const prose = h("div", { class: "prose" });
  prose.innerHTML = data.html; // markdown de CONTRACT.md saneado en el servidor
  show(
    h("div", { class: "row between", style: "align-items:center" },
      h("a", { href: "#/features" }, "← Volver a Features"),
      h("a", { href: "#/m/06-clase-3-app-en-equipo" }, "Ir a la guía y consignas")),
    h("p", { class: "muted small-note" }, h("code", {}, data.path)),
    prose
  );
}

async function featureView(id) {
  if (!featuresActive && me.role !== "admin") {
    show(
      h("a", { href: "#/" }, "← Volver"),
      lockedFeaturesCard("Etapa de creación de features en espera", "El docente va a activar esta etapa cuando empiece la práctica de la Clase 3.")
    );
    return;
  }
  const fresh = await api("/api/features").catch(() => ({ features }));
  features = fresh.features;
  renderNav();
  const f = features.find((x) => x.id === id);
  if (!f || !f.hasPanel) {
    show(
      h("a", { href: "#/" }, "← Volver"),
      h("div", { class: "card" },
        h("strong", {}, f ? f.title : "Función no encontrada"),
        h("p", { class: "muted" }, f ? `Todavía falta crear features/${id}/panel.js para mostrar esta pantalla.` : "Esta función no está disponible."))
    );
    return;
  }
  if (f.hasCss) {
    let link = document.querySelector(`link[data-feature-css="${f.id}"]`);
    if (!link) {
      link = h("link", { rel: "stylesheet", "data-feature-css": f.id });
      document.head.append(link);
    }
    link.href = `/f/${f.id}/panel.css?v=${Date.now()}`;
  }
  const root = h("div", { class: "feature-root", "data-feature": f.id });
  show(h("a", { href: "#/" }, "← Volver"), root);
  try {
    const mod = await import(`/f/${f.id}/panel.js?v=${Date.now()}`);
    if (typeof mod.mount !== "function") throw new Error(`features/${f.id}/panel.js debe exportar mount({ root, api, h, me })`);
    await mod.mount({ root, api, h, me, feature: f, navigate: (hash) => { location.hash = hash; } });
  } catch (ex) {
    root.replaceChildren(h("div", { class: "card warn" }, h("strong", {}, `Error al cargar ${f.title}`), h("p", { class: "error" }, ex.message)));
  }
}

async function route() {
  renderNav();
  if (!me) return authView();
  try {
    const m = location.hash.match(/^#\/m\/([\w-]+)/);
    const featContract = location.hash.match(/^#\/f\/([a-z0-9_-]+)\/contrato$/);
    const feat = location.hash.match(/^#\/f\/([a-z0-9_-]+)$/);
    if (me.role !== "admin" && !courseActive) await registroView();
    else if (m) await moduleView(m[1]);
    else if (location.hash === "#/features") await featuresHubView();
    else if (featContract) await featureContractView(featContract[1]);
    else if (feat) await featureView(feat[1]);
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
