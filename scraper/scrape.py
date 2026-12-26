"""AI Overload — scraper diario de noticias de IA. Solo stdlib.

Fuentes: Hacker News API + feeds RSS (ver scraper/sources.json).
Salida: data/news.json (+ archivo histórico en data/history/YYYY-MM-DD.json).

Cada noticia recibe un score de sobrecarga (0-100) por señales de hype /
alarma en el titular, y temas detectados por palabras clave. La página
estática consume data/news.json y convierte ese volumen en experiencia:
un muro de titulares que no para.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from collections import Counter
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
USER_AGENT = "ai-overload-bot/1.0 (+https://github.com/NoeliaBentancor/ai-overload)"
AI_KEYWORDS = ("ai", "artificial intelligence", "llm", "gpt", "openai", "anthropic",
               "claude", "deepmind", "gemini", "hugging", "neural", "machine learning",
               "robot", "agentic", "agent", "model", "chatbot")
THEMES: dict[str, tuple[str, ...]] = {
    "avances": ("breakthrough", "launch", "release", "new model", "open source", "unveils", "announces"),
    "regulación": ("regulation", "ban", "law", "policy", "copyright", "eu ", "european union"),
    "agentes": ("agent", "agentic", "autonomous", "workflow"),
    "dinero": ("funding", "billion", "startup", "valuation", "invest", "acquisition"),
    "miedo y ética": ("safety", "risk", "doom", "bias", "surveillance", "replace", "warning",
                      "existential", "jobs", "unemployment", "ethic"),
    "robótica": ("robot", "humanoid", "embodiment"),
    "modelos": ("model", "llm", "training", "inference", "gpu", "chip"),
}
HYPE_WORDS = ("breakthrough", "revolutionary", "stunning", "shocking", "massive", "huge",
              "never", "first", "unprecedented", "game-changer", "game changer")
DOOM_WORDS = ("warning", "doom", "risk", "danger", "existential", "banned", "ban")
STOPWORDS = set("""the a an and or of to in for with its it is are was were on at by as from
new ai ia de la el en y que un una por con para los las del las este esta esto como mas
per its our this that these those will would can have has are""".split())


def fetch(url: str, timeout: int = 25) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def strip_html(text: str) -> str:
    return re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", " ", text or ""))).strip()


def parse_date(raw: str | None) -> str | None:
    if not raw:
        return None
    try:
        return parsedate_to_datetime(raw).astimezone(timezone.utc).isoformat()
    except (TypeError, ValueError, OverflowError):
        pass
    try:
        return datetime.fromisoformat(raw.replace("Z", "+00:00")).astimezone(timezone.utc).isoformat()
    except ValueError:
        return None


def _text(elem: ET.Element, tag: str, ns: dict | None = None) -> str:
    found = elem.find(tag, ns or {})
    return (found.text or "").strip() if found is not None else ""


def parse_rss(data: bytes, source: str) -> list[dict]:
    """RSS 2.0 y Atom, sin dependencias."""
    root = ET.fromstring(data)
    atom = {"a": "http://www.w3.org/2005/Atom", "c": "http://purl.org/rss/1.0/modules/content/"}
    items: list[dict] = []
    nodes = root.findall(".//item") or root.findall(".//a:entry", atom)
    for node in nodes:
        if node.tag.endswith("entry"):
            title = _text(node, "a:title", atom)
            link_el = node.find("a:link", atom)
            link = link_el.get("href", "") if link_el is not None else ""
            published = parse_date(_text(node, "a:updated", atom) or _text(node, "a:published", atom))
            summary = strip_html(_text(node, "a:summary", atom) or _text(node, "a:content", atom))
        else:
            title = _text(node, "title")
            link = _text(node, "link")
            published = parse_date(_text(node, "pubDate") or _text(node, "dc:date",
                                   {"dc": "http://purl.org/dc/elements/1.1/"}))
            summary = strip_html(_text(node, "description") or _text(node, "c:encoded", atom))
        if title and link.startswith("http"):
            items.append(make_item(title, link, source, published, summary))
    return items


def fetch_hackernews(limit: int = 80) -> list[dict]:
    ids = json.loads(fetch("https://hacker-news.firebaseio.com/v0/topstories.json"))[:limit]
    items: list[dict] = []
    for item_id in ids:
        try:
            story = json.loads(fetch(
                f"https://hacker-news.firebaseio.com/v0/item/{item_id}.json"))
        except Exception:
            continue
        title, url = story.get("title", ""), story.get("url", "")
        if story.get("type") != "story" or not title or not url or not is_ai(title):
            continue
        published = datetime.fromtimestamp(story["time"], tz=timezone.utc).isoformat() \
            if story.get("time") else None
        items.append(make_item(title, url, "Hacker News", published,
                               f"{story.get('score', 0)} puntos · {story.get('descendants', 0)} comentarios"))
    return items


def is_ai(title: str) -> bool:
    low = title.lower()
    return any(k in low for k in AI_KEYWORDS)


def detect_themes(title: str) -> list[str]:
    low = title.lower()
    return [name for name, words in THEMES.items() if any(w in low for w in words)]


def overload_score(title: str, published: str | None) -> int:
    low = title.lower()
    score = 35 + 8 * min(sum(1 for w in HYPE_WORDS if w in low), 4)
    if any(w in low for w in DOOM_WORDS):
        score += 10
    score += 3 * len(detect_themes(title))
    try:
        if published and datetime.fromisoformat(published) > datetime.now(timezone.utc) \
                - __import__("datetime").timedelta(hours=24):
            score += 5
    except ValueError:
        pass
    return max(15, min(98, score))


def canonical_url(url: str) -> str:
    parsed = urllib.parse.urlparse(url)
    query = [(k, v) for k, v in urllib.parse.parse_qsl(parsed.query)
             if not k.lower().startswith("utm_")]
    return urllib.parse.urlunparse(parsed._replace(query=urllib.parse.urlencode(query),
                                                   fragment="", path=parsed.path.rstrip("/")))


def make_item(title: str, url: str, source: str, published: str | None, summary: str) -> dict:
    return {
        "id": hashlib.sha256(canonical_url(url).encode()).hexdigest()[:12],
        "title": strip_html(title),
        "url": url,
        "source": source,
        "published": published,
        "summary": summary[:240],
        "themes": detect_themes(title),
        "overload": overload_score(title, published),
    }


def deduplicate(items: list[dict]) -> list[dict]:
    seen: set[str] = set()
    unique: list[dict] = []
    for item in items:
        key = canonical_url(item["url"])
        if key not in seen:
            seen.add(key)
            unique.append(item)
    return unique


def top_words(items: list[dict], n: int = 20) -> list[dict]:
    counts: Counter[str] = Counter()
    for item in items:
        for word in re.findall(r"[a-záéíóúñ]{4,}", item["title"].lower()):
            if word not in STOPWORDS:
                counts[word] += 1
    return [{"word": w, "count": c} for w, c in counts.most_common(n) if c > 1]


def mood_of_day(avg: float) -> str:
    return "abrumadora" if avg >= 68 else "ruidosa" if avg >= 55 else "movida" if avg >= 45 else "tranquila"


def build_reflection(count: int, avg: float, themes: list[dict]) -> str:
    top = ", ".join(t["theme"] for t in themes[:3]) or "noticias"
    return (f"Hoy aparecieron {count} señales de IA en las fuentes que miramos. "
            f"El día está dominado por: {top}. "
            f"Si sentís ruido, cansancio o euforia, no es solo tu cabeza: "
            f"es el volumen del mundo. El feed no espera a que termines de leer.")


def scrape(config_path: Path, limit: int = 40) -> dict:
    config = json.loads(config_path.read_text())
    all_items: list[dict] = []
    for feed in config.get("feeds", []):
        try:
            all_items += parse_rss(fetch(feed["url"]), feed["name"])
            print(f"  ✓ {feed['name']}")
        except Exception as exc:  # una fuente caída no frena al resto
            print(f"  ⚠️ {feed['name']}: {exc}", file=sys.stderr)
    hn = config.get("hackernews", {})
    if hn.get("type") == "hackernews":
        try:
            all_items += fetch_hackernews(int(hn.get("limit", 80)))
            print("  ✓ Hacker News")
        except Exception as exc:
            print(f"  ⚠️ Hacker News: {exc}", file=sys.stderr)

    items = sorted(deduplicate(all_items),
                   key=lambda i: i["published"] or "", reverse=True)[:limit]
    if not items:
        raise SystemExit("Sin noticias: todas las fuentes fallaron. No se sobrescribe data/news.json.")
    avg = round(sum(i["overload"] for i in items) / len(items), 1)
    theme_counts = Counter(t for i in items for t in i["themes"])
    themes = [{"theme": t, "count": c} for t, c in theme_counts.most_common(8)]
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "count": len(items),
        "average_overload": avg,
        "mood": mood_of_day(avg),
        "themes": themes,
        "top_words": top_words(items),
        "reflection": build_reflection(len(items), avg, themes),
        "items": items,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Scrape diario de noticias de IA")
    parser.add_argument("--config", default=str(ROOT / "scraper" / "sources.json"))
    parser.add_argument("--out", default=str(ROOT / "data" / "news.json"))
    parser.add_argument("--limit", type=int, default=40)
    args = parser.parse_args()

    print("Scrapeando…")
    payload = scrape(Path(args.config), args.limit)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, ensure_ascii=False, indent=2))
    history = out.parent / "history" / f"{datetime.now(timezone.utc).date()}.json"
    history.parent.mkdir(exist_ok=True)
    history.write_text(json.dumps(payload, ensure_ascii=False, indent=2))
    print(f"✅ {payload['count']} noticias · sobrecarga media {payload['average_overload']} "
          f"({payload['mood']}) → {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
