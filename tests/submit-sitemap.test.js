const test = require('node:test');
const assert = require('node:assert/strict');
const { generateKeyPairSync, verify } = require('node:crypto');
const api = import('../scripts/submit-sitemap.mjs');
const sha = 'a'.repeat(40);
const xml = '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://www.chermo.in/</loc></url><!-- release:'+sha+' --></urlset>';

test('waits for production to match the commit and rejects stale or off-domain maps', async () => {
  const { waitForRelease } = await api;
  const stale = xml.replace(sha,'b'.repeat(40));
  const wait = async () => {};
  let calls = 0;
  assert.equal(await waitForRelease(sha, async () => new Response(++calls === 1 ? stale : xml), wait, 2), 1);
  assert.equal(calls,2);
  await assert.rejects(waitForRelease(sha, async () => new Response(stale), wait, 1), /not live/);
  await assert.rejects(waitForRelease(sha, async () => new Response(xml.replace('www.chermo.in','preview.example')), wait, 1), /validation/);
});

test('signs a short-lived assertion and submits only the production sitemap to Search Console', async () => {
  const { submit } = await api;
  const {publicKey,privateKey} = generateKeyPairSync('rsa',{modulusLength:2048});
  const credentials = {client_email:'test@example.com',private_key:privateKey};
  let sent = 0;
  const request = async (url, options) => {
    if (url === 'https://oauth2.googleapis.com/token') {
      const [header,body,sig] = options.body.get('assertion').split('.');
      assert.ok(verify('RSA-SHA256',Buffer.from(header+'.'+body),publicKey,Buffer.from(sig,'base64url')));
      assert.equal(JSON.parse(Buffer.from(body,'base64url')).iss,credentials.client_email);
      return Response.json({access_token:'mock-token'});
    }
    assert.equal(decodeURIComponent(url),'https://www.googleapis.com/webmasters/v3/sites/sc-domain:chermo.in/sitemaps/https://www.chermo.in/sitemap.xml');
    assert.equal(options.method,'PUT');
    assert.equal(options.headers.Authorization,'Bearer mock-token');
    sent++;
    return new Response(null,{status:sent===1?204:403});
  };
  await submit(credentials,request);
  await assert.rejects(submit(credentials,request), /403/);
  assert.equal(sent,2);
});
