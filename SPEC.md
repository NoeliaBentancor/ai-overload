# Quitar el título: solo streams a pantalla completa sin header

## Goal
Eliminar únicamente el título visible y su contexto: el `header` con el `h1` "AI OVERLOAD", la línea de contador `Hoy, N noticias de IA...` (`#count`) y la fecha (`#generatedAt`). La página debe mostrar solo las noticias infinitas cayendo, ocupando el viewport completo, sin header, sin footer, sin márgenes ni huecos.

## Scope

- In:
  - `index.html`: eliminar el bloque `header` completo y cualquier `footer` visible; dejar solo el contenedor `#streams` y los recursos existentes.
  - `assets/app.js`: eliminar toda referencia a `#count` y `#generatedAt`; `render` solo construye las columnas de noticias.
  - `assets/style.css`: eliminar las reglas `.hero`, `.tagline`, `.date` y el `pulse` del `h1` (y reglas exclusivas del header); hacer que `.streams` ocupe todo el viewport.
- Out:
- `scraper/**`, `data/news.json`, `data/history/**`.
- `.github/workflows/**` (`pages.yml`, `scrape.yml`).
- `tests/test_scrape.py`, `pyproject.toml`, `uv.lock`, `README.md`, `SPEC.md`, `.gitignore`, `.nojekyll`.
- Cambios de contenido, fuentes, orden, agrupación o animación de las noticias, salvo lo necesario para que sigan cayendo infinitamente sin header.

## Acceptance criteria
- `index.html` no contiene `<header>`, `<footer>`, `<h1>`, `id="count"`, `id="generatedAt"`, ni clases `hero`, `tagline` o `date`. El único contenedor de contenido es `#streams` con clase `streams`.
- `assets/app.js` no contiene `count`, `generatedAt`, ni ninguna búsqueda de esos IDs; no hay errores en consola por elementos ausentes.
- `assets/style.css` no contiene selectores `.hero`, `.tagline`, `.date` ni reglas exclusivas del header.
- Al cargar la página, `#streams` ocupa el viewport completo: `top: 0`, `left: 0`, ancho igual al viewport y alto igual a `100svh` (con fallback a `100vh`), sin scrollbars ni huecos blancos arriba, abajo o entre el body y los streams.
- Las columnas de noticias siguen cayendo infinitamente y el bucle se repite sin saltos, igual que antes salvo la ausencia del header.
- `git diff --name-only` muestra únicamente `index.html`, `assets/app.js` y `assets/style.css`.
- `node --check assets/app.js` pasa (si Node está disponible) y la suite existente `tests/test_scrape.py` sigue pasando sin modificaciones.

## Design
**Archivos:**

| Archivo | Cambio |
|---|---|
| `index.html` | Borrar el bloque `<header class="hero">...</header>` completo, incluido el `h1`, el párrafo con `#count` y el párrafo con `#generatedAt`. Si existe un `<footer>`, borrarlo por completo. Conservar en `<head>`: charset, `meta viewport`, `<title>` (no visible en la página) y el enlace a `assets/style.css`. El `<body>` queda con solo el contenedor de streams y el `<script src="assets/app.js">` (conservar ruta, sin `defer`: el script va al final del body). |
| `assets/app.js` | Eliminar las líneas `$('#count').textContent = ...` y `$('#generatedAt').textContent = ...` de `render` (el helper `$` se conserva para `#streams`). No quedan búsquedas de esos IDs en ningún sitio. `render` conserva: `fetch('data/news.json')`, agrupación/creación de columnas, duplicación para el bucle infinito y asignación de clases de animación. No usar `?.` ni guards para los IDs eliminados: ya no existen por diseño. |
| `assets/style.css` | Eliminar `.hero`, `.tagline`, `.date` y descendientes/reglas exclusivas del header. Conservar `.streams`, `.stream`, `.stream-inner`, `.reverse`, `.empty` y demás clases usadas por `app.js`. Ajustar base y streams: `html, body` con `height: 100%`, `margin: 0`, `padding: 0`, `overflow: hidden` y fondo existente (sin flash blanco). `.streams`: `width: 100%`, `max-width: none`, `margin: 0`, `padding: 0`, `overflow: hidden`, `display: flex` (conservar dirección/alineación actuales), `height: 100vh` seguido de `height: 100svh` y `min-height: 100svh`. Las columnas (`.stream`) conservan `height: 100%` y `min-height: 0` dentro de `.streams`. |

**Data:**
- Sin cambios. `data/news.json` mantiene su esquema actual y `app.js` sigue leyéndolo desde `data/news.json`. No se añaden campos, endpoints ni transformaciones.

**Interfaces:**
- Contrato DOM: el único elemento requerido por `app.js` es `#streams` (clase `streams`). `#count` y `#generatedAt` dejan de existir y no deben referenciarse.
- Contrato JS: sin API pública ni exportaciones; `render` solo construye columnas dentro de `#streams`. El manejo de error/estado vacío, si existe, debe escribir únicamente dentro de `#streams`.
- Contrato CSS: `.streams` es el contenedor a pantalla completa; `.hero`, `.tagline` y `.date` quedan eliminadas. No renombrar las clases de columna (`.stream`, `.stream-inner`) que genera `app.js`.

## Edge cases
- **Viewport móvil con barra de direcciones:** `100svh` debe ir después de `100vh` para que el alto real siga al viewport visible; `overflow: hidden` en `html`/`body` evita scroll y huecos al redimensionar.
- **Fetch fallido o `data/news.json` vacío:** `render` no debe intentar actualizar `#count`/`#generatedAt`; cualquier mensaje de error o estado vacío va solo dentro de `#streams`, que sigue ocupando `100svh`.
- **Pocas noticias:** conservar la duplicación de columnas existente para que el bucle infinito siga llenando el alto y no aparezcan huecos.
- **Redimensionado:** las columnas deben seguir con `height: 100%` respecto a `.streams`; no debe aparecer scroll ni espacio residual.
- **Movimiento reducido:** si existe una media query `prefers-reduced-motion`, conservarla; no reintroducir header ni animaciones nuevas.
- **JavaScript desactivado:** no aparece ningún header de respaldo; `#streams` queda vacío pero a pantalla completa.

## Tests
- **Estático:** `grep -nE 'id="count"|id="generatedAt"|generatedAt|class="[^"]*(hero|tagline|date)' index.html assets/app.js assets/style.css` sin resultados; `grep -nE '<header|<footer|<h1' index.html` sin resultados; `grep -nE '\.(hero|tagline|date)' assets/style.css` sin resultados.
- **Sintaxis:** `node --check assets/app.js`.
- **Runtime:** servir localmente (p. ej. `python3 -m http.server`) y abrir `index.html`: consola sin errores, `#streams` con rectángulo igual al viewport, sin scrollbars, columnas cayendo en bucle.
- **Viewport móvil:** comprobar en DevTools con 375×667 y 390×844, y al mostrar/ocultar la barra de direcciones, que no queda hueco superior ni inferior.
- **Regresión:** `git diff --name-only` solo con los tres archivos permitidos y `pytest -q tests/test_scrape.py` en verde (sin tocar scraper ni datos).

## Open questions
- ¿Se conserva el `<title>` de `<head>` (solo pestaña del navegador) o también debe cambiarse/eliminarse? El diseño asume que se conserva porque no es el título visible del header.
- Si `index.html` tiene un `footer` con créditos o enlaces, ¿se elimina por completo (asumido) o debe conservarse oculto en algún sitio?
- ¿El estado vacío/error dentro de `#streams` debe mantener el texto actual o usar un mensaje mínimo nuevo?
