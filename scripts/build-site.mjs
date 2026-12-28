import {templates as editions} from '../server/v2/gift.mjs'
// Production only. Build into an empty directory so retired slugs cannot survive a deployment.
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { generateCatalogue } from './build-templates.mjs';
import signatureInput from '../web/js/catalogue-version.js';

const endpoint = 'https://momently-server0-1.onrender.com/api/templates';
export async function fetchCatalogue(request = fetch, wait = ms => new Promise(r => setTimeout(r, ms))) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await request(endpoint, { signal: AbortSignal.timeout(35000),
        redirect: 'error', cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!response.ok) throw Error('Catalogue HTTP ' + response.status);
      const data = await response.json();
      if (!Array.isArray(data.templates) ||
          (data.enabledCount !== undefined && data.enabledCount !== data.templates.length) ||
          (!data.templates.length && data.enabledCount !== 0)) throw Error('Incomplete catalogue');
      return data.templates;
    } catch (error) {
      if (attempt === 2) throw error;
      await wait(1500 * (attempt + 1));
    }
  }
}

function guideFor(occasion) {
  if (/christmas/i.test(occasion)) return ['blog/personalised-christmas-gift-ideas-india/', 'Christmas gift ideas'];
  if (/birthday/i.test(occasion)) return ['birthday-memory-page', 'Birthday ideas'];
  if (/anniversary/i.test(occasion)) return ['anniversary-memory-page', 'Anniversary ideas'];
  if (/friend/i.test(occasion)) return ['best-friend-memory-page', 'Friendship gifts'];
  if (/proposal/i.test(occasion)) return ['proposal-page', 'Proposal ideas'];
  return ['blog/make-a-personalised-digital-gift/', 'Personalised gift ideas'];
}

const shorten = (text, limit) => text.length <= limit ? text :
  text.slice(0, limit - 1).replace(/\s+\S*$/, '').trimEnd() + '…';
function httpsUrl(raw) {
  if (!raw) return '';
  const url = new URL(raw);
  if (url.protocol !== 'https:' || url.username || url.password) throw Error('Invalid public artwork URL');
  return url.hostname === 'picsum.photos' ? '' : url.href;
}

export function prepare(raw, previous) {
  const seen = new Set();
  return raw.map(row => {
    const { slug, name, occasion, price } = row;
    if (row.isEnabled !== true || typeof slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
        slug === 'admin' || slug.length > 120 || seen.has(slug) ||
        typeof name !== 'string' || !name.trim() || typeof occasion !== 'string' || !occasion.trim() ||
        !['number','string'].includes(typeof price) || !String(price).trim() ||
        !Number.isFinite(Number(price)) || Number(price) < 0) throw Error('Invalid or duplicate public template');
    seen.add(slug);
    const old = previous.find(t => t.slug === slug);
    const unchanged = old && old.name === name && old.occasion === occasion &&
      old.shortDescription === row.shortDescription && old.description === row.description;
    const shortDescription = String(row.shortDescription || '').trim();
    const description = String(row.description || shortDescription).trim();
    const summary = unchanged ? old.summary : shorten((shortDescription || description ||
      name + ' is a personalised ' + occasion + ' memory page.').replace(/\s+/g,' '), 100);
    const [guide, guideLabel] = unchanged ? [old.guide,old.guideLabel] : guideFor(occasion);
    const previewImageUrl = httpsUrl(row.previewImageUrl);
    const localImage = old?.localImage && (!previewImageUrl || previewImageUrl === old.previewImageUrl)
      ? old.localImage : !previewImageUrl && old?.previewImageUrl.startsWith('/') ? old.previewImageUrl : '';
    const previewSeed = /^https?:\/\//i.test(row.previewSeed) ? row.previewSeed : '';
    const meta = shorten(summary + ' Preview this CHERMO gift, check the price in rupees and choose photos and a message to create a personal page to share by link.', 155);
    return { slug, name, occasion, price: Number(price), shortDescription, description, summary,
      previewSeed, previewImageUrl: previewImageUrl || localImage || '/assets/brand/chermo-share.jpg',
      localImage, guide, guideLabel, tip: unchanged ? old.tip : '',
      meta: unchanged ? old.summary + ' ' + old.invite : meta,
      pageTitle: shorten(name + ' | CHERMO ' + occasion, 59) };
  });
}

const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
function updateHome(html, rows) {
  const prices = rows.map(t => t.price);
  const low = Math.min(...prices), high = Math.max(...prices);
  const range = !rows.length ? 'See catalogue' : low === high ? '₹'+low : '₹'+low+'–₹'+high;
  const answer = !rows.length ? 'There are currently no templates available.' :
    low === high ? 'Templates currently cost ₹'+low+' each, paid once.' :
    'Prices currently range from ₹'+low+' to ₹'+high+' per template, paid once.';
  const preferred = ['the-locker','the-bloom','the-receipt-of-us'];
  const featured = [...preferred.map(s => rows.find(t => t.slug === s)).filter(Boolean),
    ...rows.filter(t => !preferred.includes(t.slug))].slice(0,3);
  const cards = featured.map(t => {
    const href = '/templates?preview='+t.slug;
    return `<article class="template-card" data-fallback-slug="${t.slug}"><a class="template-card-media template-artwork has-artwork" href="${href}" aria-label="Preview ${esc(t.name)}"><img src="${esc(t.localImage || t.previewImageUrl)}" alt="" width="600" height="450" loading="lazy"></a><div class="template-card-body"><p>${esc(t.occasion)}</p><h3><a href="/templates/${t.slug}">${esc(t.name)}</a></h3><p>${esc(t.shortDescription || t.summary)}</p><strong>₹${t.price}</strong></div></article>`;
  }).join('\n');
  return html.replace(/Templates from ₹[\d,.]+, plus/g, rows.length ? 'Templates from ₹'+low+', plus' : 'Explore gifts, including')
    .replaceAll(/Prices currently range from ₹[\d,.]+ to ₹[\d,.]+ per template, paid once\./g, answer)
    .replace(/(id="catalogue-price">)[^<]+/, '$1'+range)
    .replace(/(?:<article class="template-card" data-fallback-slug="[^"]+">.*?<\/article>\s*)+/g, () => cards+'\n');
}

export function build(raw, out = 'public-dist') {
  const read = f => readFileSync(f,'utf8').replaceAll('\r\n','\n');
  const rows = prepare(raw, JSON.parse(read('web/data/templates.json')));
  mkdirSync(out);
  const pages = readdirSync('web').filter(name => name.endsWith('.html'));
  for (const name of [...pages,'admin','assets','blog','css','js','memory','memory-studio','updates',
      'favicon.ico','robots.txt','llms.txt','df4b33411fd05a6c9b4830565b8c440d.txt']) cpSync(join('web',name), join(out,name),{recursive:true});
  generateCatalogue(rows, out);
  // Let the main-branch workflow verify this exact build on the production domain.
  const commit = process.env.VERCEL_GIT_COMMIT_SHA;
  if (commit && /^[a-f0-9]{40}$/.test(commit)) {
    const sitemap = join(out, 'sitemap.xml');
    writeFileSync(sitemap, read(sitemap).replace('</urlset>', '  <!-- release:' + commit + ' -->\n</urlset>'));
  }
  const active = new Set(rows.map(t=>t.slug));
  if (process.env.V2_ENABLED === '1') {
    const js = join(out,'js/templates.js');
    const enabled = Object.keys(editions).filter(slug=>active.has(slug));
    if(process.env.CHERMO_STUDIO_ENABLED==='1')for(const t of raw){
      if(t.studioDesign&&!Object.hasOwn(editions,t.studioDesign)&&!/^studio-[a-f0-9-]{36}$/.test(t.studioDesign))continue;
      if((t.studioDesign||/^studio-[a-f0-9-]{36}$/.test(t.slug))&&!enabled.includes(t.slug))enabled.push(t.slug);
    }
    writeFileSync(js,read(js).replace('const lockerEnabled = false','const lockerEnabled = true')
      .replace('const studioSlugs = []','const studioSlugs = '+JSON.stringify(enabled)));
    for(const slug of enabled){
      const page=join(out,'templates',slug,'index.html');
      const url=slug==='the-locker'?'/studio':'/studio?template='+slug;
      const original='href="/create-memory?template='+slug+'">Create this memory</a>'
      writeFileSync(page,read(page).replace(original,'href="'+url+'">Try Demo</a>'));
    }
    for (const name of ['index.html','templates.html']) {
      const page=join(out,name);
      writeFileSync(page,read(page)
        .replace('<span data-auth-slot>', '<a class="btn btn-ghost btn-sm" href="/my-gifts">My Gifts</a> <span data-auth-slot>')
        .replace('<span data-auth-slot-mobile>', '<a href="/my-gifts">My Gifts</a><span data-auth-slot-mobile>'));
    }
    if (process.env.CHERMO_STUDIO_ENABLED === '1') {
      for (const file of ['orders.html','admin-templates.html']) {
        const adminPage=join(out,'admin',file);
        writeFileSync(adminPage,read(adminPage).replace('<nav class="admin-nav">','<nav class="admin-nav"><a href="/admin/studio/">Admin Studio</a>'));
      }
    }
    const admin=join(out,'admin/orders.html');
    writeFileSync(admin,read(admin).replace('id="locker-orders" hidden','id="locker-orders"'));
  }
  for (const name of [...pages,'blog/personalised-christmas-gift-ideas-india/index.html']) {
    const path = join(out,name);
    let html = read(path);
    if (name === 'index.html') html = updateHome(html, rows);
    html = html.replace(/href="\/templates(?:\/|\?preview=)([a-z0-9-]+)"/g,
      (link,slug) => active.has(slug) ? link : 'href="/templates"');
    writeFileSync(path,html);
  }
  const version = createHash('sha256').update(signatureInput(raw)).digest('hex');
  writeFileSync(join(out,'catalogue-version.json'),JSON.stringify({version}));
  console.log('Built '+rows.length+' public CHERMO templates.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  build(await fetchCatalogue());
}
