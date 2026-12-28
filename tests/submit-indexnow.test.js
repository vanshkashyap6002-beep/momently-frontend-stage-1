const test = require('node:test');
const assert = require('node:assert/strict');
const api=import('../scripts/submit-indexnow.mjs');
const origin='https://www.chermo.in';
const blog=origin+'/blog/test-guide/';
test('selects only changed, live, canonical public routes and excludes private, disabled and unrelated URLs', async()=>{
  const {selectPublicURLs}=await api;
  const live=[origin+'/blog/',blog,origin+'/blog/untouched/',origin+'/templates/the-locker',origin+'/templates',
    origin+'/m/private/token',origin+'/my-gifts',origin+'/blog/disabled/?private=1','https://other.example/blog/test-guide/'];
  const changed=['web/blog/test-guide/index.html','web/blog/disabled/index.html','web/templates/the-locker/index.html',
    'web/m/private/token/index.html','web/my-gifts.html','web/blog/untouched/style.css','web/templates/removed/index.html'];
  assert.deepEqual(selectPublicURLs(live,changed),[origin+'/blog/',blog,origin+'/templates',origin+'/templates/the-locker']);
  assert.deepEqual(selectPublicURLs(live,[]),[]);
});
test('initial activation only submits existing first batch URLs; no unrelated files', async()=>{
  const {selectPublicURLs}=await api;
  const live=[origin+'/blog/',origin+'/blog/how-to-make-a-birthday-website/',origin+'/templates/the-locker',origin+'/m/private/token'];
  assert.deepEqual(selectPublicURLs(live,[],true),[origin+'/blog/',origin+'/blog/how-to-make-a-birthday-website/']);
});
test('verifies public key then sends deduplicated notification; 200 and 202 mean accepted, not indexed', async()=>{
  const {notifyIndexNow}=await api;
  let called=0,key;
  const request=async(url,opts)=>{
    called++;
    if(url.startsWith(origin+'/')){
      assert.match(url,/^https:\/\/www\.chermo\.in\/[a-f0-9]{32}\.txt$/);
      key=url.split('/').pop().replace('.txt','');
      return new Response(key+'\n');
    }
    assert.equal(url,'https://api.indexnow.org/indexnow');assert.equal(opts.method,'POST');
    const payload=JSON.parse(opts.body);
    assert.equal(payload.host,'www.chermo.in');assert.equal(payload.key,key);
    assert.equal(payload.keyLocation,origin+'/'+key+'.txt');
    assert.deepEqual(payload.urlList,[blog]);
    return new Response(null,{status:202});
  };
  assert.deepEqual(await notifyIndexNow([blog,blog],request),{count:1,status:202});
  assert.equal(called,2);
  assert.deepEqual(await notifyIndexNow([],request),{count:0,status:null});
  await assert.rejects(notifyIndexNow([origin+'/m/gift/token'],request),/public paths/);
  await assert.rejects(notifyIndexNow([blog],async()=>new Response('wrong')),/not live/);
  assert.equal(called,2);
});
