import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {readLiveSitemap} from './submit-sitemap.mjs';

const origin = 'https://www.chermo.in';
const key = 'df4b33411fd05a6c9b4830565b8c440d';
const keyLocation = origin + '/' + key + '.txt';
const endpoint = 'https://api.indexnow.org/indexnow';
const firstBatch = ['/blog/','/blog/how-to-make-a-birthday-website/','/blog/romantic-gifts-for-girlfriend/','/blog/birthday-gifts-for-best-friend/'];

function cleanPublicPath(url) {
  try {
    const parsed = new URL(url);
    if (parsed.origin !== origin || parsed.username || parsed.password || parsed.search || parsed.hash) return null;
    const path = parsed.pathname;
    if (url !== origin + path) return null;
    return /^\/(?:blog\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)?|templates(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?|(?:birthday-memory-page|anniversary-memory-page|best-friend-memory-page|proposal-page)|memory-studio\/(?:camera\/|collage\/|photobooth\/)?|)$/.test(path) ? path : null;
  } catch { return null; }
}

export function selectPublicURLs(liveURLs, changedFiles, activation = false) {
  const eligible = new Set(liveURLs.filter(url=>cleanPublicPath(url) !== null));
  const paths = new Set(activation ? firstBatch : []);
  for (const file of changedFiles) {
    if (file === 'web/index.html') paths.add('/');
    else if (file === 'web/templates.html') paths.add('/templates');
    else if (file === 'web/blog/index.html') paths.add('/blog/');
    else {
      const article = file.match(/^web\/blog\/([a-z0-9]+(?:-[a-z0-9]+)*)\/index\.html$/);
      const template = file.match(/^web\/templates\/([a-z0-9]+(?:-[a-z0-9]+)*)\/index\.html$/);
      const occasion = file.match(/^web\/(birthday-memory-page|anniversary-memory-page|best-friend-memory-page|proposal-page)\.html$/);
      const studio = file.match(/^web\/memory-studio\/(camera\/|collage\/|photobooth\/)?index\.html$/);
      if (article) { paths.add('/blog/' + article[1] + '/'); paths.add('/blog/'); }
      if (template) { paths.add('/templates/' + template[1]); paths.add('/templates'); }
      if (occasion) paths.add('/'+occasion[1]);
      if (studio) paths.add('/memory-studio/'+(studio[1]||''));
    }
  }
  return [...paths].map(path=>origin+path).filter(url=>eligible.has(url)).sort();
}

export async function notifyIndexNow(urls, request = fetch) {
  const urlList = [...new Set(urls)];
  if (!urlList.length) return {count:0,status:null};
  if (urlList.length > 10000 || urlList.some(url=>cleanPublicPath(url)===null)) throw Error('IndexNow URLs must be approved canonical public paths.');
  const verify = await request(keyLocation, {signal:AbortSignal.timeout(15000),redirect:'error',cache:'no-store'});
  if (!verify.ok || (await verify.text()).trim() !== key) throw Error('IndexNow verification file is not live.');
  const response = await request(endpoint, {
    method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},
    body:JSON.stringify({host:'www.chermo.in',key,keyLocation,urlList}),
    signal:AbortSignal.timeout(20000),redirect:'error'
  });
  if (![200,202].includes(response.status)) throw Error('IndexNow submission failed (HTTP '+response.status+').');
  return {count:urlList.length,status:response.status};
}

function git(args) { return execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim(); }

async function main() {
  const sha = process.env.GITHUB_SHA;
  if (!/^[a-f0-9]{40}$/.test(sha || '')) throw Error('Invalid release commit.');
  const before = /^[a-f0-9]{40}$/.test(process.env.BEFORE_SHA || '') && !/^0+$/.test(process.env.BEFORE_SHA)
    ? process.env.BEFORE_SHA : git(['rev-parse',sha+'^']);
  let activation = false;
  try { git(['cat-file','-e',before+':scripts/submit-indexnow.mjs']); } catch { activation = true; }
  const changed = git(['diff','--name-only',before,sha,'--','web']).split('\n');
  const live = await readLiveSitemap(sha);
  const urls = selectPublicURLs(live,changed,activation);
  if (!urls.length) { console.log('No changed public URLs to notify.'); return; }
  const result = await notifyIndexNow(urls);
  console.log('IndexNow accepted ' + result.count + ' public URL notifications (HTTP ' + result.status + '). Crawling and indexing remain up to search engines.');
  urls.forEach(url=>console.log(url));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error=>{ console.error(error.message); process.exitCode=1; });
}
