/* AI Overload — la página convierte data/news.json en experiencia. */
const FALLBACK = {
  count: 3, average_overload: 72, mood: "abrumadora", themes: [], top_words: [],
  generated_at: new Date().toISOString(),
  reflection: "No pude cargar el scrape de hoy. El feed, en cambio, siguió.",
  items: [
    { title: "El scraper de hoy no llegó — el ruido sí", url: "#", source: "AI Overload",
      published: null, summary: "", themes: [], overload: 72 },
    { title: "Breakthrough, warning, billion, agent: las cuatro palabras del día",
      url: "#", source: "AI Overload", published: null, summary: "", themes: [], overload: 81 },
    { title: "Vos estás leyendo esto entre 40 titulares más", url: "#",
      source: "AI Overload", published: null, summary: "", themes: [], overload: 66 },
  ],
};

const MOODS = {
  abrumado: "Si te sentís abrumado/a, es exacto: hoy hay {count} titulares y la sobrecarga media es {avg}. El espejo no te calma — te confirma que el volumen es real. Probá el botón de silencio abajo.",
  entusiasmado: "Entusiasmo con {count} noticias encima: hoy el mundo IA está en modo {mood} ({avg}/100). Mirá el muro: esa energía que sentís también la tiene el feed.",
  cansado: "Cansancio legítimo. {count} titulares, {avg}/100 de sobrecarga media. El botón de silencio existe para esto: 60 segundos sin muro.",
  confundido: "Confusión lógica: {count} fuentes, temas mezclados, todo a la vez ({mood} hoy). El espejo no ordena el mundo — muestra que vos también estás en el medio.",
  indiferente: "Indiferencia también es una respuesta al ruido. Hoy el día es {mood} con {count} noticias. A veces apagar el muro es la única forma de escucharlo.",
};

const $ = (s) => document.querySelector(s);
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const timeAgo = (iso) => {
  if (!iso) return "hoy";
  const mins = Math.round((Date.now() - new Date(iso)) / 60000);
  return mins < 60 ? `hace ${mins} min` : `hace ${Math.round(mins / 60)} h`;
};

function render(data) {
  document.documentElement.style.setProperty("--intensity", (data.average_overload / 100).toFixed(2));
  $("#count").textContent = data.count;
  $("#overloadValue").textContent = `${data.average_overload}/100`;
  $("#overloadBar").style.width = `${data.average_overload}%`;
  $("#moodLabel").textContent = data.mood;
  $("#generatedAt").textContent = data.generated_at
    ? `Actualizado ${new Date(data.generated_at).toLocaleString("es", { dateStyle: "full", timeStyle: "short" })} UTC`
    : "";

  // Muro: 4 columnas que caen en direcciones alternadas, velocidad ∝ sobrecarga.
  const duration = Math.max(14, 46 - data.average_overload / 3);
  $("#streams").innerHTML = [0, 1, 2, 3].map((col) => {
    const items = data.items.slice(col, undefined).filter((_, i) => i % 4 === 0);
    const doubled = [...items, ...items];
    return `<div class="stream ${col % 2 ? "reverse" : ""}">
      <div class="stream-inner" style="animation-duration:${duration + col * 4}s">
        ${doubled.map((i) => `<a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.title)}<small>${esc(i.source)} · ${timeAgo(i.published)}</small></a>`).join("")}
      </div></div>`;
  }).join("");

  $("#cards").innerHTML = data.items.map((i) => `
    <article class="card">
      <a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.title)}</a>
      <p class="meta">${esc(i.source)} · ${timeAgo(i.published)} · sobrecarga ${i.overload}/100</p>
      <div class="intensity"><i style="width:${i.overload}%"></i></div>
      ${i.themes.length ? `<div class="chips">${i.themes.map((t) => `<span>${esc(t)}</span>`).join("")}</div>` : ""}
    </article>`).join("");

  const maxTheme = Math.max(1, ...(data.themes || []).map((t) => t.count));
  $("#themeBars").innerHTML = (data.themes || []).map((t) => `
    <div class="theme-row"><span>${esc(t.theme)}</span><div class="bar"><div class="bar-fill" style="width:${(t.count / maxTheme * 100).toFixed(0)}%"></div></div><span>${t.count}</span></div>`).join("")
    || "<p>Sin temas dominantes hoy.</p>";

  const maxWord = Math.max(1, ...(data.top_words || []).map((w) => w.count));
  $("#wordCloud").innerHTML = (data.top_words || []).map((w) =>
    `<span style="font-size:${1 + (w.count / maxWord) * 1.6}rem">${esc(w.word)}</span>`).join("")
    || "<p>Palabras todavía en calma.</p>";

  window.__overload = data;
  reflect();
}

function reflect() {
  const mood = document.body.dataset.mood;
  const data = window.__overload || FALLBACK;
  $("#mirrorText").textContent = mood && MOODS[mood]
    ? MOODS[mood].replace("{count}", data.count).replace("{avg}", data.average_overload).replace("{mood}", data.mood)
    : data.reflection;
  document.querySelectorAll(".moods button").forEach((b) =>
    b.classList.toggle("active", b.dataset.mood === mood));
}

document.querySelectorAll(".moods button").forEach((btn) =>
  btn.addEventListener("click", () => {
    document.body.dataset.mood = btn.dataset.mood;
    localStorage.setItem("ai-overload-mood", btn.dataset.mood);
    reflect();
  }));

$("#silenceBtn").addEventListener("click", () => {
  document.body.classList.toggle("silence");
  const on = document.body.classList.contains("silence");
  $("#breath").hidden = !on;
  $("#silenceBtn").textContent = on ? "🔊 Volver al ruido" : "🔇 Quiero silencio";
  if (on) setTimeout(() => document.body.classList.remove("silence"), 60000);
});

setInterval(() => { $("#elapsed").textContent = `${Math.floor(performance.now() / 1000)}s`; }, 1000);
document.body.dataset.mood = localStorage.getItem("ai-overload-mood") || "";

fetch("data/news.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(render).catch(() => render(FALLBACK));
