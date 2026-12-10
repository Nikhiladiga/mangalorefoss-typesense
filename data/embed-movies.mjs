// Makes data/movies-embedded.jsonl: data/movies.jsonl plus the `embedding` vector of every movie,
// so the tutorial's bonus part imports in seconds instead of embedding 4,585 plots on each laptop.
//
//   node data/embed-movies.mjs [typesense-url] [admin-key]     (default http://localhost:8108 xyz)
//
// Typesense computes the vectors with the model in workshop/schema-semantic.json, in a temporary
// collection that is deleted afterwards. Rerun this whenever movies.jsonl or that model changes.
// Takes about 2.5 minutes on an Apple M1 Pro.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [url = 'http://localhost:8108', key = 'xyz'] = process.argv.slice(2);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TEMP = 'movies_embed_tmp';

async function typesense(method, path, body) {
  const res = await fetch(url + path, { method, headers: { 'X-TYPESENSE-API-KEY': key }, body });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text}`);
  return text;
}

const schema = JSON.parse(readFileSync(join(root, 'workshop/schema-semantic.json'), 'utf8'));
const lines = readFileSync(join(root, 'data/movies.jsonl'), 'utf8').trim().split('\n');

await typesense('DELETE', `/collections/${TEMP}`).catch(() => {});
await typesense('POST', '/collections', JSON.stringify({ ...schema, name: TEMP }));
try {
  for (let i = 0; i < lines.length; i += 500) {
    const reply = await typesense('POST', `/collections/${TEMP}/documents/import?batch_size=100`, lines.slice(i, i + 500).join('\n'));
    const failed = reply.split('\n').filter((l) => !JSON.parse(l).success);
    if (failed.length) throw new Error(`import failed: ${failed[0]}`);
    console.log(`embedded ${Math.min(i + 500, lines.length)} / ${lines.length}`);
  }
  const vectors = new Map(
    (await typesense('GET', `/collections/${TEMP}/documents/export?include_fields=id,embedding`))
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
      .map((d) => [d.id, d.embedding]),
  );
  // Same order and fields as movies.jsonl. Six decimals is plenty for ranking and keeps the file smaller.
  const out = lines.map((line) => {
    const doc = JSON.parse(line);
    const vector = vectors.get(doc.id);
    if (!vector) throw new Error(`no embedding for ${doc.id}`);
    return JSON.stringify({ ...doc, embedding: vector.map((x) => Math.round(x * 1e6) / 1e6) });
  });
  writeFileSync(join(root, 'data/movies-embedded.jsonl'), out.join('\n') + '\n');
  console.log(`wrote data/movies-embedded.jsonl (${out.length} movies)`);
} finally {
  await typesense('DELETE', `/collections/${TEMP}`);
}
