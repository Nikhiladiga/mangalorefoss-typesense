#!/usr/bin/env python3
"""Build data/movies.jsonl (Hindi films) from Wikidata (CC0) + English Wikipedia plots (CC BY-SA 4.0).

Standard library only. Run: python3 data/build_movies.py
Raw HTTP responses are cached under data/.cache/ so reruns are fast.
"""
import hashlib
import http.client
import json
import re
import statistics
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
CACHE = HERE / ".cache"
OUT = HERE / "movies.jsonl"
UA = "MangaloreFOSS-Typesense-demo/1.0 (https://github.com/typesense; dataset builder)"
SPARQL = "https://query.wikidata.org/sparql"
WD_API = "https://www.wikidata.org/w/api.php"
WP_API = "https://en.wikipedia.org/w/api.php"
WORKERS = 4
MAX_CAST = 8
MIN_WORDS, MAX_WORDS = 40, 600
PLOT_SECTIONS = ["Plot", "Synopsis", "Premise", "Storyline", "Summary"]
MUST_HAVE = [
    "Sultan", "Dangal", "Andhadhun", "Lagaan", "Sholay", "Dilwale Dulhania Le Jayenge", "3 Idiots", "PK",
    "Bajrangi Bhaijaan", "Chak De! India", "Taare Zameen Par", "Gangs of Wasseypur", "Zindagi Na Milegi Dobara",
    "Queen", "Kabhi Khushi Kabhie Gham...",
]
GENERIC_GENRES = {"film", "feature film", "fiction film", "genre film", "hindi film", "indian film", "bollywood"}


def fetch(url, data=None, kind="misc"):
    """GET/POST with on-disk cache, polite retries on 429/5xx and Wikimedia maxlag."""
    key = hashlib.sha1((url + "\n" + (data or "")).encode()).hexdigest()
    path = CACHE / kind / f"{key}.json"
    if path.exists():
        return json.loads(path.read_text())
    body = data.encode() if data is not None else None
    headers = {"User-Agent": UA, "Accept": "application/json"}
    if body is not None:
        headers["Content-Type"] = "application/x-www-form-urlencoded"
    for attempt in range(8):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, body, headers), timeout=120) as r:
                parsed = json.loads(r.read())
            if isinstance(parsed, dict) and parsed.get("error", {}).get("code") == "maxlag":
                time.sleep(5 * (attempt + 1))
                continue
            if isinstance(parsed, dict) and "error" in parsed:
                raise RuntimeError(f"API error {parsed['error']} for {url}")
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(parsed))
            return parsed
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504):
                raise
            wait = int(e.headers.get("Retry-After") or 0) or 2 ** attempt * 2
        except (OSError, http.client.HTTPException, json.JSONDecodeError) as e:  # resets mid-read are not URLError
            wait = 2 ** attempt * 2
            print(f"  retry ({e}) {url[:80]}", file=sys.stderr)
        time.sleep(min(wait, 120))
    raise RuntimeError(f"giving up on {url}")


def sparql(query):
    return fetch(SPARQL, urllib.parse.urlencode({"query": query, "format": "json"}), "sparql")["results"]["bindings"]


# One light query. Heavier per-film facts come from wbgetentities (a GROUP_CONCAT join exceeds the 60s WDQS limit).
FILMS_QUERY = """
SELECT ?film ?title ?sl (MIN(YEAR(?d)) AS ?year) WHERE {
  ?film wdt:P31 wd:Q11424; wdt:P364 wd:Q1568; wdt:P577 ?d; wikibase:sitelinks ?sl.
  ?article schema:about ?film; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?title.
} GROUP BY ?film ?title ?sl HAVING (MIN(YEAR(?d)) >= 1950)
"""


def norm_genre(label):
    g = label.strip()
    g = re.sub(r"\s+(film|movie|cinema)s?$", "", g, flags=re.I)
    if not g or label.lower() in GENERIC_GENRES or g.lower() in GENERIC_GENRES:
        return None
    return g[0].upper() + g[1:]


def log(msg):
    print(msg, file=sys.stderr, flush=True)


def wbgetentities(ids, props, kind):
    """Yield entity dicts for ids, 50 per request, WORKERS requests at a time."""
    def one(batch):
        q = urllib.parse.urlencode({"action": "wbgetentities", "ids": "|".join(batch), "props": props,
                                    "languages": "en", "format": "json", "maxlag": 5})
        return fetch(f"{WD_API}?{q}", kind=kind)["entities"]

    batches = [ids[i:i + 50] for i in range(0, len(ids), 50)]
    with ThreadPoolExecutor(WORKERS) as pool:
        for i, entities in enumerate(pool.map(one, batches), 1):
            if i % 4 == 0 or i == len(batches):  # every 200 ids
                log(f"  {kind}: {min(i * 50, len(ids))}/{len(ids)}")
            yield from entities.items()


def claim_ids(ent, prop):
    """Item QIDs of a property in Wikidata statement order, deduped."""
    out = []
    for c in ent.get("claims", {}).get(prop, []):
        v = c["mainsnak"].get("datavalue", {}).get("value", {})
        if isinstance(v, dict) and v.get("id") and v["id"] not in out:
            out.append(v["id"])
    return out


def en_label(ent):
    return ent.get("labels", {}).get("en", {}).get("value")


def select_films():
    films = {}
    for r in sparql(FILMS_QUERY):
        qid = r["film"]["value"].rsplit("/", 1)[1]
        title = r["title"]["value"]
        films[qid] = {
            "id": qid,
            "title": re.sub(r"\s*\([^)]*film\)$", "", title),  # replaced by the English label below
            "year": int(r["year"]["value"]),
            "_enwiki": title,
            "wikipedia_url": "https://en.wikipedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_"), safe="()!,'"),
            "popularity": int(r["sl"]["value"]),
        }
    log(f"  SPARQL: {len(films)} films")

    for qid, ent in wbgetentities(sorted(films), "claims|labels", "wbfilms"):
        f = films[qid]
        f["title"] = en_label(ent) or f["title"]
        f["_genres"], f["_directors"] = claim_ids(ent, "P136"), claim_ids(ent, "P57")
        f["_cast"] = claim_ids(ent, "P161")

    refs = sorted({q for f in films.values() for k in ("_genres", "_directors", "_cast") for q in f.get(k, [])})
    labels = {q: en_label(ent) for q, ent in wbgetentities(refs, "labels", "wblabels")}

    for f in films.values():
        names = lambda k: [labels[q] for q in f.get(k, []) if labels.get(q)]
        genres = []
        for g in names("_genres"):
            n = norm_genre(g)
            if n and n not in genres:
                genres.append(n)
        f["genres"] = sorted(genres)
        f["directors"] = names("_directors")
        f["cast"] = names("_cast")[:MAX_CAST]
    return films


HEADING = re.compile(r"^(={2,6})\s*(.+?)\s*\1\s*$", re.M)


def plot_section(text):
    heads = [(m.start(), m.end(), len(m.group(1)), m.group(2).strip()) for m in HEADING.finditer(text)]
    for want in PLOT_SECTIONS:
        for i, (_, end, level, name) in enumerate(heads):
            if name.lower() != want.lower() and not name.lower().startswith(want.lower() + " "):
                continue
            stop = next((h[0] for h in heads[i + 1:] if h[2] <= level), len(text))
            body = HEADING.sub(" ", text[end:stop])  # drop sub-headings, keep their text
            if body.strip():
                return body
    return None


def clean(text):
    text = re.sub(r"\[(?:\d+|[a-z]|citation needed|note \d+)\]", "", text, flags=re.I)
    return re.sub(r"\s+", " ", text).strip()


def truncate(text, limit=MAX_WORDS):
    words = text.split()
    if len(words) <= limit:
        return text
    cut = " ".join(words[:limit])
    end = max(cut.rfind(". "), cut.rfind("! "), cut.rfind("? "), cut.rfind(".\" "))
    if cut.endswith((".", "!", "?")):
        return cut
    return cut[:end + 1] if end > 0 else cut


def fetch_plot(title):
    q = urllib.parse.urlencode({"action": "query", "prop": "extracts", "explaintext": 1, "redirects": 1,
                                "format": "json", "maxlag": 5, "titles": title})
    pages = fetch(f"{WP_API}?{q}", kind="extracts").get("query", {}).get("pages", {})
    text = next(iter(pages.values()), {}).get("extract") or ""
    section = plot_section(text)
    return truncate(clean(section)) if section else None


def main():
    log("Selecting films from Wikidata")
    films = select_films()
    log("Fetching Wikipedia plots")
    items = list(films.values())
    no_plot = too_short = 0
    written = []
    with ThreadPoolExecutor(WORKERS) as pool:
        for i, (f, plot) in enumerate(zip(items, pool.map(lambda f: fetch_plot(f["_enwiki"]), items)), 1):
            if i % 200 == 0:
                log(f"  plots: {i}/{len(items)}")
            if not plot:
                no_plot += 1
                continue
            if len(plot.split()) < MIN_WORDS:
                too_short += 1
                continue
            f["plot"] = plot
            written.append(f)

    keys = ["id", "title", "year", "genres", "directors", "cast", "plot", "wikipedia_url", "popularity"]
    written.sort(key=lambda f: (-f["popularity"], f["id"]))
    with OUT.open("w", encoding="utf-8") as out:
        for f in written:
            out.write(json.dumps({k: f[k] for k in keys}, ensure_ascii=False) + "\n")

    print("\nMust-have films:")
    by_title = {}
    for f in written:  # sorted by popularity, so first hit is the best-known film with that title
        by_title.setdefault(f["title"].lower(), f)
    for f in written:  # some English labels are translations, so also match the article title
        by_title.setdefault(re.sub(r"\s*\([^)]*\)$", "", f["_enwiki"]).lower(), f)
    missing = []
    for t in MUST_HAVE:
        f = by_title.get(t.lower()) or by_title.get(t.rstrip(".").lower())
        if f:
            print(f"  {t} ({f['year']}): {' '.join(f['plot'].split()[:25])}")
        else:
            missing.append(t)
            print(f"  {t}: MISSING")

    print(f"\nFilms selected: {len(films)}")
    print(f"Written:        {len(written)} -> {OUT}")
    print(f"Skipped:        {no_plot} no plot section, {too_short} plot < {MIN_WORDS} words")
    if written:
        print(f"Median plot words: {statistics.median(len(f['plot'].split()) for f in written):.0f}")
    print(f"Must-have missing: {', '.join(missing) or 'none'}")


def _selftest():
    assert norm_genre("drama film") == "Drama" and norm_genre("action film") == "Action"
    assert norm_genre("romance film") == "Romance" and norm_genre("film") is None
    t = "Intro.\n\n== Plot ==\nA man[1] goes.\n\n=== Part ===\nHe returns.\n\n== Cast ==\nX"
    assert clean(plot_section(t)) == "A man goes. He returns.", clean(plot_section(t))
    assert truncate("One two. Three four five.", 4) == "One two."


if __name__ == "__main__":
    _selftest()
    main()
