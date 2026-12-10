// Pure helpers (no DOM), so src/check.js can test them under Node.

export const MODES = ['keyword', 'semantic', 'ask'];

export function searchParams(mode, q, conversationId) {
  if (mode === 'keyword') {
    return {
      q,
      query_by: 'title,cast,directors,plot',
      query_by_weights: '4,2,2,1',
      highlight_fields: 'plot',
      highlight_affix_num_tokens: 14,
      exclude_fields: 'embedding',
      per_page: 8,
    };
  }
  if (mode === 'semantic') {
    // Embedding plus text fields: Typesense embeds the query with its built-in model (see ../data/schema.json)
    // and fuses the vector rank and the keyword rank. alpha 0.8 lets the vector rank dominate. Default
    // weights put wrong hits first on stop-word-heavy queries.
    return {
      q,
      query_by: 'embedding,title,cast',
      vector_query: 'embedding:([], alpha: 0.8)',
      exclude_fields: 'embedding',
      per_page: 8,
    };
  }
  const p = {
    q,
    query_by: 'embedding',
    exclude_fields: 'embedding',
    conversation: true,
    conversation_model_id: 'movie-chat',
    per_page: 5,
  };
  if (conversationId) p.conversation_id = conversationId;
  return p;
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

// Typesense does not escape the document text around its <mark> tags: escape all, then restore only <mark>.
export const safeHighlight = (s) => esc(s).replace(/&lt;(\/?)mark&gt;/g, '<$1mark>');

export function plotSnippet(hit, maxWords = 40) {
  const h = hit.highlight?.plot?.snippet;
  if (h) return safeHighlight(h);
  const words = String(hit.document?.plot ?? '').split(/\s+/);
  return esc(words.slice(0, maxWords).join(' ')) + (words.length > maxWords ? ' …' : '');
}

export function debugLine(hit) {
  const parts = [];
  if (hit.vector_distance != null) parts.push(`vector_distance ${hit.vector_distance.toFixed(3)}`);
  if (hit.text_match_info?.score && hit.text_match_info.score !== '0') {
    parts.push(`text_match ${hit.text_match_info.tokens_matched} tok / ${hit.text_match_info.fields_matched} fields`);
  }
  if (hit.hybrid_search_info?.rank_fusion_score != null) {
    parts.push(`fusion ${hit.hybrid_search_info.rank_fusion_score.toFixed(3)}`);
  }
  return parts.join(' · ') || 'no score info';
}

// Split a Server-Sent Events buffer into parsed `data:` payloads. `rest` is an incomplete trailing event.
// Typesense sends {conversation_id, message} per token, then [DONE], then the full search result.
export function parseSSE(text) {
  const parts = text.split('\n\n');
  const rest = parts.pop();
  const events = [];
  for (const part of parts) {
    const data = part.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('\n');
    if (data && data !== '[DONE]') events.push(JSON.parse(data));
  }
  return { events, rest };
}
