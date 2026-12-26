# AI Overload — UI: only the news falling down

## Goal

Replace the current analysis dashboard with a single piece of art: a
full-screen wall of news headlines continuously dropping down. The page
shows raw volume and nothing else — no scores, no themes, no word cloud,
no mood mirror, no ordered list. The overload is the falling itself.

## Scope

- In:
  - Rewrite `index.html` as a minimal header (title, today's count,
    last-updated time) over one full-viewport falling wall (`#streams`),
    plus a minimal footer (sources + code link). Keep `lang="es"` and
    the existing Spanish microcopy style.
  - Rewrite `assets/app.js` to fetch `data/news.json` and render only
    `items[].title`, `items[].url`, `items[].source`, and
    `items[].published` (plus top-level `count` and `generated_at`) as
    falling stream columns.
  - Rewrite `assets/style.css` for the falling wall: full-viewport
    streams, fixed-speed alternating fall, pause on hover/focus, and
    `prefers-reduced-motion` support.
- Out:
  - Any change to `scraper/scrape.py`, `scraper/sources.json`, or the
    `data/news.json` schema (including `themes`, `top_words`,
    `average_overload`, `mood`, `reflection`, per-item `overload` and
    `themes` — they may still be computed and stored, the UI just
    ignores them).
  - The overload meters, elapsed timer, ordered cards, theme bars,
    word cloud, mood mirror, `localStorage` mood persistence, and the
    silence/breath feature.
  - New dependencies, build steps, backend, tracking, sound, history
    archive, or new pages. No new files.

## Acceptance criteria

- [ ] `index.html` contains no element with id `overloadBar`,
      `overloadValue`, `moodLabel`, `elapsed`, `cards`, `themeBars`,
      `wordCloud`, `mirror`, `mirrorText`, `silenceBtn`, or `breath`,
      and no `.meters`, `.two-col`, `.mirror`, or `.moods` markup.
- [ ] `assets/app.js` contains no `MOODS`, `reflect()`, `localStorage`
      usage, `setInterval` elapsed timer, silence handling, or
      references to `themes`, `top_words`, `average_overload`, `mood`,
      `reflection`, or per-item `overload` in rendering.
- [ ] Loading the page with `data/news.json` present shows only the
      header, the falling wall, and the footer; every item in
      `items` appears at least once in `#streams` as a link with its
      title and a `source · timeAgo(published)` sub-line, and no
      overload number, theme chip, summary, or analysis text appears
      anywhere on the page.
- [ ] The wall fills the viewport (`#streams` height `100svh` on all
      viewports) and the stream columns animate downward continuously
      with a seamless loop (each column's content duplicated so
      `translateY(-50%)` loops without a visible jump).
- [ ] Column count adapts to viewport: 4 columns at `>=1024px`,
      2 at `>=640px`, 1 below `640px`; animation speed is fixed per
      column (e.g. `32s + col * 5s`, odd columns reversed), never
      derived from any overload score.
- [ ] Hovering or keyboard-focusing a stream pauses its animation;
      `prefers-reduced-motion: reduce` leaves streams effectively
      static.
- [ ] If `fetch("data/news.json")` fails, the page still renders the
      built-in fallback headlines in the wall instead of a blank page.
- [ ] `pytest -q` still passes (scraper untouched), and no file
      outside `index.html`, `assets/app.js`, and `assets/style.css`
      is modified.

## Design

Files, data, and interfaces to create or change:

- `index.html` — keep doctype, charset/viewport meta, title, and
  `assets/style.css` link. Replace the body with: a compact
  `<header class="hero">` containing only the `AI OVERLOAD` `<h1>`,
  a line with `<strong id="count">…</strong>` noticias, and
  `<p class="date" id="generatedAt"></p>`; a
  `<section class="wall"><div class="streams" id="streams"></div></section>`
  with `aria-label="Muro de titulares"`; and a `<footer>` with the
  source list and GitHub link. Delete the meters, "El muro, en orden"
  cards section, theme/word-cloud section, and the mirror section.
  Keep `<script src="assets/app.js"></script>`.
- `assets/app.js` — keep the `$`, `esc`, and `timeAgo` helpers and the
  `fetch("data/news.json")` → `render(data)` / `.catch(() => render(FALLBACK))`
  entry point. Simplify `FALLBACK` to `count`, `generated_at`, and
  `items` with only `title`, `url`, `source`, `published`. Delete
  `MOODS`, `reflect()`, mood-button and silence-button listeners, and
  the elapsed `setInterval`. New `render(data)`: set `#count` and
  `#generatedAt` (same `es` locale formatting as today); choose
  `colCount = min(items.length || 1, innerWidth >= 1024 ? 4 : innerWidth >= 640 ? 2 : 1)`;
  partition items round-robin (`items.filter((_, i) => i % colCount === col)`);
  for each column emit `<div class="stream[ reverse]"><div class="stream-inner"
  style="animation-duration:${32 + col * 5}s">` containing the column's
  items duplicated twice, each as
  `<a href="…" target="_blank" rel="noopener">TITLE<small>SOURCE · TIMEAGO</small></a>`
  with `esc()` applied to title, source, and url. Re-run `render` on a
  debounced (300 ms) `resize` so column count follows the viewport.
  No CSS custom property `--intensity`, no `window.__overload`.
- `assets/style.css` — keep the `:root` palette (`--bg`, `--ink`,
  `--dim`, `--accent`), `h1`, `h2`, and footer styles, reduced-motion
  block. Delete all `body[data-mood=…]`, `.meters`/`.meter`/`.bar`,
  `.cards`/`.card`/`.intensity`/`.chips`, `.two-col`/`.theme-row`/
  `.cloud`, `.mirror`/`.moods`/`.breath`, and `body.silence` rules.
  Change `h1` to a compact size (`clamp(3rem, 10vw, 6rem)`) with a
  fixed `3s` pulse (no `--intensity` variable). Set `.streams` to
  `height: 100svh` and each `.stream` to `height: 100%`, keeping the
  top/bottom fade `mask-image`, the `fall` keyframe, and alternating
  `.stream.reverse`. Add `.stream:hover .stream-inner,
  .stream:focus-within .stream-inner { animation-play-state: paused; }`.
  Keep `.stream a` card styling (title + dim `small` sub-line).
- Data contract (unchanged, read-only for the UI): `data/news.json`
  top-level `count` and `generated_at`; each `items[]` entry's
  `title`, `url`, `source`, `published` (nullable). All other fields
  in the file are ignored.

## Edge cases

- Fetch failure or non-OK response: render `FALLBACK` headlines in
  the wall (same behavior as today, minus the analysis fallback text).
- `items` missing, not an array, or empty: show a single static
  message inside `#streams` ("Sin noticias hoy.") with no animation
  loop and no duplicated empty columns.
- Fewer items than the viewport's column count: render only
  `items.length` columns (never an empty column).
- `published: null` or unparseable: `timeAgo` falls back to `"hoy"`.
- Malicious or special characters in `title`, `source`, or `url`:
  render through the existing `esc()` helper (no `innerHTML` injection
  of raw data).
- Very long titles: allow wrapping inside the stream link; the
  duplicated-column `-50%` loop stays seamless regardless of height.
- Mobile (`<640px`): one column, full-width links, no horizontal
  overflow (`overflow-x: hidden` on `body`, as today).
- `prefers-reduced-motion: reduce`: keep the existing global rule
  collapsing animation durations so the wall is readable statically.

## Tests

- `pytest -q` passes unchanged (scraper and `data/news.json` schema
  untouched).
- Grep check: `grep -nE 'overloadBar|overloadValue|moodLabel|elapsed|themeBars|wordCloud|mirrorText|silenceBtn|MOODS|localStorage|average_overload|top_words' index.html assets/app.js assets/style.css` returns no matches.
- Manual: serve with `python3 -m http.server 8000`, open
  `http://localhost:8000`, confirm the header + falling wall + footer
  only, that every `data/news.json` headline appears in the wall, and
  that columns fall continuously and pause on hover.
- Manual: resize the browser across 1024px and 640px and confirm
  4 → 2 → 1 columns with no empty columns.
- Manual: temporarily rename `data/news.json` (or block the request)
  and reload — fallback headlines fall in the wall instead of a blank
  page; restore the file afterwards.
- Manual: with the OS/browser set to reduced motion, confirm streams
  are static; with a narrow phone viewport, confirm one readable
  column with no horizontal scroll.

## Open questions

- Should the header sit above the wall (decided here) or overlay the
  top of the wall so the page is exactly one viewport with no scroll?
- Should the header keep the count/date line, or be title-only for
  maximum "art of a lot of information"?
- Should stream headlines remain clickable links to the original
  articles (decided here), or pure non-interactive art?
- Is one column on mobile enough density, or should phones show two
  narrower columns?
- Should a later, separate change stop the scraper from computing
  `themes`/`top_words`/`overload`/`mood`/`reflection` at all, since
  the UI no longer reads them?
