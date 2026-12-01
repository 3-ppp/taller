// Frontend de la feature "encuestas" (Encuestas en vivo).
// Construye toda la interfaz con h() (sin inserción de HTML crudo) y consume /api/f/encuestas.
export async function mount({ root, api, h, me, feature }) {
  const esDocente = me.role === "admin";
  const filtrosBox = h("div", { class: "enc-filters", role: "tablist", "aria-label": "Filtrar encuestas" });
  const lista = h("div", { class: "enc-lista" });
  const globalErr = h("p", { class: "error" });

  let ultimasEncuestas = [];
  let filtro = "todas";
  let recienVotadaId = null;
  let toastTimer = null;

  function votosTexto(n) {
    if (n === 0) return "Sin votos";
    return n === 1 ? "1 voto" : `${n} votos`;
  }

  function crearFormularioDocente() {
    let opciones = ["", ""];
    const formErr = h("p", { class: "error" });
    const preguntaInput = h("input", {
      id: "enc-pregunta",
      type: "text",
      maxlength: 180,
      placeholder: "Ej: ¿Qué tema te gustaría profundizar la próxima clase?",
      required: true,
    });
    const opcionesBox = h("div", { class: "enc-form-opts" });
    const btnAdd = h("button", { type: "button", class: "ghost" }, "+ Agregar opción");
    const btnSubmit = h("button", { type: "submit" }, "Publicar encuesta");

    function renderOpciones() {
      opcionesBox.replaceChildren(...opciones.map((val, idx) => {
        const inp = h("input", {
          type: "text",
          maxlength: 100,
          placeholder: `Opción ${idx + 1}`,
          value: val,
          required: true,
          oninput: (e) => { opciones[idx] = e.target.value; },
        });
        inp.value = val;
        const btnDel = h("button", {
          type: "button",
          class: "ghost enc-del-opt",
          disabled: opciones.length <= 2,
          title: "Quitar opción",
          onclick: () => {
            if (opciones.length <= 2) return;
            opciones.splice(idx, 1);
            renderOpciones();
          },
        }, "Quitar");
        return h("div", { class: "row nowrap enc-form-opt-row" }, inp, btnDel);
      }));
      btnAdd.disabled = opciones.length >= 6;
    }

    btnAdd.addEventListener("click", () => {
      if (opciones.length >= 6) return;
      opciones.push("");
      renderOpciones();
      const inputs = opcionesBox.querySelectorAll("input");
      if (inputs.length) inputs[inputs.length - 1].focus();
    });

    const form = h("form", { class: "card enc-form-card" },
      h("h2", {}, "Nueva encuesta"),
      h("label", { for: "enc-pregunta" }, "Pregunta"),
      preguntaInput,
      h("label", {}, "Opciones (entre 2 y 6)"),
      opcionesBox,
      formErr,
      h("div", { class: "row between enc-form-actions" }, btnAdd, btnSubmit)
    );

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      formErr.textContent = "";
      const pregunta = preguntaInput.value.trim();
      const limpias = opciones.map((x) => x.trim()).filter(Boolean);
      if (!pregunta) {
        formErr.textContent = "Escribí una pregunta para la encuesta.";
        return;
      }
      if (limpias.length < 2 || limpias.length > 6) {
        formErr.textContent = "Completá entre 2 y 6 opciones no vacías.";
        return;
      }
      btnSubmit.disabled = true;
      try {
        await api("/api/f/encuestas", { pregunta, opciones: limpias });
        preguntaInput.value = "";
        opciones = ["", ""];
        renderOpciones();
        recienVotadaId = null;
        await cargar();
      } catch (ex) {
        formErr.textContent = ex.message;
      } finally {
        btnSubmit.disabled = false;
      }
    });

    renderOpciones();
    return form;
  }

  function renderEncuesta(enc, animar) {
    const cardErr = h("p", { class: "error enc-card-err" });
    const puedeCerrar = enc.user_id === me.id || esDocente;
    const puedeVotar = !enc.cerrada && enc.mi_voto === null;
    const verResultados = Boolean(enc.resultados_visibles);
    const esRecienVotada = animar && recienVotadaId === enc.id && verResultados;

    const maxVotos = verResultados
      ? Math.max(0, ...enc.opciones.map((o) => (typeof o.votos === "number" ? o.votos : 0)))
      : 0;
    const cantLideres = maxVotos > 0
      ? enc.opciones.filter((o) => o.votos === maxVotos).length
      : 0;

    const badge = enc.cerrada
      ? h("span", { class: "badge enc-badge-closed" }, "Encuesta cerrada")
      : enc.mi_voto !== null
        ? h("span", { class: "badge ok" }, "Votaste")
        : h("span", { class: "badge enc-badge-open" }, "Abierta");

    const meta = h("div", { class: "enc-meta" },
      badge,
      h("span", { class: "muted enc-meta-text" }, `Por ${enc.autor} · ${votosTexto(enc.total_votos)}`)
    );

    const btnCerrar = puedeCerrar
      ? h("button", {
          type: "button",
          class: "ghost enc-close-btn",
          onclick: async (e) => {
            const btn = e.currentTarget;
            btn.disabled = true;
            cardErr.textContent = "";
            try {
              await api(`/api/f/encuestas/${enc.id}/cerrar`, { cerrada: !enc.cerrada }, "PATCH");
              recienVotadaId = null;
              await cargar();
            } catch (ex) {
              cardErr.textContent = ex.message;
              btn.disabled = false;
            }
          },
        }, enc.cerrada ? "Reabrir" : "Cerrar encuesta")
      : [];

    const toast = esRecienVotada
      ? h("p", { class: "enc-toast", role: "status" }, "✓ Voto registrado. Resultados desbloqueados.")
      : [];

    const hint = !verResultados
      ? h("p", { class: "muted enc-hint" }, "Elegí una opción para votar. Los resultados se muestran recién después de votar (voto único y definitivo).")
      : esDocente && !enc.cerrada && enc.mi_voto === null
        ? h("p", { class: "muted enc-hint" }, "Vista docente: resultados en vivo. También podés emitir tu voto haciendo clic en una opción.")
        : [];

    const optsBox = h("div", { class: "enc-opciones" }, ...enc.opciones.map((opt) => {
      const esMiVoto = enc.mi_voto === opt.id;
      const votos = typeof opt.votos === "number" ? opt.votos : 0;
      const pct = verResultados && enc.total_votos > 0 ? Math.round((votos / enc.total_votos) * 100) : 0;
      const esLider = verResultados && maxVotos > 0 && votos === maxVotos;
      const anchoInicial = esRecienVotada ? "0%" : `${pct}%`;

      const fill = verResultados
        ? Object.assign(
            h("span", { class: "enc-fill", "aria-hidden": "true", "data-target": `${pct}%` }),
            { style: `width:${anchoInicial}` }
          )
        : [];

      const winnerBadge = enc.cerrada && esLider
        ? h("span", { class: "badge enc-win-badge" }, cantLideres > 1 ? "Empate" : "★ Ganadora")
        : [];

      const etiqueta = h("div", { class: "row between enc-opt-top" },
        h("span", { class: "enc-opt-texto" },
          opt.texto,
          esMiVoto ? h("span", { class: "badge ok enc-my-badge" }, "Tu voto") : [],
          winnerBadge
        ),
        verResultados
          ? h("span", { class: `enc-opt-stats${esLider ? " is-leader" : ""}` }, `${pct}% (${votos})`)
          : h("span", { class: "enc-opt-cta" }, "Votar →")
      );

      const barra = verResultados
        ? h("div", { class: "bar enc-bar" },
            Object.assign(
              h("i", { "data-target": `${pct}%` }),
              { style: `width:${anchoInicial}` }
            )
          )
        : [];

      const contenido = h("div", { class: "enc-opt-inner" }, etiqueta, barra);
      const clasesEstado = `${esMiVoto ? " is-mine" : ""}${esLider ? " is-leader" : ""}`;

      if (puedeVotar) {
        return h("button", {
          type: "button",
          class: `enc-opt enc-opt-btn${clasesEstado}`,
          onclick: async () => {
            const botones = optsBox.querySelectorAll("button");
            for (const b of botones) b.disabled = true;
            cardErr.textContent = "";
            try {
              await api(`/api/f/encuestas/${enc.id}/votar`, { opcion_id: opt.id });
              recienVotadaId = enc.id;
              if (toastTimer) clearTimeout(toastTimer);
              toastTimer = setTimeout(() => { recienVotadaId = null; }, 5000);
              await cargar(true);
            } catch (ex) {
              cardErr.textContent = ex.message;
              for (const b of botones) b.disabled = false;
            }
          },
        }, fill, contenido);
      }

      return h("div", { class: `enc-opt enc-opt-static${clasesEstado}` }, fill, contenido);
    }));

    return h("article", {
      class: `card enc-card${enc.cerrada ? " enc-cerrada" : ""}${esRecienVotada ? " enc-just-voted" : ""}`,
    },
      h("div", { class: "row between enc-head" }, meta, btnCerrar),
      h("h2", { class: "enc-pregunta" }, enc.pregunta),
      toast,
      hint,
      optsBox,
      cardErr
    );
  }

  function animarBarras() {
    const nodos = lista.querySelectorAll(".enc-just-voted [data-target]");
    if (!nodos.length) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        for (const el of nodos) el.style.width = el.getAttribute("data-target");
      });
    });
  }

  function renderLista(animar = false) {
    const abiertas = ultimasEncuestas.filter((e) => !e.cerrada);
    const cerradas = ultimasEncuestas.filter((e) => e.cerrada);

    if (!ultimasEncuestas.length) {
      filtrosBox.replaceChildren();
      const vacio = esDocente
        ? "Todavía no hay encuestas. Publicá la primera arriba."
        : "Todavía no hay encuestas activas. Cuando el docente publique una, va a aparecer acá.";
      lista.replaceChildren(h("p", { class: "muted card" }, vacio));
      return;
    }

    const tabs = [
      ["todas", `Todas (${ultimasEncuestas.length})`],
      ["abiertas", `Abiertas (${abiertas.length})`],
      ["cerradas", `Cerradas (${cerradas.length})`],
    ];
    filtrosBox.replaceChildren(...tabs.map(([id, label]) =>
      h("button", {
        type: "button",
        role: "tab",
        "aria-selected": String(filtro === id),
        class: `enc-filter-btn${filtro === id ? " is-active" : ""}`,
        onclick: () => {
          if (filtro === id) return;
          filtro = id;
          renderLista(false);
        },
      }, label)
    ));

    const bloques = [];
    if (filtro === "todas") {
      if (abiertas.length) {
        bloques.push(
          h("h2", { class: "enc-sec-title" }, `Encuestas abiertas (${abiertas.length})`),
          ...abiertas.map((e) => renderEncuesta(e, animar))
        );
      }
      if (cerradas.length) {
        bloques.push(
          h("h2", { class: "enc-sec-title enc-sec-closed" }, `Encuestas cerradas (${cerradas.length})`),
          ...cerradas.map((e) => renderEncuesta(e, animar))
        );
      }
    } else if (filtro === "abiertas") {
      if (abiertas.length) bloques.push(...abiertas.map((e) => renderEncuesta(e, animar)));
      else bloques.push(h("p", { class: "muted card" }, "No hay encuestas abiertas en este momento."));
    } else {
      if (cerradas.length) bloques.push(...cerradas.map((e) => renderEncuesta(e, animar)));
      else bloques.push(h("p", { class: "muted card" }, "Todavía no hay encuestas cerradas."));
    }

    lista.replaceChildren(...bloques);
    if (animar) animarBarras();
  }

  async function cargar(animar = false) {
    globalErr.textContent = "";
    try {
      const { encuestas } = await api("/api/f/encuestas");
      ultimasEncuestas = encuestas;
      renderLista(animar);
    } catch (ex) {
      globalErr.textContent = ex.message;
    }
  }

  const btnRefresh = h("button", {
    type: "button",
    class: "ghost",
    onclick: async () => {
      btnRefresh.disabled = true;
      recienVotadaId = null;
      await cargar(false);
      btnRefresh.disabled = false;
    },
  }, "Actualizar");

  root.replaceChildren(
    h("div", { class: "row between enc-header" },
      h("div", {},
        h("p", { class: "kicker" }, "Votaciones en vivo"),
        h("h1", {}, feature.title),
        h("p", { class: "muted enc-desc" }, feature.description)
      ),
      btnRefresh
    ),
    globalErr,
    esDocente ? crearFormularioDocente() : [],
    filtrosBox,
    lista
  );

  await cargar(false);
}
