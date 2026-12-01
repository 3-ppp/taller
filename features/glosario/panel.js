// Frontend de la feature "glosario" (Glosario vivo).
// Construye toda la interfaz con h() (sin inserción de HTML crudo) y consume /api/f/glosario.
const CLASES = ["Todas", "Clase 1", "Clase 2", "Clase 3"];
const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

function inicialDe(texto) {
  const ch = String(texto || "").trim().charAt(0);
  if (!ch) return "";
  return ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
}

export async function mount({ root, api, h, feature }) {
  let query = "";
  let claseActiva = "Todas";
  let letraActiva = "";
  let terminos = [];
  let formAbierto = false;
  let searchTimer = null;
  let ultimoEjemploId = null;

  const globalErr = h("p", { class: "error" });
  const formWrap = h("div", { class: "glo-form-wrap", hidden: true });
  const clasesBox = h("div", { class: "glo-clases", role: "tablist", "aria-label": "Filtrar por clase" });
  const letrasBox = h("div", { class: "glo-alpha", role: "group", "aria-label": "Índice alfabético" });
  const statusBar = h("div", { class: "row between glo-status" });
  const lista = h("div", { class: "glo-lista" });

  // Botón del header para abrir/cerrar el formulario de nuevo término
  const btnToggleForm = h("button", {
    type: "button",
    onclick: () => {
      formAbierto = !formAbierto;
      formWrap.hidden = !formAbierto;
      btnToggleForm.textContent = formAbierto ? "Cerrar formulario" : "+ Proponer término";
      btnToggleForm.className = formAbierto ? "ghost" : "";
      if (formAbierto) {
        const firstInput = formWrap.querySelector("input");
        if (firstInput) firstInput.focus();
      }
    },
  }, "+ Proponer término");

  // Formulario para proponer un término nuevo
  function crearFormularioTermino() {
    const formErr = h("p", { class: "error" });
    const inTermino = h("input", {
      id: "glo-termino",
      type: "text",
      maxlength: 80,
      placeholder: "Ej: Sandbox, Prompt, Endpoint...",
      required: true,
    });
    const inClase = h("select", { id: "glo-clase" },
      ...CLASES.slice(1).map((c) => h("option", { value: c }, c))
    );
    const inDef = h("textarea", {
      id: "glo-def",
      rows: 3,
      maxlength: 600,
      placeholder: "Explicación clara con palabras simples (hasta 600 caracteres)...",
      required: true,
    });
    const inAnalogia = h("input", {
      id: "glo-analogia",
      type: "text",
      maxlength: 300,
      placeholder: "Opcional: ej. 'Como un traductor entre dos idiomas...'",
    });
    const btnGuardar = h("button", { type: "submit" }, "Agregar al glosario");

    const form = h("form", { class: "card glo-form-card" },
      h("h2", {}, "Proponer término nuevo"),
      h("div", { class: "glo-form-grid" },
        h("div", {}, h("label", { for: "glo-termino" }, "Término"), inTermino),
        h("div", {}, h("label", { for: "glo-clase" }, "Clase"), inClase)
      ),
      h("label", { for: "glo-def" }, "Definición simple"),
      inDef,
      h("label", { for: "glo-analogia" }, "Analogía (opcional)"),
      inAnalogia,
      formErr,
      h("div", { class: "row between glo-form-actions" },
        h("span", { class: "muted glo-small" }, "Si el término ya existe, podés sumarle un ejemplo directo en su tarjeta."),
        btnGuardar
      )
    );

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      formErr.textContent = "";
      btnGuardar.disabled = true;
      try {
        const res = await api("/api/f/glosario", {
          termino: inTermino.value,
          clase: inClase.value,
          definicion: inDef.value,
          analogia: inAnalogia.value,
        });
        inTermino.value = "";
        inDef.value = "";
        inAnalogia.value = "";
        formAbierto = false;
        formWrap.hidden = true;
        btnToggleForm.textContent = "+ Proponer término";
        btnToggleForm.className = "";
        // Limpiar filtros si el término nuevo quedaría oculto por ellos
        if (claseActiva !== "Todas" && res.termino.clase !== claseActiva) claseActiva = "Todas";
        if (letraActiva && inicialDe(res.termino.termino) !== letraActiva) letraActiva = "";
        if (query) {
          query = "";
          searchInput.value = "";
          btnClearSearch.hidden = true;
        }
        await cargar();
      } catch (ex) {
        formErr.textContent = ex.message;
      } finally {
        btnGuardar.disabled = false;
      }
    });

    return form;
  }

  // Buscador instantáneo
  const searchInput = h("input", {
    type: "search",
    class: "glo-search-input",
    placeholder: "Buscar por término, definición o analogía...",
    "aria-label": "Buscar en el glosario",
  });
  const btnClearSearch = h("button", {
    type: "button",
    class: "ghost glo-clear-btn",
    hidden: true,
    onclick: () => {
      query = "";
      searchInput.value = "";
      btnClearSearch.hidden = true;
      cargar();
      searchInput.focus();
    },
  }, "Limpiar");

  searchInput.addEventListener("input", () => {
    query = searchInput.value.trim();
    btnClearSearch.hidden = !query;
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => cargar(), 180);
  });

  function renderClases() {
    clasesBox.replaceChildren(...CLASES.map((c) =>
      h("button", {
        type: "button",
        role: "tab",
        "aria-selected": String(claseActiva === c),
        class: `glo-pill${claseActiva === c ? " is-active" : ""}`,
        onclick: () => {
          if (claseActiva === c) return;
          claseActiva = c;
          letraActiva = "";
          renderClases();
          cargar();
        },
      }, c)
    ));
  }

  function renderLetras() {
    const disponibles = new Set(terminos.map((t) => inicialDe(t.termino)).filter(Boolean));
    if (letraActiva && !disponibles.has(letraActiva)) letraActiva = "";

    const btnTodas = h("button", {
      type: "button",
      class: `glo-letter glo-letter-all${!letraActiva ? " is-active" : ""}`,
      onclick: () => {
        if (!letraActiva) return;
        letraActiva = "";
        renderVista();
      },
    }, "Todas");

    const botones = LETRAS.map((L) => {
      const tiene = disponibles.has(L);
      return h("button", {
        type: "button",
        class: `glo-letter${letraActiva === L ? " is-active" : ""}`,
        disabled: !tiene,
        title: tiene ? `Filtrar por ${L}` : `Sin términos con ${L}`,
        onclick: () => {
          letraActiva = letraActiva === L ? "" : L;
          renderVista();
        },
      }, L);
    });

    letrasBox.replaceChildren(btnTodas, ...botones);
  }

  function renderTarjeta(t) {
    const ejErr = h("p", { class: "error glo-ej-err" });
    const ejInput = h("input", {
      type: "text",
      maxlength: 400,
      placeholder: `Sumá un ejemplo real de "${t.termino}"...`,
      required: true,
    });
    const ejBtn = h("button", { type: "submit", class: "ghost glo-ej-btn" }, "Sumar ejemplo");
    const ejForm = h("form", { class: "row nowrap glo-ej-form" }, ejInput, ejBtn);

    ejForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      ejErr.textContent = "";
      const texto = ejInput.value.trim();
      if (!texto) {
        ejErr.textContent = "Escribí un ejemplo antes de enviarlo.";
        return;
      }
      ejBtn.disabled = true;
      try {
        const { ejemplo } = await api(`/api/f/glosario/${t.id}/ejemplos`, { ejemplo: texto });
        ultimoEjemploId = ejemplo.id;
        ejInput.value = "";
        await cargar();
      } catch (ex) {
        ejErr.textContent = ex.message;
        ejBtn.disabled = false;
      }
    });

    const bloqueAnalogia = t.analogia
      ? h("div", { class: "glo-analogia" },
          h("span", { class: "glo-analogia-label" }, "Analogía"),
          h("p", { class: "glo-analogia-text" }, t.analogia)
        )
      : [];

    const ejemplosList = t.ejemplos.length
      ? h("ul", { class: "glo-ej-list" }, ...t.ejemplos.map((ej) =>
          h("li", { class: `glo-ej-item${ej.id === ultimoEjemploId ? " is-new" : ""}` },
            h("span", { class: "glo-ej-texto" }, ej.ejemplo),
            h("span", { class: "muted glo-ej-autor" }, ` — ${ej.autor}`)
          )
        ))
      : h("p", { class: "muted glo-ej-empty" }, "Todavía no hay ejemplos. ¡Sumá el primero abajo!");

    return h("article", { class: "card glo-card" },
      h("div", { class: "row between glo-card-head" },
        h("h2", { class: "glo-termino" }, t.termino),
        h("div", { class: "glo-card-meta" },
          h("span", { class: "badge glo-clase-badge" }, t.clase),
          h("span", { class: "muted glo-autor" }, `Por ${t.autor}`)
        )
      ),
      h("p", { class: "glo-def" }, t.definicion),
      bloqueAnalogia,
      h("div", { class: "glo-ej-section" },
        h("div", { class: "glo-ej-head" }, `Ejemplos del grupo (${t.ejemplos.length})`),
        ejemplosList,
        ejForm,
        ejErr
      )
    );
  }

  function renderVista() {
    renderLetras();

    const visibles = letraActiva
      ? terminos.filter((t) => inicialDe(t.termino) === letraActiva)
      : terminos;

    const hayFiltros = Boolean(query || claseActiva !== "Todas" || letraActiva);
    const totalTexto = visibles.length === 1 ? "1 término" : `${visibles.length} términos`;
    const detalleLetra = letraActiva ? ` con "${letraActiva}"` : "";

    statusBar.replaceChildren(
      h("span", { class: "muted glo-count" }, `Mostrando ${totalTexto}${detalleLetra}`),
      hayFiltros
        ? h("button", {
            type: "button",
            class: "ghost glo-reset-btn",
            onclick: () => {
              query = "";
              claseActiva = "Todas";
              letraActiva = "";
              searchInput.value = "";
              btnClearSearch.hidden = true;
              renderClases();
              cargar();
            },
          }, "Ver todos")
        : []
    );

    if (!visibles.length) {
      const msg = hayFiltros
        ? "No encontramos términos con esos filtros. Probá otra búsqueda o proponé uno nuevo arriba."
        : "Todavía no hay términos en el glosario. Proponé el primero arriba.";
      lista.replaceChildren(h("p", { class: "muted card" }, msg));
      return;
    }

    lista.replaceChildren(...visibles.map(renderTarjeta));
  }

  async function cargar() {
    globalErr.textContent = "";
    const qs = new URLSearchParams();
    if (query) qs.set("q", query);
    if (claseActiva !== "Todas") qs.set("clase", claseActiva);
    const url = qs.toString() ? `/api/f/glosario?${qs.toString()}` : "/api/f/glosario";
    try {
      const data = await api(url);
      terminos = data.terminos || [];
      renderVista();
    } catch (ex) {
      globalErr.textContent = ex.message;
    }
  }

  formWrap.replaceChildren(crearFormularioTermino());
  renderClases();

  const toolbar = h("div", { class: "card glo-toolbar" },
    h("div", { class: "row nowrap glo-search-row" }, searchInput, btnClearSearch),
    clasesBox,
    letrasBox
  );

  root.replaceChildren(
    h("div", { class: "row between glo-header" },
      h("div", {},
        h("p", { class: "kicker" }, "Diccionario colaborativo"),
        h("h1", {}, feature.title),
        h("p", { class: "muted glo-desc" }, feature.description)
      ),
      btnToggleForm
    ),
    globalErr,
    formWrap,
    toolbar,
    statusBar,
    lista
  );

  await cargar();
}
