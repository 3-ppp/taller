const $app = document.getElementById("app");
const $nav = document.getElementById("nav");
let me = null;
const show = (...nodes) => $app.replaceChildren(...nodes.flat(Infinity));

async function api(url, body) {
  const res = await fetch(url, body === undefined ? {} : {
    method: "POST",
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
  if (me.role === "admin") $nav.append(h("a", { href: "/clase.html", target: "_blank" }, "Pantalla de clase"));
  $nav.append(h("button", { class: "ghost", onclick: async () => { await api("/api/logout", {}); me = null; route(); } }, "Salir"));
}

function authView() {
  let mode = "login";
  const err = h("p", { class: "error" });
  const form = h("form", { class: "card" });
  const draw = () => {
    const f = (label, name, type = "text") => [h("label", { for: name }, label), h("input", { id: name, name, type, required: true })];
    form.replaceChildren(...[
      h("h2", {}, mode === "login" ? "Iniciar sesión" : "Crear cuenta"),
      mode === "register" ? f("Nombre", "name") : [],
      f("Mail", "email", "email"),
      f("Contraseña (mínimo 8 caracteres)", "password", "password"),
      mode === "register" ? [h("label", { for: "invite" }, "Código de invitación"), h("input", { id: "invite", name: "invite" })] : [],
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
      me = (await api("/api/me")).user;
      location.hash = "#/";
      route();
    } catch (ex) { err.textContent = ex.message; }
  });
  draw();
  show(form);
}

async function homeView() {
  const { modules, students } = await api("/api/modules");
  const total = modules.reduce((a, m) => a + m.progress, 0) / (modules.length || 1);
  show(
    h("h1", {}, "Hola, " + me.name),
    h("div", { class: "card" },
      h("div", { class: "row between" }, h("strong", {}, "Progreso del grupo"), h("span", { class: "muted" }, students + " estudiantes")),
      bar(total)),
    modules.map((m) => {
      const open = m.unlocked || me.role === "admin";
      const body = [
        h("div", { class: "row between" },
          h("strong", {}, (open ? "" : "🔒 ") + m.title),
          h("span", { class: open ? "muted" : "lock" }, open ? `${m.finishedStudents} de ${students} terminaron` : `Se abre cuando ${m.needed} terminen el anterior`)),
        bar(m.progress),
        me.role === "admin" ? h("button", { class: "ghost", style: "margin-top:8px", onclick: async (e) => {
          e.preventDefault();
          await api(`/api/admin/modules/${m.slug}/open`, { open: !m.forcedOpen });
          route();
        } }, m.forcedOpen ? "Volver a bloquear" : "Abrir para todos") : [],
      ];
      return open ? h("a", { class: "card module", href: `#/m/${m.slug}` }, ...body) : h("div", { class: "card" }, ...body);
    })
  );
}

async function moduleView(slug) {
  const data = await api(`/api/modules/${slug}`);
  const prose = h("div", { class: "prose" });
  prose.innerHTML = data.html; // contenido del docente (archivos .md del repositorio), no de estudiantes
  show(
    h("a", { href: "#/" }, "← Volver"),
    prose,
    h("h2", {}, "Consignas"),
    data.tasks.map(taskCard)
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

async function route() {
  renderNav();
  if (!me) return authView();
  try {
    const m = location.hash.match(/^#\/m\/([\w-]+)/);
    await (m ? moduleView(m[1]) : homeView());
  } catch (ex) {
    show(h("p", { class: "error" }, ex.message), h("a", { href: "#/" }, "← Volver"));
  }
}

window.addEventListener("hashchange", route);
api("/api/me").then((d) => { me = d.user; route(); });
