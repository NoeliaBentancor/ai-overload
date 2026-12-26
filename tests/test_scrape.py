import json

from scraper.scrape import (
    canonical_url, deduplicate, detect_themes, is_ai, make_item, overload_score, parse_rss,
)

RSS = b"""<?xml version="1.0"?><rss version="2.0"><channel>
<item><title>Breakthrough AI model launched</title><link>https://example.com/a?utm_source=x</link>
<pubDate>Sat, 26 Dec 2026 09:00:00 GMT</pubDate><description>&lt;p&gt;Huge news&lt;/p&gt;</description></item>
<item><title>Cooking tips for winter</title><link>https://example.com/food</link>
<pubDate>Sat, 26 Dec 2026 08:00:00 GMT</pubDate><description>Soup.</description></item>
</channel></rss>"""

ATOM = b"""<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
<entry><title>Warning: AI safety risk grows</title>
<link href="https://example.com/b"/><updated>2026-12-26T09:00:00Z</updated>
<summary>Doom and risk.</summary></entry></feed>"""


def test_parse_rss_and_atom():
    items = parse_rss(RSS, "Test")
    assert len(items) == 2 and items[0]["title"] == "Breakthrough AI model launched"
    assert items[0]["summary"] == "Huge news"
    assert items[0]["published"] == "2026-12-26T09:00:00+00:00"
    atom = parse_rss(ATOM, "Test")
    assert atom[0]["url"] == "https://example.com/b" and atom[0]["themes"]


def test_overload_and_themes():
    assert overload_score("Breakthrough revolutionary AI", None) > overload_score("Quiet note", None)
    assert "miedo y ética" in detect_themes("Warning: AI safety risk")
    assert "agentes" in detect_themes("New autonomous agent released")
    assert 15 <= overload_score("anything", None) <= 98


def test_is_ai_and_dedup():
    assert is_ai("OpenAI launches new GPT model") and not is_ai("Local football results")
    a = make_item("T", "https://example.com/a?utm_source=x", "S", None, "")
    b = make_item("T2", "https://example.com/a", "S", None, "")
    assert len(deduplicate([a, b])) == 1
    assert canonical_url("https://example.com/a/?utm_campaign=z#frag") == "https://example.com/a"


def test_make_item_shape():
    item = make_item("AI agents are here", "https://example.com/x", "S", None, "sum")
    assert set(item) == {"id", "title", "url", "source", "published", "summary", "themes", "overload"}
    assert json.dumps(item)  # serializable
