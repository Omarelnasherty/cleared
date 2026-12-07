import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, describe as group, test } from 'vitest';
import { buildDocs, describe, renderMarkdown, slugify } from '../scripts/build-docs.js';
import { listPlaybooks } from '../src/playbooks.js';

const out = fileURLToPath(new URL('./.tmp/site/', import.meta.url));

group('renderMarkdown', () => {
  test('renders headings with anchors, inline code and links', () => {
    const { html, title, ids } = renderMarkdown(
      '# Title\n\nSee `a <b>` and [docs](x.md).\n\n## Test it\n',
      (href) => href.replace('.md', '.html'),
    );
    expect(title).toBe('Title');
    expect(html).toContain('<p>See <code>a &lt;b&gt;</code> and <a href="x.html">docs</a>.</p>');
    expect(html).toContain('<h2 id="test-it"><a href="#test-it">Test it</a></h2>');
    expect(ids.has('test-it')).toBe(true);
  });

  test('renders tight and loose lists, code blocks inside items and tables', () => {
    const { html } = renderMarkdown(
      [
        '- **One.** a',
        '- two',
        '',
        '1. first',
        '',
        '   ```json',
        '   { "a": 1 }',
        '   ```',
        '',
        '2. second',
        '',
        '| A | B |',
        '| - | - |',
        '| `x` | y |',
      ].join('\n'),
    );
    expect(html).toContain('<ul>\n<li><strong>One.</strong> a</li>\n<li>two</li>\n</ul>');
    expect(html).toContain(
      '<li><p>first</p>\n<pre><code class="language-json">{ &quot;a&quot;: 1 }</code></pre></li>',
    );
    expect(html).toContain('<li><p>second</p></li>');
    expect(html).toContain('<tr><td><code>x</code></td><td>y</td></tr>');
  });

  test('escapes HTML in text and code blocks', () => {
    const { html } = renderMarkdown('<script>x</script>\n\n```\n<!DOCTYPE html>\n```\n');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;!DOCTYPE html&gt;');
  });
});

test('slugify matches GitHub anchors', () => {
  expect(slugify('App settings and policy URLs')).toBe('app-settings-and-policy-urls');
  expect(slugify('Still stuck?')).toBe('still-stuck');
});

test('describe uses the meaning of a rejection page, cut to whole sentences', () => {
  const markdown =
    '# X\n\n**Where you see it.** Somewhere.\n\n**What it means.** The `hub.challenge` was wrong. More.\n';
  expect(describe(markdown)).toBe('The hub.challenge was wrong. More.');
});

group('buildDocs', () => {
  const pages = buildDocs(out);

  test('builds every page in docs with a title and a description', () => {
    expect(pages.map((page) => page.url)).toContain('');
    expect(pages.map((page) => page.url)).toContain('rejections/');
    for (const page of pages) {
      const file = page.url === '' || page.url.endsWith('/') ? `${page.url}index.html` : page.url;
      const html = readFileSync(join(out, file), 'utf8');
      expect(html).toMatch(/<title>[^<]+<\/title>/);
      expect(page.description.length).toBeGreaterThan(20);
      expect(html).toContain(`<meta name="description" content="`);
      expect(html).toContain(
        'not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc.',
      );
      expect(html).not.toMatch(/href="(?!https:)[^"]*\.md/);
    }
  });

  test('writes the sitemap, robots.txt and the assets', () => {
    const sitemap = readFileSync(join(out, 'sitemap.xml'), 'utf8');
    for (const page of pages) {
      expect(sitemap).toContain(`<loc>https://omarelnasherty.github.io/cleared/${page.url}</loc>`);
    }
    expect(readFileSync(join(out, 'robots.txt'), 'utf8')).toContain('sitemap.xml');
    for (const name of ['style.css', 'logo-light.svg', 'logo-dark.svg', 'mark.svg']) {
      expect(existsSync(join(out, 'assets', name)), name).toBe(true);
    }
    const css = readFileSync(join(out, 'assets', 'style.css'), 'utf8');
    for (const color of ['#0c1116', '#f6f5f1', '#2bd67b', '#0e8a4b']) expect(css).toContain(color);
  });

  test('links pages to each other and files outside docs to GitHub', () => {
    const html = readFileSync(join(out, 'rejections', 'index.html'), 'utf8');
    expect(html).toContain('href="../callbacks.html#test-it"');
    expect(readFileSync(join(out, 'index.html'), 'utf8')).toContain(
      'href="https://github.com/Omarelnasherty/cleared/tree/main/examples/express"',
    );
  });
});

group('docs content', () => {
  const read = (path: string) =>
    readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), 'utf8');

  test('the playbooks page lists every playbook', () => {
    const markdown = read('docs/playbooks.md');
    for (const playbook of listPlaybooks()) {
      const row = markdown
        .split('\n')
        .find((line) => line.startsWith(`| \`${playbook.permission}\` `));
      expect(row?.split('|').map((cell) => cell.trim())[2], playbook.permission).toBe(
        playbook.product,
      );
    }
  });

  test('the docs index and the nav link every guide', () => {
    const index = read('docs/README.md');
    for (const page of [
      'callbacks',
      'frameworks',
      'doctor',
      'playbooks',
      'privacy-policy',
      'api',
    ]) {
      expect(index).toContain(`](${page}.md)`);
    }
  });

  test('install commands and imports use the scoped package name', () => {
    for (const path of ['README.md', 'docs/frameworks.md', 'docs/api.md', 'docs/doctor.md']) {
      const text = read(path);
      expect(text, path).not.toMatch(/from 'cleared|npx cleared|npm install cleared/);
      expect(text, path).not.toMatch(/—/);
    }
  });
});
