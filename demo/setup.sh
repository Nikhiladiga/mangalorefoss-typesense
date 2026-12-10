#!/usr/bin/env bash
# Prepares Typesense for the demo:
#   1. the movies collection, with the embeddings pre-computed by Typesense's built-in model (seconds)
#   2. if Ollama is running: the conversation store, the movie-chat model and a warm-up, for Ask mode
# Prerequisites: Typesense on $TYPESENSE_URL. Ollama (OLLAMA_HOST=0.0.0.0, gemma3:4b pulled) only for Ask.
set -euo pipefail
cd "$(dirname "$0")"
TS=${TYPESENSE_URL:-http://localhost:8108}
KEY=${TYPESENSE_API_KEY:-xyz}
H="X-TYPESENSE-API-KEY: $KEY"
# The embedding model named in ../data/schema.json. ../data/movies-embedded.jsonl was made with it.
EMBED_MODEL=ts/gte-small
# Ollama as seen from this machine, and from Typesense inside Docker.
OLLAMA=${OLLAMA_URL:-http://localhost:11434}
OLLAMA_FROM_TYPESENSE=${OLLAMA_FROM_TYPESENSE:-http://host.docker.internal:11434}

exists() { [ "$(curl -s -o /dev/null -w '%{http_code}' "$TS/$1" -H "$H")" = 200 ]; }

curl -sf "$TS/health" >/dev/null || { echo "Typesense is not reachable at $TS. Is it running?" >&2; exit 1; }

# The movies collection: keep it if it already uses the built-in model and has documents.
# Otherwise (missing, empty, or made with an older model) create it again.
read -r model docs < <(curl -s "$TS/collections/movies" -H "$H" | python3 -c '
import json, sys
d = json.load(sys.stdin)
embed = [f for f in d.get("fields", []) if f["name"] == "embedding"]
print(embed[0]["embed"]["model_config"]["model_name"] if embed else "-", d.get("num_documents", 0))')
if [ "$model" = "$EMBED_MODEL" ] && [ "$docs" -gt 0 ]; then
  echo "movies: already there ($docs docs, $model), skipping import"
else
  if exists collections/movies; then
    echo "movies: made with $model, recreating it with $EMBED_MODEL"
    curl -sf -X DELETE "$TS/collections/movies" -H "$H" >/dev/null
  fi
  # The first time, Typesense downloads the model (about 130 MB), so this can take a little while.
  curl -sf -X POST "$TS/collections" -H "$H" -H 'Content-Type: application/json' -d @../data/schema.json >/dev/null
  echo "movies: importing ../data/movies-embedded.jsonl (embeddings pre-computed, takes seconds)…"
  ok=$(curl -s -X POST "$TS/collections/movies/documents/import?action=upsert" -H "$H" --data-binary @../data/movies-embedded.jsonl | grep -c '"success":true' || true)
  echo "movies: $ok documents imported"
fi

# Ask mode needs an LLM to write the answers. Typesense has none built in, so it uses Gemma 3 in Ollama.
if ! curl -s -o /dev/null "$OLLAMA/api/tags"; then
  echo "Ollama is not running at $OLLAMA: skipping Ask mode setup. Keyword and Semantic modes are ready."
  exit 0
fi

exists collections/conversation_store || curl -sf -X POST "$TS/collections" -H "$H" -H 'Content-Type: application/json' -d '{
  "name": "conversation_store",
  "fields": [
    { "name": "conversation_id", "type": "string" },
    { "name": "model_id", "type": "string" },
    { "name": "timestamp", "type": "int32" },
    { "name": "role", "type": "string", "index": false },
    { "name": "message", "type": "string", "index": false }
  ]
}' >/dev/null

# max_bytes 6000: more context overflows gemma3:4b's 4096-token window, which slows answers and garbles them.
MODEL='{
  "id": "movie-chat",
  "model_name": "openai/gemma3:4b",
  "api_key": "ollama",
  "openai_url": "'"$OLLAMA_FROM_TYPESENSE"'",
  "history_collection": "conversation_store",
  "max_bytes": 6000,
  "system_prompt": "You are a Bollywood movie expert helping someone find a film they half-remember. Answer only from the movies provided in the context. Name the most likely movie first with its year, then say in one or two sentences why it matches. If none match, say so. Be brief."
}'
if exists conversations/models/movie-chat; then
  curl -sf -X PUT "$TS/conversations/models/movie-chat" -H "$H" -H 'Content-Type: application/json' -d "$MODEL" >/dev/null
else
  curl -sf -X POST "$TS/conversations/models" -H "$H" -H 'Content-Type: application/json' -d "$MODEL" >/dev/null
fi
echo "movie-chat: ready"

# Warm-up: Ollama caches each processed prompt, so the stage queries answer in ~2 s instead of ~5 s.
for q in "movie where salman khan is a wrestler" \
         "villagers bet their taxes on a cricket match against the British" \
         "father trains his daughters to become wrestlers" \
         "alien lands in India and loses his remote"; do
  curl -s -G "$TS/collections/movies/documents/search" -H "$H" --data-urlencode "q=$q" \
    --data-urlencode query_by=embedding --data-urlencode exclude_fields=embedding \
    --data-urlencode conversation=true --data-urlencode conversation_model_id=movie-chat |
    python3 -c 'import json,sys; d=json.load(sys.stdin); print("warm:", d["conversation"]["answer"][:70])'
done
