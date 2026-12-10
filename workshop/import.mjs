import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { typesense } from './typesense.mjs';

// The file to import: `node import.mjs` imports movies.jsonl,
// `node import.mjs other.jsonl` imports other.jsonl.
const FILE = process.argv[2] ?? 'movies.jsonl';
const PER_REQUEST = 500; // movies sent in each request

// 1. Download the file from the workshop site, if it isn't in the folder yet.
if (!existsSync(FILE)) {
  console.log(`Downloading ${FILE}…`);
  const res = await fetch(`https://mangalorefoss-typesense.netlify.app/${FILE}`);
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  writeFileSync(FILE, await res.text());
}

// 2. Send the movies to the import endpoint. It takes JSON Lines (one
//    document per line) and replies with one line per document:
//    {"success":true}, or the reason that document failed.
const lines = readFileSync(FILE, 'utf8').trim().split('\n');
let imported = 0;
const failures = [];

for (let i = 0; i < lines.length; i += PER_REQUEST) {
  const batch = lines.slice(i, i + PER_REQUEST).join('\n');
  const reply = await typesense(
    'POST',
    '/collections/movies/documents/import?action=upsert',
    batch,
  );
  reply.split('\n').forEach((line, j) => {
    const result = JSON.parse(line);
    if (result.success) imported++;
    else failures.push(`line ${i + j + 1}: ${result.error}`);
  });
  console.log(`${imported + failures.length} / ${lines.length}`);
}

// Show the first few failures, if any: which line of the file, and why.
for (const failure of failures.slice(0, 5)) console.log(`Failed, ${failure}`);
console.log(`Done: ${imported} movies imported, ${failures.length} failed.`);
