const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '../web');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const catalogue = JSON.parse(read('data/templates.json'));
const blogArticles = fs.readdirSync(path.join(root, 'blog'), { withFileTypes: true })
  .filter(entry => entry.isDirectory() && fs.existsSync(path.join(root, 'blog', entry.name, 'index.html')))
  .map(entry => 'blog/' + entry.name).sort();
const corePages = ['index.html', 'templates.html', 'privacy-policy.html', 'terms.html', 'refund-policy.html', 'cookie-policy.html'];
const publicPages = [...corePages, 'about.html', 'contact.html', 'anniversary-memory-page.html',
  'birthday-memory-page.html', 'proposal-page.html', 'best-friend-memory-page.html',
  'updates/index.html', 'memory-studio/index.html', 'blog/index.html',
  ...blogArticles.map(route => route + '/index.html'),
  ...catalogue.map(t => 'templates/' + t.slug + '/index.html')];
function publicPath(page) {
  if (page === 'index.html') return '/';
  if (page.startsWith('templates/')) return '/' + page.replace('/index.html','');
  return '/' + page.replace(/index\.html$|\.html$/, '');
}
test('public metadata and sitemap agree on www host and existing pages', () => {
  const urls = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
  const landingPages = ['blog','memory-studio/camera','memory-studio/collage','memory-studio/photobooth','updates','memory-studio', ...blogArticles];
  const guides = ["about", "contact", "anniversary-memory-page", "proposal-page", "birthday-memory-page", "best-friend-memory-page"];
  for (const route of guides) {
    const url = "https://www.chermo.in/" + route;
    assert.ok(urls.includes(url));
    assert.ok(read(route.endsWith(".html") ? route : route + ".html").includes('rel="canonical" href="' + url + '"'));
  }
  assert.equal(urls.length, corePages.length + landingPages.length + guides.length + catalogue.length);
  assert.equal(new Set(urls).size, urls.length);
  for (const slug of landingPages) {
    const url = `https://www.chermo.in/${slug}/`;
    const html = read(`${slug}/index.html`);
    assert.ok(urls.includes(url));
    assert.ok(html.includes(`rel="canonical" href="${url}"`));
    assert.ok(!html.includes('noindex'));
  }
  for (const page of corePages) {
    const html = read(page);
    const url = 'https://www.chermo.in/' + (page === 'index.html' ? '' : page.slice(0, -5));
    assert.ok(urls.includes(url));
    assert.ok(html.includes(`rel="canonical" href="${url}"`));
    assert.ok(html.includes(`property="og:url" content="${url}"`));
    assert.ok(!html.includes('noindex'));
    assert.equal((html.match(/src="\/js\/analytics-config.js"/g) || []).length, 1);
    assert.equal((html.match(/src="\/js\/analytics.js"/g) || []).length, 1);
    assert.ok(!html.includes('googletagmanager.com'));
    assert.equal((html.match(/<script\b/g) || []).length, (html.match(/<\/script>/g) || []).length);
    for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      JSON.parse(match[1]);
      assert.ok(!match[1].includes('https://chermo.in/'));
    }
  }
  assert.ok(read('robots.txt').includes('Sitemap: https://www.chermo.in/sitemap.xml'));
});
test('private and admin pages remain noindex and outside sitemap and analytics', () => {
  const pages = ['login.html', 'signup.html', 'profile.html', 'create-memory.html', 'payment.html', 'success.html', 'memory/memory.html', ...fs.readdirSync(path.join(root, 'admin')).filter(n => n.endsWith('.html')).map(n => 'admin/' + n)];
  for (const page of pages) {
    assert.match(read(page), /<meta name="robots" content="[^"]*noindex, nofollow/);
    assert.ok(!read('sitemap.xml').includes('/' + page));
    assert.ok(!read(page).includes('/js/analytics.js'));
    assert.ok(!read(page).includes('/js/analytics-config.js'));
    assert.ok(!publicPages.includes(page));
    assert.ok(!read('sitemap.xml').includes('<loc>https://www.chermo.in' + publicPath(page) + '</loc>'));
  }
});
test('canonical redirect only matches apex and preserves memory rewrite', () => {
  const config = JSON.parse(read('../vercel.json'));
  assert.equal(config.redirects[0].has[0].value, 'chermo.in');
  for (const rule of config.redirects.slice(1)) {
    assert.ok(fs.existsSync(path.join(root, rule.source)));
    assert.ok(!rule.destination.includes('.html'));
    if (!rule.destination.endsWith('/')) {
      assert.ok(config.rewrites.some(r => r.source === rule.destination && r.destination === rule.source));
    }
  }
  assert.deepEqual(config.rewrites.at(-1), { source: '/memory/:slug', destination: '/memory/memory.html' });
});
test('public analytics requires consent and sanitizes URL without duplicate pageviews', () => {
  for (const page of publicPages) {
    for (const script of ['/js/analytics-config.js','/js/analytics.js']) {
      assert.equal(read(page).split('src="' + script + '"').length, 2, page);
    }
    const appended = [], handlers = {};
    const window = { CHERMO_GA4_MEASUREMENT_ID: 'G-TEST123' };
    const context = {
      window, location: { hostname: 'www.chermo.in', pathname: publicPath(page), search: '?email=private', hash: '#private' },
      localStorage: { getItem: () => null, setItem: () => {} },
      document: { title: 'Policy', head: { appendChild: s => appended.push(s) },
        body: { appendChild: () => {} }, addEventListener: () => {},
        createElement: () => ({ setAttribute: () => {}, addEventListener: (name, fn) => { handlers[name] = fn; } }) }
    };
    vm.runInNewContext(read('js/analytics.js'), context);
    assert.equal(appended.length, 0);
    const choose = value => handlers.click({ target: { closest: () => ({ dataset: { choice: value } }) } });
    choose('denied'); assert.equal(appended.length, 0);
    choose('granted'); choose('granted');
    assert.equal(appended.length, 1);
    const views = window.dataLayer.filter(args => args[0] === 'event' && args[1] === 'page_view');
    assert.equal(views.length, 1);
    assert.equal(views[0][2].page_location, 'https://www.chermo.in' + publicPath(page));
    assert.equal(views[0][2].page_referrer, '');
    choose('denied'); assert.equal(window['ga-disable-G-TEST123'], true);
  }
});

function deploymentSources(dir = '') {
  const internal = new Set(['server', 'test-chermo-v2', 'docs', 'tests', 'node_modules']);
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(entry => {
    if (entry.name.startsWith('.') || internal.has(entry.name)) return [];
    const name = path.join(dir, entry.name);
    if (entry.isDirectory()) return deploymentSources(name);
    return /\.(html|js|txt)$/i.test(name) ? [name] : [];
  });
}

test('public sources contain no editorial placeholders and every inline JSON-LD block parses', () => {
  for (const name of deploymentSources()) {
    // This vendored library contains bracketed JS expressions such as [M].
    if (['', 'public-dist'].some(base => name === path.join(base, 'assets', 'homepage-design', 'gsap.min.js'))) continue;
    const source = read(name);
    // GA measurement-ID validation uses an alphanumeric regex character class.
    const text = name.endsWith('.js') ? source.replaceAll('[A-Z0-9]', '') : source;
    assert.doesNotMatch(text, /\[[A-Z][A-Z0-9 _-]*\]/, name);
    if (name.endsWith('.html')) {
      for (const block of source.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
        assert.doesNotThrow(() => JSON.parse(block[1]), name);
      }
    }
  }
});

test('six visible FAQ answers match structured data in reading order', () => {
  const home = read('index.html');
  const graph = JSON.parse(home.match(/<script id="homepage-schema"[^>]*>([\s\S]*?)<\/script>/)[1])['@graph'];
  const faq = graph.find(node => node['@type'] === 'FAQPage');
  const visible = [...home.matchAll(/<details class="faq-item"><summary>(.*?)<\/summary><p[^>]*>(.*?)<\/p><\/details>/gs)];
  assert.equal(visible.length, 6);
  assert.deepEqual(visible.map(m => [m[1], m[2]]), faq.mainEntity.map(q => [q.name, q.acceptedAnswer.text]));
});

test('all sitemap entries have the production origin and a modification date', () => {
  const entries = [...read('sitemap.xml').matchAll(/<url>([\s\S]*?)<\/url>/g)];
  assert.equal(entries.length, 18 + blogArticles.length + catalogue.length);
  for (const [, entry] of entries) {
    assert.equal(new URL(entry.match(/<loc>(.*?)<\/loc>/)[1]).origin, 'https://www.chermo.in');
    assert.match(entry, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
  }
});

test('homepage metadata and static featured prices match the dated public catalogue', () => {
  const rows = JSON.parse(read('../tests/fixtures/catalogue-2026-11-29.json'));
  const home = read('index.html');
  const title = home.match(/<title>(.*?)<\/title>/)[1].replace('&amp;', '&');
  const description = home.match(/<meta name="description" content="([^"]+)"/)[1];
  assert.ok(title.length < 60 && description.length < 155);
  assert.equal(Number(description.match(/Templates from ₹(\d+)/)[1]), Math.min(...rows.map(row => Number(row.price))));
  const cards = [...home.matchAll(/data-fallback-slug="([^"]+)"[^>]*>(.*?)<\/article>/gs)];
  assert.deepEqual(cards.map(card => card[1]), ['the-locker', 'the-bloom', 'the-receipt-of-us']);
  for (const [, slug, card] of cards) {
    assert.ok(card.includes('/templates?preview=' + slug));
    assert.equal(Number(card.match(/<strong>₹(\d+)<\/strong>/)[1]), Number(rows.find(row => row.slug === slug).price));
  }
  for (const slug of ['the-receipt-of-us', 'the-little-box']) assert.ok(rows.some(row => row.slug === slug));
});

test('snapshot matches visible prices, detail links and offers', () => {
  const grid = read('templates.html').split('<!-- TEMPLATES:START -->')[1].split('<script')[0];
  for (const {slug, price, name} of catalogue) {
    const route = '/templates/' + slug;
    const card = grid.split('href="' + route + '"')[1]?.split('</a>')[0];
    assert.ok(card?.includes(name), slug);
    assert.equal(Number(card.match(/template-price">₹([\d.]+)</)[1]), price);
    const page = read(route.slice(1) + '/index.html');
    assert.ok(page.includes('href="/create-memory?template=' + slug + '"'));
    assert.ok(read('sitemap.xml').includes('<loc>https://www.chermo.in' + route + '</loc>'));
    assert.equal(JSON.parse(page.match(/ld\+json">(.+?)<\/script>/)[1])['@graph'][0].offers.price, price);
  }
});

test('Studio editing and preview states stay out of search', () => {
  for (const tool of ['editor','preview']) {
    const dir = 'memory-studio/' + tool + '/';
    assert.ok(read(dir+'index.html').includes('content="noindex, follow"'));
    assert.ok(!read('sitemap.xml').includes('/'+dir));
    assert.doesNotMatch(read(dir+'index.html'), /src="\/js\/analytics/);
  }
});

test('each indexable page has unique metadata and a matching social URL', () => {
  const titles = new Set(), descriptions = new Set();
  for (const [, route] of read('sitemap.xml').matchAll(/<loc>https:\/\/www\.chermo\.in(.*?)<\/loc>/g)) {
    const page = route.slice(1) + (route.endsWith('/') ? 'index.html' : route.startsWith('/templates/') ? '/index.html' : route.endsWith('.html') ? '' : '.html');
    const html = read(page);
    assert.ok(html.includes('lang="en-IN"'), page);
    assert.equal((html.match(/<h1\b/g) || []).length, 1, page);
    assert.ok(html.includes('class="footer-col occasion-directory"'), page);
    assert.ok(html.includes('href="/blog/"'), page);
    const title = html.match(/<title>(.*?)<\/title>/)[1].replaceAll('&amp;', '&');
    const desc = html.match(/name="description" content="([^"]+)"/)[1];
    assert.ok(title.length < 60 && !titles.has(title), title);
    assert.ok(desc.length >= 120 && desc.length <= 155 && !descriptions.has(desc), desc);
    titles.add(title);
    descriptions.add(desc);
    for (const key of ['og:type','og:title','og:description','og:image','og:image:alt','og:locale','twitter:card','twitter:title','twitter:description','twitter:image','twitter:image:alt']) {
      assert.equal(html.split('="'+key+'"').length, 2, page+' '+key);
    }
    for (const prefix of ['rel="canonical" href="','property="og:url" content="']) {
      assert.ok(html.includes(prefix+'https://www.chermo.in'+route+'"'), page);
    }
    for (const [img] of html.matchAll(/<img\b[^>]*>/g)) {
      assert.ok(img.includes('width="') && img.includes('height="'), page);
    }
  }
});

test('directory aliases redirect once and public navigation uses clean URLs', () => {
  const {redirects, rewrites} = JSON.parse(read('../vercel.json'));
  for (const p of ['about','contact']) {
    assert.ok(rewrites.some(r => r.source === '/'+p && r.destination === '/'+p+'.html'));
    assert.ok(redirects.some(r => r.source === '/'+p+'.html' && r.destination === '/'+p && r.permanent));
  }
  for (const page of publicPages) assert.doesNotMatch(read(page), /\/(about|contact)\.html/);
  for (const slug of ['blog',...blogArticles,'memory-studio','memory-studio/camera','memory-studio/collage','memory-studio/photobooth','memory-studio/editor','memory-studio/preview']) {
    assert.ok(redirects.some(r => r.source === '/'+slug && r.destination === '/'+slug+'/' && r.permanent));
    assert.ok(!redirects.some(r => r.source === '/'+slug+'/'));
  }
  for (const route of blogArticles) {
    assert.ok(redirects.some(r => r.source === '/' + route + '/index.html' && r.destination === '/' + route + '/' && r.permanent), route);
    assert.ok(read('blog/index.html').includes('href="/' + route + '/"'), route);
  }
  assert.ok(read('js/season.js').includes('/blog/personalised-christmas-gift-ideas-india/'));
  assert.match(read('robots.txt'), /^Allow: \/$/m);
});
