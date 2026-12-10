import assert from 'node:assert/strict';
import { searchParams, safeHighlight, plotSnippet, debugLine, parseSSE } from './lib.js';

assert.equal(safeHighlight('a <mark>b</mark> <script>x</script>'), 'a <mark>b</mark> &lt;script&gt;x&lt;/script&gt;');
assert.equal(plotSnippet({ document: { plot: 'one two three' } }, 2), 'one two …');
assert.equal(plotSnippet({ highlight: { plot: { snippet: '<mark>x</mark> & y' } }, document: {} }), '<mark>x</mark> &amp; y');
assert.equal(searchParams('ask', 'q', 'c1').conversation_id, 'c1');
assert.equal(searchParams('ask', 'q').conversation_id, undefined);
assert.equal(searchParams('keyword', 'q').query_by_weights, '4,2,2,1');
// Vectors never go to the browser: every mode that searches the embedding excludes it.
for (const m of ['semantic', 'ask']) assert.equal(searchParams(m, 'q').exclude_fields, 'embedding');
assert.equal(searchParams('semantic', 'q').vector_query, 'embedding:([], alpha: 0.8)');
assert.equal(debugLine({ vector_distance: 0.31234, text_match_info: { score: '0' } }), 'vector_distance 0.312');
console.log('ok');
{
  const { events, rest } = parseSSE('data: {"message":"Sul"}\n\ndata: {"message":"tan"}\n\ndata: [DONE]\n\ndata: {"hits":[');
  assert.deepEqual(events, [{ message: 'Sul' }, { message: 'tan' }]);
  assert.equal(rest, 'data: {"hits":[');
  assert.deepEqual(parseSSE(rest + ']}\n\n').events, [{ hits: [] }]);
}
console.log('sse ok');
