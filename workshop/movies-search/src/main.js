import './style.css';
import instantsearch from 'instantsearch.js';
import {
  searchBox,
  hits,
  configure,
  stats,
  sortBy,
  refinementList,
  clearRefinements,
  pagination,
} from 'instantsearch.js/es/widgets';
import TypesenseInstantSearchAdapter from 'typesense-instantsearch-adapter';

const typesense = new TypesenseInstantSearchAdapter({
  server: {
    apiKey: 'YOUR_SEARCH_ONLY_KEY', // the search-only key from step 5
    nodes: [{ host: 'localhost', port: 8108, protocol: 'http' }],
  },
  // Hybrid search (step 14): meaning-based ranking from the embedding field,
  // merged with keyword ranking on title and cast.
  additionalSearchParameters: {
    query_by: 'embedding,title,cast',
    vector_query: 'embedding:([], alpha: 0.8)',
    exclude_fields: 'embedding',
    highlight_affix_num_tokens: 12,
  },
});

const search = instantsearch({
  indexName: 'movies',
  searchClient: typesense.searchClient,
});

search.addWidgets([
  configure({ hitsPerPage: 12 }),
  searchBox({
    container: '#searchbox',
    placeholder: 'Search movies, actors, directors or plots…',
    autofocus: true,
  }),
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
  stats({
    container: '#stats',
    templates: {
      text: ({ nbHits, processingTimeMS: ms }, { html }) =>
        html`<b>${nbHits.toLocaleString()}</b> movies found in ${ms} ms`,
    },
  }),
  sortBy({
    container: '#sort',
    items: [
      { label: 'Most relevant', value: 'movies' },
      { label: 'Most popular', value: 'movies/sort/popularity:desc' },
      { label: 'Newest first', value: 'movies/sort/year:desc' },
      { label: 'Oldest first', value: 'movies/sort/year:asc' },
    ],
  }),
  clearRefinements({
    container: '#clear',
    templates: { resetLabel: 'Clear filters' },
  }),
  refinementList({
    container: '#genres',
    attribute: 'genres',
    limit: 8,
    showMore: true,
  }),
  refinementList({
    container: '#year',
    attribute: 'year',
    limit: 8,
    showMore: true,
  }),
  refinementList({
    container: '#cast',
    attribute: 'cast',
    limit: 8,
    searchable: true,
    searchablePlaceholder: 'Find an actor…',
  }),
  pagination({ container: '#pagination' }),
]);

search.start();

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
