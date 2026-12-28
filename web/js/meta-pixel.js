/* Consent-gated Meta measurement only on public marketing pages and rendered sample demos. */
(() => {
  'use strict';
  const pixel = '1199886115756176';
  const key = 'chermo-meta-measurement-v1';
  const origin = 'https://www.chermo.in';
  const optedIn = () => { try { return localStorage.getItem(key) === 'granted'; } catch { return false; } };
  const publicPath = p => p === '/' || p === '/templates' ||
    /^\/templates\/[a-z0-9-]+$/.test(p) || /^\/blog\/(?:[a-z0-9-]+\/)?$/.test(p) ||
    ['/birthday-memory-page','/anniversary-memory-page','/best-friend-memory-page','/proposal-page','/updates/','/about'].includes(p);
  const demoPath = p => p === '/studio' || p === '/studio.html';
  const safeQuery = (u, demo) => {
    if (u.hash || u.username || u.password) return false;
    for (const [k, v] of u.searchParams) {
      if (u.searchParams.getAll(k).length > 1) return false;
      if (k === 'fbclid' && /^[a-z0-9_-]{10,350}$/i.test(v)) continue;
      if (k === 'utm_source' && /^(facebook|instagram|meta|fb|ig)$/i.test(v)) continue;
      if (k === 'utm_medium' && /^(paid_social|organic_social|social|cpc|paid)$/i.test(v)) continue;
      // Only known QA tags or numeric campaign/ad IDs; no arbitrary labels or customer IDs.
      if (/^utm_(campaign|content|term)$/.test(k) && /^(qa_locker|[0-9]{5,24})$/.test(v)) continue;
      if (k === 'template' && demo && /^[a-z0-9-]{1,120}$/.test(v)) continue;
      if (k === 'preview' && u.pathname === '/templates' && /^[a-z0-9-]{1,120}$/.test(v)) continue;
      return false;
    }
    return true;
  };
  function safePage() {
    try {
      const u = new URL(location.href);
      if (u.origin !== origin || (!publicPath(u.pathname) && !demoPath(u.pathname)) || !safeQuery(u, demoPath(u.pathname))) return false;
      if (!document.referrer) return true;
      const ref = new URL(document.referrer);
      // Pixel automatically sees the current URL/referrer. Skip rather than expose a private path.
      if (ref.origin === origin) return (publicPath(ref.pathname) || demoPath(ref.pathname)) && safeQuery(ref, demoPath(ref.pathname));
      return ref.protocol === 'https:' && ref.pathname === '/' && !ref.search && !ref.hash && !ref.username && !ref.password;
    } catch { return false; }
  }
  if (!safePage() || !optedIn() || window.fbq) return;
  let active = true, pageSent = false, demoSent = false;
  const fbq = window.fbq = function () {
    if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
    else fbq.queue.push(arguments);
  };
  window._fbq = fbq; fbq.push = fbq; fbq.loaded = true; fbq.version = '2.0'; fbq.queue = [];
  fbq('set', 'autoConfig', false, pixel);
  fbq('consent', 'grant');
  fbq('init', pixel); // No automatic advanced matching input.
  const script = document.createElement('script');
  script.async = true; script.referrerPolicy = 'no-referrer';
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);
  function consent() {
    if (!optedIn()) { if (active) fbq('consent', 'revoke'); active = false; return false; }
    if (!active) { fbq('consent', 'grant'); active = true; }
    return true;
  }
  window.chermoMeta = {
    consent,
    publicView() {
      if (!consent() || !publicPath(location.pathname) || pageSent) return;
      pageSent = true;
      fbq('track', 'PageView');
      if (/^\/templates\/[a-z0-9-]+$/.test(location.pathname)) fbq('track', 'ViewContent');
    },
    demoStarted() {
      if (!consent() || !demoPath(location.pathname) || demoSent) return;
      demoSent = true;
      fbq('trackCustom', 'DemoStarted');
    }
  };
  window.addEventListener('storage', consent);
})();
