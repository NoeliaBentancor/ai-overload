# Sonido: que la visita se sienta leídas las noticias, no solo leyéndolas

## Goal

Agregar texto-a-voz a la página actual (solo el muro `#streams` a pantalla
completa) para que la visita no solo lea los titulares cayendo, sino que
se los lean en voz alta de forma continua e incesante: un titular tras
otro, sin pausa, a un ritmo rápido y con voces que rotan, de modo que el
ruido se sienta también en el oído. El sonido arranca solo con un gesto
del visitante (botón), nunca automáticamente, y se puede cortar en
cualquier momento.

## Scope

- In:
  - `index.html`: un único botón de sonido fijo (`#soundBtn`) sobre el
    muro, sin header, título visible ni footer nuevos.
  - `assets/app.js`: un motor de voz con la API nativa
    `speechSynthesis` del navegador que lee `items[].title` en bucle,
    con resaltado del titular que se está leyendo, y parada total al
    pulsar el botón de nuevo o al ocultar la pestaña.
  - `assets/style.css`: estilos del botón y de la clase `.speaking`
    sobre los titulares; el resto del muro queda intacto.
  - Persistencia de la preferencia de sonido en `localStorage`
    (clave `ai-overload-sound`, valores `"on"`/`"off"`): al volver
    a la página con `"on"` el botón arranca encendido y la lectura
    empieza en el primer gesto del visitante (sin autoplay).
- Out:
  - Servicios de TTS externos (API keys, backend, archivos de audio,
    grabaciones, ElevenLabs/OpenAI TTS), selector de voz y control de
    velocidad manual (el ritmo lo fija la sobrecarga, no el usuario).
  - Cambios al scraper, a `data/news.json`, a los workflows, a la
    animación del muro, a los criterios de columnas (4/2/1) ni a
    `render()` salvo lo necesario para exponer los ítems y marcar el
    titular hablado.
  - Hablar resúmenes, fuentes o fechas: solo se lee el título.
  - Leer automáticamente al cargar la página (prohibido por los
    navegadores y por diseño).

## Acceptance criteria

- [ ] `index.html` contiene un botón `<button id="soundBtn"
      aria-pressed="false" aria-label="Activar lectura de noticias en
      voz alta">` (texto visible inicial: `🔇 Sonido`); no contiene
      `<header>`, `<footer>` ni `<h1>`.
- [ ] Al cargar, no se llama a `speechSynthesis.speak()` ni a
      `speechSynthesis.cancel()` (ni con preferencia guardada): el
      muro se renderiza igual que antes y el botón queda apagado salvo
      que `localStorage["ai-overload-sound"] === "on"`, en cuyo caso
      arranca encendido y armado (ver criterio de persistencia).
- [ ] Al pulsar `#soundBtn` por primera vez, se llama a
      `speechSynthesis.cancel()` y luego a `speak()` una sola vez con
      un `SpeechSynthesisUtterance` cuyo `text` es exactamente el
      `title` del primer ítem cargado (nunca fuente, fecha ni URL), con
      `rate` derivado de la sobrecarga media del día — `clamp(1.2 +
      (average_overload / 100) * 0.8, 1.2, 2.0)`, p. ej. `1.51` con el
      `38.5` actual y `2.0` con `100` — y `lang`/voz según el idioma
      detectado en ese título (español o inglés); el botón pasa a
      `aria-pressed="true"` y texto `🔊 Sonido`.
- [ ] Al terminar cada enunciado (`onend` o `onerror`), si el sonido
      sigue activado se habla el siguiente ítem en orden y el índice
      cicla con módulo `items.length` indefinidamente; nunca hay más
      de un enunciado pendiente en la cola.
- [ ] Mientras un titular se lee, todos los enlaces renderizados con
      `data-speak-index` igual a su índice global llevan la clase
      `speaking` (los duplicados del bucle visual también); al pasar
      al siguiente o al parar, la clase se retira de los anteriores.
- [ ] Al pulsar `#soundBtn` estando activado, se llama a
      `speechSynthesis.cancel()`, el botón vuelve a
      `aria-pressed="false"` / `🔇 Sonido`, no queda ningún
      `.speaking` y no se habla ningún titular más (ni por un `onend`
      tardío). Lo mismo ocurre al hacer clic en cualquier enlace
      `.stream a` del muro: el sonido se detiene y el enlace se abre
      igualmente en su pestaña nueva.
- [ ] Si `window.speechSynthesis` o `SpeechSynthesisUtterance` no
      existen, el botón se oculta o deshabilita al cargar y el muro
      funciona sin errores en consola.
- [ ] Con `items` vacío o fetch fallido, el botón queda deshabilitado
      (o al pulsarlo no hace nada y no habla); con `FALLBACK`, sus
      titulares sí se leen al activar.
- [ ] Persistencia: activar escribe `"on"` y desactivar escribe
      `"off"` en `localStorage["ai-overload-sound"]`; al recargar con
      `"on"` y TTS soportado, el botón muestra `aria-pressed="true"`
      sin hablar, y el primer `pointerdown` o `keydown` en la página
      arranca la lectura (una sola vez, sin `speak()` antes del
      gesto); con `"off"` o sin clave, el botón arranca apagado.
- [ ] `git diff --name-only` muestra únicamente `index.html`,
      `assets/app.js` y `assets/style.css`; `pytest -q` pasa y
      `node --check assets/app.js` pasa.

## Design

Files, data, and interfaces to create or change:

- `index.html` — después de `<section class="wall">` y antes de
  `<script src="assets/app.js"></script>`, agregar solo:
  `<button id="soundBtn" aria-pressed="false" aria-label="Activar lectura de noticias en voz alta">🔇 Sonido</button>`.
  Nada más cambia.
- `assets/app.js` — conservar `FALLBACK`, `$`, `esc`, `timeAgo`,
  `render()`, el handler de `resize` y el `fetch` inicial. Cambios:
  - Nuevo estado de módulo: `let currentItems = []`, `let
    currentOverload = 50`, `let speaking = false`, `let speakIndex =
    0`, `let speakGen = 0`, `let voicesCache = []`. `render()` asigna
    `currentItems = items` (incluso `[]` en el estado vacío y los
    ítems de `FALLBACK`) y `currentOverload = typeof
    data?.average_overload === "number" ? data.average_overload : 50`
    (el `FALLBACK` no trae ese campo y usa `50` → `rate` 1.6). Cada
    enlace renderizado lleva `data-speak-index="${índice global del
    ítem}"` (el índice en `items`, no la posición dentro de la
    columna).
  - `speechSupported()` → `Boolean(window.speechSynthesis &&
    window.SpeechSynthesisUtterance)`.
  - `refreshVoices()` → `voicesCache = speechSynthesis.getVoices()`;
    registrar una sola vez `speechSynthesis.addEventListener(
    "voiceschanged", refreshVoices)` si está soportado.
  - `isSpanishTitle(title)` → `true` si el título contiene diacríticos
    españoles (`/[áéíóúñ¿¡]/i`) o alguna palabra de parada española
    entera (`el|la|los|las|de|en|que|un|una|con|por|para|desde|hasta|
    noticias|día`); si no, inglés. `pickVoice(langPrefix, index)` →
    voces de `voicesCache` cuyo `lang` empiece por `langPrefix` ("es"
    o "en"); si ese subconjunto está vacío, cualquier voz; si no hay
    voces, `undefined`. La voz concreta se elige con `subconjunto[
    index % subconjunto.length]`, así la voz rota entre titulares del
    mismo idioma y cambia de idioma cuando el titular cambia.
  - `highlightSpeaking(index)` → quita `.speaking` de todos los
    `[data-speak-index]` y la agrega a los que coincidan con `index`;
    `highlightSpeaking(-1)` limpia todo.
  - `speakNext()` → si `!speaking` o `!currentItems.length`, retorna.
    Toma `const item = currentItems[speakIndex]` y crea un
    `SpeechSynthesisUtterance(item.title)` — solo el título, nunca la
    fuente, la fecha ni la URL — con `rate = clamp(1.2 +
    (currentOverload / 100) * 0.8, 1.2, 2.0)` (la sobrecarga del día
    manda el ritmo: día tranquilo, lectura más lenta; día ruidoso,
    lectura frenética), `pitch = 0.9 + (speakIndex % 4) * 0.1`,
    `voice = pickVoice(isSpanishTitle(item.title) ? "es" : "en",
    speakIndex)` y `lang = voice?.lang || (español ? "es-ES" :
    "en-US")`. Captura `const gen = speakGen`; en
    `onstart` → `highlightSpeaking(speakIndex)`; en `onend` y `onerror`
    → si `speaking && gen === speakGen`, avanza `speakIndex =
    (speakIndex + 1) % currentItems.length` y llama a `speakNext()`.
    Finalmente `speechSynthesis.speak(utterance)`.
  - `startSound()` → `speechSynthesis.cancel()`, `speaking = true`,
    `speakIndex = 0`, `speakGen++`, guarda la preferencia
    (`localStorage.setItem("ai-overload-sound", "on")`), actualiza el
    botón (`aria-pressed="true"`, texto `🔊 Sonido`) y llama a
    `speakNext()`.
  - `stopSound()` → `speaking = false`, `speakGen++`,
    `speechSynthesis.cancel()`, guarda la preferencia
    (`localStorage.setItem("ai-overload-sound", "off")`),
    `highlightSpeaking(-1)`, botón a `aria-pressed="false"` /
    `🔇 Sonido`.
  - Al cargar: si `!speechSupported()`, ocultar `#soundBtn`
    (`hidden` o `display: none`); si `currentItems` está vacío tras el
    render, deshabilitar el botón (`disabled`). Listener de click en
    `#soundBtn`: si `speaking` → `stopSound()`, si no → `startSound()`.
    Listener de click delegado en `#streams`: si el clic cae en un
    enlace `.stream a` y `speaking`, llamar a `stopSound()` (el enlace
    sigue abriendo en pestaña nueva por su `target="_blank"`).
    Listener `document.addEventListener("visibilitychange", ...)`:
    si `document.hidden && speaking` → `stopSound()`.
  - Restauración de preferencia: tras el primer `render()` con
    `currentItems` no vacío, si `speechSupported()` y
    `localStorage.getItem("ai-overload-sound") === "on"`, el botón
    se muestra encendido (`aria-pressed="true"`, `🔊 Sonido`) sin
    hablar y se registra un listener único (capture, `{ once: true }`)
    de `pointerdown`/`keydown` en `document` que llama a
    `startSound()` en el primer gesto. Sin preferencia, sin TTS o con
    `items` vacío, no se arma nada. Nunca hay autoplay: `speak()` solo
    se invoca desde un gesto o desde la cadena `onend` posterior.
- `assets/style.css` — agregar `#soundBtn` fijo
  (`position: fixed; right: 1rem; bottom: 1rem; z-index: 10`) con el
  mismo lenguaje visual oscuro/píldora que el resto de la página y un
  borde `--accent` cuando `aria-pressed="true"`; agregar
  `.stream a.speaking { border-color: var(--accent);
  background: #1f1626; }`. Sin tocar `.streams`, `.stream`,
  `.stream-inner`, `fall` ni `prefers-reduced-motion`.
- Data (sin cambios): se lee solo `items[].title` de `data/news.json`
  (o `FALLBACK`). El `source` y `published` siguen visibles en el
  muro pero nunca se pronuncian.

## Edge cases

- Voz no lista al primer clic: `getVoices()` puede devolver `[]` y
  las voces llegan después (`voiceschanged`); en ese caso el primer
  enunciado sale con voz por defecto y `pickVoice` mejora en los
  siguientes sin reiniciar.
- Doble clic rápido / clic en parar justo al terminar un titular:
  `speechSynthesis.cancel()` más el token `speakGen` impiden que un
  `onend` tardío arranque una segunda cadena de lectura.
- Pestaña oculta o navegador suspendido: `visibilitychange` detiene
  el sonido; al volver, el botón está apagado y hay que pulsarlo de
  nuevo (nunca reanuda solo).
- `resize` mientras se lee: `render()` reescribe `#streams` (la clase
  `speaking` se pierde), pero la lectura continúa porque `currentItems`
  no cambia; el resaltado vuelve en el siguiente `onstart`.
- Fetch fallido o `items` vacío: el botón queda deshabilitado y no se
  llama a `speak()`; con `FALLBACK` se leen sus 3 titulares en bucle.
- Navegador sin `speechSynthesis` (o Safari iOS sin gesto): botón
  oculto/deshabilitado, muro intacto, consola sin errores.
- Titulares largos o con caracteres raros: se pronuncian tal cual
  (nunca se lee la URL); si el navegador corta un enunciado
  (`onerror`), la cadena avanza igual que con `onend`.

## Tests

- `pytest -q` pasa sin cambios (scraper intacto).
- `node --check assets/app.js` pasa.
- Harness headless en Node con `speechSynthesis` y DOM simulados
  (como en iteraciones anteriores, sin commitear): verificar que no
  hay `speak()` al cargar; que el clic habla el primer título con
  `rate` igual al derivado de `average_overload` (con el fixture
  actual, `1.51`) y resalta su `data-speak-index`; que un titular en
  español use voz `es*` y uno en inglés voz `en*`; que `onend`
  avanza al siguiente y cicla al final; que el segundo clic llama a
  `cancel()`, limpia `.speaking` y un `onend` tardío no habla nada.
- Manual en Chrome: pulsar `🔇 Sonido` → se oyen los titulares en
  bucle rápido y el titular hablado se resalta; pulsar de nuevo →
  silencio inmediato; hacer clic en un titular → silencio y el enlace
  se abre en pestaña nueva; ocultar la pestaña → silencio; con DevTools
  bloqueando `data/news.json` → se leen los titulares de `FALLBACK`.
- Manual en navegador sin TTS (o con `speechSynthesis` bloqueado):
  el botón no aparece o está deshabilitado y el muro sigue cayendo.
- Manual de persistencia: activar el sonido, recargar → el botón
  arranca encendido pero en silencio; el primer clic/tecla arranca la
  lectura. Desactivar y recargar → arranca apagado.

## Open questions

- Ninguna pendiente: solo título; ritmo por sobrecarga media del día;
  voz por idioma de cada título; parar al hacer clic en un titular;
  y preferencia recordada en `localStorage` con arranque en el primer
  gesto (sin autoplay).
