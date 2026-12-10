import { readFileSync } from 'node:fs';
import { typesense } from './typesense.mjs';

// The schema file to use: `node create-collection.mjs` reads schema.json,
// `node create-collection.mjs other.json` reads other.json.
const file = process.argv[2] ?? 'schema.json';
const schema = JSON.parse(readFileSync(file, 'utf8'));

// Start fresh, so you can run this script again:
// delete the collection if it exists.
const deleted = await typesense('DELETE', `/collections/${schema.name}`)
  .then(() => true)
  .catch(() => false);
if (deleted) console.log(`Deleted the old "${schema.name}" collection.`);

const created = JSON.parse(await typesense('POST', '/collections', schema));
const names = created.fields.map((f) => f.name).join(', ');
console.log(`Created "${created.name}" with fields: ${names}`);
