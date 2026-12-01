// Banco de recursos (Persona B): pantalla según CONTRACT.md.
// Todo se arma con h() (textContent, nunca innerHTML) y se habla con la API con api().
const BASE = "/api/f/recursos";
const CATEGORIAS = [
  { id: "prompt", label: "Prompt" },
  { id: "herramienta", label: "Herramienta" },
  { id: "guia", label: "Guía" },
];
const nombreCategoria = (id) => CATEGORIAS.find((c) => c.id === id)?.label ?? id;
const esUrlSegura = (url) => typeof url === "string" && /^https?:\/\//i.test(url);

// Copia texto al portapapeles (con plan B para navegadores sin navigator.clipboard).
async function copiarTexto(texto) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch {}
  }
  const area = document.createElement("textarea");
  area.value = texto;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.append(area);
  area.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch {}
  area.remove();
  return ok;
}

export async function mount({ root, api, h, me, feature }) {
  let categoriaActiva = ""; // "" = Todas
  let pedido = 0; // para ignorar respuestas viejas si se busca rápido

  // ---------- Formulario para publicar ----------
  const errForm = h("p", { class: "error" });
  const selCategoria = h("select", { id: "recursos-categoria", required: true },
    CATEGORIAS.map((c) => h("option", { value: c.id }, c.label)));
  const inTitulo = h("input", { id: "recursos-titulo", type: "text", maxlength: 120, required: true, placeholder: "Ej.: Pedir preguntas antes de armar algo" });
  const inContenido = h("textarea", { id: "recursos-contenido", rows: 4, maxlength: 2000, required: true, placeholder: "Pegá el prompt o explicá para qué sirve la herramienta o la guía" });
  const inUrl = h("input", { id: "recursos-url", type: "url", maxlength: 500, placeholder: "https://... (opcional)" });
  const btnPublicar = h("button", { type: "submit" }, "Publicar");

  const form = h("form", { class: "card recursos-form" },
    h("h2", {}, "Compartir un recurso"),
    h("div", { class: "recursos-campos" },
      h("div", {}, h("label", { for: "recursos-categoria" }, "Categoría"), selCategoria),
      h("div", {}, h("label", { for: "recursos-titulo" }, "Título"), inTitulo)),
    h("label", { for: "recursos-contenido" }, "Contenido"), inContenido,
    h("label", { for: "recursos-url" }, "Enlace (opcional)"), inUrl,
    h("div", { class: "row recursos-acciones-form" }, btnPublicar),
    errForm
  );

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errForm.textContent = "";
    btnPublicar.disabled = true;
    try {
      await api(BASE, {
        categoria: selCategoria.value,
        titulo: inTitulo.value,
        contenido: inContenido.value,
        url: inUrl.value,
      });
      inTitulo.value = "";
      inContenido.value = "";
      inUrl.value = "";
      // Volvemos a "Todas" y sin búsqueda para que se vea arriba el recurso recién publicado.
      inBuscar.value = "";
      elegirCategoria("");
    } catch (ex) {
      errForm.textContent = ex.message;
    } finally {
      btnPublicar.disabled = false;
    }
  });

  // ---------- Búsqueda y filtro por categoría ----------
  const inBuscar = h("input", { type: "search", placeholder: "Buscar por palabra clave...", "aria-label": "Buscar recursos" });
  let espera;
  inBuscar.addEventListener("input", () => {
    clearTimeout(espera);
    espera = setTimeout(cargar, 300);
  });

  const botonesCategoria = [{ id: "", label: "Todas" }, ...CATEGORIAS].map((c) =>
    h("button", {
      type: "button",
      class: "ghost",
      "data-cat": c.id,
      "aria-pressed": String(c.id === categoriaActiva),
      onclick: () => elegirCategoria(c.id),
    }, c.label));

  function elegirCategoria(id) {
    categoriaActiva = id;
    for (const b of botonesCategoria) b.setAttribute("aria-pressed", String(b.dataset.cat === id));
    cargar();
  }

  const filtros = h("div", { class: "recursos-filtros" },
    inBuscar,
    h("div", { class: "row recursos-cats", role: "group", "aria-label": "Filtrar por categoría" }, botonesCategoria));

  // ---------- Lista ----------
  const estado = h("p", { class: "muted recursos-estado", "aria-live": "polite" });
  const errLista = h("p", { class: "error" });
  const lista = h("div", { class: "recursos-lista" });

  function botonUtil(r) {
    const btn = h("button", { type: "button", class: "ghost recursos-util" });
    const pintar = () => {
      btn.textContent = `Me sirvió (${r.votos})`;
      btn.setAttribute("aria-pressed", String(Boolean(r.yo_vote)));
      btn.classList.toggle("activo", Boolean(r.yo_vote));
    };
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      errLista.textContent = "";
      try {
        const res = await api(`${BASE}/${r.id}/util`, {});
        r.yo_vote = res.util;
        r.votos = res.votos;
        pintar();
      } catch (ex) {
        errLista.textContent = ex.message;
      } finally {
        btn.disabled = false;
      }
    });
    pintar();
    return btn;
  }

  function botonCopiar(r) {
    const btn = h("button", { type: "button", class: "ghost recursos-copiar" }, "Copiar");
    let volver;
    btn.addEventListener("click", async () => {
      const ok = await copiarTexto(r.contenido);
      btn.textContent = ok ? "¡Copiado!" : "No se pudo copiar";
      btn.classList.toggle("copiado", ok);
      clearTimeout(volver);
      volver = setTimeout(() => {
        btn.textContent = "Copiar";
        btn.classList.remove("copiado");
      }, 1500);
    });
    return btn;
  }

  // Borrar en dos pasos (sin ventanas emergentes): el primer clic pide confirmación.
  function botonBorrar(r) {
    const btn = h("button", { type: "button", class: "ghost recursos-borrar" }, "Borrar");
    let armado = false;
    let desarmar;
    btn.addEventListener("click", async () => {
      if (!armado) {
        armado = true;
        btn.textContent = "¿Seguro? Borrar";
        btn.classList.add("confirmar");
        desarmar = setTimeout(() => {
          armado = false;
          btn.textContent = "Borrar";
          btn.classList.remove("confirmar");
        }, 4000);
        return;
      }
      clearTimeout(desarmar);
      btn.disabled = true;
      errLista.textContent = "";
      try {
        await api(`${BASE}/${r.id}`, undefined, "DELETE");
        await cargar();
      } catch (ex) {
        errLista.textContent = ex.message;
        btn.disabled = false;
      }
    });
    return btn;
  }

  function tarjeta(r) {
    const puedeBorrar = r.user_id === me.id || me.role === "admin";
    const fecha = new Date(r.created_at).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });
    const contenido = r.categoria === "prompt"
      ? h("pre", { class: "recursos-prompt" }, r.contenido)
      : h("p", { class: "recursos-texto" }, r.contenido);
    const enlace = esUrlSegura(r.url)
      ? h("p", { class: "recursos-enlace" }, h("a", { href: r.url, target: "_blank", rel: "noopener noreferrer" }, r.url))
      : [];

    return h("article", { class: `card recursos-item cat-${r.categoria}` },
      h("div", { class: "recursos-cabecera" },
        h("span", { class: `badge recursos-badge cat-${r.categoria}` }, nombreCategoria(r.categoria)),
        h("h3", { class: "recursos-titulo" }, r.titulo),
        h("p", { class: "muted recursos-meta" }, `${r.autor} · ${fecha}`)),
      contenido,
      enlace,
      h("div", { class: "row recursos-acciones" },
        botonCopiar(r),
        botonUtil(r),
        puedeBorrar ? botonBorrar(r) : [])
    );
  }

  async function cargar() {
    const miPedido = ++pedido;
    const params = new URLSearchParams();
    const q = inBuscar.value.trim();
    if (q) params.set("q", q);
    if (categoriaActiva) params.set("categoria", categoriaActiva);
    const qs = params.toString();
    errLista.textContent = "";
    try {
      const { recursos } = await api(qs ? `${BASE}?${qs}` : BASE);
      if (miPedido !== pedido) return; // llegó una respuesta más nueva
      const hayFiltro = Boolean(q || categoriaActiva);
      if (!recursos.length) {
        estado.textContent = "";
        lista.replaceChildren(h("p", { class: "muted" }, hayFiltro
          ? "No hay recursos que coincidan con la búsqueda."
          : "Todavía no hay recursos. Compartí el primero arriba."));
        return;
      }
      estado.textContent = recursos.length === 1 ? "1 recurso" : `${recursos.length} recursos`;
      lista.replaceChildren(...recursos.map(tarjeta));
    } catch (ex) {
      if (miPedido === pedido) errLista.textContent = ex.message;
    }
  }

  root.replaceChildren(
    h("p", { class: "kicker" }, "Banco de recursos"),
    h("h1", {}, feature.title),
    h("p", { class: "muted" }, feature.description),
    form,
    filtros,
    estado,
    errLista,
    lista
  );
  await cargar();
}
