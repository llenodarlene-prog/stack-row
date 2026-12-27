import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { icon } from './icons.mjs';
import { canonical, cleanSlug, escapeHtml, markdownToHtml, publishInstant, PUBLISHED_PATTERN, readContent } from './lib.mjs';

const readJson = async file => JSON.parse(await readFile(file, 'utf8'));
const [site, navigation, assets, plan] = await Promise.all([
  readJson('data/site.json'),
  readJson('data/navigation.json'),
  readJson('data/assets.json'),
  readJson('data/content-plan.json')
]);
const buildEnv = process.env.BUILD_ENV || 'local';
const siteUrl = String(site.url).replace(/\/$/, '');
if (buildEnv === 'production' && process.env.SITE_URL && process.env.SITE_URL.replace(/\/$/, '') !== siteUrl) {
  throw new Error('SITE_URL differs from data/site.json');
}
const indexable = buildEnv === 'production' && site.launch_status === 'ready';
// Google Analytics 4 runs on production only, never on staging or local
// builds. It loads directly through gtag.js, not through a Tag Manager
// container: the container also fired GA4, which counted every page view
// twice and added about 1 MB of script. Consent Mode v2 starts with analytics
// denied in the EEA, the UK and Switzerland and granted elsewhere; advertising
// storage is always denied. A visitor's choice from the cookie banner (saved
// in localStorage) overrides the default before the tag loads. The page
// address sent to GA4 never includes a query string, which can hold
// calculator values from share links.
const ga4Id = (site.analytics?.environments || []).includes(buildEnv) && /^G-[A-Z0-9]{6,12}$/.test(site.analytics?.ga4_id || '') ? site.analytics.ga4_id : '';
const gtmId = ga4Id;
const CONSENT_REGIONS = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH'];
const gtmHead = ga4Id ? `
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
  gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500,region:${JSON.stringify(CONSENT_REGIONS)}});
  gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});
  try{var c=localStorage.getItem('stackrow:consent');if(c==='granted'||c==='denied')gtag('consent','update',{analytics_storage:c});}catch(e){}
  gtag('js',new Date());gtag('config','${ga4Id}',{page_location:location.origin+location.pathname});</script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=${ga4Id}"></script>` : '';
const consentBanner = gtmId ? `
  <div class="consent-banner" id="consent-banner" role="region" aria-label="Cookie choices" hidden><p>Stack Row uses Google Analytics cookies to see which pages are useful. No advertising cookies are used. <a href="/privacy/#cookies-and-similar-technologies">Privacy policy</a></p><div class="consent-actions"><button type="button" class="consent-accept" data-consent="granted">Accept analytics</button><button type="button" class="consent-reject" data-consent="denied">Reject</button></div></div>` : '';
const dist = path.resolve(process.env.OUT_DIR || 'dist');
// Posts dated after the build day (UTC) are scheduled. Production leaves them
// out exactly like drafts; the daily production deploy publishes them on time.
const buildDate = process.env.BUILD_DATE || new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(buildDate)) throw new Error('BUILD_DATE must be YYYY-MM-DD');
// BUILD_DATE alone means "any time that day"; without it, the build runs at the current minute.
const buildNow = process.env.BUILD_DATE ? Date.parse(`${buildDate}T23:59:59Z`) : Date.now();

async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => entry.isDirectory() ? files(path.join(dir, entry.name)) : [path.join(dir, entry.name)]))).flat();
}

await mkdir(dist, { recursive: true });
// The stylesheet and script are published under content-hashed names, so a
// long cache lifetime can never pair new markup with an old file.
async function fingerprint(source, folder, name, extension) {
  const content = await readFile(source);
  const hash = createHash('sha256').update(content).digest('hex').slice(0, 10);
  await mkdir(path.join(dist, folder), { recursive: true });
  await writeFile(path.join(dist, folder, `${name}.${hash}.${extension}`), content);
  return `/${folder}/${name}.${hash}.${extension}`;
}
const stylesheet = await fingerprint('src/styles/main.css', 'styles', 'main', 'css');
const script = await fingerprint('src/scripts/main.js', 'scripts', 'main', 'js');
// Interactive tools load their own stylesheet and scripts on their page only.
// A calculator page names its tool in front matter; the tool's partial holds
// its inputs, and toolShell() wraps them with the shared actions and results.
// Tabler icons (MIT, src/icons/tabler) are inlined once per tool page as an SVG
// sprite; markup and scripts reference them with <use href="#ti-name">.
const tablerNames = (await readdir('src/icons/tabler')).filter(file => file.endsWith('.svg')).map(file => file.slice(0, -4)).sort();
const tablerSprite = `<svg class="ti-sprite" aria-hidden="true" focusable="false" width="0" height="0">${(await Promise.all(tablerNames.map(async name => {
  const inner = (await readFile(`src/icons/tabler/${name}.svg`, 'utf8')).replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/\s+/g, ' ').trim();
  return `<symbol id="ti-${name}" viewBox="0 0 24 24">${inner}</symbol>`;
}))).join('')}</svg>`;
const tablerIcon = (name, className = '') => (tablerNames.includes(name) ? `<svg class="ti${className ? ` ${className}` : ''}" aria-hidden="true" focusable="false"><use href="#ti-${name}"></use></svg>` : '');
const withIcons = html => html.replace(/\{\{icon:([a-z0-9-]+)\}\}/g, (match, name) => tablerIcon(name));
const questionStyles = await fingerprint('src/styles/questions.css', 'styles', 'questions', 'css');
const calculatorStyles = await fingerprint('src/styles/calculator.css', 'styles', 'calculator', 'css');
const toolCore = await fingerprint('src/scripts/tool-core.js', 'scripts', 'tool-core', 'js');
const toolFormulas = await fingerprint('src/scripts/tool-formulas.js', 'scripts', 'tool-formulas', 'js');
// toolShell options let converters, generators and validators use their own
// labels, actions and privacy statement. Defaults match the calculators.
function toolShell(inputs, { example = true, submit = 'Calculate', submitIcon = 'calculator', exampleLabel = 'Load example', reset = 'Reset calculator', copy = 'Copy results', csv = 'Download CSV', share = true, forget = true, print = true, privacy = 'Calculations run in your browser. Nothing you enter is sent to Stack Row.', empty = 'Start typing and results appear here instantly, with the formula behind each one. Or load the example.', heading = 'Calculator', resultsTitle = 'Results' } = {}) {
  return `<section class="calc" id="calculator" aria-labelledby="calc-title">
  <h2 id="calc-title" class="visually-hidden">${heading}</h2>
  <noscript><p class="calc-note">This ${heading.toLowerCase()} needs JavaScript. The method below explains how each result is worked out.</p></noscript>
  <div class="calc-shell">
    <div class="calc-inputs">
${inputs}
        <div class="calc-actions">
          <button type="submit" class="calc-primary">{{icon:${submitIcon}}}${submit}</button>${example ? `
          <button type="button" class="calc-secondary" id="calc-example">{{icon:sparkles}}${exampleLabel}</button>` : ''}
          <button type="button" class="calc-link" id="calc-reset">{{icon:refresh}}${reset}</button>
        </div>
      </form>
    </div>
    <div class="calc-results" aria-labelledby="calc-results-title">
      <h2 id="calc-results-title" class="calc-results-title">{{icon:chart-bar}}${resultsTitle}</h2>
      <div id="calc-output" class="calc-output"><div class="calc-empty">{{icon:bulb}}<p>${empty}</p></div></div>
      <p class="calc-warning" id="calc-warning" role="alert" hidden></p>
      <div class="calc-result-actions" id="calc-result-actions" hidden>
        <button type="button" class="calc-secondary" id="calc-copy">{{icon:copy}}${copy}</button>${share ? `
        <button type="button" class="calc-secondary" id="calc-share">{{icon:share}}Copy share link</button>` : ''}
        <button type="button" class="calc-secondary" id="calc-csv">{{icon:download}}${csv}</button>${print ? `
        <button type="button" class="calc-secondary" id="calc-print">{{icon:printer}}Print results</button>` : ''}${forget ? `
        <button type="button" class="calc-link" id="calc-forget">Forget saved calculation</button>` : ''}
      </div>
      <p class="calc-privacy">{{icon:lock}}${privacy}</p>
      <p class="visually-hidden" id="calc-status" aria-live="polite"></p>
    </div>
  </div>
</section>`;
}
const calculatorTools = {
  'arr-mrr': {
    scripts: [await fingerprint('src/scripts/arr-mrr-formulas.js', 'scripts', 'arr-mrr-formulas', 'js'), await fingerprint('src/scripts/arr-mrr-calculator.js', 'scripts', 'arr-mrr-calculator', 'js')],
    markup: withIcons(await readFile('src/partials/arr-mrr-calculator.html', 'utf8'))
  }
};
// Tools that need extra data files (such as dated price tables) list them here.
const hubScript = await fingerprint('src/scripts/tools-hub.js', 'scripts', 'tools-hub', 'js');
const toolExtras = { 'ai-token': [await fingerprint('src/scripts/llm-prices.js', 'scripts', 'llm-prices', 'js')], 'api-gateway-cost': [await fingerprint('src/scripts/apigw-prices.js', 'scripts', 'apigw-prices', 'js')], 'cloud-cost': [await fingerprint('src/scripts/cloud-prices.js', 'scripts', 'cloud-prices', 'js')], 'cicd-cost': [await fingerprint('src/scripts/cicd-prices.js', 'scripts', 'cicd-prices', 'js')] };
for (const name of ['markup', 'binary-hex', 'raid', 'download-time', 'roi', 'cpm', 'roas', 'statistical-significance', 'business-valuation', 'ai-token', 'subnet', 'profit-margin', 'employee-cost', 'burn-rate', 'billable-hours', 'api-gateway-cost', 'ai-roi', 'workflow-automation-roi', 'software-tco', 'cloud-cost', 'cicd-cost']) {
  calculatorTools[name] = {
    scripts: [toolCore, toolFormulas, ...(toolExtras[name] || []), await fingerprint(`src/scripts/${name}-calculator.js`, 'scripts', `${name}-calculator`, 'js')],
    markup: withIcons(toolShell(await readFile(`src/partials/${name}-calculator.html`, 'utf8')))
  };
}
// Developer and business utilities: each names its partial, its page script,
// any extra logic files, and its shell options.
const utilityTools = {
  'unix-timestamp-converter': { logic: ['developer-tool-formulas'], shell: { heading: 'Converter', submit: 'Convert', submitIcon: 'transform', exampleLabel: 'Load example', reset: 'Reset converter', csv: 'Download CSV', forget: false, print: false, privacy: 'Conversions run in your browser. Nothing is saved, and bulk lists never enter the page address.', empty: 'Enter a timestamp or a date and the conversion appears here as you type.' } },
  'uuid-generator': { logic: ['developer-tool-formulas'], shell: { heading: 'Generator', submit: 'Generate', submitIcon: 'fingerprint', exampleLabel: 'Check an example', reset: 'Reset generator', copy: 'Copy all', csv: 'Download CSV', share: false, forget: false, print: false, privacy: 'UUIDs are generated in your browser with the Web Cryptography API. They are not sent to Stack Row, saved, or added to the page address.', empty: 'Choose your options and select Generate.' } },
  'url-encoder-decoder': { logic: ['developer-tool-formulas'], shell: { heading: 'Encoder', submit: 'Run', submitIcon: 'transform', reset: 'Reset encoder', copy: 'Copy output', csv: 'Download TXT', share: false, forget: false, print: false, privacy: 'Text is processed in your browser and never fetched, saved, or put in the page address. URLs can contain tokens or personal data, so share them with care.', empty: 'Paste text or a URL and the result appears here as you type.' } },
  'xml-formatter-validator': { logic: ['developer-tool-formulas'], shell: { heading: 'Formatter', submit: 'Run', submitIcon: 'file-code', reset: 'Reset formatter', copy: 'Copy XML', csv: 'Download XML', share: false, forget: false, print: false, privacy: 'XML is processed in your browser. Files are read on this device only. Nothing is uploaded, saved, or put in the page address, and no external entity or URL is ever loaded.', empty: 'Paste XML or open a file, and the formatted result appears here as you type.' } },
  'json-validator-formatter': { logic: ['developer-tool-formulas'], shell: { heading: 'Formatter', submit: 'Run', submitIcon: 'braces', reset: 'Reset formatter', copy: 'Copy output', csv: 'Download JSON', share: false, forget: false, print: false, privacy: 'JSON is processed in your browser. Files are read on this device only. Nothing is uploaded, saved, or put in the page address. Avoid pasting secrets into any online tool.', empty: 'Paste JSON or open a file, and the result appears here as you type.' } },
  'customer-lifetime-value-calculator': { logic: ['business-tool-formulas'], shell: {} },
  'passphrase-generator': { logic: ['utility-tool-formulas', 'eff-wordlist'], shell: { heading: 'Generator', submit: 'Generate', submitIcon: 'key', exampleLabel: 'Load example', reset: 'Reset generator', copy: 'Copy all', csv: 'Download TXT', share: false, forget: false, print: false, privacy: 'Passphrases are generated in your browser with the Web Cryptography API. They are never sent, saved, or put in the page address.', empty: 'Choose your options and select Generate.' } },
  'yaml-formatter': { logic: ['vendor/js-yaml.min', 'utility-tool-formulas'], shell: { heading: 'Formatter', submit: 'Run', submitIcon: 'file-code', reset: 'Reset formatter', copy: 'Copy output', csv: 'Download YAML', share: false, forget: false, print: false, privacy: 'YAML is processed in your browser. Files are read on this device only. Nothing is uploaded, saved, or put in the page address.', empty: 'Paste YAML or open a file, and the result appears here as you type.' } },
  'uptime-calculator': { logic: ['utility-tool-formulas'], shell: {} },
  'cron-generator': { logic: ['utility-tool-formulas'], shell: { heading: 'Generator', submit: 'Show schedule', submitIcon: 'calendar-time', reset: 'Reset generator', copy: 'Copy expression', csv: 'Download TXT', forget: false, print: false, privacy: 'Schedules are worked out in your browser. Nothing is saved, and only the expression and time zone can go in a share link.', empty: 'Enter a cron expression or build one, and its schedule appears here.' } },
  'software-rfp-builder': { logic: ['tool-formulas'], shell: { heading: 'RFP builder', submit: 'Build RFP', submitIcon: 'file-text', exampleLabel: 'Load example', reset: 'Start over', copy: 'Copy summary', print: true, privacy: 'Everything stays in your browser. Organization name, contacts, dates and budget never go into a share link.', empty: 'Choose a category and select Build RFP. Add vendor scores to rank proposals.' } },
  'ai-policy-builder': { logic: ['governance-tool-formulas'], shell: { heading: 'Policy builder', submit: 'Build policy', submitIcon: 'file-text', exampleLabel: 'Load example', reset: 'Start over', copy: 'Copy summary', print: true, privacy: 'Everything stays in your browser. Your organization name, owner, contact and tool list never go into a share link.', empty: 'Choose your rules and select Build policy.' } },
  'incident-response-plan-builder': { logic: ['governance-tool-formulas'], shell: { heading: 'Plan builder', submit: 'Build plan', submitIcon: 'shield', exampleLabel: 'Load example', reset: 'Start over', copy: 'Copy summary', print: true, privacy: 'Everything stays in your browser. Names, phone numbers and outside contacts never go into a share link.', empty: 'Fill in your team and select Build plan.' } },
  'vendor-risk-assessment': { logic: ['governance-tool-formulas'], shell: { heading: 'Vendor scorecard', submit: 'Score vendor', submitIcon: 'shield', exampleLabel: 'Load example', reset: 'Start over', copy: 'Copy summary', print: true, privacy: 'Scores are worked out in your browser. The vendor name never goes into a share link.', empty: 'Describe the vendor and score each domain from its answers.' } },
  'cyberattack-tracker': { logic: ['cyber-incidents', 'kev-snapshot'], shell: false, core: false },
  'invoice-generator': { logic: ['business-tool-formulas'], shell: { heading: 'Invoice generator', submit: 'Update invoice', submitIcon: 'file-invoice', reset: 'Start a new invoice', copy: 'Copy summary', csv: 'Download draft (JSON)', share: false, forget: true, print: true, privacy: 'Your invoice stays in this browser. Nothing is uploaded or sent, and a draft is saved only if you tick the box. This tool does not send invoices, take payments, or give tax advice.', empty: 'Fill in the details and your invoice appears here.', resultsTitle: 'Invoice' } }
};
for (const [name, { logic = [], shell = {}, core = true }] of Object.entries(utilityTools)) {
  calculatorTools[name] = {
    scripts: [...(core ? [toolCore] : []), ...await Promise.all(logic.map(file => fingerprint(`src/scripts/${file}.js`, 'scripts', file.replace(/\//g, '-'), 'js'))), await fingerprint(`src/scripts/${name}.js`, 'scripts', name, 'js')],
    markup: withIcons(shell === false ? await readFile(`src/partials/${name}.html`, 'utf8') : toolShell(await readFile(`src/partials/${name}.html`, 'utf8'), shell))
  };
}
const toolFor = item => calculatorTools[item.tool || 'arr-mrr'];
for (const asset of assets.filter(item => item.deploy !== false)) {
  const source = asset.path.replace(/^\//, '');
  const target = path.join(dist, source);
  await mkdir(path.dirname(target), { recursive: true });
  await cp(source, target);
  // Photos ship with a WebP copy made from the same file (see image()).
  if (/^assets\/images\/.+\.jpg$/.test(source) && existsSync(source.replace(/\.jpg$/, '.webp'))) await cp(source.replace(/\.jpg$/, '.webp'), target.replace(/\.jpg$/, '.webp'));
}

const contentFiles = (await files('content')).filter(file => file.endsWith('.md')).sort();
const all = [];
const routes = new Map();
for (const file of contentFiles) {
  const { metadata, body } = await readContent(file);
  for (const field of ['title', 'description', 'slug', 'type']) {
    if (!metadata[field]) throw new Error(`${file}: missing ${field}`);
  }
  if (!/^\/(?:$|.*\/)$/.test(metadata.slug)) throw new Error(`${file}: invalid slug`);
  if (routes.has(metadata.slug)) throw new Error(`${file}: duplicate route ${metadata.slug}`);
  routes.set(metadata.slug, file);
  if (metadata.published && !PUBLISHED_PATTERN.test(String(metadata.published))) throw new Error(`${file}: published must be YYYY-MM-DD or YYYY-MM-DDTHH:MMZ`);
  all.push({ ...metadata, body, source: file, scheduled: Boolean(metadata.published) && publishInstant(metadata.published) > buildNow });
}
const isPost = item => ['article', 'blog'].includes(item.type);
const planById = new Map(plan.map((item, index) => [item.id, { ...item, index }]));
const visible = all.filter(item => !(buildEnv === 'production' && (item.draft === true || item.scheduled)));
const bySlug = new Map(visible.map(item => [item.slug, item]));
// Downloadable datasets ship only with the page that lists them, so a draft's
// data stays out of production with the draft.
for (const item of visible) for (const file of [].concat(item.datasets || [])) {
  if (!/^\/assets\/data\/[\w.-]+\.csv$/.test(file)) throw new Error(`${item.source}: dataset ${file} must be a CSV under /assets/data/`);
  const target = path.join(dist, file.slice(1));
  await mkdir(path.dirname(target), { recursive: true });
  await cp(file.slice(1), target);
}
const posts = visible.filter(isPost).sort((a, b) => (planById.get(a.content_id)?.index ?? 99) - (planById.get(b.content_id)?.index ?? 99));
const publishedPosts = posts.filter(item => item.draft !== true && !item.scheduled);
const hubs = visible.filter(item => item.type === 'hub');
const assetByPath = new Map(assets.map(asset => [asset.path, asset]));

// Internal links may only point at routes that exist in this build, so a
// production build never links to an excluded draft.
const staticRoutes = new Set(['/sitemap.xml', '/feed.xml']);
const isAvailable = href => !href.startsWith('/') || bySlug.has(href.split('#')[0]) || staticRoutes.has(href);
const unlink = markdown => markdown.replace(/\[([^\]]+)\]\((\/[^)\s]*)\)/g, (match, text, href) => isAvailable(href) ? match : text);
const render = markdown => markdownToHtml(unlink(markdown));
const minutes = item => Math.max(1, Math.round(item.body.split(/\s+/).length / 220));
const anchor = text => text.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[^;]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function image(key, { sizes, eager = false, decorative = false }) {
  const large = assetByPath.get(`/assets/images/${key}-1600.jpg`);
  const small = assetByPath.get(`/assets/images/${key}-800.jpg`);
  if (!large || !small) throw new Error(`unknown image: ${key}`);
  const tag = `<img src="${small.path}" srcset="${small.path} ${small.width}w, ${large.path} ${large.width}w" sizes="${sizes}" width="${large.width}" height="${large.height}" alt="${decorative ? '' : escapeHtml(large.alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`;
  // A WebP copy of each size is served to browsers that support it; the JPEG
  // stays as the fallback and keeps the alt text and dimensions.
  const webp = [small, large].map(asset => asset.path.replace(/\.jpg$/, '.webp'));
  if (!webp.every(file => existsSync(file.replace(/^\//, '')))) return tag;
  return `<picture><source type="image/webp" srcset="${webp[0]} ${small.width}w, ${webp[1]} ${large.width}w" sizes="${sizes}">${tag}</picture>`;
}

const typeLabels = { article: 'Article', blog: 'Blog' };
// Visible publish and update dates. Scheduled posts carry their scheduled day,
// which is the day they go live.
const isoDate = value => new Date(publishInstant(value)).toISOString();
const shortDate = value => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(publishInstant(value)));
const fullDate = value => new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(publishInstant(value)));
const dateTag = (value, fmt = shortDate) => value ? `<time datetime="${isoDate(value)}">${fmt(value)}</time>` : '';
const postDates = item => {
  if (!item.published) return '';
  const updated = item.modified && isoDate(item.modified).slice(0, 10) > isoDate(item.published).slice(0, 10);
  return `<span>Published ${dateTag(item.published, fullDate)}</span>${updated ? `<span>Updated ${dateTag(item.modified, fullDate)}</span>` : ''}`;
};
const pills = item => `<span class="pill pill-${item.type}">${typeLabels[item.type]}</span>${item.draft ? '<span class="pill pill-draft">Draft</span>' : ''}`;

function cardKind(entry) {
  const target = entry.href ? bySlug.get(entry.href) : null;
  if (target?.type === 'hub') return 'topic';
  if (target && isPost(target)) return 'post';
  return entry.text ? 'feature' : 'chip';
}

function card(entry) {
  const { title, href, text } = entry;
  const target = href ? bySlug.get(href) : null;
  const kind = cardKind(entry);
  const glyph = entry.icon || (kind === 'topic' ? target.icon : '');
  const badge = glyph ? `<span class="icon-badge">${icon(glyph)}</span>` : '';
  if (kind === 'chip') return `<li class="chip">${badge}<span>${escapeHtml(title)}</span></li>`;
  const media = kind === 'topic' && target.image ? `<div class="card-media">${image(target.image, { sizes: '(min-width: 900px) 380px, 100vw' })}</div>` : '';
  const label = kind === 'post' ? `<p class="pill-row">${pills(target)}${target.published ? `<span class="card-date">${dateTag(target.published)}</span>` : ''}</p>` : '';
  const heading = href ? `<a href="${href}">${escapeHtml(title)}</a>` : escapeHtml(title);
  const more = href ? `<span class="card-more" aria-hidden="true">${kind === 'topic' ? 'Explore' : 'Read'} ${icon('arrow-right')}</span>` : '';
  return `<article class="card card-${kind}">${media}<div class="card-body">${badge}${label}<h3>${heading}</h3>${text ? render(text) : ''}${more}</div></article>`;
}

function parseCards(lines) {
  const cards = [];
  for (const line of lines) {
    const heading = line.match(/^###\s+(?:\[([^\]]+)\]\(([^)\s]+)\)|(.+?))(?:\s+\{icon:([a-z-]+)\})?$/);
    if (heading) cards.push({ title: heading[1] || heading[3], href: heading[2] || '', icon: heading[4] || '', text: '' });
    else if (line.trim() && cards.length) cards.at(-1).text = `${cards.at(-1).text} ${line.trim()}`.trim();
  }
  return cards.filter(item => isAvailable(item.href));
}

function cardGrid(cards) {
  const kind = cardKind(cards[0]);
  if (kind === 'chip') return `<ul class="chip-row">${cards.map(card).join('')}</ul>`;
  return `<div class="card-grid card-grid-${kind}">${cards.map(card).join('')}</div>`;
}

// A hub's articles and blogs as a filterable index table.
function coverage(item) {
  const hubPosts = posts.filter(post => post.slug.startsWith(item.slug));
  if (!hubPosts.length) return '';
  const types = new Set(hubPosts.map(post => post.type));
  const filters = types.size > 1
    ? `<div class="filters" role="group" aria-label="Filter coverage"><button type="button" data-filter="all" aria-pressed="true">All Content</button><button type="button" data-filter="article" aria-pressed="false">Articles</button><button type="button" data-filter="blog" aria-pressed="false">Blogs</button></div>`
    : '';
  const rows = hubPosts.map(post => `<tr data-type="${post.type}"><td class="index-title"><a href="${post.slug}">${escapeHtml(post.title)}</a><p>${escapeHtml(post.description)}</p></td><td class="index-type">${pills(post)}</td><td class="index-length">${post.published ? `${dateTag(post.published)}<br>` : ''}${minutes(post)} min read</td><td class="index-arrow" aria-hidden="true">${icon('arrow-right')}</td></tr>`).join('');
  return `${filters}<div class="table-wrap index-wrap"><table class="index-table"><thead><tr><th scope="col">Title</th><th scope="col">Type</th><th scope="col" class="index-length">Length</th><th scope="col" class="index-arrow"><span class="visually-hidden">Open</span></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

const isNumeric = value => /^[$€£]?\d[\d,]*(?:\.\d+)?%?$/.test(String(value).trim());
const toNumber = value => Number(String(value).replace(/[^\d.]/g, ''));

// Reads every markdown table in a post, with the "## " heading it sits under
// and the line it starts on.
function tables(body) {
  const lines = body.replace(/\r/g, '').split('\n');
  const found = [];
  let heading = '';
  let rows = [];
  let start = 0;
  for (let index = 0; index <= lines.length; index++) {
    const line = lines[index] ?? '';
    if (/^##\s/.test(line)) heading = line.replace(/^##\s+/, '');
    if (line.trim().startsWith('|')) {
      if (!rows.length) start = index;
      rows.push(line.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim()));
      continue;
    }
    if (rows.length > 2) found.push({ heading, head: rows[0], data: rows.slice(2), start });
    rows = [];
  }
  return found;
}

// The data a post's chart is drawn from: the first table with a numeric column,
// after setting aside rows the post excludes (front matter chart_exclude) and
// rows measured in a different unit. chart_column names the column to plot.
function chartData(post) {
  const excluded = String(post.chart_exclude || '').split(',').map(entry => entry.trim().toLowerCase()).filter(Boolean);
  const unit = value => String(value).replace(/[\d.,\s]/g, '');
  for (const table of tables(post.body)) {
    const kept = table.data.filter(row => !excluded.includes(row[0].toLowerCase()));
    const wanted = post.chart_column ? [table.head.indexOf(post.chart_column)].filter(column => column > 0) : table.head.map((_, column) => column).slice(1);
    for (const column of wanted) {
      const numeric = kept.filter(row => isNumeric(row[column] || ''));
      const rows = numeric.filter(row => unit(row[column]) === unit(numeric[0][column]));
      if (rows.length < 2) continue;
      const others = post.chart_column ? [] : table.head.map((_, index) => index).filter(index => index > column && rows.every(row => isNumeric(row[index] || '')));
      return { ...table, rows, series: [column, ...others].slice(0, 2) };
    }
  }
  return null;
}

// A chart drawn from a post's own data table. On other pages it only exists
// while that post is part of the build, so unpublished figures never reach
// production. Inside the post itself it sits above the table it summarizes.
function chartFigure(post, inPost) {
  const table = chartData(post);
  if (!table) return null;
  const { series, rows: data } = table;
  // Series share one scale only when they share a unit; otherwise each column scales to its own maximum.
  const unit = column => String(data[0][column]).replace(/[\d.,\s]/g, '');
  const shared = series.every(column => unit(column) === unit(series[0]));
  const columnMax = column => Math.max(...data.map(row => toNumber(row[column])));
  const max = column => shared ? Math.max(...series.map(columnMax)) : columnMax(column);
  const sourceColumn = table.head.findIndex(cell => /source/i.test(cell));
  const sources = sourceColumn > -1 ? [...new Set(data.map(row => row[sourceColumn]))] : [];
  const legend = series.map((column, index) => `<li class="key-${index + 1}">${escapeHtml(table.head[column])}</li>`).join('');
  const title = escapeHtml(table.heading || post.title);
  const caption = `<figcaption><p class="eyebrow">${inPost ? 'Chart' : 'Featured Data'}</p>${inPost ? `<p class="chart-title">${title}</p>` : `<h3>${title}</h3>`}<ul class="chart-legend">${legend}</ul></figcaption>`;
  const source = sources.length === 1 ? `Source: ${escapeHtml(sources[0])}${inPost ? '.' : ', as reported in the article.'} ` : '';
  const footer = inPost
    ? (source ? `<p class="chart-source">${source}</p>` : '')
    : `<p class="chart-source">${source}<a href="${post.slug}">Read the Article ${icon('arrow-right')}</a></p>`;
  let plot;
  // A single percentage series reads best as progress rings.
  if (series.length === 1 && data.every(row => String(row[series[0]]).trim().endsWith('%'))) {
    const detail = table.head.findIndex((_, column) => column > 0 && column !== series[0] && column !== sourceColumn);
    plot = `<ul class="rings">${data.map(row => `<li class="ring"><svg viewBox="0 0 120 120" style="--v:${toNumber(row[series[0]]).toFixed(1)}" aria-hidden="true"><circle class="ring-track" cx="60" cy="60" r="52" pathLength="100"/><circle class="ring-value" cx="60" cy="60" r="52" pathLength="100"/></svg><b>${escapeHtml(row[series[0]])}</b><strong>${escapeHtml(row[0])}</strong>${detail > -1 ? `<span>${escapeHtml(table.head[detail])}: ${escapeHtml(row[detail])}</span>` : ''}</li>`).join('')}</ul>`;
  } else {
    plot = `<dl class="chart-rows">${data.map(row => `<div class="chart-row"><dt>${escapeHtml(row[0])}</dt><dd>${series.map((column, index) => `<span class="bar bar-${index + 1}" style="--v:${(toNumber(row[column]) / max(column) * 100).toFixed(1)}%"><b>${escapeHtml(row[column])}</b><span class="visually-hidden"> ${escapeHtml(table.head[column])}</span></span>`).join('')}</dd></div>`).join('')}</dl>`;
  }
  return { html: `<figure class="chart glass">${caption}${plot}${footer}</figure>`, start: table.start };
}

function chart(route) {
  const post = bySlug.get(route);
  if (!post) return '';
  const figure = chartFigure(post, false);
  if (!figure) throw new Error(`${post.source}: no numeric table to chart`);
  return figure.html;
}

// A post with no numeric table gets a flow diagram of the steps in its first
// table instead, so nothing is charted that the post does not contain.
function flowFigure(post) {
  const [table] = tables(post.body);
  if (!table) return null;
  const steps = table.data.map(row => `<li><span>${escapeHtml(row[0])}</span></li>`).join('');
  return { html: `<figure class="chart flow glass"><figcaption><p class="eyebrow">Diagram</p><p class="chart-title">${escapeHtml(table.heading || post.title)}</p></figcaption><ol class="flow-steps">${steps}</ol></figure>`, start: table.start };
}

// Compact link tiles for the articles and blogs a text section mentions.
function linkTiles(markdown) {
  const seen = new Set();
  const targets = [...markdown.matchAll(/\[[^\]]+\]\((\/[^)\s#]*)\)/g)].map(match => bySlug.get(match[1])).filter(target => target && isPost(target) && !seen.has(target.slug) && seen.add(target.slug));
  if (!targets.length) return '';
  return `<ul class="link-tiles">${targets.map(target => `<li><a href="${target.slug}"><span class="pill-row">${pills(target)}</span><strong>${escapeHtml(target.title)}</strong>${icon('arrow-right')}</a></li>`).join('')}</ul>`;
}

// Renders one "## " section. A section whose card list or coverage grid ends
// up empty is dropped whole, so no heading is left introducing nothing.
function section(markdown, item, state) {
  const [rawHeading, ...rest] = markdown.split('\n');
  // "## Heading {image:name}" sets the image beside the copy;
  // "## Heading {backdrop:name}" puts the copy on a glass panel over the image.
  const attribute = rawHeading.match(/\s+\{(image|backdrop):([a-z0-9-]+)\}\s*$/);
  const headingLine = attribute ? rawHeading.slice(0, attribute.index) : rawHeading;
  const parts = [];
  let buffer = [];
  let block = null;
  let empty = false;
  let blocks = 0;
  let charts = 0;
  // A table needs the full width, so it counts as a block of its own.
  const flush = () => {
    if (buffer.join('').trim()) {
      const html = render(buffer.join('\n'));
      const at = html.indexOf('<div class="table-wrap">');
      if (at > -1) { parts.push(html.slice(0, at), html.slice(at)); blocks++; } else parts.push(html);
    }
    buffer = [];
  };
  for (const line of rest) {
    const open = line.match(/^:::\s*(cards|coverage|chart)(?:\s+(\/\S*))?$/);
    if (!block && open) { flush(); block = { kind: open[1], route: open[2], lines: [] }; continue; }
    if (block && line.trim() === ':::') {
      if (block.kind === 'cards') {
        const cards = parseCards(block.lines);
        if (cards.length) parts.push(cardGrid(cards)); else empty = true;
      } else if (block.kind === 'chart') {
        // A chart whose article is not in this build is skipped on its own.
        const figure = chart(block.route);
        if (figure) { parts.push(figure); charts++; } else blocks--;
      } else {
        const index = coverage(item);
        if (index) parts.push(index); else empty = true;
      }
      blocks++;
      block = null;
      continue;
    }
    (block ? block.lines : buffer).push(line);
  }
  flush();
  if (empty || !parts.length) return '';
  const heading = render(headingLine);
  const textOnly = !blocks || (blocks === 1 && parts[parts.length - 1].startsWith('<ul class="chip-row">'));
  const tiles = textOnly ? linkTiles(markdown) : '';
  if (attribute?.[1] === 'backdrop') {
    return `<section class="band band-backdrop" style="--backdrop:url('/assets/images/${attribute[2]}-1600.jpg')"><div class="shell"><div class="backdrop-panel">${heading}${parts.join('\n')}${tiles}</div></div></section>`;
  }
  if (attribute?.[1] === 'image') {
    const flip = state.media++ % 2 === 1;
    return `<section class="band band-media${flip ? ' band-media-flip' : ''}"><div class="shell media"><figure class="media-figure">${image(attribute[2], { sizes: '(min-width: 900px) 560px, 100vw' })}</figure><div class="media-body">${heading}${parts.join('\n')}${tiles}</div></div></section>`;
  }
  if (markdown.includes('::: callout')) return `<section class="band band-callout"><div class="shell">${heading}${parts.join('\n')}</div></section>`;
  // Text-only sections use a two-column layout: heading left, copy right.
  if (textOnly) {
    return `<section class="band band-split"><div class="shell split"><div class="split-head">${heading}</div><div class="split-body">${parts.join('\n')}${tiles}</div></div></section>`;
  }
  const [intro, ...others] = parts[0].startsWith('<p') ? parts : ['', ...parts];
  return `<section class="band${charts ? ' band-data' : ''}"><div class="shell"><div class="band-head">${heading}${intro}</div>${others.join('\n')}</div></section>`;
}

function split(body) {
  const lines = body.replace(/\r/g, '').split('\n');
  const chunks = [[]];
  for (const line of lines) {
    if (/^##\s/.test(line)) chunks.push([]);
    chunks.at(-1).push(line);
  }
  return { intro: chunks[0].join('\n'), sections: chunks.slice(1).map(chunk => chunk.join('\n')) };
}

const hubFor = item => hubs.find(hub => item.slug.startsWith(hub.slug) && item.slug !== hub.slug);
const isCurrent = (url, current) => url === current.slug || (url !== '/' && current.slug.startsWith(url));
const navItems = (items, current) => items.filter(item => isAvailable(item.url)).map(item =>
  `<li><a href="${item.url}"${item.button ? ' class="button button-small"' : ''}${isCurrent(item.url, current) ? ' aria-current="page"' : ''}>${escapeHtml(item.label)}</a></li>`).join('');

// The image used for social cards and structured data: the page's own image,
// or for an article or blog the image of the topic it belongs to.
const socialImage = item => {
  const key = item.image || (isPost(item) ? hubFor(item)?.image : '');
  return key ? `/assets/images/${key}-1600.jpg` : '/assets/brand/stack-row-icon.png';
};

function breadcrumbs(item) {
  const hub = isPost(item) ? hubFor(item) : null;
  const parent = hub ? { name: hub.label || hub.title, slug: hub.slug } : item.template === 'calculator' ? { name: 'Tools', slug: '/tools/' } : item.template === 'questions' ? { name: 'Questions', slug: '/questions/' } : null;
  const trail = [{ name: 'Home', slug: '/' }, ...(parent ? [parent] : []), { name: item.title, slug: item.slug }];
  return { '@type': 'BreadcrumbList', itemListElement: trail.map((entry, index) => ({ '@type': 'ListItem', position: index + 1, name: entry.name, item: canonical(siteUrl, entry.slug) })) };
}

// Questions and answers from a post's "Frequently Asked Questions" section.
function faqEntries(body) {
  const lines = body.replace(/\r/g, '').split('\n');
  const start = lines.findIndex(line => /^##\s+Frequently Asked Questions/.test(line));
  if (start < 0) return [];
  const entries = [];
  for (const line of lines.slice(start + 1)) {
    if (/^##\s/.test(line)) break;
    const question = line.match(/^###\s+(.+)$/);
    if (question) entries.push({ question: question[1], answer: '' });
    else if (line.trim() && entries.length) entries.at(-1).answer = `${entries.at(-1).answer} ${line.trim()}`.trim();
  }
  const plain = text => text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*/g, '');
  return entries.filter(entry => entry.answer).map(entry => ({ '@type': 'Question', name: plain(entry.question), acceptedAnswer: { '@type': 'Answer', text: plain(entry.answer) } }));
}

function schemaFor(item, url) {
  const orgId = `${siteUrl}/#organization`;
  const websiteId = `${siteUrl}/#website`;
  const pageId = `${url}#webpage`;
  const organization = {
    '@type': 'Organization', '@id': orgId, name: site.name, url: `${siteUrl}/`,
    logo: { '@type': 'ImageObject', url: `${siteUrl}/assets/brand/stack-row-icon.png` },
    slogan: site.tagline, email: site.contact_email || undefined,
    address: site.address ? { '@type': 'PostalAddress', addressRegion: site.address.region, addressCountry: site.address.country } : undefined,
    sameAs: site.same_as?.length ? site.same_as : undefined
  };
  const website = {
    '@type': 'WebSite', '@id': websiteId, name: site.name, url: `${siteUrl}/`,
    publisher: { '@id': orgId }, inLanguage: site.locale
  };
  const webpage = {
    '@type': item.type === 'hub' ? 'CollectionPage' : 'WebPage',
    '@id': pageId, name: item.title, description: item.description, url,
    isPartOf: { '@id': websiteId }, breadcrumb: { '@id': `${url}#breadcrumb` }
  };
  // Hub-and-spoke graph: a topic hub lists its live articles, and each article
  // points back to its hub, so the silo is explicit in structured data too.
  if (item.type === 'hub') {
    const parts = publishedPosts.filter(post => hubFor(post)?.slug === item.slug).map(post => ({ '@id': `${canonical(siteUrl, post.slug)}#article` }));
    if (parts.length) webpage.hasPart = parts;
  }
  if (isPost(item)) {
    const articleId = `${url}#article`;
    webpage.mainEntity = { '@id': articleId };
    const article = {
      '@type': item.type === 'blog' ? 'BlogPosting' : 'Article',
      '@id': articleId, headline: item.title, description: item.description, url,
      mainEntityOfPage: { '@id': pageId }, image: `${siteUrl}${socialImage(item)}`,
      datePublished: item.published ? isoDate(item.published) : undefined,
      dateModified: item.modified || item.published ? isoDate(item.modified || item.published) : undefined,
      author: item.author ? { '@type': 'Person', '@id': item.author_url ? `${canonical(siteUrl, item.author_url)}#person` : undefined, name: item.author, url: item.author_url ? canonical(siteUrl, item.author_url) : undefined } : { '@id': orgId },
      publisher: { '@id': orgId },
      articleSection: hubFor(item)?.label || hubFor(item)?.title || undefined,
      isPartOf: hubFor(item) ? { '@id': `${canonical(siteUrl, hubFor(item).slug)}#webpage` } : undefined,
      keywords: item.primary_keyword || undefined,
      inLanguage: site.locale
    };
    const faq = faqEntries(item.body);
    return {
      '@context': 'https://schema.org',
      '@graph': [organization, website, webpage, article, { ...breadcrumbs(item), '@id': `${url}#breadcrumb` }, ...(faq.length ? [{ '@type': 'FAQPage', '@id': `${url}#faq`, mainEntity: faq }] : [])]
    };
  }
  if (item.slug === '/') return { '@context': 'https://schema.org', '@graph': [organization, website, webpage] };
  if (isQuestions(item)) {
    // Google no longer shows FAQ rich results, and Stack Row writes every
    // answer itself, so these pages are collections, not QAPage or FAQPage.
    webpage['@type'] = ['WebPage', 'CollectionPage'];
    if (item.reviewed) webpage.dateModified = item.reviewed;
    if (item.author) webpage.author = { '@type': 'Person', name: item.author, url: item.author_url ? canonical(siteUrl, item.author_url) : undefined };
    if (item.template === 'questions-index') webpage.hasPart = visible.filter(entry => entry.template === 'questions' && entry.draft !== true && !entry.scheduled).map(entry => ({ '@type': 'WebPage', name: entry.title, url: canonical(siteUrl, entry.slug) }));
    return { '@context': 'https://schema.org', '@graph': [organization, website, webpage, { ...breadcrumbs(item), '@id': `${url}#breadcrumb` }] };
  }
  if (item.template === 'calculator') {
    const faq = faqEntries(item.body);
    const app = {
      '@type': 'WebApplication', '@id': `${url}#app`, name: item.title, description: item.description, url,
      applicationCategory: item.app_category || 'BusinessApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript',
      isAccessibleForFree: true, publisher: { '@id': orgId }, inLanguage: site.locale
    };
    webpage.mainEntity = { '@id': `${url}#app` };
    return { '@context': 'https://schema.org', '@graph': [organization, website, webpage, app, { ...breadcrumbs(item), '@id': `${url}#breadcrumb` }, ...(faq.length ? [{ '@type': 'FAQPage', '@id': `${url}#faq`, mainEntity: faq }] : [])] };
  }
  // Author profile: a ProfilePage whose main entity is the Person that every
  // byline points to. Only facts shown on the visible page go in here.
  if (item.profile) {
    const person = {
      '@type': 'Person', '@id': `${url}#person`, name: item.title, url, description: item.description,
      jobTitle: item.job_title || undefined, image: item.image ? `${siteUrl}${socialImage(item)}` : undefined,
      worksFor: { '@id': orgId }
    };
    webpage['@type'] = 'ProfilePage';
    webpage.mainEntity = { '@id': `${url}#person` };
    return { '@context': 'https://schema.org', '@graph': [organization, website, webpage, person, { ...breadcrumbs(item), '@id': `${url}#breadcrumb` }] };
  }
  return { '@context': 'https://schema.org', '@graph': item.noindex ? [webpage] : [organization, website, webpage, { ...breadcrumbs(item), '@id': `${url}#breadcrumb` }] };
}

// Adds heading anchors, a highlighted key-points panel and collapsible FAQ
// entries to a rendered article body. Returns the body and its outline.
function enhance(html) {
  const outline = [];
  // Numeric table columns get proportional data bars behind their values.
  const tables = html.replace(/<table>[\s\S]*?<\/table>/g, table => {
    const rows = [...table.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(row => [...row[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map(cell => cell[1])).filter(row => row.length);
    if (rows.length < 3) return table;
    const max = rows[0].map((_, column) => rows.every(row => isNumeric(row[column] || '')) ? Math.max(...rows.map(row => toNumber(row[column]))) : 0);
    if (!max.some(Boolean)) return table;
    return table.replace(/<tr>([\s\S]*?)<\/tr>/g, (row, cells) => {
      let column = -1;
      return `<tr>${cells.replace(/<td>([\s\S]*?)<\/td>/g, (cell, text) => {
        column++;
        return max[column] ? `<td class="num"><span class="databar" style="--v:${(toNumber(text) / max[column] * 100).toFixed(1)}%"></span><span>${text}</span></td>` : cell;
      })}</tr>`;
    });
  });
  let body = tables.replace(/<h2>([\s\S]*?)<\/h2>/g, (match, text) => {
    const id = anchor(text);
    outline.push({ id, text });
    return `<h2 id="${id}">${text}</h2>`;
  });
  body = body.replace(/(<h2 id="key-(?:takeaways|statistics-and-data)">[\s\S]*?)(?=<h2 |$)/, '<section class="key-panel">$1</section>');
  body = body.replace(/(<h2 id="frequently-asked-questions">[\s\S]*?<\/h2>)([\s\S]*?)(?=<h2 |$)/, (match, heading, content) => {
    const [lead, ...items] = content.split(/(?=<h3>)/);
    const entries = items.map(entry => entry.replace(/^(<h3>[\s\S]*?<\/h3>)([\s\S]*)$/, '<details class="faq"><summary>$1</summary><div class="faq-answer">$2</div></details>'));
    return `${heading}${lead}<div class="faq-list">${entries.join('')}</div>`;
  });
  return { body, outline };
}

function frame(key, sizes) {
  return `<figure class="frame"><div class="frame-bar" aria-hidden="true"><span></span><span></span><span></span></div>${image(key, { sizes, eager: true })}</figure>`;
}

// Cards for every calculator page that is visible in this build.
const categoryIcons = { 'Business Technology': 'report-money', AI: 'brain', 'Cloud and Infrastructure': 'server', 'Developer and Data': 'hierarchy-2', 'SaaS and Startups': 'building', Cybersecurity: 'lock' };

function toolCards() {
  const cards = visible.filter(entry => entry.template === 'calculator' && entry.draft !== true && !entry.scheduled).sort((a, b) => Number(a.order ?? 99) - Number(b.order ?? 99));
  const categories = [...new Set(cards.map(entry => entry.category || 'Calculator'))].sort();
  const filter = `<div class="tool-filter" id="tool-filter" hidden><div class="tool-chips" role="group" aria-label="Filter by category"><button type="button" class="tool-chip" data-category="all" aria-pressed="true">${tablerIcon('chart-dots-3')}All</button>${categories.map(c => `<button type="button" class="tool-chip" data-category="${escapeHtml(c)}" aria-pressed="false">${tablerIcon(categoryIcons[c] || 'calculator')}${escapeHtml(c)}</button>`).join('')}</div><div class="tool-search">${tablerIcon('search')}<label for="tool-search" class="visually-hidden">Search calculators</label><input id="tool-search" type="search" placeholder="Search calculators" autocomplete="off"><button type="button" class="calc-link" id="tool-clear">Clear</button></div><p class="calc-hint" id="tool-count" aria-live="polite"></p></div>`;
  return `${filter}<ul class="tool-cards" aria-label="Calculators">${cards.map(entry => `<li class="tool-card" data-category="${escapeHtml(entry.category || 'Calculator')}"><div class="tool-card-top"><span class="tool-card-icon" data-category="${escapeHtml(entry.category || '')}">${tablerIcon(entry.icon || 'calculator')}</span><p class="calc-badge">${escapeHtml(entry.category || 'Calculator')}</p></div><h2><a href="${entry.slug}">${escapeHtml(entry.title)}</a></h2><p>${escapeHtml(entry.card || entry.description)}</p><a class="calc-secondary tool-card-action" href="${entry.slug}" aria-label="Open the ${escapeHtml(entry.title)}">${escapeHtml(entry.action || 'Open calculator')}${tablerIcon('arrow-right')}</a></li>`).join('')}</ul><p class="calc-note" id="tool-empty" hidden>No calculators match. <button type="button" class="calc-link" id="tool-empty-clear">Clear the search</button>.</p>`;
}

const isQuestions = item => item.template === 'questions' || item.template === 'questions-index';
const longDate = date => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

// Illustration lines inside question pages:
//   [[flow: Title | step > step > step]]       a left-to-right process diagram
//   [[layers: Title | Owner: text | Owner: text]]  a stacked responsibility diagram
function questionFigure(line) {
  const match = line.match(/^\[\[(flow|layers):\s*(.+?)\]\]$/);
  if (!match) return null;
  const [title, ...rest] = match[2].split('|').map(part => part.trim());
  if (match[1] === 'flow') {
    const steps = rest.join('|').split('>').map(step => step.trim()).filter(Boolean);
    return `<figure class="qa-figure"><figcaption>${tablerIcon('arrow-right')}${escapeHtml(title)}</figcaption><ol class="qa-flow">${steps.map((step, index) => `<li><span class="qa-flow-num">${index + 1}</span><span>${escapeHtml(step)}</span></li>`).join('')}</ol></figure>`;
  }
  const rows = rest.map(row => { const [owner, ...text] = row.split(':'); return { owner: owner.trim(), text: text.join(':').trim() }; });
  return `<figure class="qa-figure"><figcaption>${tablerIcon('stack-2')}${escapeHtml(title)}</figcaption><ul class="qa-layers">${rows.map(row => `<li class="qa-layer-${row.owner.toLowerCase() === 'provider' ? 'provider' : 'you'}"><span class="qa-layer-owner">${escapeHtml(row.owner)}</span><span>${escapeHtml(row.text)}</span></li>`).join('')}</ul></figure>`;
}

function renderQuestionsBody(markdown) {
  const figures = [];
  const prepared = markdown.split('\n').map(line => {
    const html = questionFigure(line.trim());
    if (!html) return line;
    figures.push(html);
    return `QFIGURE${figures.length - 1}QFIGURE`;
  }).join('\n');
  let html = render(prepared).replace(/<p>QFIGURE(\d+)QFIGURE<\/p>/g, (m, i) => figures[Number(i)]);
  const { body, outline } = enhance(html);
  // Each question becomes a card: the heading, a highlighted direct answer,
  // then any supporting detail.
  const cards = body.replace(/<h3>([\s\S]*?)<\/h3>([\s\S]*?)(?=<h3>|<h2 |$)/g, (m, question, rest) => {
    const answer = rest.replace(/^\s*<p>/, '<p class="qa-answer">');
    return `<section class="qa" id="${anchor(question)}" aria-labelledby="${anchor(question)}-q"><h3 id="${anchor(question)}-q"><span class="qa-mark" aria-hidden="true">Q</span><span>${question}</span></h3><div class="qa-body">${answer}</div></section>`;
  });
  return { body: cards, outline };
}

function questionsMain(item) {
  const lines = item.body.replace(/\r/g, '').split('\n');
  const split = lines.findIndex(line => /^##\s/.test(line));
  const [first, ...intro] = split < 0 ? lines : lines.slice(0, split);
  const markdown = split < 0 ? '' : lines.slice(split).join('\n');
  const index = item.template === 'questions-index';
  const crumbs = `<nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span>${index ? '<span aria-current="page">Questions</span>' : `<a href="/questions/">Questions</a><span aria-hidden="true">/</span><span aria-current="page">${escapeHtml(item.category || item.title)}</span>`}</nav>`;
  const { body, outline } = renderQuestionsBody(markdown);
  const count = (item.body.match(/^### /gm) || []).length;
  const sectionIcons = String(item.sections || '').split(',').map(name => name.trim());
  const meta = [item.reviewed ? `<span>${tablerIcon('calendar-event')}Reviewed ${longDate(item.reviewed)}</span>` : '', item.author ? `<span>${tablerIcon('user-circle')}By ${item.author_url ? `<a href="${item.author_url}">${escapeHtml(item.author)}</a>` : escapeHtml(item.author)}</span>` : '', count ? `<span>${tablerIcon('message-question')}${count} questions answered</span>` : ''].filter(Boolean).join('');
  const hero = `<header class="qa-hero"><div class="shell">${crumbs}<div class="qa-hero-row"><span class="qa-hero-icon" data-category="${escapeHtml(item.category || '')}">${tablerIcon(item.icon || 'help-circle')}</span><div><p class="calc-badge">${index ? 'Answer Center' : 'Questions'}</p>${render(first)}</div></div><div class="qa-intro">${render(intro.join('\n'))}</div>${meta ? `<p class="qa-meta">${meta}</p>` : ''}</div></header>`;
  let jump = '';
  if (!index) {
    const sections = outline.filter(entry => entry.text !== 'Sources');
    const counts = markdown.split(/^## /m).slice(1).map(chunk => (chunk.match(/^### /gm) || []).length);
    jump = `<nav class="qa-jump" aria-label="Topics on this page"><div class="shell"><p class="qa-jump-title">Jump to a topic</p><ul>${sections.map((entry, i) => `<li><a href="#${entry.id}">${tablerIcon(sectionIcons[i] || 'help-circle')}<span>${entry.text}</span><span class="qa-count">${counts[i] || ''}</span></a></li>`).join('')}</ul></div></nav>`;
  }
  let hubs = '';
  if (index) {
    const pages = visible.filter(entry => entry.template === 'questions' && entry.draft !== true && !entry.scheduled);
    hubs = `<ul class="qa-hubs" aria-label="Question topics">${pages.map(entry => `<li class="qa-hub" data-category="${escapeHtml(entry.category || '')}"><span class="qa-hub-icon">${tablerIcon(entry.icon || 'help-circle')}</span><h2><a href="${entry.slug}">${escapeHtml(entry.category || entry.title)}</a></h2><p>${escapeHtml(entry.description)}</p><p class="qa-hub-foot"><span>${(entry.body.match(/^### /gm) || []).length} answers</span>${tablerIcon('arrow-right')}</p></li>`).join('')}</ul>`;
  }
  // Tools and articles the answers link to, gathered from the body.
  const seen = new Set();
  const linked = [...markdown.matchAll(/\]\((\/[^)#\s]*)\)/g)].map(m => bySlug.get(m[1])).filter(target => target && target.slug !== item.slug && !seen.has(target.slug) && seen.add(target.slug));
  const related = linked.length ? `<section class="qa-related"><div class="shell"><h2>Tools and Articles Mentioned Here</h2><ul>${linked.map(target => `<li><a href="${target.slug}">${tablerIcon(target.template === 'calculator' ? (target.icon || 'calculator') : 'file-text')}<span><strong>${escapeHtml(target.title)}</strong><small>${target.template === 'calculator' ? 'Calculator' : 'Article'}</small></span></a></li>`).join('')}</ul></div></section>` : '';
  const author = item.author ? `<aside class="qa-author"><div class="shell">${tablerIcon('user-circle')}<p>Written and reviewed by ${item.author_url ? `<a href="${item.author_url}">${escapeHtml(item.author)}</a>` : escapeHtml(item.author)}${item.reviewed ? `, last checked ${longDate(item.reviewed)}` : ''}. Spot something out of date? Tell us through the <a href="/contact/">contact page</a>.</p></div></aside>` : '';
  return `${tablerSprite}<div class="qa-page">${hero}${jump}<div class="shell qa-main">${hubs}<div class="prose qa-prose">${body}</div></div>${related}${author}</div>`;
}

function main(item) {
  const draft = item.draft === true;
  const banner = draft ? `<p class="draft-banner">${isPost(item) ? 'Editorial draft. Not approved for publication.' : 'Review draft. Not approved for publication.'}</p>` : '';
  if (isQuestions(item)) return questionsMain(item);
  if (item.template === 'calculator' || item.template === 'tools') {
    const lines = item.body.replace(/\r/g, '').split('\n');
    const split = lines.findIndex(line => /^##\s/.test(line));
    const head = (split < 0 ? lines : lines.slice(0, split));
    const [first, ...intro] = head;
    const { body } = enhance(render((split < 0 ? [] : lines.slice(split)).join('\n')));
    const tools = item.template === 'calculator';
    const crumbs = `<nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span>${tools ? '<a href="/tools/">Tools</a><span aria-hidden="true">/</span>' : ''}<span aria-current="page">${escapeHtml(tools ? item.title : 'Tools')}</span></nav>`;
    const reviewed = item.reviewed ? `<p class="calc-reviewed">Reviewed ${escapeHtml(new Date(`${item.reviewed}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }))}</p>` : '';
    const badge = tools ? `<p class="calc-badge">${escapeHtml(item.category || 'Calculator')}</p>` : '';
    const widget = tools ? toolFor(item).markup : toolCards(item);
    const hero = tools && item.icon ? `<div class="calc-hero"><span class="calc-hero-icon" data-category="${escapeHtml(item.category || '')}">${tablerIcon(item.icon)}</span><div>${badge}${render(first)}</div></div>` : `${badge}${render(first)}`;
    return `${tablerSprite}<div class="calc-page"><div class="shell">${banner}${crumbs}${hero}<div class="calc-intro">${render(intro.join('\n'))}${reviewed}</div>${widget}<div class="prose">${body}</div></div></div>`;
  }
  if (isPost(item) || item.layout === 'prose') {
    const hub = hubFor(item);
    const [first, ...rest] = item.body.replace(/\r/g, '').split('\n');
    // Each article and blog carries one image and one chart or diagram.
    const visual = isPost(item) ? chartFigure(item, true) || flowFigure(item) : null;
    const rendered = visual
      ? `${render(rest.slice(0, visual.start - 1).join('\n'))}\n${visual.html}\n${render(rest.slice(visual.start - 1).join('\n'))}`
      : render(rest.join('\n'));
    const { body, outline } = enhance(rendered);
    const picture = isPost(item) ? item.image || hub?.image : '';
    const figure = picture ? `<figure class="post-figure"><div class="shell">${image(picture, { sizes: '(min-width: 1240px) 1200px, 100vw', eager: true })}</div></figure>` : '';
    const crumbs = `<nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a>${hub ? `<span aria-hidden="true">/</span><a href="${hub.slug}">${escapeHtml(hub.label || hub.title)}</a>` : ''}</nav>`;
    const byline = item.author ? `<span>By ${item.author_url ? `<a href="${item.author_url}">${escapeHtml(item.author)}</a>` : escapeHtml(item.author)}</span>` : '';
    const meta = isPost(item) ? `<p class="post-meta">${pills(item)}${byline}${postDates(item)}<span>${minutes(item)} min read</span></p>` : '';
    const toc = isPost(item) && outline.length > 2
      ? `<aside class="post-aside"><nav class="toc" aria-label="On This Page"><p class="toc-title">On This Page</p><ol>${outline.map(entry => `<li><a href="#${entry.id}">${entry.text}</a></li>`).join('')}</ol></nav></aside>`
      : '';
    const related = (planById.get(item.content_id)?.targets || []).map(id => bySlug.get(planById.get(id)?.slug)).filter(Boolean).slice(0, 3);
    const more = related.length
      ? `<section class="band related"><div class="shell"><div class="band-head"><h2>Related Reading</h2></div><div class="card-grid card-grid-post">${related.map(post => card({ title: post.title, href: post.slug, text: post.description })).join('')}</div></div></section>`
      : '';
    return `<article class="post">${isPost(item) ? '<div class="progress" aria-hidden="true"><span></span></div>' : ''}<header class="post-header"><div class="shell post-header-inner">${banner}${crumbs}${meta}${render(first)}</div></header>${figure}<div class="shell post-layout${toc ? '' : ' post-layout-single'}">${toc}<div class="prose">${body}</div></div></article>${more}`;
  }
  const { intro, sections } = split(item.body);
  const home = item.template === 'home';
  let media = item.image ? frame(item.image, '(min-width: 900px) 560px, 100vw') : '';
  if (home) {
    const topics = navigation.topics.map(topic => bySlug.get(topic.url)).filter(hub => hub?.icon).map(hub => `<li><a href="${hub.slug}">${icon(hub.icon)}<span>${escapeHtml(hub.label || hub.title)}</span></a></li>`).join('');
    media = `<div class="hero-stack">${media}<nav class="coverage-panel glass" aria-label="Coverage"><p>Coverage</p><ul>${topics}</ul></nav></div>`;
  }
  const hero = `<header class="hero${home ? ' hero-home' : ''}${media ? '' : ' hero-plain'}"><div class="shell hero-grid"><div class="hero-copy">${banner}${render(intro)}</div>${media ? `<div class="hero-media">${media}</div>` : ''}</div></header>`;
  const ticker = home ? `<div class="ticker" aria-hidden="true"><ul>${[0, 1].map(() => navigation.topics.map(topic => bySlug.get(topic.url)).filter(hub => hub?.icon).map(hub => `<li>${icon(hub.icon)}${escapeHtml(hub.label || hub.title)}</li>`).join('')).join('')}</ul></div>` : '';
  const state = { media: 0 };
  return `${hero}${ticker}${sections.map(markdown => section(markdown, item, state)).join('')}`;
}

const pageRecords = [];
const mcpPages = [];
for (const item of visible) {
  const url = canonical(siteUrl, item.slug);
  const draft = item.draft === true;
  const robots = indexable && !draft && !item.scheduled && item.noindex !== true ? 'index,follow' : 'noindex,nofollow,noarchive';
  const titled = item.seo_title || `${item.title} | ${site.name}`;
  const fullTitle = titled.length > 60 && titled.endsWith(` | ${site.name}`) ? titled.slice(0, -` | ${site.name}`.length) : titled;
  const schema = JSON.stringify(schemaFor(item, url)).replaceAll('<', '\\u003c');
  const social = socialImage(item);
  const footerColumns = navigation.footer.map(column => {
    const links = navItems(column.links, item);
    return links ? `<nav aria-label="${escapeHtml(column.label)}"><h2>${escapeHtml(column.label)}</h2><ul>${links}</ul></nav>` : '';
  }).join('');
  const email = site.contact_email ? `<p><a class="footer-email" href="mailto:${escapeHtml(site.contact_email)}">${icon('mail')}${escapeHtml(site.contact_email)}</a></p>` : '';
  // An in-page button is dropped when the section it points at is not on the page.
  const rendered = main(item);
  const content = rendered.replace(/<a href="#([^"]+)">[^<]*<\/a>\s*/g, (link, id) => rendered.includes(` id="${id}"`) ? link : '');
  const html = `<!doctype html>
<html lang="${site.locale}">
<head>
  <meta charset="utf-8">${gtmHead}
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeHtml(item.description)}">
  <meta name="robots" content="${robots}">
  <link rel="canonical" href="${url}">
  <link rel="alternate" type="application/rss+xml" title="Stack Row" href="${siteUrl}/feed.xml">${indexable && !draft && !item.scheduled && !item.noindex && item.body ? `
  <link rel="alternate" type="text/markdown" href="${url}index.md">` : ''}
  <meta property="og:type" content="${isPost(item) ? 'article' : 'website'}">
  <meta property="og:site_name" content="${escapeHtml(site.name)}">
  <meta property="og:title" content="${escapeHtml(fullTitle)}">
  <meta property="og:description" content="${escapeHtml(item.description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${siteUrl}${social}">
  <meta name="twitter:card" content="${social.includes('/images/') ? 'summary_large_image' : 'summary'}">
  <meta property="og:image:alt" content="${escapeHtml(assetByPath.get(social)?.alt || site.name)}">${assetByPath.get(social)?.width ? `
  <meta property="og:image:width" content="${assetByPath.get(social).width}">
  <meta property="og:image:height" content="${assetByPath.get(social).height}">` : ''}
  <meta name="twitter:image" content="${siteUrl}${social}">
  <meta name="twitter:image:alt" content="${escapeHtml(assetByPath.get(social)?.alt || site.name)}">
  <meta name="theme-color" content="${site.colors.navy}">
  <link rel="icon" href="/assets/brand/stack-row-icon-192.png" type="image/png">
  <script type="application/ld+json">${schema}</script>
  <link rel="preload" href="/fonts/sora-latin.woff2" as="font" type="font/woff2" crossorigin>${item.template === 'home' ? `
  <link rel="preload" href="/assets/images/precision-manufacturing-cell-800.webp" as="image" type="image/webp" media="(max-width: 800px)" fetchpriority="high">
  <link rel="preload" href="/assets/images/precision-manufacturing-cell-1600.webp" as="image" type="image/webp" media="(min-width: 801px)" fetchpriority="high">` : ''}
  <link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${stylesheet}">
  <script src="${script}" defer></script>${isQuestions(item) ? `
  <link rel="stylesheet" href="${questionStyles}">` : ''}${item.template === 'calculator' || item.template === 'tools' ? `
  <link rel="stylesheet" href="${calculatorStyles}">` : ''}${item.template === 'calculator' ? toolFor(item).scripts.map(src => `
  <script src="${src}" defer></script>`).join('') : ''}${item.template === 'tools' ? `
  <script src="${hubScript}" defer></script>` : ''}
</head>
<body>
  <a class="skip-link" href="#content">Skip to content</a>
  <header class="site-header"><div class="shell site-header-inner"><a class="brand" href="${navigation.home.url}" aria-label="${escapeHtml(site.name)} home"><picture><source srcset="/assets/brand/stack-row-logo-header.webp" type="image/webp"><img src="/assets/brand/stack-row-logo-header.png" alt="${escapeHtml(site.name)}" width="566" height="173"></picture></a><nav class="nav-topics" aria-label="Topics"><ul>${navItems(navigation.topics, item)}</ul></nav><nav class="nav-utility" aria-label="Site"><ul>${navItems(navigation.utility, item)}</ul></nav></div></header>
  <main id="content">${content}</main>
  <footer class="site-footer"><div class="shell footer-grid"><div class="footer-brand"><strong>${escapeHtml(site.name)}</strong><p class="footer-tagline">${escapeHtml(site.tagline)}</p><p>${escapeHtml(site.description)}</p>${email}</div>${footerColumns}<p class="copyright">© ${new Date().getUTCFullYear()} ${escapeHtml(site.name)}. All rights reserved.</p>${gtmId ? '<p class="footer-consent"><button type="button" class="calc-link" id="consent-settings">Cookie settings</button></p>' : ''}</div></footer>${consentBanner}
</body>
</html>`;
  const target = item.slug === '/' ? path.join(dist, 'index.html') : path.join(dist, cleanSlug(item.slug), 'index.html');
  await mkdir(path.dirname(target), { recursive: true });
  // Screenshot figures get their registered dimensions so the page doesn't shift as they load.
  const sized = html.replace(/<img src="(\/assets\/screenshots\/[^"]+)"/g, (match, src) => {
    const asset = assetByPath.get(src);
    return asset ? `${match} width="${asset.width}" height="${asset.height}"` : match;
  });
  await writeFile(target, sized);
  // Markdown copy for agents that send Accept: text/markdown (see .htaccess).
  // Production only, and only for pages that are live and indexable.
  if (indexable && !draft && !item.scheduled && !item.noindex && item.body) {
    const header = [`> ${item.description}`, '', `Source: ${url}`, isPost(item) && item.author ? `Author: ${item.author}` : '', isPost(item) && item.published ? `Published: ${isoDate(item.published).slice(0, 10)}` : '', isPost(item) && (item.modified || item.published) ? `Updated: ${isoDate(item.modified || item.published).slice(0, 10)}` : ''].filter((line, i) => line || i === 1).join('\n');
    const body = item.body.replace(/^:::.*$/gm, '').replace(/\]\(\//g, `](${siteUrl}/`).replace(/\n{3,}/g, '\n\n').trim();
    const titled = /^# /.test(body) ? body.replace(/^(# .*\n)/, `$1\n${header}\n`) : `# ${item.title}\n\n${header}\n\n${body}`;
    await writeFile(target.replace(/index\.html$/, 'index.md'), `${titled}\n`);
    mcpPages.push({
      title: item.title, url, path: item.slug, section: hubFor(item)?.label || hubFor(item)?.title || (item.template === 'calculator' ? 'Tools' : 'General'), type: isPost(item) ? 'article' : 'page',
      ...(isPost(item) && item.author ? { author: item.author } : {}), ...(isPost(item) && item.published ? { published: isoDate(item.published).slice(0, 10) } : {}),
      ...(isPost(item) && (item.modified || item.published) ? { modified: isoDate(item.modified || item.published).slice(0, 10) } : {}),
      description: item.description, keywords: item.primary_keyword || '',
      // Every distinct word of the body, so search finds topics a post covers beyond its title and summary.
      terms: [...new Set(String(item.body).toLowerCase().replace(/\]\([^)]*\)/g, ' ').split(/[^a-z0-9]+/).filter(word => word.length > 2))].join(' ')
    });
  }
  pageRecords.push({ slug: item.slug, source: item.source, draft, scheduled: item.scheduled === true, published: item.published || null, type: item.type, url });
}

const indexed = visible.filter(item => item.draft !== true && !item.scheduled && item.noindex !== true);
const sitemap = indexed.map(item => `  <url><loc>${canonical(siteUrl, item.slug)}</loc>${item.modified || item.published ? `<lastmod>${escapeHtml(String(item.modified || item.published).slice(0, 10))}</lastmod>` : ''}</url>`).join('\n');
await writeFile(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap}\n</urlset>\n`);
const feedEntries = publishedPosts.slice(0, 20).map(item => `<entry><title>${escapeHtml(item.title)}</title><id>${canonical(siteUrl, item.slug)}</id><link href="${canonical(siteUrl, item.slug)}"/><updated>${String(item.modified || item.published).slice(0, 10)}T00:00:00Z</updated></entry>`).join('');
await writeFile(path.join(dist, 'feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom"><title>${site.name}</title><id>${siteUrl}/</id><link href="${siteUrl}/feed.xml" rel="self"/>${feedEntries}</feed>\n`);
// MCP server (read-only), production only: the shared PHP kit from Fin Loom
// (src/mcp/server.php, never edited per site), this site's search data built
// from the same live pages that get Markdown copies, and its Server Card.
if (indexable) {
  const mcpConfig = await readJson('data/mcp.json');
  const calculators = visible.filter(entry => entry.template === 'calculator' && entry.draft !== true && !entry.scheduled && !entry.noindex)
    .map(entry => ({ id: cleanSlug(entry.slug).split('/').pop(), name: entry.title, url: canonical(siteUrl, entry.slug), category: entry.category || 'Tools', description: entry.card || entry.description }));
  const mcpDir = path.join(dist, 'mcp');
  await mkdir(path.join(dist, '.well-known', 'mcp'), { recursive: true });
  await mkdir(mcpDir, { recursive: true });
  await cp('src/mcp/server.php', path.join(mcpDir, 'index.php'));
  await cp('src/mcp/calculators.php', path.join(mcpDir, 'calculators.php'));
  await writeFile(path.join(mcpDir, 'data.json'), JSON.stringify({ site: { name: site.name, url: siteUrl, disclaimer: '' }, server: mcpConfig, articles: mcpPages, calculators }) + '\n');
  const card = {
    $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
    name: mcpConfig.name, title: mcpConfig.title, version: mcpConfig.version, description: mcpConfig.description, websiteUrl: `${siteUrl}/`,
    icons: [{ src: `${siteUrl}/assets/brand/stack-row-icon-192.png`, mimeType: 'image/png' }],
    remotes: [{ type: 'streamable-http', url: `${siteUrl}/mcp/`, supportedProtocolVersions: ['2025-11-25', '2025-06-18', '2025-03-26'] }]
  };
  const cardJson = JSON.stringify(card, null, 2) + '\n';
  await writeFile(path.join(mcpDir, 'server-card.json'), cardJson);
  await writeFile(path.join(dist, '.well-known', 'mcp', 'server-card.json'), cardJson);
  await writeFile(path.join(dist, '.well-known', 'ai-catalog.json'), JSON.stringify({ entries: [{ type: 'application/mcp-server-card+json', url: `${siteUrl}/mcp/server-card` }] }, null, 2) + '\n');
}
await writeFile(path.join(dist, 'robots.txt'), indexable ? `User-agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=no\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n');
// llms.txt gives AI crawlers a plain index of live content, grouped by silo.
// It is built from the same indexed set as the sitemap, so drafts and
// scheduled posts never appear before their publish date.
const llmsSections = hubs.filter(hub => indexed.includes(hub)).map(hub => {
  const entries = indexed.filter(item => isPost(item) && hubFor(item)?.slug === hub.slug)
    .map(item => `- [${item.title}](${canonical(siteUrl, item.slug)}): ${item.description}`);
  return entries.length ? `## ${hub.label || hub.title}\n\n${entries.join('\n')}\n` : '';
}).filter(Boolean);
await writeFile(path.join(dist, 'llms.txt'), `# ${site.name}\n\n> ${site.description}\n\n${llmsSections.join('\n')}`);
await cp('src/static/.htaccess', path.join(dist, '.htaccess'));
await cp('src/static/fonts', path.join(dist, 'fonts'), { recursive: true });
await writeFile(path.join(dist, 'build-manifest.json'), JSON.stringify({ site: site.name, environment: buildEnv, indexable, buildDate, pages: pageRecords, planItems: plan.filter(item => !item.set).length, totalPlanItems: plan.length }, null, 2) + '\n');
console.log(`Built ${pageRecords.length} pages for ${site.name} (${buildEnv}; indexable=${indexable})`);
