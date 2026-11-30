// Feature modelo: muestra cómo renderizar UI usando `h()` (sin innerHTML) y `api()`.
export async function mount({ root, api, h, me, feature }) {
  const err = h("p", { class: "error" });
  const input = h("input", { type: "text", maxlength: 280, placeholder: "Escribí una nota corta...", required: true });
  const lista = h("div", { class: "ejemplo-lista" });

  const form = h("form", { class: "card" },
    h("label", { for: "ejemplo-texto" }, "Nueva nota"),
    h("div", { class: "row nowrap" }, Object.assign(input, { id: "ejemplo-texto" }), h("button", { type: "submit" }, "Guardar")),
    err
  );

  async function cargar() {
    const { notas } = await api("/api/f/_ejemplo");
    if (!notas.length) {
      lista.replaceChildren(h("p", { class: "muted" }, "Todavía no hay notas. Sumá la primera arriba."));
      return;
    }
    lista.replaceChildren(...notas.map((n) => {
      const puedeBorrar = n.user_id === me.id || me.role === "admin";
      return h("div", { class: "card ejemplo-item" },
        h("div", { class: "row between" },
          h("div", {},
            h("strong", {}, n.autor),
            h("p", { class: "ejemplo-texto" }, n.texto)),
          puedeBorrar
            ? h("button", {
                type: "button",
                class: "ghost",
                onclick: async () => {
                  try {
                    await api(`/api/f/_ejemplo/${n.id}`, undefined, "DELETE");
                    await cargar();
                  } catch (ex) { err.textContent = ex.message; }
                },
              }, "Borrar")
            : [])
      );
    }));
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    err.textContent = "";
    try {
      await api("/api/f/_ejemplo", { texto: input.value });
      input.value = "";
      await cargar();
    } catch (ex) {
      err.textContent = ex.message;
    }
  });

  root.replaceChildren(
    h("p", { class: "kicker" }, "Feature modelo"),
    h("h1", {}, feature.title),
    h("p", { class: "muted" }, feature.description),
    form,
    lista
  );
  await cargar();
}
