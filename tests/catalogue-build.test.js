const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const signatureInput = require('../web/js/catalogue-version');
const example = {slug:'snow-letter',name:'Snow & Light',price:'149',occasion:'Christmas',
  shortDescription:'A card with a winter letter.',description:'A special gift for two.',
  previewImageUrl:'https://example.com/art.png?width=600&height=450',isEnabled:true};
const buildLib = import('../scripts/build-site.mjs');

test('new templates produce public pages, accurate offers and a matching version', async t => {
  const {build} = await buildLib;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'chermo-catalogue-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const out = path.join(dir,'site');
  const rows=[{...example,adminNote:'private value'}];
  const original = process.env.VERCEL_GIT_COMMIT_SHA;
  const sha = 'f'.repeat(40);
  try {
    process.env.VERCEL_GIT_COMMIT_SHA = sha;
    build(rows,out);
  } finally {
    if (original === undefined) delete process.env.VERCEL_GIT_COMMIT_SHA;
    else process.env.VERCEL_GIT_COMMIT_SHA = original;
  }
  const read = name => fs.readFileSync(path.join(out,name),'utf8');
  const {waitForRelease} = await import('../scripts/submit-sitemap.mjs');
  assert.ok(await waitForRelease(sha, async () => new Response(read('sitemap.xml')), async () => {}, 1));
  const site = read('templates.html');
  assert.match(site,/href="\/templates\/snow-letter"/);
  assert.doesNotMatch(site,/private value|\/templates\/the-locker/);
  assert.ok(!fs.existsSync(path.join(out,'templates/the-locker')));
  for (const folder of ['server','data','scripts','tests','.git','.env']) {
    assert.ok(!fs.existsSync(path.join(out,folder)));
  }
  const page=read('templates/snow-letter/index.html');
  assert.ok(page.includes('https://example.com/art.png?width=600&amp;height=450'));
  assert.match(page,/Snow &amp; Light/);
  assert.match(page,/href="\/create-memory\?template=snow-letter"/);
  assert.match(page,/href="\/blog\/personalised-christmas-gift-ideas-india\//);
  const schema=JSON.parse(page.match(/ld\+json">(.+?)<\/script>/)[1]);
  assert.equal(schema['@graph'][0].offers.price,149);
  assert.match(read('index.html'),/Templates from ₹149/);
  assert.doesNotMatch(read('index.html'),/preview=the-locker/);
  assert.match(read('sitemap.xml'),/\/templates\/snow-letter</);
  assert.doesNotMatch(read('sitemap.xml'),/\/templates\/the-locker/);
  const admin = [...rows,{...example,slug:'removed',isEnabled:false}];
  const hash = input => crypto.createHash('sha256').update(signatureInput(input)).digest('hex');
  assert.equal(JSON.parse(read('catalogue-version.json')).version,hash(admin));
  assert.notEqual(hash(admin),hash([{...example,price:20}]));
});

test('build rejects invalid input and does not silently publish a broken catalogue', async () => {
  const {prepare,fetchCatalogue}=await buildLib;
  for(const change of [{slug:'../x'},{price:null},{price:-3},{isEnabled:false},{previewImageUrl:'javascript:alert(1)'}]) {
    assert.throws(()=>prepare([{...example,...change}],[]));
  }
  assert.throws(()=>prepare([example,example],[]));
  const fake=data=>async()=>({ok:true,json:async()=>data});
  for(const data of [{},{templates:[]},{templates:[example],enabledCount:2}]) {
    await assert.rejects(fetchCatalogue(fake(data),async()=>{}));
  }
  assert.deepEqual(await fetchCatalogue(fake({templates:[],enabledCount:0})),[]);
  let calls=0;
  const loaded=await fetchCatalogue(async()=>{
    if (++calls<3) return {ok:false,status:503};
    return fake({templates:[example]})();
  },async()=>{});
  assert.equal(calls,3);
  assert.equal(loaded[0].slug,example.slug);
});
