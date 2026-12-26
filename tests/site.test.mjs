import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import { markdownToHtml } from '../scripts/lib.mjs';

const run = promisify(execFile);

test('markdown escapes raw HTML and renders safe links', () => {
  const output = markdownToHtml('# Test\n\n<script>alert(1)</script>\n\n[Home](/)');
  assert.match(output, /<h1>Test<\/h1>/);
  assert.doesNotMatch(output, /<script>/);
  assert.match(output, /&lt;script&gt;/);
  assert.match(output, /href="\/"/);
});

test('markdown renders tables, containers, anchors and editor notes', () => {
  const output = markdownToHtml('## Topics {#topics}\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n::: actions\n[Go](#topics) [Mail](mailto:a@example.com)\n:::\n\n[Insert the date.]\n\n[x](javascript:alert(1))');
  assert.match(output, /<h2 id="topics">Topics<\/h2>/);
  assert.match(output, /<th scope="col">A<\/th>/);
  assert.match(output, /<td>2<\/td>/);
  assert.match(output, /<div class="actions">\n<p><a href="#topics">Go<\/a> <a href="mailto:a@example.com">Mail<\/a><\/p>\n<\/div>/);
  assert.match(output, /<p class="editor-note">\[Insert the date\.\]<\/p>/);
  assert.doesNotMatch(output, /href="javascript/);
});

test('launch plan contains exactly ten articles and ten blogs', async () => {
  const plan = JSON.parse(await readFile('data/content-plan.json', 'utf8')).filter(item => !item.set);
  assert.equal(plan.length, 20);
  assert.equal(plan.filter(item => item.type === 'article').length, 10);
  assert.equal(plan.filter(item => item.type === 'blog').length, 10);
  assert.equal(new Set(plan.map(item => item.slug)).size, 20);
});

test('non-production build includes all drafts and marks them noindex', async () => {
  const manifest = JSON.parse(await readFile('dist/build-manifest.json', 'utf8'));
  assert.equal(manifest.environment, process.env.BUILD_ENV || 'local');
  assert.equal(manifest.indexable, false);
  // Every post still marked draft in content/posts must be built and flagged.
  const drafts = [];
  for (const name of (await readdir('content/posts')).filter(file => file.endsWith('.md'))) {
    const source = await readFile(path.join('content/posts', name), 'utf8');
    if (/^draft:\s*true\s*$/m.test(source)) drafts.push(source.match(/^slug:\s*(\S+)\s*$/m)[1]);
  }
  const built = manifest.pages.filter(page => page.draft && ['article', 'blog'].includes(page.type)).map(page => page.slug);
  assert.deepEqual([...built].sort(), [...drafts].sort());
  assert.equal(manifest.pages.filter(page => ['article', 'blog'].includes(page.type)).length, manifest.totalPlanItems);
  for (const slug of drafts) {
    const draft = await readFile(path.join('dist', slug, 'index.html'), 'utf8');
    assert.match(draft, /noindex,nofollow,noarchive/);
    assert.match(draft, /Editorial draft/);
  }
});

test('homepage renders the hero, topic cards and site schema', async () => {
  const home = await readFile('dist/index.html', 'utf8');
  assert.match(home, /<h1>Tech That Moves Businesses Forward\.<\/h1>/);
  assert.match(home, /<h2 id="topics">Explore the Topics<\/h2>/);
  for (const hub of ['cybersecurity', 'saas', 'ai', 'cloud-infrastructure', 'business-technology', 'developer-data']) {
    assert.match(home, new RegExp(`<h3><a href="/${hub}/">`));
  }
  assert.match(home, /"@type":"Organization"/);
  assert.match(home, /"@type":"WebSite"/);
});

test('production build excludes drafts and never links to them', async () => {
  const out = await mkdtemp(path.join(tmpdir(), 'stack-row-'));
  try {
    await run(process.execPath, ['scripts/build.mjs'], { env: { ...process.env, BUILD_ENV: 'production', OUT_DIR: out, SITE_URL: '' } });
    const manifest = JSON.parse(await readFile(path.join(out, 'build-manifest.json'), 'utf8'));
    assert.equal(manifest.pages.filter(page => page.draft).length, 0);
    const built = new Set(manifest.pages.map(page => page.slug));
    for (const page of manifest.pages) {
      const file = page.slug === '/' ? 'index.html' : path.join(page.slug, 'index.html');
      const html = await readFile(path.join(out, file), 'utf8');
      assert.doesNotMatch(html, /draft-banner|editor-note/);
      for (const [, href] of html.matchAll(/<a href="(\/[^"#]*)"/g)) {
        assert.ok(built.has(href) || href === '/sitemap.xml', `${page.slug} links to unbuilt route ${href}`);
      }
    }
    const sitemap = await readFile(path.join(out, 'sitemap.xml'), 'utf8');
    for (const page of JSON.parse(await readFile('dist/build-manifest.json', 'utf8')).pages.filter(page => page.draft)) {
      assert.ok(!built.has(page.slug), `draft ${page.slug} was built for production`);
      assert.ok(!sitemap.includes(page.url), `draft ${page.slug} is in the production sitemap`);
    }
    // A draft's downloadable datasets stay out of production with the draft.
    for (const name of await readdir('content/pages')) {
      const text = await readFile(path.join('content/pages', name), 'utf8');
      const front = text.split('\n---')[0];
      const files = [...(front.match(/^datasets: (.+)$/m)?.[1].matchAll(/"([^"]+)"/g) || [])].map(m => m[1]);
      for (const file of files) {
        const shipped = await readFile(path.join(out, file)).then(() => true, () => false);
        assert.equal(shipped, !/^draft: true$/m.test(front), `${file} production presence should follow its page`);
        assert.ok(await readFile(path.join('dist', file)).then(() => true, () => false), `${file} missing from the local build`);
      }
    }
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test('production build holds scheduled posts until their publish date', async () => {
  const out = await mkdtemp(path.join(tmpdir(), 'stack-row-'));
  try {
    const scheduled = { slug: '/cloud-infrastructure/private-cloud/', published: '2026-10-13' };
    await run(process.execPath, ['scripts/build.mjs'], { env: { ...process.env, BUILD_ENV: 'production', OUT_DIR: out, SITE_URL: '', BUILD_DATE: '2026-10-12' } });
    let manifest = JSON.parse(await readFile(path.join(out, 'build-manifest.json'), 'utf8'));
    assert.ok(!manifest.pages.some(page => page.slug === scheduled.slug), 'scheduled post was built early');
    assert.ok(!(await readFile(path.join(out, 'sitemap.xml'), 'utf8')).includes(scheduled.slug));
    assert.ok(!(await readFile(path.join(out, 'feed.xml'), 'utf8')).includes(scheduled.slug));
    for (const page of manifest.pages) {
      const html = await readFile(path.join(out, page.slug === '/' ? 'index.html' : path.join(page.slug, 'index.html')), 'utf8');
      assert.ok(!html.includes(`href="${scheduled.slug}"`), `${page.slug} links to a scheduled post`);
    }
    await rm(out, { recursive: true, force: true });
    await run(process.execPath, ['scripts/build.mjs'], { env: { ...process.env, BUILD_ENV: 'production', OUT_DIR: out, SITE_URL: '', BUILD_DATE: scheduled.published } });
    manifest = JSON.parse(await readFile(path.join(out, 'build-manifest.json'), 'utf8'));
    assert.ok(manifest.pages.some(page => page.slug === scheduled.slug), 'scheduled post missing on its publish date');
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test('production build publishes llms.txt and silo structured data', async () => {
  const out = await mkdtemp(path.join(tmpdir(), 'stack-row-'));
  try {
    await run(process.execPath, ['scripts/build.mjs'], { env: { ...process.env, BUILD_ENV: 'production', OUT_DIR: out, SITE_URL: '', BUILD_DATE: '2026-10-12' } });
    const llms = await readFile(path.join(out, 'llms.txt'), 'utf8');
    assert.match(llms, /^# Stack Row/);
    assert.match(llms, /cloud-computing-statistics\//);
    assert.ok(!llms.includes('/cloud-infrastructure/private-cloud/'), 'scheduled post leaked into llms.txt');
    const post = await readFile(path.join(out, 'cloud-infrastructure', 'iaas-vs-paas', 'index.html'), 'utf8');
    assert.match(post, /"isPartOf":\{"@id":"[^"]*\/cloud-infrastructure\/#webpage"\}/);
    const hub = await readFile(path.join(out, 'cloud-infrastructure', 'index.html'), 'utf8');
    assert.match(hub, /"hasPart":\[[^\]]*iaas-vs-paas\/#article/);
    assert.ok(!hub.includes('private-cloud/#article'), 'scheduled post listed in hub hasPart');
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test('brand tokens match the approved brief', async () => {
  const site = JSON.parse(await readFile('data/site.json', 'utf8'));
  assert.deepEqual(site.colors, {
    navy: '#0B2A56', blue: '#2563EB', cyan: '#22D3EE', soft_white: '#F8FAFC', slate: '#374151', white: '#FFFFFF'
  });
  assert.equal(site.fonts.display, 'Sora');
  assert.equal(site.fonts.body, 'Inter');
  assert.equal(site.fonts.technical, 'IBM Plex Mono');
});

test('Google Analytics loads once, without a Tag Manager container, with consent defaults first, on production only', async () => {
  const prod = await mkdtemp(path.join(tmpdir(), 'stack-row-'));
  const staging = await mkdtemp(path.join(tmpdir(), 'stack-row-'));
  try {
    await run(process.execPath, ['scripts/build.mjs'], { env: { ...process.env, BUILD_ENV: 'production', OUT_DIR: prod, SITE_URL: '' } });
    await run(process.execPath, ['scripts/build.mjs'], { env: { ...process.env, BUILD_ENV: 'staging', OUT_DIR: staging, SITE_URL: '' } });
    for (const page of ['index.html', 'privacy/index.html', 'tools/uuid-generator/index.html']) {
      const html = await readFile(path.join(prod, page), 'utf8');
      assert.equal((html.match(/googletagmanager\.com\/gtm\.js/g) || []).length, 0, page);
      assert.match(html, /<head>\s*<meta charset="utf-8">\s*<script>window\.dataLayer/);
      assert.ok(html.indexOf("gtag('consent','default'") < html.indexOf('gtag/js?id='), 'consent default comes before the tag');
      assert.match(html, /ad_storage:'denied'/);
      assert.doesNotMatch(html, /GTM-W64QQ24V/);
      assert.match(html, /gtag\('config','G-8CYQ4PDYLY',\{page_location:location\.origin\+location\.pathname\}\)/);
      assert.equal((html.match(/gtag\/js\?id=G-8CYQ4PDYLY/g) || []).length, 1);
      assert.match(html, /id="consent-banner"/);
      assert.match(html, /id="consent-settings"/);
      const other = await readFile(path.join(staging, page), 'utf8');
      assert.doesNotMatch(other, /googletagmanager|consent-banner|G-8CYQ4PDYLY/);
    }
  } finally {
    await rm(prod, { recursive: true, force: true });
    await rm(staging, { recursive: true, force: true });
  }
});

test('production publishes Markdown copies only for sitemap pages, and staging none', async () => {
  const prod = await mkdtemp(path.join(tmpdir(), 'stack-row-'));
  const staging = await mkdtemp(path.join(tmpdir(), 'stack-row-'));
  try {
    await run(process.execPath, ['scripts/build.mjs'], { env: { ...process.env, BUILD_ENV: 'production', OUT_DIR: prod, SITE_URL: '' } });
    await run(process.execPath, ['scripts/build.mjs'], { env: { ...process.env, BUILD_ENV: 'staging', OUT_DIR: staging, SITE_URL: '' } });
    const list = async dir => (await readdir(dir, { recursive: true })).filter(file => file.endsWith('index.md')).map(file => `/${file.replace(/index\.md$/, '')}`).sort();
    const sitemap = (await readFile(path.join(prod, 'sitemap.xml'), 'utf8')).match(/<loc>[^<]+<\/loc>/g).map(loc => new URL(loc.slice(5, -6)).pathname).sort();
    assert.deepEqual(await list(prod), sitemap);
    assert.deepEqual(await list(staging), []);
    assert.match(await readFile(path.join(prod, 'robots.txt'), 'utf8'), /^Content-Signal: search=yes, ai-input=yes, ai-train=no$/m);
    assert.match(await readFile(path.join(prod, 'index.html'), 'utf8'), /<link rel="alternate" type="text\/markdown" href="[^"]*\/index\.md">/);
    // MCP server: production only, its data covers exactly the pages with Markdown copies, and the card points at the endpoint.
    const mcp = JSON.parse(await readFile(path.join(prod, 'mcp', 'data.json'), 'utf8'));
    assert.deepEqual(mcp.articles.map(article => article.path).sort(), sitemap);
    assert.ok(mcp.calculators.length > 0);
    const card = JSON.parse(await readFile(path.join(prod, '.well-known', 'mcp', 'server-card.json'), 'utf8'));
    assert.equal(card.name, 'org.stackrow/stackrow');
    assert.match(card.remotes[0].url, /\/mcp\/$/);
    assert.deepEqual(JSON.parse(await readFile(path.join(prod, 'mcp', 'server-card.json'), 'utf8')), card);
    assert.equal((await readdir(staging)).includes('mcp'), false);
    const out = JSON.parse((await run('php', ['-r', `require '${path.join(prod, 'mcp', 'index.php')}'; $d = json_decode(file_get_contents('${path.join(prod, 'mcp', 'data.json')}'), true);
      $s = tool_search($d, ['query' => 'ransomware']);
      try { tool_get_article($d, ['url' => '/../../etc/passwd']); $bad = 'served'; } catch (InvalidArgumentException $e) { $bad = 'rejected'; }
      $c = require '${path.join(prod, 'mcp', 'calculators.php')}';
      echo json_encode(['tools' => array_column(mcp_tools($d, $c), 'name'), 'hits' => $s['count'], 'bad' => $bad]);`])).stdout);
    assert.deepEqual(out.tools, ['search_articles', 'get_article', 'list_calculators', 'run_calculator']);
    assert.ok(out.hits > 0);
    assert.equal(out.bad, 'rejected');
  } finally {
    await rm(prod, { recursive: true, force: true });
    await rm(staging, { recursive: true, force: true });
  }
});
