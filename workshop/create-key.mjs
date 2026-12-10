import { typesense } from './typesense.mjs';

const key = JSON.parse(
  await typesense('POST', '/keys', {
    description: 'Search-only key for the movies app',
    actions: ['documents:search'],
    collections: ['movies'],
  }),
);

console.log(`Your search-only key: ${key.value}`);
