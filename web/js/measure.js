(() => {
  const id = window.CHERMO_GA4_MEASUREMENT_ID;
  if (parent === window || location.origin !== 'https://www.chermo.in' || !/^G-[A-Z0-9]+$/.test(id)) return;
  const allowed = () => localStorage.getItem('chermo-analytics-consent') === 'granted' &&
    localStorage.getItem('chermo-funnel-consent-v1') === 'granted';
  if (!allowed()) return;
  window.dataLayer = [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('config', id, {send_page_view:false, page_location:location.origin+'/templates',
    page_referrer:'', page_title:'CHERMO', allow_google_signals:false, allow_ad_personalization_signals:false});
  const script = document.createElement('script');
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.appendChild(script);
  window.addEventListener('storage', () => { window['ga-disable-'+id] = !allowed(); });
  window.addEventListener('message', ({source, origin, data}) => {
    if (source !== parent || origin !== location.origin || !allowed() || !data) return;
    const {event, transaction, amount} = data;
    const entry = sessionStorage.getItem('chermo-entry');
    const params = {entry_channel:['search','meta_paid','meta_organic','creator','qa_meta'].includes(entry) ? entry : 'other'};
    if (event === 'purchase') {
      if (!/^[a-f0-9]{32}$/.test(transaction) || !Number.isSafeInteger(amount) || amount <= 0) return;
      params.transaction_id = transaction;
      params.value = amount / 100;
      params.currency = 'INR';
      params.items = [{item_id:'digital_gift', price:params.value, quantity:1}];
    } else if (event === 'begin_checkout') {
      params.items = [{item_id:'digital_gift', quantity:1}];
    } else if (!['gift_demo','gift_editor','gift_review'].includes(event)) return;
    gtag('event', event, params);
  });
})();
