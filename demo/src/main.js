import './style.css';
import { MODES, searchParams, esc, plotSnippet, debugLine, parseSSE } from './lib.js';

// Local demo only. In production, use a scoped search-only key (see README).
const TYPESENSE = 'http://localhost:8108';
const API_KEY = 'xyz';

const $ = (s) => document.querySelector(s);
const form = $('#form'), input = $('#q'), status = $('#status'), results = $('#results'), answer = $('#answer'), newChat = $('#new-chat');

let mode = 'keyword';
let conversationId = null;
let thread = []; // { q, answer } for the current conversation
let inflight = null;

function setMode(m) {
  mode = m;
  for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-checked', String(b.dataset.mode === m));
  newChat.hidden = m !== 'ask';
  if (m !== 'ask') answer.hidden = true;
  else if (thread.length) answer.hidden = false;
  if (input.value.trim()) search();
}

async function search() {
  const q = input.value.trim();
  if (!q) return;
  inflight?.abort();
  const ctrl = (inflight = new AbortController());
  const m = mode;
  status.innerHTML = m === 'ask' ? '<span class="busy">Thinking…</span>' : '<span class="busy">Searching…</span>';

  // The key goes in the query string so the browser sends a simple GET with no CORS preflight.
  const params = new URLSearchParams({ ...searchParams(m, q, conversationId), 'x-typesense-api-key': API_KEY });
  const t0 = performance.now();
  let res;
  try {
    if (m !== 'ask') res = await fetchJSON(params, ctrl.signal);
    else {
      results.innerHTML = ''; // the hits for this question arrive only when the stream ends
      renderThread('', q);
      res = await askStream(q, params, ctrl.signal).catch((e) => {
        if (e.name === 'AbortError') throw e;
        console.warn('Stream failed, retrying without streaming:', e);
        return fetchJSON(params, ctrl.signal);
      });
    }
  } catch (e) {
    if (e.name === 'AbortError') return;
    status.innerHTML = `<span class="err">${esc(e.message === 'Failed to fetch' ? `Typesense is not reachable at ${TYPESENSE}. Is it running?` : e.message)}</span>`;
    return;
  }
  const total = Math.round(performance.now() - t0);

  let timing = `<b>${res.search_time_ms} ms</b> in Typesense · ${res.found} found`;
  if (m === 'ask' && res.conversation) {
    conversationId = res.conversation.conversation_id;
    thread.push({ q, answer: res.conversation.answer });
    renderThread();
    timing += ` · answer in ${(total / 1000).toFixed(1)} s`;
  }
  status.innerHTML = timing;
  renderHits(res.hits ?? [], res.found === 0);
}

const searchURL = (params) => `${TYPESENSE}/collections/movies/documents/search?${params}`;

async function fetchJSON(params, signal) {
  const r = await fetch(searchURL(params), { signal });
  const res = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(explain(r.status, res.message));
  return res;
}

// Renders tokens as they arrive. The hits come only in the last event, after [DONE].
async function askStream(q, params, signal) {
  const r = await fetch(searchURL(`${params}&conversation_stream=true`), { signal });
  if (!r.ok || !r.body) throw new Error(`stream HTTP ${r.status}`);
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '', partial = '', final = null;
  for (let done = false; !done; ) {
    const chunk = await reader.read();
    done = chunk.done;
    // At the end, flush the last event even without a trailing blank line.
    const { events, rest } = parseSSE(buf + (done ? '\n\n' : chunk.value));
    buf = rest;
    for (const ev of events) {
      if (ev.hits) final = ev;
      else if (ev.message) {
        if (!partial) status.innerHTML = '<span class="busy">Answering…</span>';
        partial += ev.message;
        renderThread(partial, q);
      }
    }
  }
  if (!final) throw new Error('stream ended without search results');
  return final;
}

function explain(code, msg = '') {
  if (code === 404 && /collection/i.test(msg)) return 'The movies collection is not ready yet. The data import is still running.';
  if (code === 401) return 'Typesense rejected the API key.';
  if (/model/i.test(msg)) return `Conversation model problem: ${msg}. Is the "movie-chat" model created and Ollama running?`;
  return `Typesense error ${code}: ${msg}`;
}

// `pending` is the answer still streaming for the current question ('' = no token yet).
function renderThread(pending, q) {
  const turns = pending == null ? thread : [...thread, { q, answer: pending }];
  answer.hidden = false;
  answer.innerHTML = turns
    .map((t, i) => {
      // Gemma marks titles with *x* or **x**. Emphasis is applied after escaping, so model output never becomes HTML.
      const a = t.answer ? esc(t.answer).replace(/\*\*?([^*\n]+)\*\*?/g, '<em>$1</em>') : '<span class="busy">Thinking…</span>';
      return `<div class="turn${i === turns.length - 1 ? ' last' : ''}"><p class="ask-q">${esc(t.q)}</p><p class="ask-a">${a}</p></div>`;
    })
    .join('');
}

function renderHits(hits, empty) {
  if (empty) {
    results.innerHTML = '<p class="empty">No movies found. Try other words, or switch mode.</p>';
    return;
  }
  results.innerHTML = hits
    .map((hit) => {
      const d = hit.document;
      const cast = (d.cast ?? []).slice(0, 5).map((c) => `<li>${esc(c)}</li>`).join('');
      return `<article class="card">
  <h2>${esc(d.title)} <span class="year">${esc(d.year)}</span></h2>
  <p class="sub">${esc((d.genres ?? []).join(' · '))}${d.directors?.length ? ` · dir. ${esc(d.directors.join(', '))}` : ''}</p>
  <ul class="cast">${cast}</ul>
  <p class="plot">${plotSnippet(hit)}</p>
  <div class="row">
    ${d.wikipedia_url ? `<a href="${esc(d.wikipedia_url)}" target="_blank" rel="noopener">Wikipedia ↗</a>` : '<span></span>'}
    <code class="debug">${esc(debugLine(hit))}</code>
  </div>
</article>`;
    })
    .join('');
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  search();
});

$('#examples').addEventListener('click', (e) => {
  if (e.target.tagName !== 'BUTTON') return;
  input.value = e.target.textContent;
  search();
});

for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => setMode(b.dataset.mode));

newChat.addEventListener('click', () => {
  conversationId = null;
  thread = [];
  answer.hidden = true;
  answer.innerHTML = '';
  results.innerHTML = '';
  status.textContent = 'New conversation.';
  input.value = '';
  input.focus();
});

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const typing = document.activeElement === input;
  if (e.key === '/' && !typing) {
    e.preventDefault();
    input.focus();
    input.select();
  } else if (e.key === 'Escape' && typing) {
    input.blur();
  } else if (!typing && MODES[e.key - 1]) {
    setMode(MODES[e.key - 1]);
  } else if (!typing && e.key === 'd') {
    document.body.classList.toggle('show-debug');
  }
});

setMode('keyword');
input.focus();
