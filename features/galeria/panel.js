// Galería del Lab (Persona B): grilla de proyectos de lab.puaj.club con reacciones y comentarios.
// Todo se arma con h() (nunca innerHTML). Cada tarjeta se actualiza sola, así no se cierran
// las vistas previas abiertas al reaccionar o comentar.

const REACCIONES = [
  { tipo: "creativo", label: "Creativo" },
  { tipo: "util", label: "Útil" },
  { tipo: "prolijo", label: "Prolijo" },
  { tipo: "defectuoso", label: "Defectuoso" },
  { tipo: "mal_diseno", label: "Mal diseño" },
];

const BASE = "/api/f/galeria";

function normalizar(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function fecha(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });
}

export async function mount({ root, api, h, me, feature }) {
  const estado = h("p", { class: "galeria-estado muted", role: "status" });
  const buscador = h("input", {
    type: "search",
    id: "galeria-buscar",
    placeholder: "Buscar por título, autor o descripción...",
    autocomplete: "off",
  });
  const grilla = h("div", { class: "galeria-grilla" });
  const vacio = h("p", { class: "muted galeria-vacio", hidden: true }, "Ningún proyecto coincide con la búsqueda.");

  let tarjetas = []; // [{ el, texto }]

  function tarjeta(p) {
    const err = h("p", { class: "error" });
    let reacciones = p.reacciones || {};
    let mias = new Set(p.mis_reacciones || []);
    let comentarios = p.comentarios || [];

    // --- Vista previa (el iframe se crea recién al expandir)
    const preview = h("div", { class: "galeria-preview", hidden: true });
    const btnPreview = h("button", { type: "button", class: "ghost", "aria-expanded": "false" }, "Ver vista previa");
    btnPreview.addEventListener("click", () => {
      const abrir = preview.hidden;
      if (abrir && !preview.firstChild) {
        preview.append(h("iframe", {
          src: p.url,
          title: `Vista previa de ${p.titulo}`,
          sandbox: "allow-scripts allow-forms",
          loading: "lazy",
          referrerpolicy: "no-referrer",
        }));
      }
      preview.hidden = !abrir;
      btnPreview.setAttribute("aria-expanded", String(abrir));
      btnPreview.textContent = abrir ? "Ocultar vista previa" : "Ver vista previa";
    });

    // --- Reacciones
    const filaReacciones = h("div", { class: "galeria-reacciones" });
    function pintarReacciones() {
      // En el proyecto propio se ven los contadores, pero no se puede votar
      // (solo quitar una reacción que hubiera quedado de antes).
      filaReacciones.replaceChildren(...REACCIONES.map(({ tipo, label }) => h("button", {
        type: "button",
        class: "galeria-reaccion",
        "aria-pressed": String(mias.has(tipo)),
        disabled: p.es_mio && !mias.has(tipo),
        title: p.es_mio ? "No podés votar tu propio proyecto" : false,
        onclick: async (e) => {
          const btn = e.currentTarget;
          btn.disabled = true;
          err.textContent = "";
          try {
            const r = await api(`${BASE}/${p.id}/reaccion`, { tipo });
            reacciones = r.reacciones;
            mias = new Set(r.mis_reacciones);
            pintarReacciones();
          } catch (ex) {
            err.textContent = ex.message;
            btn.disabled = false;
          }
        },
      }, label, h("span", { class: "galeria-contador" }, String(reacciones[tipo] ?? 0)))));
    }

    // --- Comentarios (con respuestas: cada respuesta se muestra debajo del comentario que inició la charla)
    const listaComentarios = h("ul", { class: "galeria-comentarios" });
    const resumen = h("summary", {});
    let respondiendo = null; // comentario al que se está respondiendo

    const inputComentario = h("input", {
      type: "text",
      maxlength: 400,
      required: true,
      placeholder: "Dejá un comentario...",
      "aria-label": `Comentario para ${p.titulo}`,
    });
    const avisoRespuesta = h("div", { class: "galeria-respondiendo", hidden: true });

    function responderA(c) {
      respondiendo = c;
      if (!c) {
        avisoRespuesta.hidden = true;
        avisoRespuesta.replaceChildren();
        inputComentario.placeholder = "Dejá un comentario...";
        return;
      }
      const extracto = c.texto.length > 60 ? `${c.texto.slice(0, 60)}…` : c.texto;
      avisoRespuesta.replaceChildren(
        h("span", {}, "Respondiendo a ", h("strong", {}, c.autor), `: “${extracto}”`),
        h("button", { type: "button", class: "ghost galeria-cancelar", onclick: () => responderA(null) }, "Cancelar"));
      avisoRespuesta.hidden = false;
      inputComentario.placeholder = `Tu respuesta a ${c.autor}...`;
      inputComentario.focus();
    }

    // Busca el comentario raíz de una charla (sube por parent_id)
    function raizDe(c) {
      const porId = new Map(comentarios.map((x) => [x.id, x]));
      let actual = c;
      const vistos = new Set();
      while (actual.parent_id && porId.has(actual.parent_id) && !vistos.has(actual.id)) {
        vistos.add(actual.id);
        actual = porId.get(actual.parent_id);
      }
      return actual;
    }

    function itemComentario(c, esRespuesta) {
      const puedeBorrar = c.user_id === me.id || me.role === "admin";
      return h("li", { class: esRespuesta ? "galeria-comentario galeria-respuesta" : "galeria-comentario" },
        h("div", { class: "row between" },
          h("div", {},
            h("strong", {}, c.autor),
            c.es_docente ? h("span", { class: "galeria-docente" }, " (docente)") : [],
            c.es_creador ? h("span", { class: "galeria-creador" }, " (creador de la app)") : [],
            h("span", { class: "muted galeria-fecha" }, fecha(c.created_at))),
          h("div", { class: "row galeria-comentario-acciones" },
            h("button", { type: "button", class: "ghost galeria-responder", onclick: () => responderA(c) }, "Responder"),
            puedeBorrar
              ? h("button", {
                  type: "button",
                  class: "ghost galeria-borrar",
                  onclick: async () => {
                    err.textContent = "";
                    try {
                      await api(`${BASE}/comentarios/${c.id}`, undefined, "DELETE");
                      // Las respuestas a este comentario quedan como comentarios sueltos (igual que en la base)
                      comentarios = comentarios
                        .filter((x) => x.id !== c.id)
                        .map((x) => (x.parent_id === c.id ? { ...x, parent_id: null, respuesta_a: null } : x));
                      if (respondiendo?.id === c.id) responderA(null);
                      pintarComentarios();
                    } catch (ex) { err.textContent = ex.message; }
                  },
                }, "Borrar")
              : [])),
        esRespuesta && c.respuesta_a ? h("p", { class: "muted galeria-en-respuesta" }, `en respuesta a ${c.respuesta_a}`) : [],
        h("p", { class: "galeria-comentario-texto" }, c.texto));
    }

    function pintarComentarios() {
      resumen.textContent = `Comentarios (${comentarios.length})`;
      if (!comentarios.length) {
        listaComentarios.replaceChildren(h("li", { class: "muted" }, "Todavía no hay comentarios."));
        return;
      }
      const respuestasDe = new Map(); // raíz.id -> [respuestas en orden]
      const raices = [];
      for (const c of comentarios) {
        const raiz = raizDe(c);
        if (raiz === c) raices.push(c);
        else {
          if (!respuestasDe.has(raiz.id)) respuestasDe.set(raiz.id, []);
          respuestasDe.get(raiz.id).push(c);
        }
      }
      listaComentarios.replaceChildren(...raices.flatMap((r) => [
        itemComentario(r, false),
        ...(respuestasDe.get(r.id) || []).map((c) => itemComentario(c, true)),
      ]));
    }

    const formComentario = h("form", { class: "row nowrap galeria-form" }, inputComentario, h("button", { type: "submit" }, "Comentar"));
    formComentario.addEventListener("submit", async (e) => {
      e.preventDefault();
      err.textContent = "";
      try {
        const body = { texto: inputComentario.value };
        if (respondiendo) body.parent_id = respondiendo.id;
        const { comentario } = await api(`${BASE}/${p.id}/comentarios`, body);
        comentarios = [...comentarios, comentario];
        inputComentario.value = "";
        responderA(null);
        pintarComentarios();
      } catch (ex) { err.textContent = ex.message; }
    });

    pintarReacciones();
    pintarComentarios();

    const el = h("article", { class: p.es_mio ? "card galeria-card galeria-card-mia" : "card galeria-card" },
      p.es_mio ? h("p", { class: "kicker galeria-tuyo" }, "Tu proyecto") : [],
      h("h2", {}, p.titulo),
      h("p", { class: "galeria-meta" },
        h("span", {}, `@${p.id}`),
        h("span", {}, `${p.commits} ${p.commits === 1 ? "commit" : "commits"}`)),
      p.descripcion ? h("p", { class: "galeria-descripcion" }, p.descripcion) : [],
      h("div", { class: "row galeria-acciones" },
        btnPreview,
        h("a", { href: p.url, target: "_blank", rel: "noopener noreferrer", class: "galeria-abrir" }, "Abrir ↗")),
      preview,
      filaReacciones,
      p.es_mio ? h("p", { class: "muted galeria-propio" }, "Es tu proyecto: no podés votarlo, pero sí responder comentarios.") : [],
      h("details", { class: "galeria-detalle" }, resumen, listaComentarios, avisoRespuesta, formComentario),
      err);

    return { el, texto: normalizar(`${p.titulo} ${p.id} ${p.descripcion}`) };
  }

  function filtrar() {
    const q = normalizar(buscador.value.trim());
    let visibles = 0;
    for (const t of tarjetas) {
      const ver = !q || t.texto.includes(q);
      t.el.hidden = !ver;
      if (ver) visibles++;
    }
    vacio.hidden = visibles > 0 || !tarjetas.length;
  }
  buscador.addEventListener("input", filtrar);

  async function cargar() {
    estado.textContent = "Cargando proyectos del Lab...";
    try {
      const data = await api(BASE);
      tarjetas = data.proyectos.map(tarjeta);
      grilla.replaceChildren(...tarjetas.map((t) => t.el));
      if (data.sin_conexion && !tarjetas.length) {
        estado.textContent = "No se pudo conectar con el Lab. Probá de nuevo en un rato.";
      } else if (data.sin_conexion) {
        estado.textContent = `El Lab no responde: mostrando la última lista guardada (${tarjetas.length} proyectos).`;
      } else if (!tarjetas.length) {
        estado.textContent = "Todavía no hay proyectos publicados en el Lab.";
      } else {
        estado.textContent = `${tarjetas.length} proyectos del Lab.`;
      }
      filtrar();
    } catch (ex) {
      estado.textContent = "";
      grilla.replaceChildren(h("p", { class: "error" }, ex.message));
    }
  }

  root.replaceChildren(
    h("p", { class: "kicker" }, "Clase 2 · lab.puaj.club"),
    h("h1", {}, feature.title),
    h("p", { class: "muted" }, feature.description),
    h("div", { class: "galeria-barra" },
      h("label", { for: "galeria-buscar" }, "Buscar"),
      buscador,
      estado),
    grilla,
    vacio
  );
  await cargar();
}
