import { typesense } from './typesense.mjs';

// What to search for: the words after the script name, or "sultan".
const q = process.argv.slice(2).join(' ') || 'sultan';

const params = new URLSearchParams({
  q,
  query_by: 'title,cast,directors,plot',
  query_by_weights: '4,2,2,1',
  include_fields: 'title,year',
  per_page: '3',
});

const result = JSON.parse(
  await typesense('GET', `/collections/movies/documents/search?${params}`),
);

console.log(`${result.found} movies found in ${result.search_time_ms} ms`);
for (const hit of result.hits) {
  console.log(`- ${hit.document.title} (${hit.document.year})`);
}
// Only there when you ask for facets with facet_by
for (const facet of result.facet_counts ?? []) {
  const counts = facet.counts.map((c) => `${c.value} ${c.count}`);
  console.log(`${facet.field_name}: ${counts.join(', ')}`);
}
