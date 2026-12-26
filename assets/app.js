/* AI Overload — la página convierte data/news.json en arte: titulares cayendo. */
const FALLBACK = {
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

/* Sonido: lectura en voz alta de los titulares (SpeechSynthesis, sin backend). */
const SOUND_KEY = "ai-overload-sound";
let currentItems = [];
let currentOverload = 50;
let speaking = false;
let speakIndex = 0;
let speakGen = 0;
let voicesCache = [];
let armChecked = false;

const speechSupported = () => Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance);

function refreshVoices() {
  if (speechSupported()) voicesCache = window.speechSynthesis.getVoices();
}
if (speechSupported()) window.speechSynthesis.addEventListener("voiceschanged", refreshVoices);
refreshVoices();

const isSpanishTitle = (title) => /[áéíóúñ¿¡]/i.test(title) || /\b(el|la|los|las|de|en|que|un|una|con|por|para|desde|hasta|noticias|día)\b/i.test(title);

function pickVoice(langPrefix, index) {
  const subset = voicesCache.filter((v) => v.lang && v.lang.toLowerCase().startsWith(langPrefix));
  const pool = subset.length ? subset : voicesCache;
  return pool.length ? pool[index % pool.length] : undefined;
}

function highlightSpeaking(index) {
  document.querySelectorAll("[data-speak-index]").forEach((el) =>
    el.classList.toggle("speaking", Number(el.dataset.speakIndex) === index));
}

function updateSoundBtn(on) {
  const btn = $("#soundBtn");
  if (!btn) return;
  btn.setAttribute("aria-pressed", String(on));
  btn.textContent = on ? "🔊 Sonido" : "🔇 Sonido";
}

function speakNext() {
  if (!speaking || !currentItems.length) return;
  const item = currentItems[speakIndex];
  const spanish = isSpanishTitle(item.title);
  const voice = pickVoice(spanish ? "es" : "en", speakIndex);
  const utterance = new SpeechSynthesisUtterance(item.title);
  utterance.rate = Math.min(2.0, Math.max(1.2, 1.2 + (currentOverload / 100) * 0.8));
  utterance.pitch = 0.9 + (speakIndex % 4) * 0.1;
  if (voice) { utterance.voice = voice; utterance.lang = voice.lang; }
  else utterance.lang = spanish ? "es-ES" : "en-US";
  const gen = speakGen;
  utterance.onstart = () => highlightSpeaking(speakIndex);
  const advance = () => {
    if (!speaking || gen !== speakGen) return;
    speakIndex = (speakIndex + 1) % currentItems.length;
    speakNext();
  };
  utterance.onend = advance;
  utterance.onerror = advance;
  window.speechSynthesis.speak(utterance);
}

function startSound() {
  if (!speechSupported() || !currentItems.length) return;
  window.speechSynthesis.cancel();
  speaking = true;
  speakIndex = 0;
  speakGen++;
  try { localStorage.setItem(SOUND_KEY, "on"); } catch { /* privado */ }
  updateSoundBtn(true);
  speakNext();
}

function stopSound() {
  speaking = false;
  speakGen++;
  if (speechSupported()) window.speechSynthesis.cancel();
  try { localStorage.setItem(SOUND_KEY, "off"); } catch { /* privado */ }
  highlightSpeaking(-1);
  updateSoundBtn(false);
}

function maybeArmSound() {
  if (armChecked) return;
  armChecked = true;
  if (!speechSupported() || !currentItems.length) return;
  let pref = null;
  try { pref = localStorage.getItem(SOUND_KEY); } catch { /* privado */ }
  if (pref !== "on") return;
  updateSoundBtn(true); // encendido y armado, pero en silencio hasta el primer gesto
  const onGesture = (e) => {
    if (speaking) return;
    if (e.target.closest && e.target.closest("#soundBtn, .stream a")) return; // el propio botón / un titular se manejan solos
    startSound();
  };
  document.addEventListener("pointerdown", onGesture, { capture: true, once: true });
  document.addEventListener("keydown", onGesture, { capture: true, once: true });
}

if (speechSupported() === false) {
  const btn = $("#soundBtn");
  if (btn) btn.hidden = true;
} else {
  $("#soundBtn").addEventListener("click", () => (speaking ? stopSound() : startSound()));
}
$("#streams").addEventListener("click", (e) => {
  if (speaking && e.target.closest && e.target.closest(".stream a")) stopSound();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && speaking) stopSound();
});

function render(data) {
  const items = Array.isArray(data?.items) ? data.items : [];
  currentItems = items;
  currentOverload = typeof data?.average_overload === "number" ? data.average_overload : 50;
  const btn = $("#soundBtn");
  if (btn) btn.disabled = !items.length;

  if (!items.length) {
    $("#streams").innerHTML = '<p class="empty">Sin noticias hoy.</p>';
    maybeArmSound();
    return;
  }

  const colCount = Math.min(items.length, window.innerWidth >= 1024 ? 4 : window.innerWidth >= 640 ? 2 : 1);
  const columns = Array.from({ length: colCount }, () => []);
  items.forEach((item, idx) => columns[idx % colCount].push({ item, idx }));
  $("#streams").innerHTML = columns.map((columnItems, col) => {
    const doubled = [...columnItems, ...columnItems];
    return `<div class="stream ${col % 2 ? "reverse" : ""}">
      <div class="stream-inner" style="animation-duration:${32 + col * 5}s">
        ${doubled.map(({ item: i, idx }) => `<a href="${esc(i.url)}" target="_blank" rel="noopener" data-speak-index="${idx}">${esc(i.title)}<small>${esc(i.source)} · ${timeAgo(i.published)}</small></a>`).join("")}
      </div></div>`;
  }).join("");
  maybeArmSound();
}

let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => fetch("data/news.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(render).catch(() => render(FALLBACK)), 300);
});

fetch("data/news.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(render).catch(() => render(FALLBACK));
