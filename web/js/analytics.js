/* Public-page analytics only. No customer content or URL parameters are collected. */
(() => {
  'use strict';
  const pages = [
  "/",
  "/templates",
  "/memory-studio/",
  "/updates/",
  "/privacy-policy",
  "/terms",
  "/refund-policy",
  "/cookie-policy",
  "/about",
  "/contact",
  "/anniversary-memory-page",
  "/proposal-page",
  "/birthday-memory-page",
  "/best-friend-memory-page",
  "/blog/make-a-personalised-digital-gift/",
  "/blog/",
  "/blog/personalised-christmas-gift-ideas-india/",
  "/blog/how-to-make-a-birthday-website/",
  "/blog/romantic-gifts-for-girlfriend/",
  "/blog/birthday-gifts-for-best-friend/"
];
  const page = location.pathname === '/index.html' ? '/' : location.pathname.replace(/\.html$/, '');
  const id = window.CHERMO_GA4_MEASUREMENT_ID;
  if (!['chermo.in', 'www.chermo.in'].includes(location.hostname) || (!pages.includes(page) && !/^\/templates\/[a-z0-9-]+$/.test(page)) || !/^G-[A-Z0-9]+$/.test(id || '')) return;
  const key = 'chermo-analytics-consent';
  // Ask again before expanding an earlier public-pages-only opt-in.
  const version = 'chermo-funnel-consent-v1';
  function source() {
    try {
      const ref = document.referrer && new URL(document.referrer);
      const paid = /[?&](gclid|msclkid|utm_medium=(cpc|ppc|paid))\b/i.test(location.search);
      if (paid || (ref && ref.origin !== location.origin)) {
        const search = !paid && /(^|\.)(google\.(com|co\.in|in)|bing\.com|duckduckgo\.com|search\.yahoo\.com)$/i.test(ref.hostname);
        sessionStorage.setItem('chermo-entry', search ? 'search' : 'other');
      }
      return sessionStorage.getItem('chermo-entry') === 'search' ? 'search' : 'other';
    } catch { return 'other'; }
  }
  let active = false;
  let started = false;
  const read = () => { try { const choice = localStorage.getItem(key);
    return choice === 'granted' ? localStorage.getItem(version) : choice; } catch { return null; } };
  function start() {
    active = true;
    window['ga-disable-' + id] = false;
    if (started) return;
    started = true;
    window.dataLayer = window.dataLayer || [];
    const gtag = function () { window.dataLayer.push(arguments); };
    window.gtag = gtag;
    const safeUrl = 'https://www.chermo.in' + page;
    gtag('js', new Date());
    gtag('config', id, { send_page_view: false, entry_channel: source(), page_location: safeUrl, page_referrer: '', allow_google_signals: false, allow_ad_personalization_signals: false });
    gtag('event', 'page_view', { entry_channel: source(), page_location: safeUrl, page_referrer: '', page_title: document.title });
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(script);
  }
  const panel = document.createElement('aside');
  panel.id = 'chermo-consent';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'consent-title');
  panel.setAttribute('aria-describedby', 'consent-copy');
  panel.innerHTML = `
    <h2 id="consent-title">Your privacy, your choice</h2>
    <p id="consent-copy">Can we use Google Analytics to understand visits, template views and purchases? You can change your choice anytime. <a href="/cookie-policy">Cookie policy</a></p>
    <div><button type="button" data-choice="denied">Reject</button>
    <button type="button" data-choice="granted">Accept</button></div>`;
  document.body.appendChild(panel);
  const settings = document.createElement('button');
  settings.type = 'button';
  settings.id = 'analytics-settings';
  settings.textContent = 'Analytics preferences';
  settings.setAttribute('aria-haspopup', 'dialog');
  let reopened = false;
  settings.onclick = () => {
    reopened = true;
    panel.hidden = false;
    panel.querySelector('button').focus({preventScroll:true});
  };
  const footer = document.querySelector?.('footer');
  (footer?.querySelector('.footer-bottom') || footer || document.body).appendChild(settings);
  function dismiss() {
    panel.hidden = true;
    if (reopened) settings.focus();
    reopened = false;
  }
  panel.addEventListener('keydown', e => {
    if (e.key === 'Escape') dismiss();
  });
  panel.addEventListener('click', e => {
    const choice = e.target.closest('[data-choice]')?.dataset.choice;
    if (!choice) return;
    try { localStorage.setItem(key, choice);
      localStorage.setItem(version, choice);
      if (choice === 'denied') sessionStorage.removeItem('chermo-entry'); } catch { /* Consent lasts this page only. */ }
    if (choice === 'granted') start();
    else { active = false; window['ga-disable-' + id] = true; }
    dismiss();
  });
  panel.hidden = ['granted', 'denied'].includes(read());
  if (read() === 'granted') start();
  document.addEventListener('click', e => {
    if (!active || read() === 'denied') return;
    // Only fixed event names: never include template titles, URLs, search text or form values.
    if (e.target.closest('[data-use-template], a[href^="/studio"], a[href^="/templates/"]')) window.gtag('event', 'template_selected');
    else if (e.target.closest('[data-preview-template]')) window.gtag('event', 'template_preview');
  });
})();
