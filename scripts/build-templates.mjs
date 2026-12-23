// Run node scripts/build-templates.mjs from the repository root after updating web/data/templates.json.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const read = path => readFileSync(join('web',path), 'utf8').replaceAll('\r\n', '\n');
// Retain catalogue copy and prices. Only known designs get a tailored search title.
const giftIdeas = new Map([
  ['the-locker', 'Birthday Surprise Website'],
  ['the-little-box', 'Birthday Gift for a Best Friend'],
  ['the-bloom', 'Romantic Gift for Her'],
  ['the-unfolding', 'Love Letter Website'],
  ['the-receipt-of-us', 'Personal Gift for Boyfriend'],
  ['winter-album', 'Winter Anniversary Photo Album'],
  ['summer-album', 'Birthday Photo Album Online'],
  ['autumn-album-golden-hours', 'Digital Keepsake'],
  ['house-of-us-3d', '3D Anniversary Memory Website'],
  ['the-gift-you-almost-forgot', 'Christmas Gift']
]);
export function generateCatalogue(rows, out = 'web') {
const live = out !== 'web';
const host = 'https://www.chermo.in';
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const seen = new Set();
const cards = [];
for (const t of rows) {
  const { slug, name, price, occasion, description } = t;
  if (!/^[a-z0-9-]+$/.test(slug) || seen.has(slug) || !Number.isFinite(price) || price < 0) throw Error(slug);
  seen.add(slug);
  const path = '/templates/' + slug;
  const url = host + path;
  const image = t.localImage || t.previewImageUrl;
  const imageUrl = escape(new URL(image,host).href);
  const alt = name + ' — ' + occasion + ' digital memory page preview';
  const img = `<img src="${escape(image)}" alt="${escape(alt)}" width="600" height="450" loading="lazy">`;
  cards.push(`<a class="template-card" href="${path}">
  <div class="template-card-media">${img}<span class="template-price">₹${price}</span></div>
  <div class="template-card-body"><h3>${escape(name)}</h3><p>${escape(t.summary)}</p></div>
</a>`);
  const idea = giftIdeas.get(slug);
  const targeted = name + ' | ' + idea + ' | CHERMO';
  const title = idea && targeted.length < 60 ? escape(targeted) : escape(t.pageTitle || name + ' | CHERMO ' + (occasion === 'Christmas Edition' ? 'Christmas' : occasion));
  const meta = escape(t.meta || t.summary + ' ' + t.invite);
  const paragraphs = [];
  let count = 0;
  for (const sentence of description.trim().split(/(?<=[.!?])\s+|\n+/)) {
    if (count >= 137 && !paragraphs.at(-1).endsWith('?')) break;
    paragraphs.push(sentence);
    count += sentence.split(/\s+/).length;
  }
  const schema = { '@context':'https://schema.org', '@graph':[
    { '@type':'Product', name, description:t.summary, image:new URL(image,host).href, url,
      offers:{ '@type':'Offer', priceCurrency:'INR', price, availability:'https://schema.org/InStock', url } },
    { '@type':'BreadcrumbList', itemListElement:[['Home','/'],['Templates','/templates'],[name,path]]
      .map(([name,route],i)=>({ '@type':'ListItem', position:i+1, name, item:host+route })) }
  ]};
  mkdirSync(join(out,path),{recursive:true});
  writeFileSync(join(out,path,'index.html'), `<!doctype html>
<html lang="en-IN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<meta name="description" content="${meta}">
<link rel="canonical" href="${url}">
<link rel="stylesheet" href="/css/style.css"><link rel="icon" href="/favicon.ico">
<meta property="og:title" content="${title}">
<meta property="og:type" content="website">
<meta property="og:locale" content="en_IN">
<meta property="og:site_name" content="CHERMO">
<meta property="og:url" content="${url}">
<meta property="og:description" content="${meta}">
<meta property="og:image" content="${imageUrl}">
<meta property="og:image:alt" content="${escape(alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${meta}">
<meta name="twitter:image" content="${imageUrl}">
<meta name="twitter:image:alt" content="${escape(alt)}">
<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>
<script src="/js/analytics-config.js" defer></script>
<script src="/js/analytics.js" defer></script>
</head><body>
<header class="container"><nav class="navbar-inner"><a class="logo" href="/">CHERMO</a><a href="/templates">All templates</a><a href="/blog/">Blog</a></nav></header>
<main class="container section" style="max-width:780px">
<p class="eyebrow">${escape(occasion)}</p><h1 class="section-title">${escape(name)}</h1>
<p class="section-subtitle">${escape(t.summary)}</p>
${img.replace('loading="lazy"', 'style="width:100%;height:auto;margin:1.5rem auto;border-radius:18px"')}
<p><strong>₹${price}</strong> · Template price before any current offers</p>
<a class="btn btn-primary" href="/create-memory?template=${slug}">Create this memory</a>
${[paragraphs.slice(0,Math.ceil(paragraphs.length/2)).join(' '),paragraphs.slice(Math.ceil(paragraphs.length/2)).join(' '),t.tip].filter(Boolean).map(p=>'<p style="margin:1.2rem 0;line-height:1.75">'+escape(p)+'</p>').join('\n')}
<a class="btn btn-outline" href="/${t.guide}">${escape(t.guideLabel)}</a>
</main>
<footer class="legal-mini-footer"><div class="footer-col occasion-directory"><h5>Occasions</h5><ul><li><a href="/anniversary-memory-page">Anniversary</a></li><li><a href="/proposal-page">Proposal</a></li><li><a href="/birthday-memory-page">Birthday</a></li><li><a href="/best-friend-memory-page">Best friend</a></li><li><a href="/blog/">Blog</a></li></ul></div></footer>
</body></html>\n`);
}
const marker = /<!-- TEMPLATES:START -->[\s\S]*?<!-- TEMPLATES:END -->/;
const html = read('templates.html');
if ((!live && !cards.length) || !marker.test(html)) throw Error('Missing catalogue or markers');
if (!cards.length) cards.push('<p>No templates are available right now.</p>');
writeFileSync(join(out,'templates.html'),html.replace(marker,()=>`<!-- TEMPLATES:START -->
${cards.join('\n')}
<script type="application/json" id="catalogue-data">${JSON.stringify(rows).replaceAll('<','\\u003c')}</script>
<!-- TEMPLATES:END -->`));
const xml = read('sitemap.xml').replace(/(<loc>https:\/\/www\.chermo\.in\/(?:templates)?<\/loc><lastmod>)[^<]+/g,
  (date,prefix) => live ? prefix + new Date().toISOString().slice(0,10) : date);
const entries = rows.map(({slug})=>{
  const loc = '<loc>'+host+'/templates/'+slug+'</loc>';
  return !live && xml.split('\n').find(line=>line.includes(loc)) || '  <url>'+loc+'<lastmod>'+new Date().toISOString().slice(0,10)+'</lastmod></url>';
});
writeFileSync(join(out,'sitemap.xml'),xml.replace(/^ .*<loc>https:\/\/www\.chermo\.in\/templates\/.*\n/gm,'').replace('</urlset>',entries.join('\n')+'\n</urlset>'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  generateCatalogue(JSON.parse(read('data/templates.json')));
}
