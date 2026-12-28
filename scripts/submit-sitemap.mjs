import { createPrivateKey, sign } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const sitemap = 'https://www.chermo.in/sitemap.xml';
const tokenUrl = 'https://oauth2.googleapis.com/token';
const sitesEndpoint = 'https://www.googleapis.com/webmasters/v3/sites';
const candidates = ['sc-domain:chermo.in', 'https://www.chermo.in/'];
const submissionEndpoint = property => sitesEndpoint + '/' + encodeURIComponent(property) + '/sitemaps/' + encodeURIComponent(sitemap);
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const options = () => ({ redirect: 'error', signal: AbortSignal.timeout(10000) });

// Never print the input or JSON.parse errors: either may contain private key text.
export function parseCredentials(raw) {
  let value = raw?.trim();
  if (!value) throw Error('GSC_SERVICE_ACCOUNT_JSON is missing or empty in GitHub Actions.');
  if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1).trim();
  if (/^[A-Za-z0-9+/=\s]+$/.test(value)) {
    value = Buffer.from(value, 'base64').toString('utf8').trim();
  }
  if (!value.startsWith('{') && !value.startsWith('"')) {
    throw Error('Expected the full Google key file as JSON or Base64, not a filename or individual field.');
  }
  let account;
  try {
    account = JSON.parse(value);
    if (typeof account === 'string') account = JSON.parse(account.trim());
  } catch {
    throw Error('Malformed credential JSON. Replace GSC_SERVICE_ACCOUNT_JSON with Base64 of the original file.');
  }
  if (account?.type !== 'service_account' || typeof account.client_email !== 'string' ||
      !account.client_email.trim() || typeof account.private_key !== 'string' || !account.private_key.trim()) {
    throw Error('Expected a Google service account key with type, client_email and private_key.');
  }
  let key;
  try {
    key = createPrivateKey(account.private_key.replaceAll('\\n', '\n'));
  } catch {
    throw Error('The private key could not be read. Use the complete original service account file.');
  }
  if (key.asymmetricKeyType !== 'rsa') throw Error('The Google service account requires an RSA key.');
  return { client_email: account.client_email.trim(), private_key: key };
}

export async function readLiveSitemap(sha, request = fetch, wait = sleep, attempts = 40) {
  if (!/^[a-f0-9]{40}$/.test(sha)) throw Error('Invalid GitHub commit SHA');
  for (let i = 0; i < attempts; i++) {
    let xml = '';
    try {
      const response = await request(sitemap, { ...options(), cache: 'no-store' });
      if (response.ok) xml = await response.text();
    } catch { /* Temporary connection failure during a deployment. */ }
    if (xml.includes('<!-- release:' + sha + ' -->')) {
      const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
      if (!xml.includes('<urlset ') || !xml.trim().endsWith('</urlset>') ||
          !urls.includes('https://www.chermo.in/') ||
          urls.some(url => !url.startsWith('https://www.chermo.in/'))) {
        throw Error('Production sitemap failed validation');
      }
      return urls;
    }
    if (i < attempts - 1) await wait(10000);
  }
  throw Error('Release not live. Check Vercel production deployment and VERCEL_GIT_COMMIT_SHA.');
}

export async function waitForRelease(sha, request = fetch, wait = sleep, attempts = 40) {
  return (await readLiveSitemap(sha, request, wait, attempts)).length;
}

// Report safe machine-readable error reasons only, not Google responses or account data.
async function safeReason(response) {
  try {
    const body = await response.json();
    const reasons = [body.error?.status, ...((body.error?.errors || []).map(x=>x.reason)),
      ...((body.error?.details || []).map(x=>x.reason))];
    const known = new Set(['PERMISSION_DENIED','UNAUTHENTICATED','RESOURCE_EXHAUSTED','ACCESS_TOKEN_SCOPE_INSUFFICIENT',
      'SERVICE_DISABLED','accessNotConfigured','insufficientPermissions','forbidden','rateLimitExceeded','quotaExceeded']);
    return [...new Set(reasons.filter(r => known.has(r)))].join(', ');
  } catch { return ''; }
}

export function authorizedProperties(entries) {
  return candidates.filter(siteUrl => entries.some(e => e.siteUrl === siteUrl &&
    ['siteOwner','siteFullUser'].includes(e.permissionLevel)));
}

export async function submit(credentials, request = fetch) {
  const now = Math.floor(Date.now() / 1000);
  const data = encode({ alg:'RS256', typ:'JWT' }) + '.' + encode({
    iss: credentials.client_email, scope:'https://www.googleapis.com/auth/webmasters',
    aud: tokenUrl, iat: now, exp: now + 600
  });
  const assertion = data + '.' + sign('RSA-SHA256', Buffer.from(data), credentials.private_key).toString('base64url');
  const auth = await request(tokenUrl, {
    ...options(), method:'POST',
    body: new URLSearchParams({ grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion })
  });
  if (!auth.ok) throw Error('Google authentication failed (HTTP ' + auth.status + ')');
  const { access_token } = await auth.json();
  if (!access_token) throw Error('No Google access token returned');
  const headers = { Authorization:'Bearer ' + access_token };
  const properties = await request(sitesEndpoint, { ...options(), method:'GET', headers });
  if (!properties.ok) {
    const reason = await safeReason(properties);
    throw Error('Search Console property access check failed (HTTP ' + properties.status + (reason ? '; ' + reason : '') + '). Check the API and authorization.');
  }
  const {siteEntry = []} = await properties.json();
  if (!Array.isArray(siteEntry)) throw Error('Invalid Search Console property list.');
  const allowed = authorizedProperties(siteEntry);
  if (!allowed.length) throw Error('Google service account lacks owner/full access to sc-domain:chermo.in or https://www.chermo.in/. Grant the existing service account full access in the appropriate Search Console property.');
  let failure = '';
  for (const property of allowed) {
    const response = await request(submissionEndpoint(property), { ...options(), method:'PUT', headers });
    if (response.ok) return property;
    const reason = await safeReason(response);
    failure = 'Sitemap submission failed for ' + property + ' (HTTP ' + response.status + (reason ? '; ' + reason : '') + ').';
    // Try the verified canonical URL-prefix property only when domain access is denied.
    if (response.status !== 403) break;
  }
  throw Error(failure + ' Check API access and Search Console permissions.');
}

async function main() {
  const credentials = parseCredentials(process.env.GSC_SERVICE_ACCOUNT_JSON);
  console.log('Waiting for the pushed commit on www.chermo.in…');
  const count = await waitForRelease(process.env.GITHUB_SHA);
  const property = await submit(credentials);
  console.log('Google accepted the production sitemap for ' + property + ' (' + count + ' URLs). Indexing is pending Google review.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
