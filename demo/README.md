# Movie search demo

The live "reveal" at the end of the talk. Describe a scene you remember, get the movie.
Vite + vanilla JS, talks to the Typesense REST API with `fetch`.

## Prerequisites

1. **Typesense** (v30) on `localhost:8108` with API key `xyz` and CORS on (the default).
2. The `movies` collection (schema: `../data/schema.json`) with `../data/movies-embedded.jsonl` imported.
   The embeddings use Typesense's built-in `ts/gte-small` model and are pre-computed, so the
   import takes seconds. Typesense embeds each query with the same model.
3. **Only for the Ask mode:** Ollama on `localhost:11434` with `gemma3:4b`, and a conversation model with
   id `movie-chat`. Typesense has no built-in LLM, so the answers come from Gemma.

`setup.sh` does 2 and the Typesense side of 3. If the collection is missing or empty, the app says so
in the status line. It does not crash.

## Set up Typesense

```sh
docker run --rm -p 8108:8108 -v "$PWD/../.typesense-data:/data" typesense/typesense:30.2 \
  --data-dir /data --api-key=xyz --enable-cors

./setup.sh   # collection + import (seconds). With Ollama running, also the Ask mode
```

The first run downloads the embedding model into the data folder (about 130 MB). If an older `movies`
collection uses another embedding model, `setup.sh` replaces it.

For the Ask mode, start Ollama first, so that Typesense in Docker can reach it:

```sh
# Listen beyond localhost so Typesense in Docker can reach it. Keep the model loaded for the talk.
OLLAMA_HOST=0.0.0.0:11434 OLLAMA_KEEP_ALIVE=2h ollama serve
ollama pull gemma3:4b
```

Run `./setup.sh` again shortly before the talk: it skips the import and, with Ollama running, warms
the stage queries, so Ask answers start in under a second instead of about 5 s.

## Run

```sh
cd demo
pnpm install
pnpm dev --port 5174   # open http://localhost:5174
pnpm build             # production build in dist/
pnpm check             # small self-test of the query/escape helpers
```

To change the host or key, edit `TYPESENSE` and `API_KEY` at the top of `src/main.js`.

> **Security:** `xyz` is an admin key for a local demo only. In production, never ship an admin key to
> a browser. Create a scoped, search-only key (`actions: ["documents:search"]`, `collections: ["movies"]`)
> and use that one.

## The three modes

| Key | Mode | What Typesense does |
| --- | --- | --- |
| `1` | **Keyword** | `query_by=title,cast,directors,plot` with weights `4,2,2,1`. Plot snippets show the matched words. |
| `2` | **Semantic** | Hybrid: `query_by=embedding,title,cast`. Typesense embeds the query with the built-in model and fuses the vector rank with the keyword rank. `vector_query=embedding:([], alpha: 0.8)` lets the vector rank dominate. |
| `3` | **Ask** | Needs Ollama. Conversational search over `embedding` with `conversation_model_id=movie-chat`. The answer shows above the source movies. Follow-ups keep the `conversation_id`. **New conversation** starts again. |

Each query shows `search_time_ms` (time in Typesense). The Ask mode also shows the total answer time, which includes the LLM.

## Keys

- `/` focus the search box, `Enter` search, `Esc` leave the box
- `1` `2` `3` switch mode (outside the search box)
- `d` show/hide the debug line on each card: vector distance, text match, rank fusion score

## Credits

Movie data: Wikidata (CC0) · Plot text: Wikipedia contributors, CC BY-SA 4.0.
The footer of the app shows this credit. Keep it.
