/* AI Overload — la página convierte data/news.json en arte: titulares cayendo. */
const FALLBACK = {
  count: 3,
  generated_at: new Date().toISOString(),
  items: [
    { title: "El scraper de hoy no llegó — el ruido sí", url: "#", source: "AI Overload", published: null },
    { title: "Breakthrough, warning, billion, agent: las cuatro palabras del día",
      url: "#", source: "AI Overload", published: null },
    { title: "Vos estás leyendo esto entre 40 titulares más", url: "#",
      source: "AI Overload", published: null },
  ],
};

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const timeAgo = (iso) => {
  if (!iso) return "hoy";
  const mins = Math.round((Date.now() - new Date(iso)) / 60000);
  return mins < 60 ? `hace ${mins} min` : `hace ${Math.round(mins / 60)} h`;
};

function render(data) {
  const items = Array.isArray(data?.items) ? data.items : [];
  $("#count").textContent = data?.count ?? items.length;
  $("#generatedAt").textContent = data?.generated_at
    ? `Actualizado ${new Date(data.generated_at).toLocaleString("es", { dateStyle: "full", timeStyle: "short" })} UTC`
    : "";

  if (!items.length) {
    $("#streams").innerHTML = '<p class="empty">Sin noticias hoy.</p>';
    return;
  }

  const colCount = Math.min(items.length, window.innerWidth >= 1024 ? 4 : window.innerWidth >= 640 ? 2 : 1);
  $("#streams").innerHTML = Array.from({ length: colCount }, (_, col) => {
    const columnItems = items.filter((_, i) => i % colCount === col);
    const doubled = [...columnItems, ...columnItems];
    return `<div class="stream ${col % 2 ? "reverse" : ""}">
      <div class="stream-inner" style="animation-duration:${32 + col * 5}s">
        ${doubled.map((i) => `<a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.title)}<small>${esc(i.source)} · ${timeAgo(i.published)}</small></a>`).join("")}
      </div></div>`;
  }).join("");
}

let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => fetch("data/news.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(render).catch(() => render(FALLBACK)), 300);
});

fetch("data/news.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(render).catch(() => render(FALLBACK));
