// Galería del Lab (Persona B): ruleta interactiva de proyectos de lab.puaj.club
// con filtro por categorías (Juegos, Sociedad, Historia, Cultura), buscador,
// previsualización interactiva del proyecto seleccionado, reacciones y comentarios.
// Todo el DOM y el SVG se arman con h() y createElementNS (sin asignar HTML crudo).

const REACCIONES = [
  { tipo: "creativo", label: "Creativo" },
  { tipo: "util", label: "Útil" },
  { tipo: "prolijo", label: "Prolijo" },
  { tipo: "defectuoso", label: "Defectuoso" },
  { tipo: "mal_diseno", label: "Mal diseño" },
];

const CATEGORIAS = [
  { id: "todas", label: "Todas" },
  { id: "juegos", label: "Juegos" },
  { id: "sociedad", label: "Sociedad" },
  { id: "historia", label: "Historia" },
  { id: "cultura", label: "Cultura" },
];

// Mapa base para los proyectos actuales del Lab + reglas por palabras clave para futuros proyectos.
const CATEGORIA_POR_ID = {
  zipigonzalez: "juegos",
  valentinchiachio123: "juegos",
  chonm99: "historia",
  damiandovalconte: "historia",
  tobimadero: "historia",
  "fran-eme": "sociedad",
  "aleleguizamon13-coder": "sociedad",
  "manuelalejandroalonso24-max": "sociedad",
  joaquintello2001: "sociedad",
  francalata2000: "cultura",
  "3-ppp": "cultura",
};

const PALETA = [
  { fill: "#d62828", ink: "#ffffff" }, // rojo
  { fill: "#f77f00", ink: "#141519" }, // naranja
  { fill: "#f4d03f", ink: "#141519" }, // amarillo
  { fill: "#1b7f46", ink: "#ffffff" }, // verde
  { fill: "#1e4db7", ink: "#ffffff" }, // azul
  { fill: "#6d28a6", ink: "#ffffff" }, // violeta
  { fill: "#0e8a7d", ink: "#ffffff" }, // turquesa
  { fill: "#c2185b", ink: "#ffffff" }, // magenta
  { fill: "#0277bd", ink: "#ffffff" }, // celeste
  { fill: "#d95d1e", ink: "#ffffff" }, // terracota
  { fill: "#3949ab", ink: "#ffffff" }, // índigo
];

const BASE = "/api/f/galeria";
const SVG_NS = "http://www.w3.org/2000/svg";

function normalizar(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function fecha(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });
}

function categoriaDe(p) {
  const id = String(p.id || "").toLowerCase();
  if (CATEGORIA_POR_ID[id]) return CATEGORIA_POR_ID[id];
  const txt = normalizar(`${p.titulo} ${p.descripcion}`);
  if (/\b(juego|jugar|trivia|quiz|futbol|pixel|partida|mision|jefes|arcade|puntaje|tablero)\b/.test(txt)) return "juegos";
  if (/\b(historia|historico|historicos|batalla|moderna|elecciones|siglo|guerra|invasiones|1806|1983|cronologia)\b/.test(txt)) return "historia";
  if (/\b(revista|ahira|cultura|arte|cine|musica|libro|lectura|museo|lugar|lugares|receta|poesia)\b/.test(txt)) return "cultura";
  if (/\b(sociedad|laboral|indec|empleo|desocupacion|riesgo|riesgos|bursatil|bolsa|mercado|ventas|economia|mapa|politica|finanzas)\b/.test(txt)) return "sociedad";
  return "cultura";
}

function etiquetaCategoria(catId) {
  return CATEGORIAS.find((c) => c.id === catId)?.label || "Cultura";
}

function svgEl(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== false && v != null) el.setAttribute(k, String(v));
  }
  for (const kid of kids.flat(Infinity)) {
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid ?? "")));
  }
  return el;
}

function dividirLineas(titulo, maxPorLinea) {
  const palabras = String(titulo || "").trim().split(/\s+/).filter(Boolean);
  if (!palabras.length) return [""];
  const lineas = [];
  let actual = "";
  for (const pal of palabras) {
    if (!actual) {
      actual = pal;
    } else if ((actual + " " + pal).length <= maxPorLinea) {
      actual += " " + pal;
    } else {
      lineas.push(actual);
      actual = pal;
    }
  }
  if (actual) lineas.push(actual);
  return lineas;
}

function polar(cx, cy, r, deg) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcoGajo(cx, cy, r, ini, fin) {
  const a = polar(cx, cy, r, ini);
  const b = polar(cx, cy, r, fin);
  const grande = fin - ini > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${r} ${r} 0 ${grande} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)} Z`;
}

export async function mount({ root, api, h, me, feature }) {
  const estado = h("p", { class: "galeria-estado muted", role: "status" });
  const buscador = h("input", {
    type: "search",
    id: "galeria-buscar",
    placeholder: "Buscar por título, autor o descripción...",
    autocomplete: "off",
  });
  const barraCategorias = h("div", { class: "galeria-categorias", role: "group", "aria-label": "Filtrar por categoría" });
  const escenario = h("section", { class: "galeria-ruleta-stage" });
  const detalle = h("section", { class: "galeria-detalle-wrap" });
  const vacio = h("p", { class: "muted galeria-vacio", hidden: true }, "Ningún proyecto coincide con el filtro o la búsqueda.");

  let todos = []; // proyectos con { ...p, categoria, texto, color }
  let visibles = []; // subconjunto filtrado que vive en la ruleta
  let categoriaActiva = "todas";
  let indiceActivo = 0;
  let rotacion = 0; // grados acumulados de la ruleta
  let girando = false;
  let timerGiro = null;

  // Referencias vivas de la ruleta actual
  let nodoRueda = null;
  let nodoAnuncio = null;
  let btnGirar = null;
  let btnCentro = null;
  let btnAnt = null;
  let btnSig = null;
  let arrastrando = false;
  let suprimirClic = false;

  function indiceBajoPuntero(grados) {
    const n = visibles.length;
    if (!n) return 0;
    const paso = 360 / n;
    const norm = (((-grados) % 360) + 360) % 360;
    return Math.floor(norm / paso) % n;
  }

  function calcularRotacionHacia(idx, vueltasExtra) {
    const n = visibles.length;
    if (!n) return rotacion;
    const paso = 360 / n;
    const centroGajo = idx * paso + paso / 2;
    const objetivoMod = (360 - (centroGajo % 360) + 360) % 360;
    const actualMod = ((rotacion % 360) + 360) % 360;
    let delta = objetivoMod - actualMod;
    if (vueltasExtra > 0) {
      if (delta <= 0) delta += 360;
      return rotacion + vueltasExtra * 360 + delta;
    }
    // Camino más corto para selección directa o flechas
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    return rotacion + delta;
  }

  function actualizarEstiloSeleccion() {
    if (!nodoRueda || !visibles.length) return;
    const gajos = nodoRueda.querySelectorAll(".galeria-gajo");
    gajos.forEach((g, i) => {
      g.classList.toggle("activo", i === indiceActivo);
    });
    const actual = visibles[indiceActivo];
    if (nodoAnuncio && actual) {
      nodoAnuncio.replaceChildren(
        h("span", { class: "galeria-anuncio-kicker" }, `Seleccionado (${indiceActivo + 1}/${visibles.length}) · ${etiquetaCategoria(actual.categoria)}`),
        h("strong", { class: "galeria-anuncio-titulo" }, actual.titulo),
        h("a", {
          href: actual.url,
          target: "_blank",
          rel: "noopener noreferrer",
          class: "galeria-btn-entrar",
        }, "Entrar a la página ↗")
      );
    }
  }

  function seleccionarIndice(idx, { animar = true, vueltas = 0 } = {}) {
    if (!visibles.length) return;
    const n = visibles.length;
    indiceActivo = ((idx % n) + n) % n;
    rotacion = calcularRotacionHacia(indiceActivo, vueltas);
    if (nodoRueda) {
      nodoRueda.style.transition = animar
        ? (vueltas > 0
            ? "transform 3.6s cubic-bezier(0.12, 0.85, 0.18, 1)"
            : "transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)")
        : "none";
      nodoRueda.style.transform = `rotate(${rotacion}deg)`;
    }
    if (vueltas === 0) {
      actualizarEstiloSeleccion();
      pintarSeleccionado();
    }
  }

  function girarRuleta() {
    if (girando || !visibles.length) return;
    const n = visibles.length;
    let destino = Math.floor(Math.random() * n);
    if (n > 1 && destino === indiceActivo) {
      destino = (destino + 1 + Math.floor(Math.random() * (n - 1))) % n;
    }
    girando = true;
    if (btnGirar) btnGirar.disabled = true;
    if (btnCentro) btnCentro.disabled = true;
    if (btnAnt) btnAnt.disabled = true;
    if (btnSig) btnSig.disabled = true;
    if (nodoAnuncio) {
      nodoAnuncio.replaceChildren(h("span", { class: "galeria-anuncio-girando" }, "Girando la ruleta del Lab…"));
    }

    const vueltas = 4 + Math.floor(Math.random() * 3);
    seleccionarIndice(destino, { animar: true, vueltas });

    clearTimeout(timerGiro);
    const reducido = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timerGiro = setTimeout(() => {
      girando = false;
      if (btnGirar) btnGirar.disabled = false;
      if (btnCentro) btnCentro.disabled = false;
      if (btnAnt) btnAnt.disabled = false;
      if (btnSig) btnSig.disabled = false;
      actualizarEstiloSeleccion();
      pintarSeleccionado();
    }, reducido ? 120 : 3650);
  }

  function pintarRuleta() {
    clearTimeout(timerGiro);
    girando = false;
    if (!visibles.length) {
      escenario.hidden = true;
      escenario.replaceChildren();
      nodoRueda = null;
      return;
    }
    escenario.hidden = false;

    const n = visibles.length;
    const paso = 360 / n;
    const cx = 280;
    const cy = 280;
    const radio = 258;

    const grupoGajos = svgEl("g", { class: "galeria-rueda-gajos" });

    visibles.forEach((p, i) => {
      const ini = i * paso;
      const fin = (i + 1) * paso;
      const medio = ini + paso / 2;
      const color = p.color;

      const gajo = svgEl("g", {
        class: i === indiceActivo ? "galeria-gajo activo" : "galeria-gajo",
        tabindex: "0",
        role: "button",
        "aria-label": `${p.titulo} (@${p.id}). Clic para seleccionar o abrir.`,
      });

      gajo.append(svgEl("title", {}, `${p.titulo} — @${p.id} (${etiquetaCategoria(p.categoria)})`));

      if (n === 1) {
        gajo.append(svgEl("circle", { cx, cy, r: radio, fill: color.fill, class: "galeria-gajo-forma" }));
      } else {
        gajo.append(svgEl("path", { d: arcoGajo(cx, cy, radio, ini, fin), fill: color.fill, class: "galeria-gajo-forma" }));
      }

      // Texto radial con el título COMPLETO en múltiples líneas y letra más grande y legible
      const tituloLimpio = String(p.titulo || "").trim();
      const largo = tituloLimpio.length;
      const maxPorLinea = n <= 3 ? 20 : (largo > 42 ? 20 : largo > 26 ? 17 : 15);
      const lineas = dividirLineas(tituloLimpio, maxPorLinea);
      const masLarga = Math.max(...lineas.map((l) => l.length), 1);

      let fontSize = n <= 3 ? 16.5 : n <= 6 ? 14.5 : 13;
      if (lineas.length >= 4) fontSize = Math.min(fontSize, 10.2);
      else if (lineas.length === 3 || masLarga > 18) fontSize = Math.min(fontSize, 11.4);
      else if (lineas.length === 2 || masLarga > 14) fontSize = Math.min(fontSize, 12.4);

      const distTexto = n === 1 ? 0 : radio * 0.62;
      const pos = n === 1 ? { x: cx, y: cy } : polar(cx, cy, distTexto, medio);
      const anguloTexto = n === 1 ? 0 : medio - 90;
      const interlineado = fontSize * 1.16;
      const offsetInicial = -((lineas.length - 1) * interlineado) / 2;

      const txt = svgEl("text", {
        x: pos.x.toFixed(1),
        y: pos.y.toFixed(1),
        fill: color.ink,
        "font-size": fontSize.toFixed(1),
        "text-anchor": "middle",
        "dominant-baseline": "central",
        transform: n === 1 ? "" : `rotate(${anguloTexto.toFixed(1)} ${pos.x.toFixed(1)} ${pos.y.toFixed(1)})`,
        class: "galeria-gajo-texto",
      }, ...lineas.map((linea, li) => svgEl("tspan", {
        x: pos.x.toFixed(1),
        dy: li === 0 ? offsetInicial.toFixed(1) : interlineado.toFixed(1),
        class: "galeria-gajo-texto",
      }, linea)));

      // Clic en el título dentro de la ruleta: si ya está seleccionado abre la página;
      // si es otro gajo, lo gira al frente y muestra su vista previa abajo.
      const onClickGajo = (ev) => {
        if (girando || suprimirClic) return;
        const clicEnTexto = ev.target && ev.target.classList && ev.target.classList.contains("galeria-gajo-texto");
        if (i === indiceActivo && clicEnTexto) {
          window.open(p.url, "_blank", "noopener,noreferrer");
          return;
        }
        seleccionarIndice(i, { animar: true, vueltas: 0 });
      };
      gajo.addEventListener("click", onClickGajo);
      gajo.addEventListener("dblclick", () => {
        if (!girando && !suprimirClic) window.open(p.url, "_blank", "noopener,noreferrer");
      });
      gajo.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (i === indiceActivo) window.open(p.url, "_blank", "noopener,noreferrer");
          else seleccionarIndice(i, { animar: true, vueltas: 0 });
        }
      });

      gajo.append(txt);
      grupoGajos.append(gajo);
    });

    const svg = svgEl("svg", {
      viewBox: "0 0 560 560",
      class: "galeria-ruleta-svg",
      role: "img",
      "aria-label": `Ruleta con ${n} proyectos del Lab`,
    },
      svgEl("circle", { cx, cy, r: 274, class: "galeria-aro-exterior" }),
      grupoGajos,
      svgEl("circle", { cx, cy, r: 260, class: "galeria-aro-interior" })
    );

    nodoRueda = h("div", { class: "galeria-rueda-rotador" }, svg);

    // Arrastrar la ruleta con el mouse o dedo para moverla libremente hacia un lado o el otro
    let angPrevio = 0;
    let movidoTotal = 0;
    let velAngular = 0;
    let tiempoPrevio = 0;

    function anguloPuntero(ev) {
      const rect = nodoRueda.getBoundingClientRect();
      const cxR = rect.left + rect.width / 2;
      const cyR = rect.top + rect.height / 2;
      return (Math.atan2(ev.clientY - cyR, ev.clientX - cxR) * 180) / Math.PI;
    }

    nodoRueda.addEventListener("pointerdown", (ev) => {
      if (girando || ev.button !== 0) return;
      arrastrando = true;
      movidoTotal = 0;
      velAngular = 0;
      angPrevio = anguloPuntero(ev);
      tiempoPrevio = performance.now();
      nodoRueda.classList.add("arrastrando");
      nodoRueda.style.transition = "none";
      if (nodoRueda.setPointerCapture) {
        try { nodoRueda.setPointerCapture(ev.pointerId); } catch {}
      }
    });

    nodoRueda.addEventListener("pointermove", (ev) => {
      if (!arrastrando) return;
      const ang = anguloPuntero(ev);
      let diff = ang - angPrevio;
      if (diff > 180) diff -= 360;
      if (diff < -180) diff += 360;
      const ahora = performance.now();
      const dt = Math.max(8, ahora - tiempoPrevio);
      velAngular = diff / dt; // grados por ms
      angPrevio = ang;
      tiempoPrevio = ahora;
      movidoTotal += Math.abs(diff);
      rotacion += diff;
      nodoRueda.style.transform = `rotate(${rotacion}deg)`;
      const nuevoIdx = indiceBajoPuntero(rotacion);
      if (nuevoIdx !== indiceActivo) {
        indiceActivo = nuevoIdx;
        actualizarEstiloSeleccion();
      }
    });

    function soltarArrastre(ev) {
      if (!arrastrando) return;
      arrastrando = false;
      nodoRueda.classList.remove("arrastrando");
      if (nodoRueda.releasePointerCapture && ev?.pointerId != null) {
        try { nodoRueda.releasePointerCapture(ev.pointerId); } catch {}
      }
      if (movidoTotal < 5) return; // fue un clic normal en el gajo
      suprimirClic = true;
      setTimeout(() => { suprimirClic = false; }, 120);

      // Si el usuario dio un envión rápido, sigue girando por inercia y frena centrado en un gajo
      const impulso = Math.max(-720, Math.min(720, velAngular * 320));
      const rotFinal = rotacion + (Math.abs(velAngular) > 0.12 ? impulso : 0);
      const idxDestino = indiceBajoPuntero(rotFinal);
      indiceActivo = idxDestino;
      const paso = 360 / visibles.length;
      const centroGajo = idxDestino * paso + paso / 2;
      const objetivoMod = (360 - (centroGajo % 360) + 360) % 360;
      const finalMod = ((rotFinal % 360) + 360) % 360;
      let ajuste = objetivoMod - finalMod;
      if (ajuste > 180) ajuste -= 360;
      if (ajuste < -180) ajuste += 360;
      rotacion = rotFinal + ajuste;

      const conEnvion = Math.abs(velAngular) > 0.12;
      nodoRueda.style.transition = conEnvion
        ? "transform 1.4s cubic-bezier(0.16, 0.88, 0.24, 1)"
        : "transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)";
      nodoRueda.style.transform = `rotate(${rotacion}deg)`;
      actualizarEstiloSeleccion();
      pintarSeleccionado();
    }

    nodoRueda.addEventListener("pointerup", soltarArrastre);
    nodoRueda.addEventListener("pointercancel", soltarArrastre);

    btnCentro = h("button", {
      type: "button",
      class: "galeria-centro-btn",
      title: "Girar la ruleta",
      "aria-label": "Girar la ruleta",
      onclick: girarRuleta,
    }, "GIRAR");

    const puntero = h("div", { class: "galeria-puntero", "aria-hidden": "true" });
    const marco = h("div", { class: "galeria-rueda-marco" }, puntero, nodoRueda, btnCentro);

    btnGirar = h("button", { type: "button", class: "galeria-btn-girar", onclick: girarRuleta }, "Girar ruleta");
    btnAnt = h("button", {
      type: "button",
      class: "ghost galeria-btn-paso",
      onclick: () => !girando && seleccionarIndice(indiceActivo - 1, { animar: true, vueltas: 0 }),
    }, "◀ Anterior");
    btnSig = h("button", {
      type: "button",
      class: "ghost galeria-btn-paso",
      onclick: () => !girando && seleccionarIndice(indiceActivo + 1, { animar: true, vueltas: 0 }),
    }, "Siguiente ▶");

    nodoAnuncio = h("div", { class: "galeria-anuncio", "aria-live": "polite" });

    escenario.replaceChildren(
      h("div", { class: "galeria-stage-head" },
        h("div", { class: "galeria-stage-titulo" }, "RULETA DEL LAB"),
        h("span", { class: "galeria-stage-cinta" }, "¡GIRÁ Y EXPLORÁ!")),
      marco,
      nodoAnuncio,
      h("div", { class: "galeria-stage-controles" }, btnAnt, btnGirar, btnSig),
      h("p", { class: "galeria-stage-ayuda" },
        "Arrastrá la ruleta con el mouse hacia cualquier lado, apretá Girar o tocá un gajo para ver su previsualización abajo.")
    );

    // Alinear sin transición la primera vez
    rotacion = 0;
    seleccionarIndice(indiceActivo, { animar: false, vueltas: 0 });
  }

  // --- Ficha del proyecto seleccionado (abajo de la ruleta, con previsualización interactiva abierta)
  function pintarSeleccionado() {
    if (!visibles.length) {
      detalle.replaceChildren();
      return;
    }
    const p = visibles[indiceActivo] || visibles[0];
    const err = h("p", { class: "error" });
    let reacciones = p.reacciones || {};
    let mias = new Set(p.mis_reacciones || []);
    let estrellas = p.estrellas ? { ...p.estrellas } : { promedio: 0, cantidad: 0, mia: null };
    let comentarios = p.comentarios || [];

    // Sincronizar cambios en el objeto en memoria para que no se pierdan al girar y volver
    function sincronizarEstado() {
      p.reacciones = reacciones;
      p.mis_reacciones = [...mias];
      p.estrellas = estrellas;
      p.comentarios = comentarios;
    }

    // --- Vista previa interactiva (abierta por defecto para interactuar enseguida; se puede ocultar/mostrar)
    const iframe = h("iframe", {
      src: p.url,
      title: `Vista previa interactiva de ${p.titulo}`,
      sandbox: "allow-scripts allow-forms",
      referrerpolicy: "no-referrer",
    });
    const preview = h("div", { class: "galeria-preview" }, iframe);
    const btnPreview = h("button", {
      type: "button",
      class: "ghost",
      "aria-expanded": "true",
    }, "Ocultar vista previa");
    btnPreview.addEventListener("click", () => {
      const abrir = preview.hidden;
      preview.hidden = !abrir;
      btnPreview.setAttribute("aria-expanded", String(abrir));
      btnPreview.textContent = abrir ? "Ocultar vista previa" : "Ver vista previa";
    });

    // --- Calificación con estrellas (1 a 5)
    let hoverEstrella = 0;
    const resumenEstrellas = h("span", { class: "galeria-estrellas-resumen" });
    const botonesEstrellas = [1, 2, 3, 4, 5].map((n) => h("button", {
      type: "button",
      class: "galeria-estrella",
      disabled: p.es_mio,
      "aria-label": `Votar ${n} ${n === 1 ? "estrella" : "estrellas"}`,
      title: p.es_mio ? "No podés calificar tu propio proyecto" : `Votar ${n} ${n === 1 ? "estrella" : "estrellas"}`,
      onmouseenter: () => {
        if (p.es_mio) return;
        hoverEstrella = n;
        pintarEstrellas();
      },
      onclick: async () => {
        if (p.es_mio) return;
        err.textContent = "";
        try {
          const r = await api(`${BASE}/${p.id}/estrellas`, { estrellas: n });
          estrellas = r.estrellas;
          hoverEstrella = 0;
          sincronizarEstado();
          pintarEstrellas();
        } catch (ex) {
          err.textContent = ex.message;
        }
      },
    }, "☆"));

    const filaEstrellas = h("div", {
      class: "galeria-estrellas-fila",
      onmouseleave: () => {
        if (!hoverEstrella) return;
        hoverEstrella = 0;
        pintarEstrellas();
      },
    }, ...botonesEstrellas);

    const bloqueEstrellas = h("div", { class: "galeria-estrellas-box" },
      h("span", { class: "galeria-estrellas-label" }, "Calificación (1 a 5):"),
      filaEstrellas,
      resumenEstrellas
    );

    function pintarEstrellas() {
      const nivelVisual = hoverEstrella || estrellas.mia || 0;
      botonesEstrellas.forEach((btn, idx) => {
        const n = idx + 1;
        const activa = n <= nivelVisual;
        btn.classList.toggle("activa", activa);
        btn.textContent = activa ? "★" : "☆";
        btn.setAttribute("aria-pressed", String(estrellas.mia === n));
      });
      const promedioTxt = estrellas.cantidad
        ? `${Number(estrellas.promedio).toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} / 5 (${estrellas.cantidad} ${estrellas.cantidad === 1 ? "voto" : "votos"})`
        : "Sin votos todavía";
      const miVotoTxt = estrellas.mia ? ` · Tu voto: ${estrellas.mia}★` : "";
      resumenEstrellas.textContent = `${promedioTxt}${miVotoTxt}`;
    }

    // --- Reacciones
    const filaReacciones = h("div", { class: "galeria-reacciones" });
    function pintarReacciones() {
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
            sincronizarEstado();
            pintarReacciones();
          } catch (ex) {
            err.textContent = ex.message;
            btn.disabled = false;
          }
        },
      }, label, h("span", { class: "galeria-contador" }, String(reacciones[tipo] ?? 0)))));
    }

    // --- Comentarios con respuestas
    const listaComentarios = h("ul", { class: "galeria-comentarios" });
    const resumen = h("summary", {});
    let respondiendo = null;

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
                      comentarios = comentarios
                        .filter((x) => x.id !== c.id)
                        .map((x) => (x.parent_id === c.id ? { ...x, parent_id: null, respuesta_a: null } : x));
                      if (respondiendo?.id === c.id) responderA(null);
                      sincronizarEstado();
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
      const respuestasDe = new Map();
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
        sincronizarEstado();
        pintarComentarios();
      } catch (ex) { err.textContent = ex.message; }
    });

    pintarEstrellas();
    pintarReacciones();
    pintarComentarios();

    const puntoColor = h("span", { class: "galeria-punto-color", "aria-hidden": "true" });
    puntoColor.style.backgroundColor = p.color.fill;

    const card = h("article", { class: p.es_mio ? "card galeria-card galeria-card-mia" : "card galeria-card" },
      h("div", { class: "row between galeria-card-head" },
        h("div", { class: "galeria-card-titulos" },
          h("div", { class: "row galeria-badges" },
            puntoColor,
            h("span", { class: "galeria-badge-cat" }, etiquetaCategoria(p.categoria)),
            p.es_mio ? h("span", { class: "galeria-tuyo-pill" }, "Tu proyecto") : []),
          h("h2", {},
            h("a", {
              href: p.url,
              target: "_blank",
              rel: "noopener noreferrer",
              class: "galeria-titulo-link",
            }, p.titulo))),
        h("div", { class: "row galeria-acciones" },
          btnPreview,
          h("a", { href: p.url, target: "_blank", rel: "noopener noreferrer", class: "galeria-btn-entrar" }, "Entrar a la página ↗"))),
      h("p", { class: "galeria-meta" },
        h("span", {}, `@${p.id}`),
        h("span", {}, `${p.commits} ${p.commits === 1 ? "commit" : "commits"}`)),
      p.descripcion ? h("p", { class: "galeria-descripcion" }, p.descripcion) : [],
      preview,
      bloqueEstrellas,
      filaReacciones,
      p.es_mio ? h("p", { class: "muted galeria-propio" }, "Es tu proyecto: no podés votarlo, pero sí responder comentarios.") : [],
      h("details", { class: "galeria-detalle", open: true }, resumen, listaComentarios, avisoRespuesta, formComentario),
      err
    );

    detalle.replaceChildren(card);
  }

  function pintarCategorias() {
    const q = normalizar(buscador.value.trim());
    const coincidenTexto = todos.filter((p) => !q || p.texto.includes(q));

    barraCategorias.replaceChildren(...CATEGORIAS.map((cat) => {
      const cantidad = cat.id === "todas"
        ? coincidenTexto.length
        : coincidenTexto.filter((p) => p.categoria === cat.id).length;
      return h("button", {
        type: "button",
        class: "galeria-cat-btn",
        "aria-pressed": String(categoriaActiva === cat.id),
        onclick: () => {
          categoriaActiva = cat.id;
          aplicarFiltros();
        },
      }, cat.label, h("span", { class: "galeria-contador" }, String(cantidad)));
    }));
  }

  function aplicarFiltros() {
    const idPrevio = visibles[indiceActivo]?.id;
    const q = normalizar(buscador.value.trim());
    visibles = todos.filter((p) => {
      if (categoriaActiva !== "todas" && p.categoria !== categoriaActiva) return false;
      return !q || p.texto.includes(q);
    });

    const idxEncontrado = idPrevio ? visibles.findIndex((p) => p.id === idPrevio) : -1;
    indiceActivo = idxEncontrado >= 0 ? idxEncontrado : 0;

    pintarCategorias();
    vacio.hidden = visibles.length > 0 || !todos.length;
    if (todos.length) {
      if (categoriaActiva === "todas" && !q) {
        estado.textContent = `${todos.length} proyectos en la ruleta del Lab.`;
      } else {
        const sufijo = categoriaActiva === "todas" ? "" : ` en ${etiquetaCategoria(categoriaActiva)}`;
        estado.textContent = `Mostrando ${visibles.length} de ${todos.length} proyectos${sufijo}.`;
      }
    }
    pintarRuleta();
    if (!visibles.length) detalle.replaceChildren();
  }

  buscador.addEventListener("input", aplicarFiltros);

  async function cargar() {
    estado.textContent = "Cargando proyectos del Lab...";
    try {
      const data = await api(BASE);
      todos = (data.proyectos || []).map((p, i) => {
        const categoria = categoriaDe(p);
        return {
          ...p,
          categoria,
          color: PALETA[i % PALETA.length],
          texto: normalizar(`${p.titulo} ${p.id} ${p.descripcion} ${categoria}`),
        };
      });

      if (data.sin_conexion && !todos.length) {
        estado.textContent = "No se pudo conectar con el Lab. Probá de nuevo en un rato.";
      } else if (data.sin_conexion) {
        estado.textContent = `El Lab no responde: mostrando la última lista guardada (${todos.length} proyectos).`;
      } else if (!todos.length) {
        estado.textContent = "Todavía no hay proyectos publicados en el Lab.";
      } else {
        estado.textContent = `${todos.length} proyectos en la ruleta del Lab.`;
      }
      aplicarFiltros();
    } catch (ex) {
      estado.textContent = "";
      escenario.hidden = true;
      detalle.replaceChildren(h("p", { class: "error" }, ex.message));
    }
  }

  root.replaceChildren(
    h("p", { class: "kicker" }, "Clase 2 · lab.puaj.club"),
    h("h1", {}, feature.title),
    h("p", { class: "muted" }, feature.description),
    h("div", { class: "galeria-barra" },
      h("label", { for: "galeria-buscar" }, "Buscar y filtrar por categoría"),
      buscador,
      barraCategorias,
      estado),
    escenario,
    vacio,
    detalle
  );
  await cargar();
}
