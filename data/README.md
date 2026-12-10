# Hindi film dataset

`movies.jsonl` holds Hindi-language films (1950 onward) for the Typesense demo. Each line is one JSON
document that matches `schema.json`. Typesense can generate the `embedding` field at import time.

`movies-embedded.jsonl` is the same films with `embedding` already filled in, computed with the model
`schema.json` names (Typesense's built-in `ts/gte-small`). Importing it takes seconds instead of
minutes, because Typesense keeps a vector a document already has. Rebuild it with
`node data/embed-movies.mjs` after `movies.jsonl` or the model changes.

## Sources and licenses

| Data | Source | License |
|------|--------|---------|
| Facts: title, year, genres, directors, cast, popularity | [Wikidata](https://www.wikidata.org/) | CC0 1.0 |
| `plot` text | English Wikipedia "Plot" sections (fallback: Synopsis, Premise, Storyline, Summary) | CC BY-SA 4.0 |

Each record's `wikipedia_url` is the attribution for its plot text. Because the file contains
CC BY-SA text, **`movies.jsonl` as a whole is licensed CC BY-SA 4.0**. Changes made to the plot text:
whitespace and footnote markers are removed, and plots over 600 words are cut at a sentence boundary.

## Rebuild

```sh
python3 data/build_movies.py
```

Python standard library only. The script:

1. Selects films with one SPARQL query: instance of film (Q11424), original language Hindi (Q1568),
   earliest publication date (P577) in 1950 or later, and an English Wikipedia article.
2. Reads genres (P136), directors (P57) and cast (P161) from the Wikidata API (`wbgetentities`,
   50 items per request). Cast keeps Wikidata statement order, maximum 8.
3. Resolves those items to English labels. Genre labels are normalised ("drama film" -> "Drama"),
   and generic labels such as "film" are dropped.
4. Fetches each article's plain-text extract and keeps plots of 40 words or more.

Requests use a descriptive User-Agent, at most 4 at a time, `maxlag=5`, and back off on 429/5xx.
Raw responses are cached in `data/.cache/` (gitignored), so a rerun is fast. Delete the cache to
fetch fresh data.

## Fields

| Field | Type | Notes |
|-------|------|-------|
| `id` | string | Wikidata QID, unique |
| `title` | string | Wikidata English label (not the disambiguated article title) |
| `year` | int32 | Earliest P577 year |
| `genres` | string[] | May be empty |
| `directors` | string[] | May be empty |
| `cast` | string[] | Up to 8, Wikidata order. May be empty |
| `plot` | string | 40 to 600 words |
| `wikipedia_url` | string | Source article, also the attribution |
| `popularity` | int32 | Number of Wikimedia sitelinks |

## Stats (last build, 2026-10-22)

| | Count |
|---|---|
| Films selected (Wikidata) | 5,931 |
| Written to `movies.jsonl` | 4,585 |
| Skipped: no plot section | 1,088 |
| Skipped: plot under 40 words | 258 |
| Median plot length | 276 words |
| Years covered | 1950 to 2026 |

Known gaps:

- *Gangs of Wasseypur* (Q21001632) is not in the selection. Its P31 is Q127402430, not film (Q11424).
  *Gangs of Wasseypur – Part 2* is in the file.
- 258 records use an English label that is not the article title. Some are translations, for example
  *Kabhi Khushi Kabhie Gham* has the label "Sometimes Happiness Sometimes Sadness...".
- Some records have no genres (1,537), directors (372) or cast (471) on Wikidata.
