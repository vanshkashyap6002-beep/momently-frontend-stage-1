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
  const metaKey = 'chermo-meta-measurement-v1';
  const channels = ['search','meta_paid','meta_organic','creator','qa_meta','other'];
  // Ask again before expanding an earlier public-pages-only opt-in.
  const version = 'chermo-funnel-consent-v1';
  function source() {
    try {
      const ref = document.referrer && new URL(document.referrer);
      const query = new URLSearchParams(location.search);
      const src = (query.get('utm_source') || '').toLowerCase();
      const med = (query.get('utm_medium') || '').toLowerCase();
      const social = /^(facebook|instagram|meta|fb|ig)$/.test(src);
      const paid = /^(paid_social|cpc|ppc|paid)$/.test(med);
      if (social && paid) sessionStorage.setItem('chermo-entry', query.get('utm_campaign') === 'qa_locker' ? 'qa_meta' : 'meta_paid');
      else if (social && /^(social|organic_social|organic)$/.test(med)) sessionStorage.setItem('chermo-entry', 'meta_organic');
      else if (src === 'creator' && med === 'referral') sessionStorage.setItem('chermo-entry', 'creator');
      else if (paid || query.has('gclid') || query.has('msclkid') || (ref && ref.origin !== location.origin)) {
        const search = !paid && !query.has('gclid') && !query.has('msclkid') && /(^|\.)(google\.(com|co\.in|in)|bing\.com|duckduckgo\.com|search\.yahoo\.com)$/i.test(ref?.hostname || '');
        sessionStorage.setItem('chermo-entry', search ? 'search' : 'other');
      }
      const entry = sessionStorage.getItem('chermo-entry');
      return channels.includes(entry) ? entry : 'other';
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
  const metaRead = () => { try { return localStorage.getItem(metaKey); } catch { return null; } };
  let metaLoading = false;
  function startMeta() {
    if (metaRead() !== 'granted') return;
    if (window.chermoMeta) { window.chermoMeta.publicView(); return; }
    if (metaLoading) return;
    metaLoading = true;
    const tag = document.createElement('script');
    tag.src = '/js/meta-pixel.js';
    tag.onload = () => window.chermoMeta?.publicView();
    tag.onerror = () => { metaLoading = false; };
    document.head.appendChild(tag);
  }
  let gaChoice = read(), metaChoice = metaRead();
  const panel = document.createElement('aside');
  panel.id = 'chermo-consent';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'consent-title');
  panel.setAttribute('aria-describedby', 'consent-copy');
  panel.innerHTML = `
    <h2 id="consent-title">Your privacy, your choice</h2>
    <p id="consent-copy">Choose each optional service separately. You can change your choices anytime. <a href="/cookie-policy">Cookie policy</a></p>
    <p><strong>Google Analytics</strong><br>Understand visits, templates and purchase steps.</p>
    <div><button type="button" data-choice="denied">Reject Google</button>
    <button type="button" data-choice="granted">Allow Google</button></div>
    <p><strong>Meta ads measurement</strong><br>Measure public visits, template views and sample demo starts from Facebook and Instagram. Meta may use browser identifiers for ad attribution.</p>
    <div><button type="button" data-meta-choice="denied">Reject Meta</button>
    <button type="button" data-meta-choice="granted">Allow Meta</button></div>
    <p><button type="button" data-dismiss="true">Done</button></p>`;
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
  function updateChoices() {
    for (const button of panel.querySelectorAll?.('[data-choice]') || []) button.setAttribute('aria-pressed', String(button.dataset.choice === gaChoice));
    for (const button of panel.querySelectorAll?.('[data-meta-choice]') || []) button.setAttribute('aria-pressed', String(button.dataset.metaChoice === metaChoice));
  }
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
    const meta = e.target.closest('[data-meta-choice]')?.dataset.metaChoice;
    if (choice === 'granted' || choice === 'denied') {
      gaChoice = choice;
      try { localStorage.setItem(key, choice);
        localStorage.setItem(version, choice);
        if (choice === 'denied') sessionStorage.removeItem('chermo-entry'); } catch { /* Consent lasts this page only. */ }
      if (choice === 'granted') start();
      else { active = false; window['ga-disable-' + id] = true; }
    } else if (meta === 'granted' || meta === 'denied') {
      metaChoice = meta;
      try { localStorage.setItem(metaKey, meta); } catch { /* Meta stays blocked if storage is unavailable. */ }
      if (meta === 'granted') startMeta();
      else window.chermoMeta?.consent();
    } else if (e.target.closest('[data-dismiss]')) { dismiss(); return; }
    updateChoices();
    if (gaChoice && metaChoice && !reopened) dismiss();
  });
  updateChoices();
  panel.hidden = ['granted', 'denied'].includes(gaChoice) && ['granted', 'denied'].includes(metaChoice);
  if (gaChoice === 'granted') start();
  if (metaChoice === 'granted') startMeta();
  document.addEventListener('click', e => {
    if (!active || read() === 'denied') return;
    // Only fixed event names: never include template titles, URLs, search text or form values.
    if (e.target.closest('[data-use-template], a[href^="/studio"], a[href^="/templates/"]')) window.gtag('event', 'template_selected');
    else if (e.target.closest('[data-preview-template]')) window.gtag('event', 'template_preview');
  });
})();
