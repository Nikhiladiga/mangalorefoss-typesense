// Builds the /tutorial page into dist/ next to the Slidev build: `pnpm --filter tutorial build` (run by `pnpm build`).
//
// tutorial.md is plain Markdown plus three small extensions:
//   ::: part Title            a part divider, also shown in the table of contents
//   ```js title="src/main.js" include="code/main-1.js"
//                             a code block with a filename bar. include= reads the code from a file,
//                             mostly from ../workshop (the finished project) or code/ (main.js at each stage)
//   ```bash wrap="true"      wraps long lines instead of scrolling (for one-line commands)
//   > [!TIP] / [!NOTE] / [!WARNING] / [!CHECK]
//                             a callout
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';
import { createHighlighter } from 'shiki';
import theme from '../slides/setup/shiki-theme.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(root, 'dist', 'tutorial');
const LANGS = ['bash', 'json', 'js', 'html', 'css'];

const highlighter = await createHighlighter({ themes: [theme], langs: LANGS });

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/<[^>]+>|`/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---- 1. Part dividers and the table of contents ----
const toc = [];
let inFence = false;
const source = readFileSync(join(here, 'tutorial.md'), 'utf8')
  .split('\n')
  .map((line) => {
    if (line.startsWith('```')) inFence = !inFence;
    if (inFence) return line;
    const part = line.match(/^::: part (.+)$/);
    if (part) {
      toc.push({ part: part[1] });
      return `<p class="part" id="${slug(part[1])}">${escapeHtml(part[1])}</p>\n`;
    }
    const h2 = line.match(/^## (.+)$/);
    if (h2) toc.push({ title: h2[1], id: slug(h2[1]) });
    return line;
  })
  .join('\n');

// ---- 2. Markdown ----
const md = new MarkdownIt({ html: true, linkify: false, typographer: true });

md.renderer.rules.heading_open = (tokens, i) => {
  const { tag } = tokens[i];
  const text = tokens[i + 1].content;
  const id = slug(text);
  return tag === 'h1' ? `<${tag}>` : `<${tag} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true">#</a>`;
};

md.renderer.rules.fence = (tokens, i) => {
  const { info, content } = tokens[i];
  const lang = info.split(/\s+/)[0] || 'bash';
  const attrs = Object.fromEntries([...info.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  const code = (attrs.include ? readFileSync(join(here, attrs.include), 'utf8') : content).replace(/\n$/, '');
  const html = highlighter.codeToHtml(code, { lang, theme: 'deck' });
  const label = attrs.title ?? { bash: 'Terminal', json: 'JSON', js: 'JavaScript', html: 'HTML', css: 'CSS' }[lang];
  return `<div class="code${attrs.wrap ? ' wrap' : ''}">
  <div class="code-bar"><i></i><i></i><span>${escapeHtml(label)}</span><button type="button" class="copy">Copy</button></div>
  ${html}
</div>\n`;
};

// Inline code stays on one line, except long snippets, which may wrap at spaces.
md.renderer.rules.code_inline = (tokens, i) => {
  const text = tokens[i].content;
  return `<code${text.length > 30 ? ' class="long"' : ''}>${escapeHtml(text)}</code>`;
};

md.renderer.rules.link_open = (tokens, i, opts, env, self) => {
  const href = tokens[i].attrGet('href') ?? '';
  if (/^https?:/.test(href)) {
    tokens[i].attrSet('target', '_blank');
    tokens[i].attrSet('rel', 'noopener');
  }
  return self.renderToken(tokens, i, opts);
};

const CALLOUTS = { TIP: 'Tip', NOTE: 'Note', WARNING: 'Watch out', CHECK: 'Check it works' };
// The # title goes in the masthead, not the body.
const body = md
  .render(source.replace(/^# .+$/m, ''))
  .replace(
    /<blockquote>\s*<p>\[!(TIP|NOTE|WARNING|CHECK)\]\s*/g,
    (_, kind) => `<blockquote class="callout ${kind.toLowerCase()}"><p><b class="callout-label">${CALLOUTS[kind]}</b>`,
  );

const title = source.match(/^# (.+)$/m)[1];
const nav = toc
  .map((t) => (t.part ? `<li class="toc-part">${escapeHtml(t.part)}</li>` : `<li><a href="#${t.id}">${md.renderInline(t.title)}</a></li>`))
  .join('\n        ');

// ---- 3. Page ----
const page = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="Step-by-step workshop: run Typesense, import 4,585 Hindi films and build a search UI with InstantSearch.js." />
    <link rel="icon" type="image/png" href="/favicon.png" />
    <link rel="stylesheet" href="/tutorial/page.css" />
  </head>
  <body>
    <header class="masthead">
      <div class="masthead-inner">
        <a class="back" href="/">← Slides</a>
        <p class="eyebrow">MangaloreFOSS · Workshop tutorial</p>
        <h1>${md.renderInline(title)}</h1>
        <p class="lede">From an empty folder to a typo-tolerant movie search with highlights, filters and facets. Every step has code you can copy.</p>
      </div>
    </header>
    <div class="layout">
      <nav class="toc" aria-label="Steps">
        <ol>
        ${nav}
        </ol>
      </nav>
      <main class="content">
${body}
      </main>
    </div>
    <script src="/tutorial/page.js" defer></script>
  </body>
</html>
`;

// ---- 4. Write dist/tutorial and its assets ----
mkdirSync(join(out, 'fonts'), { recursive: true });
writeFileSync(join(out, 'index.html'), page);
copyFileSync(join(here, 'page.css'), join(out, 'page.css'));
copyFileSync(join(here, 'page.js'), join(out, 'page.js'));
const fonts = {
  'plus-jakarta-sans.woff2': '@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2',
  'fira-code-400.woff2': '@fontsource/fira-code/files/fira-code-latin-400-normal.woff2',
  'fira-code-600.woff2': '@fontsource/fira-code/files/fira-code-latin-600-normal.woff2',
};
for (const [name, from] of Object.entries(fonts)) copyFileSync(join(here, 'node_modules', from), join(out, 'fonts', name));
// The datasets workshop/import.mjs downloads: movies.jsonl, and the same movies with their
// embeddings pre-computed (made by data/embed-movies.mjs) for the bonus part.
for (const file of ['movies.jsonl', 'movies-embedded.jsonl']) {
  copyFileSync(join(root, 'data', file), join(root, 'dist', file));
}

console.log(`tutorial: wrote dist/tutorial/index.html (${toc.filter((t) => t.id).length} sections) and the two datasets`);
