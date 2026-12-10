# Build a movie search app with Typesense

::: part Before you start

## What you will build

A search page for 4,585 Hindi films. Type a word and it searches titles, cast, directors and plots at once. It handles typos ("sholey" finds *Sholay*), highlights the words that matched, and has filters for genre, year and actor. Results come back in a few milliseconds.

You build it in two halves, the same as the workshop:

1. **The search engine.** Run Typesense in Docker, describe a movie with a schema, import the data and search it, with a few short Node.js scripts.
2. **The search UI.** A small Vite project that uses InstantSearch.js and the Typesense adapter. No framework.

A bonus part at the end adds **semantic search**: describe a scene in plain words and get the movie, even when none of your words are in its title.

### What you need

| Tool | Why | Check |
| --- | --- | --- |
| [Docker](https://docs.docker.com/get-docker/) | Runs the Typesense server | `docker --version` |
| [Node.js](https://nodejs.org/) 22 or newer | Runs the setup scripts and the Vite dev server | `node --version` |

Every command in this tutorial works the same in the macOS Terminal, a Linux shell, Windows PowerShell and the Windows Command Prompt.

Make one folder for the workshop and run every command in it:

```bash
mkdir typesense-workshop
cd typesense-workshop
```

> [!TIP] Fall behind? The finished code for every step is in the [`workshop` folder on GitHub](https://github.com/Nikhiladiga/mangalorefoss-typesense/tree/main/workshop). Copy the file you need and carry on.

::: part Part 1 · The search engine

## Step 1: Start a Typesense server

Typesense is a single binary. The quickest way to run it on any machine is the official Docker image. The command is one long line on purpose, so it pastes into any terminal:

```bash wrap="true"
docker run -d --name typesense -p 8108:8108 -v typesense-data:/data typesense/typesense:30.2 --data-dir /data --api-key=xyz --enable-cors
```

### What each flag does

| Flag | What it does |
| --- | --- |
| `-d --name typesense` | Runs the container in the background and names it, so you can stop it later with `docker stop typesense`. |
| `-p 8108:8108` | Typesense listens on port 8108. This makes it reachable at `localhost:8108`. |
| `-v typesense-data:/data` | Keeps the data in a Docker volume named `typesense-data`, so it survives a container restart. |
| `--data-dir /data` | Tells Typesense where to store its data inside the container. |
| `--api-key=xyz` | The **admin key**. Every request must send a key, and this one can do everything. |
| `--enable-cors` | Lets a web page on another origin (our Vite app on port 5173) call the API from the browser. |

> [!CHECK] Open [http://localhost:8108/health](http://localhost:8108/health) in your browser. You should see `{"ok":true}`. If you see `{"ok":false}`, wait a second and reload: the server is still starting.

> [!TIP] Port 8108 already taken? Use `-p 8109:8108`, then use `8109` instead of `8108` in `typesense.mjs` (step 2) and `src/main.js` (step 9).

## Step 2: Describe a movie with a schema

A Typesense **collection** is like a table. Before you add documents, you tell Typesense which fields each document has and what type each one is. That is the schema.

Save this as `schema.json`:

```json title="schema.json" include="../workshop/schema.json"
```

### Reading the schema

| Field | Type | Why |
| --- | --- | --- |
| `title`, `plot` | `string` | Free text. Typesense builds a search index over every word. |
| `cast`, `directors`, `genres` | `string[]` | A list of strings. Each entry is searchable on its own. |
| `year` | `int32` | A number, so you can filter (`year:>=2000`) and sort by it. |
| `wikipedia_url` | `string` with `"index": false` | Stored and returned with results, but not searchable. It saves memory. `"optional": true` means a document may leave it out. |
| `popularity` | `int32` | How widely known the film is. Used as the tie-breaker below. |

Two settings in the schema matter later:

- **`"facet": true`** on `year`, `genres`, `directors` and `cast`. Facets are the "Drama (17)" counts next to the filters in the UI. Typesense only counts values for fields marked as facets.
- **`"default_sorting_field": "popularity"`**. When two movies match a query equally well, the more popular one ranks first. With an empty query, every movie is listed by popularity.

### A helper for the API

Typesense is an HTTP API: every action is a request to a URL under `http://localhost:8108`, with the API key in a header. Part 1 sends those requests from small Node.js scripts. They need no packages: Node has `fetch` built in.

Save this as `typesense.mjs`. Every script in this part uses it:

```js title="typesense.mjs" include="../workshop/typesense.mjs"
```

It does three things: it adds the `X-TYPESENSE-API-KEY` header to every request, sends objects as JSON, and stops with Typesense's own error message when a request fails, so you see why.

### Create the collection

Save this as `create-collection.mjs`:

```js title="create-collection.mjs" include="../workshop/create-collection.mjs"
```

It reads the schema and sends it to Typesense with `POST /collections`. It deletes any existing `movies` collection first, so you can run it again at any time. Run it:

```bash
node create-collection.mjs
```

> [!CHECK] You should see `Created "movies" with fields: title, year, genres, directors, cast, plot, wikipedia_url, popularity`.

## Step 3: Import the movies

The dataset is a JSON Lines file, `movies.jsonl`: one movie per line, each line a JSON object that matches the schema. Here is one line, formatted for reading (the real plot is much longer):

```json title="movies.jsonl (one line)"
{
  "id": "Q20762695",
  "title": "Sultan",
  "year": 2016,
  "genres": ["Action", "Drama"],
  "directors": ["Ali Abbas Zafar"],
  "cast": ["Salman Khan", "Anushka Sharma", "Randeep Hooda", "Tyron Woodley"],
  "plot": "Sultan Ali Khan, a middle-aged former wrestling champion, …",
  "wikipedia_url": "https://en.wikipedia.org/wiki/Sultan_(2016_film)",
  "popularity": 24
}
```

The `id` is the film's Wikidata ID. Typesense uses `id` as the document's unique key. If you leave it out, Typesense makes one up.

### Send the file to Typesense

Save this as `import.mjs`. The first time it runs, it downloads `movies.jsonl` (9.6 MB) into the folder:

```js title="import.mjs" include="../workshop/import.mjs"
```

- **The import endpoint** takes many documents in one request, as JSON Lines, and replies with one line per document. The script sends 500 movies per request and counts the replies.
- **`action=upsert`** creates new documents and replaces ones that already exist, so you can safely run the import again.

Run it:

```bash
node import.mjs
```

> [!CHECK] The count goes up in steps of 500 and ends with:
>
> ```text title="Output"
> Done: 4585 movies imported, 0 failed.
> ```
>
> If a movie fails, the script names its line in the file and the reason, for example a field with the wrong type.

## Step 4: Search from the terminal

Before writing any UI, try the search API directly. Everything the UI does later is a request like this one.

Save this as `search.mjs`:

```js title="search.mjs" include="../workshop/search.mjs"
```

Run it:

```bash
node search.mjs
```

```text title="Output"
46 movies found in 1 ms
- Sultan (2016)
- Dastak (1970)
- Ganga Ki Saugandh (1978)
```

### The parameters

| Parameter | What it does |
| --- | --- |
| `q` | What the user typed. |
| `query_by` | Which fields to search, in order of importance. |
| `query_by_weights` | How much a match in each field counts. Here a title match counts 4 times as much as a plot match. Without weights, Typesense already prefers fields that come earlier in `query_by`. Weights let you tune by how much. |
| `include_fields` | Return only these fields, to keep the reply short. Leave it out to get whole documents. |
| `per_page` | How many hits to return. |

### The response

The script prints a summary. The reply it reads is JSON, and trimmed down it looks like this:

```json title="Response (trimmed)"
{
  "found": 46,
  "search_time_ms": 1,
  "hits": [
    { "document": { "title": "Sultan", "year": 2016 }, "highlights": [ … ] },
    { "document": { "title": "Dastak", "year": 1970 }, "highlights": [ … ] },
    { "document": { "title": "Ganga Ki Saugandh", "year": 1978 }, … }
  ]
}
```

*Sultan* comes first because the word is in its title. *Dastak* matches because Rehana **Sultan** is in its cast, and *Ganga Ki Saugandh* because **Sultan** Ahmed directed it.

### Try a typo

Whatever you type after the script name is the query. Search for a misspelling:

```bash
node search.mjs sholey
```

Typesense still finds *Sholay*, first. By default it accepts up to 2 typos per word, and it ranks exact matches above fuzzy ones.

### Filter and count

Add these two lines inside `new URLSearchParams({ … })` in `search.mjs`:

```js title="search.mjs (inside URLSearchParams)"
  filter_by: 'year:>=2000',
  facet_by: 'genres',
```

Run `node search.mjs` again. `filter_by` keeps only films from 2000 onward, so 14 movies match now. `facet_by` adds a `facet_counts` section to the reply, with how many matching films there are in each genre. The script prints it as the last line: `genres: Drama 5, Action 4, Musical 2, …`. The UI's filter sidebar is built from exactly this.

## Step 5: Create a search-only API key

The admin key `xyz` can create, change and delete anything. The search page runs in the visitor's browser, and anything in the browser is public. So the page gets its own key that can only search the `movies` collection.

Save this as `create-key.mjs`:

```js title="create-key.mjs" include="../workshop/create-key.mjs"
```

```bash
node create-key.mjs
```

> [!CHECK] The script prints a random 32-character key, for example `Your search-only key: fP4hh9jxbhbzqIopRClHOsdUGz05VXf0`. **Copy it now.** Typesense shows a key's value only once, when it is created. You will paste it into the app in step 9. Lost it? Run the script again for a new one.

::: part Part 2 · The search UI

## Step 6: Set up the project

The app is plain HTML and JavaScript. [Vite](https://vite.dev/) serves it during development and bundles it for production. Three npm packages do the work:

- **`instantsearch.js`**: ready-made search widgets (search box, results, filters, pagination) that keep the URL, the state and the requests in sync.
- **`typesense-instantsearch-adapter`**: InstantSearch was built for Algolia. The adapter translates its requests into Typesense API calls and the responses back.
- **`vite`**: the dev server.

Create the project folder inside `typesense-workshop`, next to the scripts:

```bash
mkdir movies-search
cd movies-search
mkdir src
```

Save this as `package.json`:

```json title="package.json"
{
  "name": "movies-search",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  }
}
```

Then install the packages:

```bash
npm install instantsearch.js typesense-instantsearch-adapter
npm install -D vite
```

> [!NOTE] Recent versions of npm may warn that `typesense-instantsearch-adapter` has an install script that was not run. That script only prints a version note, so you can ignore the warning.

When you are done, the project looks like this. You will write the three files in the next steps:

```bash title="movies-search/"
movies-search/
├─ index.html
├─ package.json
└─ src/
   ├─ main.js
   └─ style.css
```

## Step 7: Write the page

InstantSearch widgets render into elements you choose. The page is a set of empty containers, one per widget: the search box, the result list, one per filter and so on.

```html title="index.html" include="../workshop/movies-search/index.html"
```

The `<script type="module">` tag at the end loads `src/main.js`. Vite resolves the npm imports inside it.

## Step 8: Add the styles

The widgets render plain HTML with predictable class names such as `ais-SearchBox-input` and `ais-RefinementList-item`, so you can style them with ordinary CSS. This stylesheet uses the workshop's colours. Paste it as-is now, so the app looks right from the first search.

```css title="src/style.css" include="../workshop/movies-search/src/style.css"
```

> [!TIP] Prefer a ready-made look? InstantSearch also ships themes: `npm install instantsearch.css`, then `import 'instantsearch.css/themes/satellite.css';` in `main.js`.

## Step 9: Connect InstantSearch to Typesense

This is the first working version: a search box and a list of results.

```js title="src/main.js" include="code/main-1.js"
```

Replace `YOUR_SEARCH_ONLY_KEY` with the key value you copied in step 5.

### The adapter: where and how to search

`TypesenseInstantSearchAdapter` takes two things:

- **`server`**: the API key and where Typesense runs. `nodes` is a list because a production Typesense cluster has several servers. Locally there is one.
- **`additionalSearchParameters`**: Typesense parameters added to every search. `query_by` is required: it is how Typesense knows which fields to search. The weights are the same ones you used in `search.mjs` in step 4.

### InstantSearch: the widgets

`instantsearch()` creates the search. `indexName` is the collection to search (`movies`), and `searchClient` is the adapter. Each widget then gets a `container`, the element on the page it renders into.

The `hits` widget renders one `item` template per result. The template gets the document's fields (`hit.title`, `hit.year`, …) and an `html` function. `html` is a tagged template: values you put in `${…}` are escaped, so a movie title can never inject HTML into your page.

### Run it

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

> [!CHECK] With an empty search box you see the most popular films first (*Slumdog Millionaire*, *3 Idiots*, *Taare Zameen Par*, …): that is `default_sorting_field` at work. Type `sultan` and the results update with every keystroke.
>
> **"Failed to fetch" in the browser console?** Typesense is not running, or it was started without `--enable-cors`. **401 Unauthorized?** The API key is wrong.

## Step 10: Highlight what matched

When a result matches because of an actor or a line deep in the plot, the user needs to see why. Typesense returns the matched words for every field it searched, and InstantSearch has components to show them.

Replace the `hits(…)` widget with this version, and add the `plot` helper at the bottom of the file:

```js title="src/main.js (the hits widget)"
  hits({
    container: '#hits',
    templates: {
      item: (hit, { html, components }) => {
        // A field's text with the matched words wrapped in <mark>:
        // mark('title') for a field, mark('cast', 2) for one entry of a list.
        const mark = (...path) =>
          components.Highlight({ hit, attribute: path.map(String) });
        const directors = hit.directors.map(
          (_, i) => html`${i > 0 && ', '}${mark('directors', i)}`,
        );
        const cast = hit.cast
          .slice(0, 5)
          .map((_, i) => html`<li>${mark('cast', i)}</li>`);
        return html`
          <article class="movie">
            <h3>${mark('title')} <span class="year">${hit.year}</span></h3>
            <p class="meta">
              ${hit.genres.join(' · ')}
              ${directors.length > 0 && html` · dir. ${directors}`}
            </p>
            <ul class="cast">
              ${cast}
            </ul>
            <p class="plot">${plot(hit, html, components)}</p>
          </article>
        `;
      },
    },
  }),
```

```js title="src/main.js (end of the file)"
// Show the part of the plot that matched.
// When nothing in the plot matched, show its first 40 words.
function plot(hit, html, components) {
  const matched = ['full', 'partial'].includes(
    hit._snippetResult?.plot?.matchLevel,
  );
  if (matched) {
    return html`… ${components.Snippet({ hit, attribute: 'plot' })} …`;
  }
  const words = hit.plot.split(' ');
  return words.length > 40 ? `${words.slice(0, 40).join(' ')} …` : hit.plot;
}
```

Also add one line to `additionalSearchParameters`:

```js title="src/main.js (the adapter)"
    highlight_affix_num_tokens: 12,
```

<details>
<summary>Show the whole src/main.js after this step</summary>

```js title="src/main.js" include="code/main-2.js"
```

</details>

### Highlight and Snippet

- **`components.Highlight`** shows a field's full text with the matched words wrapped in `<mark>`. For list fields such as `cast`, you give it a path to one entry: `['cast', '1']` is the second actor.
- **`components.Snippet`** shows only the part of a long field around the match. Plots are long, so the card shows the matched part instead of the first lines.
- **`highlight_affix_num_tokens: 12`** asks Typesense for 12 words on each side of the match in a snippet. The default is 4, which is too little context for a plot.

Both components escape the text and only let the `<mark>` tags through, so highlighting is safe with any data.

> [!CHECK] Search `sultan`. *Sultan* has its title highlighted, *Dastak* highlights Rehana **Sultan** in the cast and *Ganga Ki Saugandh* highlights the director. Now try `sholey`: *Sholay* is highlighted even though you misspelled it.

## Step 11: Add filters, facets and sorting

This is where a search box becomes a search *experience*. Replace the whole `src/main.js` with this version. Your key and the highlighting from step 10 stay the same. The new parts are the imports and the widgets after `hits`.

```js title="src/main.js" include="code/main-3.js"
```

### The new widgets

| Widget | What it does |
| --- | --- |
| `configure({ hitsPerPage: 12 })` | Sets search parameters without rendering anything. 12 results per page. |
| `stats` | "46 movies found in 3 ms", from the `found` and `search_time_ms` that Typesense returns. |
| `sortBy` | A dropdown that switches the sort order. See below. |
| `refinementList` | A list of checkboxes with counts, for one facet field. Ticking one adds a `filter_by` to the search. |
| `clearRefinements` | One button that unticks every filter. |
| `pagination` | Page numbers. |

### Facets

Each `refinementList` shows the values of one field marked `"facet": true` in the schema, with the number of matching films for each. The counts follow the search: type `sultan` and the genre list shows only genres of films that match "sultan".

The cast list sets `searchable: true`. There are thousands of actors, so instead of a long list you get a small search box that runs a **facet search** in Typesense: type "shah rukh" to find Shah Rukh Khan.

### Sorting

Each `sortBy` value is a collection name, optionally followed by `/sort/` and a Typesense `sort_by` expression. `movies` alone means "by relevance". `movies/sort/year:desc` means "newest first". The adapter turns it into `sort_by=year:desc`. You can only sort by numeric fields (and strings marked `"sort": true`), which is why `year` and `popularity` are `int32`.

> [!CHECK] Search `sultan` and tick **Drama**: 17 movies. Switch the dropdown to **Newest first**: *Padmaavat* (2018) moves to the top. Click **Clear filters**, empty the search box, type `shah rukh` in the cast box and tick **Shah Rukh Khan**: 75 movies.

You now have the app from the workshop. The rest of this page is optional.

::: part Bonus · Search by meaning

## Step 12: Add an embedding field to the schema

Keyword search matches words, not meaning. Search for `movie where salman khan is a wrestler` and every hit has Salman Khan in the cast, but the top results are not the wrestling film. The word "wrestler" is buried among more common words, and the plot may say "wrestling champion" instead.

**Semantic search** fixes this. An *embedding model* turns text into a list of numbers (a vector) that captures its meaning. Films whose plots mean something close to your query get vectors close to your query's vector, whatever the exact words.

Typesense can run small embedding models itself, inside the same container, so there is nothing else to install. This tutorial uses **gte-small**, one of the models built into Typesense: small and fast, and good at matching a description to a plot.

Save this as `schema-semantic.json` in the `typesense-workshop` folder. It is the step 2 schema plus one field:

```json title="schema-semantic.json" include="../workshop/schema-semantic.json"
```

### The embedding field

| Setting | What it does |
| --- | --- |
| `"type": "float[]"` | A vector is a list of floats. This model makes 384 of them per film. |
| `"embed"` | Makes this an **auto-embedding** field: Typesense can fill it in itself, so documents don't have to bring their own vector. |
| `"from": ["title", "cast", "plot"]` | Typesense joins these fields and embeds the result, so the vector knows the film's title, actors and story. |
| `"model_name": "ts/gte-small"` | The `ts/` prefix means a model built into Typesense. Typesense downloads it (about 130 MB) when you create the collection, then runs it locally. |

At search time, Typesense embeds every query with the same model, so queries and films are compared in the same space.

## Step 13: Import the movies with their embeddings

Embedding 4,585 plots is minutes of hard work for your CPU, and more on an older laptop. So it has been done for you: `movies-embedded.jsonl` is the same movies with the `embedding` field already filled in, computed with the same model from the same fields. When a document already has a vector, Typesense stores it as it is and does not run the model.

Each line now ends with the film's vector:

```json title="movies-embedded.jsonl (end of the Sultan line)"
  "popularity": 24,
  "embedding": [-0.532151, 0.228737, -0.022791, …]
}
```

Go back to the `typesense-workshop` folder and run the two scripts from Part 1 with the new files:

```bash
cd ..
node create-collection.mjs schema-semantic.json
node import.mjs movies-embedded.jsonl
```

`create-collection.mjs` deletes the old `movies` collection, then creates it from `schema-semantic.json`. The first time, this takes a little longer while Typesense downloads the model. `import.mjs` downloads `movies-embedded.jsonl` (26 MB) and imports it.

> [!CHECK] Again `Done: 4585 movies imported, 0 failed.`, in a few seconds. Your search-only key still works: it is tied to the collection *name* `movies`, not to the collection you deleted.

> [!TIP] **Want Typesense to compute the vectors itself?** Run `node import.mjs` without a file name. It imports plain `movies.jsonl`, and Typesense embeds every film as it arrives: same result, a few minutes slower. Need a larger model? Typesense can also call an external embedding service, such as OpenAI or a model running in [Ollama](https://ollama.com/), through its support for [OpenAI-compatible APIs](https://typesense.org/docs/30.2/api/vector-search.html#using-openai-compatible-apis).

## Step 14: Turn on hybrid search in the UI

In `src/main.js`, replace `additionalSearchParameters` with:

```js title="src/main.js (the adapter)"
  additionalSearchParameters: {
    query_by: 'embedding,title,cast',
    vector_query: 'embedding:([], alpha: 0.8)',
    exclude_fields: 'embedding',
    highlight_affix_num_tokens: 12,
  },
```

### What changed

- **`query_by: 'embedding,title,cast'`**: putting the embedding field next to text fields makes this a **hybrid search**. Typesense embeds the query, finds the nearest films by meaning, runs the keyword search on `title` and `cast`, and merges the two rankings into one.
- **`alpha: 0.8`**: how much the meaning-based ranking counts in that merge: 80%, with 20% for the keyword ranking.
- **`exclude_fields: 'embedding'`**: every film's vector is 384 numbers. The UI does not need them, so don't send them.

> [!CHECK] Search `movie where salman khan is a wrestler`. Hybrid search now ranks by what the film is about, not only by who is in it, so *Sultan* (2016), the wrestling film, now comes first. Also try `villagers bet their taxes on a cricket match against the British`.

::: part Wrapping up

## Before you go to production

The app is built for your laptop. Before real users see it:

- **Never ship the admin key.** The page already uses a search-only key, which is the right start. For per-user restrictions (for example, only a customer's own documents), Typesense can derive [scoped search keys](https://typesense.org/docs/latest/api/api-keys.html#generate-scoped-search-key) from it.
- **Limit CORS.** `--enable-cors` lets any website call your server. Add `--cors-domains=https://your-site.example` to allow only your own.
- **Change `host`, `port` and `protocol`** in the adapter to your server's, usually port 443 with `https`.
- **Run more than one node** if search must stay up when a server fails. You can run a [Typesense cluster](https://typesense.org/docs/guide/high-availability.html) yourself, or use [Typesense Cloud](https://cloud.typesense.org/).
- **Build the app** with `npm run build`. The `dist/` folder is static files you can host anywhere.

## Clean up

Stop and remove the Typesense container. The second command deletes the data too. Skip it if you want to keep the data.

```bash
docker rm -f typesense
docker volume rm typesense-data
```

## Where to go next

- **[This workshop on GitHub](https://github.com/Nikhiladiga/mangalorefoss-typesense)**: the finished code, the slides, the demo app from the talk and the dataset.
- **[Typesense docs](https://typesense.org/docs/)**: every parameter used here, and features we skipped: geo search, synonyms, curation, conversational search (RAG).
- **[create-typesense-app](https://github.com/typesense/create-typesense-app)**: `npx create-typesense-app` scaffolds a working search app with a sample dataset, in the framework you choose.
- **[typesense/code-samples](https://github.com/typesense/code-samples)**: working examples for Astro, Next.js, Nuxt, SvelteKit, Angular, Django, Gin and more.
- **[Contribute to Typesense](https://github.com/typesense/typesense/blob/v30/CONTRIBUTING.md)**: it's open source, and issues and pull requests are welcome.

### Troubleshooting

| What you see | Likely cause |
| --- | --- |
| `Can't reach Typesense at http://localhost:8108` from a script | The container isn't running. `docker ps` lists running containers, and `docker start typesense` starts it again. |
| `Failed to fetch` / CORS error in the browser console | Typesense isn't running, or was started without `--enable-cors`. |
| `401 Unauthorized` | Wrong API key, or a search-only key used for something other than searching. |
| `404 Not Found - Collection not found` | The collection isn't created yet, or it has a different name than `indexName`. |
| Import lines with `"success":false` | The `error` in that line names the field. Usually a type mismatch with the schema. |

---

Movie data: [Wikidata](https://www.wikidata.org/) (CC0). Plot text: Wikipedia contributors, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each film's `wikipedia_url` links to the article its plot comes from.
