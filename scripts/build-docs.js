// @ts-check
// Builds the docs site from docs/*.md into site/. Plain Node.js, no dependencies.
// Usage: node scripts/build-docs.js [outDir]

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const REPO_URL = 'https://github.com/Omarelnasherty/cleared';
const SITE_URL = 'https://omarelnasherty.github.io/cleared/';
const SITE_NAME = 'cleared';

/**
 * @typedef {{ source: string, url: string, title: string, description: string, body: string, ids: Set<string>, links: { href: string, page: string, hash: string }[] }} Page
 */

/** @param {string} text */
function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * GitHub's heading anchors: lowercase, punctuation dropped, spaces to hyphens.
 * @param {string} text
 */
export function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s/g, '-');
}

/** @param {string} markdown */
function plainText(markdown) {
  return markdown
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Whole sentences up to about 160 characters, at least one.
 * @param {string} text
 */
function shorten(text) {
  const sentences = text.match(/.+?[.!?](?=\s|$)\s*/g) ?? [text];
  let out = '';
  for (const sentence of sentences) {
    if (out && (out + sentence).trim().length > 160) break;
    out += sentence;
  }
  return out.trim();
}

/**
 * Turns a Markdown link target in `source` into a site URL, or a GitHub URL for files outside docs/.
 * @param {string} href
 * @param {string} source path of the Markdown file, relative to the repo root
 * @param {(target: string) => string | undefined} pageUrl
 * @returns {{ href: string, page?: string, hash?: string }}
 */
function resolveLink(href, source, pageUrl) {
  if (/^[a-z]+:/i.test(href) || href.startsWith('#')) return { href };
  const [path = '', hash = ''] = href.split('#');
  const target = posix.normalize(posix.join(posix.dirname(source), path));
  const url = pageUrl(target);
  if (url !== undefined) return { href: url + (hash ? `#${hash}` : ''), page: target, hash };
  const full = join(ROOT, target);
  if (!existsSync(full)) throw new Error(`${source}: broken link to ${href}`);
  const kind = statSync(full).isDirectory() ? 'tree' : 'blob';
  return { href: `${REPO_URL}/${kind}/main/${target}${hash ? `#${hash}` : ''}` };
}

/**
 * @param {string} text
 * @param {(href: string) => string} link
 */
function inline(text, link) {
  /** @type {string[]} */
  const code = [];
  let out = text.replace(/`([^`]+)`/g, (_, content) => {
    code.push(`<code>${escapeHtml(content)}</code>`);
    return `\uE000${code.length - 1}\uE000`;
  });
  out = escapeHtml(out.replace(/\\([\\`*_[\]|#>-])/g, '$1'));
  out = out.replace(
    /\[([^\]]+)\]\(([^)\s]+)\)/g,
    (_, label, href) => `<a href="${link(href.replace(/&amp;/g, '&'))}">${label}</a>`,
  );
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^\w*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return out.replace(/\uE000(\d+)\uE000/g, (_, i) => code[Number(i)] ?? '');
}

const LIST_ITEM = /^(\s*)([-*]|\d+\.)\s+/;

/**
 * @param {string} line
 */
function startsBlock(line) {
  return /^(#{1,6}\s|```|>|\|)/.test(line) || LIST_ITEM.test(line);
}

/**
 * @param {string[]} lines
 * @param {{ link: (href: string) => string, heading: (level: number, text: string) => string }} ctx
 * @returns {string}
 */
function blocks(lines, ctx) {
  let html = '';
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    if (!line.trim()) {
      i++;
      continue;
    }
    const fence = line.match(/^```(\w*)\s*$/);
    if (fence) {
      const content = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i] ?? '')) content.push(lines[i++]);
      i++;
      const lang = fence[1] ? ` class="language-${fence[1]}"` : '';
      html += `<pre><code${lang}>${escapeHtml(content.join('\n'))}</code></pre>\n`;
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      html += ctx.heading((heading[1] ?? '#').length, heading[2] ?? '');
      i++;
      continue;
    }
    if (line.startsWith('>')) {
      const quoted = [];
      while (i < lines.length && (lines[i] ?? '').startsWith('>')) {
        quoted.push((lines[i++] ?? '').replace(/^>\s?/, ''));
      }
      html += `<blockquote>\n${blocks(quoted, ctx)}</blockquote>\n`;
      continue;
    }
    if (line.startsWith('|')) {
      const rows = [];
      while (i < lines.length && (lines[i] ?? '').startsWith('|')) rows.push(lines[i++] ?? '');
      html += table(rows, ctx);
      continue;
    }
    const marker = line.match(LIST_ITEM);
    if (marker) {
      i = list(lines, i, ctx, (out) => {
        html += out;
      });
      continue;
    }
    const paragraph = [];
    while (i < lines.length && (lines[i] ?? '').trim() && !startsBlock(lines[i] ?? '')) {
      paragraph.push((lines[i++] ?? '').trim());
    }
    html += `<p>${inline(paragraph.join(' '), ctx.link)}</p>\n`;
  }
  return html;
}

/**
 * @param {string[]} rows
 * @param {{ link: (href: string) => string }} ctx
 */
function table(rows, ctx) {
  /** @param {string} row */
  const cells = (row) =>
    row
      .trim()
      .replace(/^\||\|$/g, '')
      .split(/(?<!\\)\|/)
      .map((cell) => inline(cell.trim(), ctx.link));
  const [head = '', , ...body] = rows;
  const th = cells(head)
    .map((cell) => `<th>${cell}</th>`)
    .join('');
  const tr = body
    .map(
      (row) =>
        `<tr>${cells(row)
          .map((cell) => `<td>${cell}</td>`)
          .join('')}</tr>`,
    )
    .join('\n');
  return `<div class="table"><table>\n<thead><tr>${th}</tr></thead>\n<tbody>\n${tr}\n</tbody>\n</table></div>\n`;
}

/**
 * Parses the list that starts at `start` and returns the index after it.
 * @param {string[]} lines
 * @param {number} start
 * @param {{ link: (href: string) => string, heading: (level: number, text: string) => string }} ctx
 * @param {(html: string) => void} emit
 */
function list(lines, start, ctx, emit) {
  const first = (lines[start] ?? '').match(LIST_ITEM);
  const indent = first?.[1]?.length ?? 0;
  const ordered = /\d/.test(first?.[2] ?? '');
  /** @type {string[][]} */
  const items = [];
  let loose = false;
  let i = start;
  while (i < lines.length) {
    const marker = (lines[i] ?? '').match(LIST_ITEM);
    if (!marker || (marker[1]?.length ?? 0) !== indent || /\d/.test(marker[2] ?? '') !== ordered) {
      break;
    }
    const width = marker[0].length;
    const item = [(lines[i] ?? '').slice(width)];
    i++;
    while (i < lines.length) {
      const next = lines[i] ?? '';
      if (!next.trim()) {
        const after = lines.slice(i).find((l) => l.trim());
        if (after === undefined) break;
        const leading = after.match(/^\s*/)?.[0].length ?? 0;
        const sibling = after.match(LIST_ITEM);
        if (leading >= width) {
          item.push('');
          loose = true;
          i++;
          continue;
        }
        if (
          sibling &&
          (sibling[1]?.length ?? 0) === indent &&
          /\d/.test(sibling[2] ?? '') === ordered
        ) {
          loose = true;
        }
        break;
      }
      const nextMarker = next.match(LIST_ITEM);
      if (nextMarker && (nextMarker[1]?.length ?? 0) <= indent) break;
      if (
        !nextMarker &&
        (next.match(/^\s*/)?.[0].length ?? 0) < width &&
        startsBlock(next.trim())
      ) {
        break;
      }
      item.push(next.slice(Math.min(width, next.match(/^\s*/)?.[0].length ?? 0)));
      i++;
    }
    items.push(item);
    while (i < lines.length && !(lines[i] ?? '').trim()) {
      const after = lines.slice(i).find((l) => l.trim()) ?? '';
      const sibling = after.match(LIST_ITEM);
      if (!sibling || (sibling[1]?.length ?? 0) !== indent) break;
      i++;
    }
  }
  const tag = ordered ? 'ol' : 'ul';
  const lis = items
    .map((item) => {
      let content = blocks(item, ctx);
      if (!loose) content = content.replace(/^<p>([\s\S]*?)<\/p>\n/, '$1\n');
      return `<li>${content.trim()}</li>`;
    })
    .join('\n');
  emit(`<${tag}>\n${lis}\n</${tag}>\n`);
  return i;
}

/**
 * Renders one Markdown document. Links go through `link`.
 * @param {string} markdown
 * @param {(href: string) => string} [link]
 */
export function renderMarkdown(markdown, link = (href) => href) {
  /** @type {Set<string>} */
  const ids = new Set();
  let title = '';
  const html = blocks(markdown.replace(/\r\n/g, '\n').split('\n'), {
    link,
    heading(level, text) {
      if (level === 1 && !title) {
        title = plainText(text);
        return `<h1>${inline(text, link)}</h1>\n`;
      }
      const base = slugify(plainText(text));
      let id = base;
      for (let n = 1; ids.has(id); n++) id = `${base}-${n}`;
      ids.add(id);
      return `<h${level} id="${id}"><a href="#${id}">${inline(text, link)}</a></h${level}>\n`;
    },
  });
  return { html, title, ids };
}

/**
 * The description for a page: the "What it means." paragraph on rejection pages, otherwise
 * the first paragraph, cut to whole sentences.
 * @param {string} markdown
 */
export function describe(markdown) {
  const paragraphs = markdown
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p && !startsBlock(p));
  const meaning = paragraphs.find((p) => p.startsWith('**What it means.**'));
  const chosen = meaning ?? paragraphs[0] ?? '';
  return shorten(plainText(chosen.replace(/^\*\*[^*]+\.\*\*\s*/, '')));
}

/**
 * The site path for a Markdown file under docs/: README.md becomes the folder index.
 * @param {string} source
 */
function urlFor(source) {
  const path = posix.relative('docs', source);
  if (posix.basename(path) === 'README.md') {
    const dir = posix.dirname(path);
    return dir === '.' ? '' : `${dir}/`;
  }
  return path.replace(/\.md$/, '.html');
}

/**
 * Relative URL from one site path to another.
 * @param {string} from
 * @param {string} to
 */
function relativeUrl(from, to) {
  const fromDir = from.endsWith('/') || from === '' ? from : posix.dirname(from);
  const rel = posix.relative(fromDir || '.', to || '.');
  if (to === '' || to.endsWith('/')) return rel ? `${rel}/` : './';
  return rel;
}

/** @param {string} dir */
function markdownFiles(dir) {
  /** @type {string[]} */
  const out = [];
  for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const path = posix.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...markdownFiles(path));
    else if (entry.name.endsWith('.md')) out.push(path);
  }
  return out.sort();
}

/**
 * @param {Page} page
 * @param {Page[]} pages
 */
function layout(page, pages) {
  const assets = relativeUrl(page.url, 'assets/');
  const home = relativeUrl(page.url, '');
  const nav = [
    ['', 'Docs'],
    ['callbacks.html', 'Callbacks'],
    ['frameworks.html', 'Frameworks'],
    ['doctor.html', 'Doctor'],
    ['playbooks.html', 'Playbooks'],
    ['rejections/', 'Rejections'],
    ['api.html', 'API'],
  ]
    .filter(([url]) => pages.some((p) => p.url === url))
    .map(([url = '', label]) => {
      const current = url === page.url ? ' aria-current="page"' : '';
      return `<a href="${relativeUrl(page.url, url)}"${current}>${label}</a>`;
    })
    .join('\n        ');
  const title = page.url === '' ? `${SITE_NAME} docs` : `${page.title} | ${SITE_NAME}`;
  const canonical = SITE_URL + page.url;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(page.description)}">
    <link rel="canonical" href="${canonical}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${SITE_NAME}">
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(page.description)}">
    <meta property="og:url" content="${canonical}">
    <meta property="og:image" content="${SITE_URL}assets/social-preview.png">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="color-scheme" content="light dark">
    <link rel="icon" href="${assets}mark.svg" type="image/svg+xml">
    <link rel="stylesheet" href="${assets}style.css">
  </head>
  <body>
    <header>
      <a class="logo" href="${home}">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="${assets}logo-dark.svg">
          <img src="${assets}logo-light.svg" alt="cleared" width="125" height="26">
        </picture>
      </a>
      <nav>
        ${nav}
        <a href="${REPO_URL}">GitHub</a>
      </nav>
    </header>
    <main>
${page.body}    </main>
    <footer>
      <p><a href="${REPO_URL}/edit/main/${page.source}">Edit this page</a>. Released under the MIT license.</p>
      <p>cleared is an independent project. It is not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc.</p>
    </footer>
  </body>
</html>
`;
}

const STYLE = `:root {
  --ink: #0c1116;
  --paper: #f6f5f1;
  --green: #2bd67b;
  --deep-green: #0e8a4b;
  --amber: #f2a93b;
  --red: #f0574f;
  --bg: var(--paper);
  --fg: var(--ink);
  --muted: #4a5258;
  --line: #dddbd3;
  --code-bg: #ebe9e2;
  --link: var(--deep-green);
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: var(--ink);
    --fg: var(--paper);
    --muted: #a3aaae;
    --line: #262d33;
    --code-bg: #171e24;
    --link: var(--green);
  }
}
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body {
  margin: 0 auto;
  max-width: 50rem;
  padding: 0 1rem;
  background: var(--bg);
  color: var(--fg);
  font: 1rem/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}
header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1.5rem;
  padding: 1.25rem 0;
  border-bottom: 1px solid var(--line);
}
.logo { display: block; line-height: 0; }
nav { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; font-size: 0.95rem; }
nav a { color: var(--fg); text-decoration: none; }
nav a:hover, nav a[aria-current="page"] { color: var(--link); }
main { padding: 1rem 0 2rem; overflow-wrap: break-word; }
a { color: var(--link); }
h1 { font-size: 2rem; line-height: 1.25; margin: 1.5rem 0 1rem; }
h2 { font-size: 1.4rem; margin: 2rem 0 0.75rem; }
h3 { font-size: 1.15rem; margin: 1.5rem 0 0.5rem; }
h2 a, h3 a, h4 a { color: inherit; text-decoration: none; }
h2 a:hover::after, h3 a:hover::after { content: " #"; color: var(--muted); }
code {
  font: 0.9em/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  background: var(--code-bg);
  padding: 0.1em 0.3em;
  border-radius: 4px;
}
pre {
  background: var(--code-bg);
  padding: 0.9rem 1rem;
  border-radius: 6px;
  overflow-x: auto;
}
pre code { background: none; padding: 0; }
blockquote { margin: 1rem 0; padding: 0.25rem 1rem; border-left: 3px solid var(--green); }
.table { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; font-size: 0.95rem; }
th, td { text-align: left; vertical-align: top; padding: 0.5rem 0.75rem; border-bottom: 1px solid var(--line); }
li + li { margin-top: 0.25rem; }
footer {
  border-top: 1px solid var(--line);
  padding: 1rem 0 2rem;
  color: var(--muted);
  font-size: 0.875rem;
}
footer p { margin: 0.25rem 0; }
footer a { color: inherit; }
`;

/**
 * Builds the site into `outDir` and returns the pages it wrote.
 * Throws on a broken relative link or anchor, or a page without a title.
 * @param {string} outDir
 */
export function buildDocs(outDir) {
  const sources = markdownFiles('docs');
  const urls = new Map(sources.map((source) => [source, urlFor(source)]));
  /** @type {Page[]} */
  const pages = sources.map((source) => {
    const markdown = readFileSync(join(ROOT, source), 'utf8');
    const url = urls.get(source) ?? '';
    /** @type {Page['links']} */
    const links = [];
    const { html, title, ids } = renderMarkdown(markdown, (href) => {
      const resolved = resolveLink(href, source, (target) => {
        const to = urls.get(target) ?? urls.get(posix.join(target, 'README.md'));
        return to === undefined ? undefined : relativeUrl(url, to);
      });
      if (resolved.page) links.push({ href, page: resolved.page, hash: resolved.hash ?? '' });
      else if (href.startsWith('#')) links.push({ href, page: source, hash: href.slice(1) });
      return escapeHtml(resolved.href);
    });
    if (!title) throw new Error(`${source}: the page needs a "# " title`);
    const description = describe(markdown);
    if (!description) throw new Error(`${source}: the page needs a first paragraph`);
    return { source, url, title, description, body: html, ids, links };
  });

  const bySource = new Map(pages.map((page) => [page.source, page]));
  for (const page of pages) {
    for (const link of page.links) {
      const target = bySource.get(link.page) ?? bySource.get(posix.join(link.page, 'README.md'));
      if (link.hash && target && !target.ids.has(link.hash)) {
        throw new Error(`${page.source}: broken anchor in ${link.href}`);
      }
    }
  }

  const out = resolve(outDir);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'assets'), { recursive: true });
  for (const page of pages) {
    const file = join(
      out,
      page.url === '' || page.url.endsWith('/') ? `${page.url}index.html` : page.url,
    );
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, layout(page, pages));
  }
  writeFileSync(join(out, 'assets', 'style.css'), STYLE);
  for (const name of ['logo-light.svg', 'logo-dark.svg', 'mark.svg', 'social-preview.png']) {
    copyFileSync(join(ROOT, '.github', 'assets', name), join(out, 'assets', name));
  }
  const sitemap = pages.map((page) => `  <url><loc>${SITE_URL}${page.url}</loc></url>`).join('\n');
  writeFileSync(
    join(out, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap}\n</urlset>\n`,
  );
  writeFileSync(
    join(out, 'robots.txt'),
    `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}sitemap.xml\n`,
  );
  writeFileSync(join(out, '.nojekyll'), '');
  return pages;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outDir = process.argv[2] ?? join(ROOT, 'site');
  const pages = buildDocs(outDir);
  console.log(`Built ${pages.length} pages into ${relative(process.cwd(), outDir) || '.'}`);
}
