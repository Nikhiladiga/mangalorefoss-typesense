import './style.css';
import instantsearch from 'instantsearch.js';
import { searchBox, hits } from 'instantsearch.js/es/widgets';
import TypesenseInstantSearchAdapter from 'typesense-instantsearch-adapter';

const typesense = new TypesenseInstantSearchAdapter({
  server: {
    apiKey: 'YOUR_SEARCH_ONLY_KEY', // the search-only key from step 5
    nodes: [{ host: 'localhost', port: 8108, protocol: 'http' }],
  },
  additionalSearchParameters: {
    query_by: 'title,cast,directors,plot',
    query_by_weights: '4,2,2,1',
  },
});

const search = instantsearch({
  indexName: 'movies',
  searchClient: typesense.searchClient,
});

search.addWidgets([
  searchBox({
    container: '#searchbox',
    placeholder: 'Search movies, actors, directors or plots…',
    autofocus: true,
  }),
  hits({
    container: '#hits',
    templates: {
      item: (hit, { html }) => html`
        <article class="movie">
          <h3>${hit.title} <span class="year">${hit.year}</span></h3>
          <p class="meta">${hit.genres.join(' · ')}</p>
          <p class="plot">${hit.plot.split(' ').slice(0, 40).join(' ')} …</p>
        </article>
      `,
    },
  }),
]);

search.start();
