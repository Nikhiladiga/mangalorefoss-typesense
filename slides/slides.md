---
title: When a Search Box Becomes a Search Engine
favicon: /favicon.png
info: Building full-text search from PostgreSQL to Typesense · MangaloreFOSS technical workshop
theme: none
colorSchema: light
canvasWidth: 960
aspectRatio: 16/9
transition: fade
fonts:
  provider: none
  sans: Plus Jakarta Sans Variable
  mono: Fira Code
defaults:
  layout: deck
layout: deck
tone: blue
eyebrow: MangaloreFOSS · Technical workshop
footLeft: 'Presenter: Nikhil Adiga'
footRight: Open source conference · Mangalore, India
stars:
  - { shape: sparkle, x: 846, y: 34, size: 66 }
  - { shape: star, x: 590, y: 70, size: 34, spin: 30, reverse: true }
  - { shape: burst, x: 860, y: 392, size: 48, spin: 40 }
---

<div class="grid grid-cols-[1.7fr_1fr] gap-10 items-center flex-1">
  <div class="stagger">
    <h1 class="hero">When a Search Box Becomes a <span class="block">Search Engine</span></h1>
    <p class="lede mt-6">Building full-text search from PostgreSQL to Typesense</p>
  </div>
  <div class="stagger">
    <div class="search float"><span class="icon" /><TypeLoop :words="['dilwale dulhaniya', 'dilwale dulhania']" /></div>
    <p class="mt-4 ml-2 text-[17px] leading-snug"><mark>Dilwale Dulhania</mark> Le Jayenge (1995)</p>
  </div>
</div>

---
tone: lime
eyebrow: The starting point
---

# We just need a search box

<div class="grid grid-cols-2 gap-10 items-center flex-1">
  <div class="stagger">
    <div class="search lift"><span class="icon" /><span class="muted">Search movies…</span><span class="caret" /></div>
    <p class="mt-7 text-[24px] leading-snug font-semibold text-[var(--fg)]">“Users should be able to search our movies.”</p>
  </div>
  <div class="grid grid-cols-2 gap-3 stagger mono text-[13px]">
    <div class="field"><b>title</b><span>text</span></div>
    <div class="field"><b>cast</b><span>text[]</span></div>
    <div class="field"><b>directors</b><span>text[]</span></div>
    <div class="field"><b>genres</b><span>text[]</span></div>
    <div class="field"><b>year</b><span>integer</span></div>
    <div class="field"><b>popularity</b><span>integer</span></div>
    <div class="field col-span-2"><b>plot</b><span>text</span></div>
  </div>
</div>

<style>
.field { display: flex; justify-content: space-between; padding: 10px 14px; border-radius: 8px; border: 2px solid var(--hard); background: var(--paper); box-shadow: var(--shadow-sm); color: var(--hard); }
.field span { opacity: 0.6; }
</style>

---
eyebrow: Step 1
footLeft: This is a perfectly reasonable place to start.
footRight: ILIKE + wildcard
---

# Ask PostgreSQL

<div class="grid grid-cols-[1.5fr_1fr] gap-12 items-center flex-1">
<div class="panel">
<div class="panel-bar"><i /><i />MOVIES.SQL</div>

```sql
SELECT *
FROM movies
WHERE title ILIKE '%sultan%';
```

</div>
  <div class="flow vertical w-[180px] mx-auto stagger">
    <span class="chip">Browser</span>
    <span class="link" style="--n:0" />
    <span class="chip">Backend</span>
    <span class="link" style="--n:1" />
    <span class="chip hot">PostgreSQL</span>
  </div>
</div>

---
eyebrow: Under the query
---

# What is PostgreSQL actually doing?

<div class="grid grid-cols-[1.3fr_1fr] gap-10 items-center flex-1">
  <div class="panel">
    <div class="panel-bar"><i /><i />EXPLAIN ANALYZE</div>
    <pre class="plain"><span class="accent">Seq Scan on movies</span>
  Filter: (title ~~* '%sultan%')
  Rows Removed by Filter: …
  Planning Time: …
  Execution Time: …</pre>
    <div class="scan" />
  </div>
  <div class="stagger">
    <p class="lede">The database checks rows and applies the filter. Whether that matters depends on scale and expectations.</p>
    <div class="scale mt-7"><span class="bar grow-x" style="width:6%" /><b>10</b><em>rows · fine</em></div>
    <div class="scale"><span class="bar grow-x" style="width:38%" /><b>10,000</b><em>rows · probably fine</em></div>
    <div class="scale hot"><span class="bar grow-x" style="width:100%" /><b>1,000,000+</b><em>rows · worth thinking about</em></div>
  </div>
</div>

<style>
.scale { display: grid; grid-template-columns: 1fr; margin-top: 12px; }
.scale .bar { height: 12px; border: 2px solid var(--hard); border-radius: 3px; background: var(--fg); animation-delay: 0.8s; }
.scale.hot .bar { background: var(--pink-soft); }
.scale b { margin-top: 6px; font: 600 20px/1 var(--mono); color: var(--fg); }
.scale.hot b { color: var(--pink-soft); }
.scale em { font-style: normal; font-size: 12px; opacity: 0.75; margin-top: 3px; }
</style>

---
tone: lime
eyebrow: Better PostgreSQL search
footLeft: PostgreSQL is capable.
footRight: How much search infrastructure do we want to build ourselves?
---

# PostgreSQL can do much better

<div class="grid grid-cols-[1fr_1.7fr] gap-12 items-center flex-1">
  <div class="flow vertical w-[200px] mx-auto stagger">
    <span class="chip">ILIKE</span>
    <span class="link" style="--n:0" />
    <span class="chip">pg_trgm</span>
    <span class="link" style="--n:1" />
    <span class="chip">GIN / GiST index</span>
    <span class="link" style="--n:2" />
    <span class="chip hot">similarity()</span>
  </div>
<div class="panel">
<div class="panel-bar"><i /><i />PG_TRGM</div>

```sql
CREATE EXTENSION pg_trgm;

CREATE INDEX movies_title_trgm
  ON movies
  USING gin (title gin_trgm_ops);

-- Bitmap Index Scan …
```

</div>
</div>

---
eyebrow: Product requirements
---

# Then comes “just one more thing”

<div class="grid grid-cols-4 gap-x-4 gap-y-4 mt-auto mb-auto stagger reqs">
  <div><b>01</b>Search title</div>
  <div><b>02</b>Search cast</div>
  <div><b>03</b>Search plot</div>
  <div><b>04</b>Handle typos</div>
  <div><b>05</b>Rank title above plot</div>
  <div><b>06</b>Autocomplete</div>
  <div><b>07</b>Highlight matching text</div>
  <div><b>08</b>Filter by genre</div>
  <div><b>09</b>Filter by year</div>
  <div><b>10</b>Sort by popularity</div>
  <div><b>11</b>Facets</div>
  <div><b>12</b>Stay fast as data grows</div>
</div>

<style>
.reqs > div { display: flex; gap: 10px; align-items: baseline; padding: 14px 14px 13px; border: 2px solid var(--hard); border-radius: 8px; background: var(--paper); box-shadow: var(--shadow-sm); font-size: 15px; font-weight: 600; color: var(--hard); }
.reqs b { font: 600 12px/1 var(--mono); color: var(--pink); }
</style>

---
eyebrow: The turning point
stars:
  - { shape: sparkle, x: 846, y: 40, size: 58 }
---

<h1 class="hero">At some point, search becomes a subsystem</h1>

<div class="stairs stagger">
  <div style="--s:0"><span>ILIKE</span></div>
  <div style="--s:1"><span>pg_trgm</span></div>
  <div style="--s:2"><span>GIN indexes</span></div>
  <div style="--s:3"><span>ranking logic</span></div>
  <div style="--s:4"><span>typo tolerance</span></div>
  <div style="--s:5"><span>autocomplete</span></div>
  <div style="--s:6"><span>facets</span></div>
  <div style="--s:7" class="top lift"><span>search infrastructure</span></div>
</div>

<p class="lede mt-auto mb-4">A dedicated search engine starts to make sense here.</p>

<style>
.stairs { display: flex; align-items: flex-end; gap: 8px; height: 150px; margin-top: 18px; }
.stairs > div { flex: 1; height: calc(34px + var(--s) * 16px); border: 2.5px solid var(--hard); border-bottom: 0; background: var(--lime); border-radius: 6px 6px 0 0; padding: 6px 6px 0; }
.stairs span { font: 600 12px/1.25 var(--mono); color: var(--hard); }
.stairs > .top { background: var(--pink); }
.stairs > .top span { color: var(--paper); }
</style>

---
tone: lime
eyebrow: A dedicated search engine
footLeft: HTTP in · ranked JSON out
footRight: typesense.org
stars:
  - { shape: burst, x: 790, y: 44, size: 84, spin: 36 }
  - { shape: sparkle, x: 712, y: 52, size: 36, reverse: true }
---

<h1 class="hero">Typesense</h1>
<p class="lede mt-3">An open-source search engine for fast, typo-tolerant search experiences.</p>

<div class="grid grid-cols-[1fr_0.95fr_1fr_1.15fr] gap-4 mt-6 stagger origin">
  <div><i>What</i><b>A search engine in C++</b><span>Open source (GPL-3.0). Keeps the index in RAM and ships as one binary.</span></div>
  <div><i>When</i><b>2015</b><span>Nights-and-weekends side project. Open-sourced in 2018.</span></div>
  <div><i>Who</i><b>Jason Bosco &amp;<br>Kishore Nallan</b><span>Friends since CS undergrad. Bootstrapped, no VC.</span></div>
  <div><i>Why</i><b>Search felt needlessly hard</b><span>Too complex to run yourself, too pricey to rent. Most apps need neither.</span></div>
</div>

<div class="flow my-auto stagger">
  <span class="chip">Application</span>
  <span class="link" style="--n:0" />
  <span class="chip hot">Typesense API</span>
  <span class="link" style="--n:1" />
  <span class="chip">Search index</span>
  <span class="link" style="--n:2" />
  <span class="chip solid">Ranked results</span>
</div>

<style>
.origin > div { display: grid; align-content: start; gap: 6px; padding: 14px 16px; border-radius: 10px; background: var(--paper); border: 2.5px solid var(--hard); box-shadow: var(--shadow-sm); color: var(--hard); }
.origin i { justify-self: start; padding: 4px 6px 3px; border-radius: 4px; background: var(--pink); border: 1.5px solid var(--hard); font: normal 600 11px/1 var(--mono); color: var(--paper); text-transform: uppercase; letter-spacing: 0.08em; }
.origin b { font-size: 19px; line-height: 1.15; }
.origin span { font-size: 13px; line-height: 1.35; opacity: 0.8; }
</style>

---
eyebrow: Search engine mindset
---

# Don’t scan every movie. Build an index.

<div class="grid grid-cols-[1fr_2fr] gap-12 items-center flex-1">
  <div class="stagger">
    <p class="mono text-[12px] tracking-widest uppercase muted">Database mindset</p>
    <div class="flow vertical w-[170px] mt-3">
      <span class="chip">Rows</span>
      <span class="link" style="--n:0" />
      <span class="chip">inspect values</span>
    </div>
  </div>
  <div class="index stagger">
    <div><b>wrestler</b><span class="link" style="--n:0" /><code>[Dangal, Sultan, Mary Kom, …]</code></div>
    <div><b>alien</b><span class="link" style="--n:1" /><code>[PK, Koi... Mil Gaya, …]</code></div>
    <div><b>pianist</b><span class="link" style="--n:2" /><code>[Andhadhun, Ta Ra Rum Pum]</code></div>
    <div><b>cricket</b><span class="link" style="--n:3" /><code>[Lagaan, Chennai Express, …]</code></div>
    <div class="muted"><b>terms</b><span class="link" style="--n:4" /><code>documents</code></div>
  </div>
</div>

<style>
.index > div { display: flex; align-items: center; padding: 13px 0; border-bottom: 2px solid var(--hard); font: 600 17px/1 var(--mono); }
.index > div:not(.muted) { animation: rise 0.6s var(--pop) both; }
.index b { width: 90px; color: var(--lime); }
.index code { color: var(--paper); font-weight: 400; background: none; }
.index .link { margin: 0 16px; }
</style>

---
tone: pink
eyebrow: Live workshop
footLeft: 'Follow along: mangalorefoss-typesense.netlify.app/tutorial'
footRight: Workshop half · 25-30 min
stars:
  - { shape: sparkle, x: 812, y: 44, size: 76 }
  - { shape: star, x: 720, y: 128, size: 36, spin: 30, reverse: true }
---

<h1 class="hero">Let’s build it</h1>
<p class="lede mt-3">PostgreSQL → Typesense → Search UI</p>

<div class="grid grid-cols-3 gap-6 my-auto stagger">
  <div class="step"><i>01</i><b>Docker</b><span>run the server</span></div>
  <div class="step"><i>02</i><b>API</b><span>create + import</span></div>
  <div class="step"><i>03</i><b>JavaScript</b><span>search + render</span></div>
</div>

<style>
.step { display: grid; gap: 6px; padding: 18px 20px; border-radius: 12px; background: var(--paper); border: 2.5px solid var(--hard); box-shadow: var(--shadow); }
.step i { justify-self: start; padding: 4px 6px 3px; border-radius: 4px; background: var(--lime); border: 1.5px solid var(--hard); font: normal 600 12px/1 var(--mono); color: var(--hard); }
.step b { font-size: 26px; color: var(--hard); }
.step span { font: 13px/1 var(--mono); color: var(--hard); opacity: 0.75; }
</style>

---
tone: lime
eyebrow: 1 · Server
footLeft: Port 8108 · CORS enabled for the local Vite app
footRight: Restrict CORS origins in production.
---

# Start a Typesense server

<div class="grid grid-cols-[1.7fr_1fr] gap-10 items-center flex-1">
<div class="panel">
<div class="panel-bar"><i /><i />TERMINAL</div>
<pre class="plain cmd"><span class="accent">docker</span> <span>run -d</span> <span>--name typesense</span> <span>-p 8108:8108</span> <span>-v typesense-data:/data</span> <span>typesense/typesense:30.2</span> <span>--data-dir /data</span> <span>--api-key=xyz</span> <span>--enable-cors</span></pre>
</div>
  <div class="status float"><span class="live-dot" /><div><b>running</b><span>localhost:8108</span></div></div>
</div>

<style>
.status { display: flex; align-items: center; gap: 14px; padding: 16px 20px; border-radius: 12px; border: 2.5px solid var(--hard); box-shadow: var(--shadow); background: var(--blue-deep); color: var(--lime); font-family: var(--mono); }
.status b { display: block; font-size: 16px; }
.status span { font-size: 13px; color: var(--paper); }
/* One command on one line, as in the tutorial, so it pastes into any terminal. It wraps only between arguments. */
.panel pre.cmd { white-space: normal; padding-left: calc(18px + 2ch); text-indent: -2ch; font-size: 15px; }
.cmd span { white-space: nowrap; }
</style>

---
eyebrow: 2 · Collection
footLeft: 'facet: true makes genres, year and cast available for filtering.'
footRight: 'embedding: we will come back to it.'
---

# Tell Typesense what a movie looks like

<div class="panel mt-2">
<div class="panel-bar"><i /><i />SCHEMA.JSON<span class="cmd">$ node create-collection.mjs</span></div>

```json
{
  "name": "movies",
  "fields": [
    { "name": "title",      "type": "string" },
    { "name": "year",       "type": "int32",    "facet": true },
    { "name": "genres",     "type": "string[]", "facet": true },
    { "name": "directors",  "type": "string[]", "facet": true },
    { "name": "cast",       "type": "string[]", "facet": true },
    { "name": "plot",       "type": "string" },
    { "name": "popularity", "type": "int32" },
    { "name": "embedding",  "type": "float[]",
      "embed": { "from": ["title", "cast", "plot"],
                 "model_config": { "model_name": "ts/gte-small" } } }
  ]
}
```

</div>

<style>
.panel :deep(.slidev-code) { line-height: 1.5 !important; }
.cmd { margin: -4px 0 -4px auto; padding: 3px 8px; border-radius: 4px; background: var(--hard); color: var(--lime); font: 600 11px/1 var(--mono); letter-spacing: 0.02em; }
</style>

---
eyebrow: 3 · Documents
footLeft: Typesense is an HTTP API.
footRight: Client libraries can come later.
---

# Give Typesense some data

<div class="flow mt-5 stagger">
  <span class="chip">movies.jsonl</span>
  <span class="link" style="--n:0" />
  <span class="chip hot">import.mjs</span>
  <span class="link" style="--n:1" />
  <span class="chip solid">movies collection</span>
</div>

<div class="panel mt-6">
<div class="panel-bar"><i /><i />TERMINAL</div>

```bash
# Downloads movies.jsonl from mangalorefoss-typesense.netlify.app,
# then sends it to Typesense, 500 movies per request:
# POST /collections/movies/documents/import?action=upsert
node import.mjs
```

</div>

<div class="flex items-center gap-8 mt-5">
  <div class="done"><b>✓</b>Done: 4585 movies imported, 0 failed.</div>
  <p class="mono text-[13px]">4,585 films · 1950-2026 · plots median 276 words</p>
</div>

<style>
.done { display: inline-flex; align-items: center; gap: 10px; padding: 12px 16px; border-radius: 10px; border: 2.5px solid var(--hard); box-shadow: var(--shadow-sm); background: var(--blue-deep); color: var(--lime); font: 600 14px/1 var(--mono); }
.done b { display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--hard); background: #4dff9a; color: var(--hard); font-size: 12px; }
</style>

---
tone: lime
eyebrow: 4 · Frontend
footLeft: 'Step by step: mangalorefoss-typesense.netlify.app/tutorial'
footRight: 'Code: github.com/Nikhiladiga/mangalorefoss-typesense'
---

# Build the search app

<div class="grid grid-cols-[1.4fr_1fr] gap-10 items-center flex-1">
  <div class="stagger">
    <p class="stack"><span class="chip solid">Vite</span><b>+</b><span class="chip">Vanilla JS</span></p>
    <p class="stack mt-4"><span class="chip solid">InstantSearch.js</span><b>+</b><span class="chip hot">Typesense</span></p>
    <p class="lede mt-7">No framework required for the core workshop.</p>
  </div>
  <div class="panel float">
    <div class="panel-bar"><i /><i />FILES</div>
    <pre class="plain">movies-search/
├─ index.html
├─ src/
│  ├─ main.js
│  └─ style.css
└─ package.json</pre>
  </div>
</div>

<style>
.stack { display: flex; align-items: center; gap: 12px; }
.stack b { font: 600 20px/1 var(--mono); color: var(--pink); }
</style>

---
eyebrow: The first result page
footLeft: One word hits title, cast and director fields.
footRight: Weights decide the order.
---

# Our first search

<div class="app mt-6">
  <div class="flex items-center gap-4"><div class="search flex-1"><span class="icon" /><TypeLoop :words="['sultan']" :hold="4000" /></div><b class="mono text-[13px]">46 RESULTS · 4 MS</b></div>
  <div class="grid grid-cols-3 gap-4 mt-5 stagger">
    <div class="book"><div class="cover">Sultan</div><p><mark>Sultan</mark> (2016) <em>title + plot</em></p><span>Ali Abbas Zafar · Action, Drama</span></div>
    <div class="book"><div class="cover">Dastak</div><p>Dastak (1970) <em>cast: Rehana <mark>Sultan</mark></em></p><span>Rajinder Singh Bedi</span></div>
    <div class="book"><div class="cover">Ganga Ki Saugandh</div><p>Ganga Ki Saugandh (1978) <em>director: <mark>Sultan</mark> Ahmed</em></p><span>Sultan Ahmed · Crime</span></div>
  </div>
</div>

<style>
.app { --fg: var(--blue); padding: 18px; border-radius: 14px; border: 2.5px solid var(--hard); background: var(--lime); color: var(--blue); box-shadow: 7px 7px 0 var(--hard); }
.app .search { font-size: 16px; padding: 11px 14px; }
.book { padding: 12px; border-radius: 10px; border: 2px solid var(--hard); background: var(--paper); box-shadow: var(--shadow-sm); }
.book .cover { display: grid; place-items: center; height: 74px; border-radius: 6px; border: 2px solid var(--hard); background: var(--blue); color: var(--lime); font-weight: 700; font-size: 12.5px; text-transform: uppercase; letter-spacing: 0.04em; }
.book p { margin-top: 10px; font-weight: 700; font-size: 14px; line-height: 1.35; }
.book span { display: block; margin-top: 6px; font-size: 11px; opacity: 0.75; }
.book em { display: block; font-weight: 400; font-size: 12px; }
</style>

---
tone: pink
eyebrow: Live demo cue
footLeft: typo tolerance
footRight: Try it live.
---

# What if the user can’t spell?

<div class="my-auto">
  <TypoRibbon :pairs="[['dilwale dulhaniya', 'Dilwale Dulhania'], ['sholey', 'Sholay'], ['bajrangi bhaijan', 'Bajrangi Bhaijaan'], ['taare zamin par', 'Taare Zameen Par']]" />
</div>

---
tone: lime
eyebrow: Ranking
---

# Not every field should matter equally

<div class="grid grid-cols-2 gap-12 items-center flex-1">
  <div class="stagger">
    <p class="lede">A title match should usually matter more than the same word buried in a plot.</p>
    <div class="panel mt-6">
      <div class="panel-bar"><i /><i />QUERY_BY_WEIGHTS</div>
      <pre class="plain">title:4,
cast:2,
directors:2,
plot:1</pre>
    </div>
  </div>
  <div class="weights stagger">
    <div><b>TITLE</b><span class="grow-x" style="width:100%" /><i>4</i></div>
    <div><b>CAST</b><span class="grow-x" style="width:50%" /><i>2</i></div>
    <div><b>DIRECTORS</b><span class="grow-x" style="width:50%" /><i>2</i></div>
    <div><b>PLOT</b><span class="grow-x" style="width:25%" /><i>1</i></div>
  </div>
</div>

<style>
.weights > div { display: grid; grid-template-columns: 110px 1fr 24px; align-items: center; gap: 12px; padding: 12px 0; }
.weights b { font: 600 13px/1 var(--mono); }
.weights span { height: 18px; border: 2px solid var(--hard); border-radius: 4px; background: var(--pink); box-shadow: var(--shadow-sm); animation-delay: 0.9s; }
.weights i { font: normal 600 18px/1 var(--mono); text-align: right; }
</style>

---
tone: lime
eyebrow: The user experience
---

# Search is more than matching text

<div class="grid grid-cols-[1fr_2.6fr] gap-8 mt-6 flex-1 mb-4">
  <div class="stagger">
    <div class="h-[10px] w-full bg-[var(--pink)] rounded border-2 border-[var(--hard)]" />
    <p class="mono text-[12px] font-semibold tracking-widest mt-4">BEFORE</p>
    <pre class="mono text-[17px] leading-[1.6] mt-2">SELECT *
FROM movies
WHERE title
ILIKE '%sultan%';</pre>
  </div>
  <div class="ux">
    <div class="flex items-center gap-4"><div class="search flex-1"><span class="icon" /><TypeLoop :words="['sultan']" /></div><b class="mono text-[12px]">46 RESULTS · 4 MS</b></div>
    <div class="grid grid-cols-[150px_1fr] gap-5 mt-4">
      <div class="facets">
        <b>GENRE</b><span>☐ Drama 17</span><span>☐ Action 9</span><span>☐ Crime 3</span>
        <b>YEAR</b><span>☐ 1999 4</span><span>☐ 1973 4</span><span>☐ 2012 3</span>
        <b>ACTOR</b><span>☐ Amrish Puri 4</span><span>☐ Rehana Sultan 4</span><span>☐ Amitabh Bachchan 4</span>
      </div>
      <div class="grid grid-cols-2 gap-x-5 gap-y-3 stagger hits">
        <div><p><mark>Sultan</mark> (2016)</p><span>Ali Abbas Zafar · Action, Drama</span></div>
        <div><p>Dastak (1970)</p><span>Cast: Rehana <mark>Sultan</mark></span></div>
        <div><p>Ganga Ki Saugandh (1978)</p><span>Director: <mark>Sultan</mark> Ahmed · Crime</span></div>
      </div>
    </div>
  </div>
</div>

<style>
.ux { padding: 16px; border-radius: 14px; border: 2.5px solid var(--hard); background: var(--paper); box-shadow: var(--shadow); }
.ux .search { font-size: 15px; padding: 10px 14px; }
.facets { display: grid; gap: 6px; align-content: start; font-size: 12px; padding-right: 12px; border-right: 1px solid var(--line); }
.facets b { margin-top: 6px; font: 600 11px/1 var(--mono); letter-spacing: 0.1em; color: var(--blue); }
.hits > div { padding-bottom: 10px; border-bottom: 1px solid var(--line); }
.hits p { font-weight: 700; font-size: 13.5px; line-height: 1.4; color: var(--blue); }
.hits span { display: block; margin-top: 6px; font-size: 11px; }
</style>

---
tone: pink
eyebrow: Hold that thought
footLeft: Keyword search matches words, not meaning.
footRight: We will come back to this one.
---

# Remember this one

<div class="grid grid-cols-[1.7fr_1fr] gap-10 items-center flex-1">
  <div class="weak">
    <div class="search"><span class="icon" /><TypeLoop :words="['movie where salman khan is a wrestler']" :hold="5000" /></div>
    <div class="stagger mt-4">
      <div><p>Jaan-E-Mann</p><span>cast: <mark>Salman Khan</mark></span></div>
      <div><p>Baaghi</p><span>cast: <mark>Salman Khan</mark></span></div>
      <div><p>Ishkq in Paris</p><span>cast: <mark>Salman Khan</mark></span></div>
    </div>
  </div>
  <div class="stagger">
    <p class="lede">Every hit has Salman Khan. None of them is the wrestling film.</p>
    <p class="mt-6 text-[30px] font-bold leading-tight text-[var(--paper)]">We will come back to this.</p>
  </div>
</div>

<style>
.weak { padding: 16px; border-radius: 14px; border: 2.5px solid var(--hard); background: var(--paper); box-shadow: var(--shadow); color: var(--blue); }
.weak .search { font-size: 15px; padding: 10px 14px; }
.weak .stagger > div { padding: 8px 0; border-bottom: 1px solid var(--line); }
.weak p { font-weight: 700; font-size: 14px; }
.weak span { display: block; margin-top: 4px; font-size: 11px; }
</style>

---
eyebrow: What we learned
---

# Learning it manually was important

<div class="track stagger mt-10">
  <div><i /><span>Docker</span></div>
  <div><i /><span>Schema</span></div>
  <div><i /><span>Data import</span></div>
  <div><i /><span>Search config</span></div>
  <div><i /><span>InstantSearch</span></div>
  <div><i /><span>UI</span></div>
</div>

<p class="text-[30px] font-bold leading-tight mt-auto mb-6 text-[var(--paper)] max-w-[620px]">But I don’t want to repeat this <span class="block">boilerplate</span> every time.</p>

<style>
.track { position: relative; display: grid; grid-template-columns: repeat(6, 1fr); }
.track::before { content: ''; position: absolute; left: 9px; right: 9px; top: 8px; height: 3px; background: var(--hard); transform-origin: left; animation: grow-x 1.6s var(--ease) 0.3s both; }
.track i { position: relative; display: block; width: 20px; height: 20px; border-radius: 50%; background: var(--lime); border: 2.5px solid var(--hard); box-shadow: 2px 2px 0 var(--hard); }
.track span { display: block; margin-top: 12px; font: 600 13px/1.2 var(--mono); color: var(--lime); }
</style>

---
tone: lime
eyebrow: Automate the boilerplate
footLeft: github.com/typesense/create-typesense-app
footRight: CLI choices shown reflect the current release.
---

<h1 class="hero">create-typesense-app</h1>

<div class="grid grid-cols-[1.3fr_1fr] gap-10 items-center flex-1">
  <div class="stagger">
    <div class="panel">
      <div class="panel-bar"><i /><i />TERMINAL</div>
      <pre class="plain"><span class="accent">$</span> <TypeLoop :words="['npx create-typesense-app']" :speed="70" :hold="5000" /></pre>
    </div>
    <p class="lede mt-5">Scaffold a working Typesense search app without starting from an empty directory.</p>
  </div>
  <div class="stagger prompts">
    <p><b>›</b> Framework: <em>Vanilla JS</em></p>
    <p><b>›</b> Dataset: <em>books</em></p>
    <p><b>›</b> Search experience: <em>InstantSearch.js</em></p>
    <p class="note">Understand the primitives first. Automate the setup next.</p>
  </div>
</div>

<style>
.prompts p { padding: 10px 0; font: 14px/1.3 var(--mono); border-bottom: 2px solid var(--hard); }
.prompts b { color: var(--pink); }
.prompts em { font-style: normal; font-weight: 600; color: var(--blue); }
.prompts .note { border: 0; margin-top: 10px; font-family: var(--sans); font-size: 15px; }
</style>

---
eyebrow: Official examples
footLeft: Explore examples · file issues · send pull requests
footRight: Official repository · actively maintained
---

# Need an example? Steal ours.

<div class="grid grid-cols-[1.4fr_1fr] gap-10 items-center flex-1">
  <div class="stagger">
    <div class="panel">
      <div class="panel-bar"><i /><i />REPOSITORY</div>
      <pre class="plain">typesense/code-samples
├─ vanilla-js/    ├─ gin/
├─ astro/         ├─ nextjs/
├─ angular/       ├─ nuxt/
├─ django/        └─ sveltekit/</pre>
    </div>
    <p class="lede mt-5">Working code is often better documentation than another 2,000 words.</p>
  </div>
  <figure class="qr float">
    <img src="/qr/code-samples.png" alt="QR code: github.com/typesense/code-samples" />
    <figcaption>github.com/typesense/code-samples</figcaption>
  </figure>
</div>

<style>
.qr { justify-self: center; display: grid; justify-items: center; gap: 10px; margin: 0; }
.qr img { width: 180px; height: 180px; padding: 12px; border-radius: 12px; border: 2.5px solid var(--hard); box-shadow: var(--shadow); background: #fff; }
.qr figcaption { font: 12px/1.2 var(--mono); color: var(--lime); }
</style>

---
tone: lime
eyebrow: Back to that query
footLeft: Live demo · switch to the app.
footRight: gte-small runs inside Typesense. Nothing else to install.
stars:
  - { shape: sparkle, x: 846, y: 40, size: 58 }
---

<h1 class="hero">Describe the scene. <span class="block">Get the movie.</span></h1>

<div class="grid grid-cols-[2.2fr_1fr] gap-10 items-center flex-1">
  <div class="stagger">
    <div class="search"><span class="icon" /><TypeLoop :words="['movie where salman khan is a wrestler']" :hold="5000" /></div>
    <div class="flow mt-6">
      <span class="chip whitespace-nowrap">gte-small</span>
      <span class="link" style="--n:0" />
      <span class="chip hot whitespace-nowrap">auto-embedding</span>
      <span class="link" style="--n:1" />
      <span class="chip solid whitespace-nowrap">hybrid search</span>
    </div>
    <p class="mono text-[12px] mt-5">4,585 films · vectors pre-computed, imported in 2 s · searches in ~10 ms</p>
  </div>
  <figure class="qr float">
    <img src="/qr/tutorial-bonus.svg" alt="QR code: the tutorial's bonus part, search by meaning" />
    <figcaption>Build it: tutorial bonus</figcaption>
  </figure>
</div>

<style>
.qr { justify-self: center; display: grid; justify-items: center; gap: 10px; margin: 0; }
.qr img { width: 160px; height: 160px; padding: 12px; border-radius: 12px; border: 2.5px solid var(--hard); box-shadow: var(--shadow); background: #fff; }
.qr figcaption { font: 12px/1.2 var(--mono); color: var(--blue); }
</style>

---
eyebrow: Beyond today
footLeft: Pick one next step. Keep the mental model.
footRight: No deep dive today.
---

# We only covered the beginning

<div class="grid grid-cols-4 gap-x-6 gap-y-8 my-auto stagger beyond">
  <div>Full-text<br>search</div>
  <div>Faceted<br>search</div>
  <div>Geo<br>search</div>
  <div>Semantic<br>search</div>
  <div class="next">Hybrid<br>search</div>
  <div class="next">Conversational<br>search</div>
  <div class="next">Agents<br>/ MCP</div>
</div>

<style>
.beyond > div { padding: 14px 16px; border: 2.5px solid var(--hard); border-radius: 10px; background: var(--lime); box-shadow: var(--shadow); font: 600 17px/1.3 var(--mono); color: var(--hard); }
.beyond > .next { background: var(--pink-soft); }
</style>

---
tone: lime
eyebrow: Your next move
footLeft: Questions + live Q&A
footRight: Nikhil Adiga · MangaloreFOSS
stars:
  - { shape: sparkle, x: 848, y: 36, size: 56 }
  - { shape: star, x: 770, y: 62, size: 28, spin: 30, reverse: true }
---

# Build something with search

<div class="grid grid-cols-6 gap-4 my-auto stagger moves">
  <figure style="--d:-4.8s"><b>Build</b><img src="/qr/tutorial.svg" alt="QR code: the workshop tutorial" /><figcaption>workshop tutorial</figcaption></figure>
  <figure style="--d:-6s"><b>Clone</b><img src="/qr/github-repo.svg" alt="QR code: github.com/Nikhiladiga/mangalorefoss-typesense" /><figcaption>slides, code, demo</figcaption></figure>
  <figure style="--d:0s"><b>Learn</b><img src="/qr/docs.png" alt="QR code: typesense.org/docs" /><figcaption>typesense.org/docs</figcaption></figure>
  <figure style="--d:-1.2s"><b>Scaffold</b><img src="/qr/create-typesense-app.png" alt="QR code: create-typesense-app" /><figcaption>create-<br>typesense-app</figcaption></figure>
  <figure style="--d:-2.4s"><b>Explore</b><img src="/qr/code-samples-2.png" alt="QR code: typesense/code-samples" /><figcaption>typesense/<br>code-samples</figcaption></figure>
  <figure style="--d:-3.6s"><b>Contribute</b><img src="/qr/contributing.png" alt="QR code: CONTRIBUTING.md" /><figcaption>CONTRIBUTING.md</figcaption></figure>
</div>

<p class="mono text-[11px] mb-2">Movie data: Wikidata (CC0) · Plot text: Wikipedia contributors, CC BY-SA 4.0</p>

<style>
.moves figure { display: grid; justify-items: center; gap: 10px; margin: 0; padding: 16px 10px; border: 2.5px solid var(--hard); border-top-width: 8px; border-top-color: var(--pink); border-radius: 12px; background: var(--paper); box-shadow: var(--shadow); animation: rise 0.6s var(--pop) both, bob 5s ease-in-out infinite alternate; }
.moves figure:nth-child(1) { animation-delay: 0.3s, var(--d); }
.moves figure:nth-child(2) { animation-delay: 0.4s, var(--d); }
.moves figure:nth-child(3) { animation-delay: 0.5s, var(--d); }
.moves figure:nth-child(4) { animation-delay: 0.6s, var(--d); }
.moves figure:nth-child(5) { animation-delay: 0.7s, var(--d); }
.moves figure:nth-child(6) { animation-delay: 0.8s, var(--d); }
.moves b { font-size: 18px; color: var(--blue); }
.moves img { width: 104px; height: 104px; padding: 8px; border-radius: 8px; border: 2px solid var(--hard); background: #fff; }
.moves figcaption { font: 10px/1.3 var(--mono); color: var(--blue); text-align: center; white-space: nowrap; }
</style>
