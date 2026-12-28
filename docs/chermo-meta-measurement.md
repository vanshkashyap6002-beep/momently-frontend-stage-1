# CHERMO Meta measurement

Dataset 1199886115756176. Separate Meta consent is required; Google consent does not imply Meta consent. No noscript beacon or advanced matching input. Pixel loads only on public marketing pages with narrowly allowed URL parameters and safe referrers; the rendered sample explicitly emits DemoStarted. No pixel on private drafts, editors, logins, checkout, or recipient links. Rejection or withdrawal stops subsequent tracking. Meta may receive browser identifiers, IP and public URLs when allowed.

- PageView: public marketing page.
- ViewContent: public individual template page.
- DemoStarted: rendered sample demo, not the button click.
- InitiateCheckout: NOT currently transmitted to Meta. Prepare a server-side integration using the actual checkout transition recorded by the existing begin_checkout event.
- Purchase: NOT currently transmitted to Meta. Prepare server-side Conversions API from verified paid publication, with opaque stable event ID, INR value and only permitted attribution data; never fire from checkout button or page load. Exclude trials, free, failed, repeated or already-published orders. A server-only Meta access token, consent persistence and secure attribution/matching design are required before enabling this. Do not place token in frontend or chat. Reconcile one authorized paid transaction with the ledger before claiming verified Purchase.

GA4 carries fixed entry_channel labels across the funnel: search, other, meta_paid (source facebook/instagram/meta/fb/ig + paid_social/cpc/paid), meta_organic, creator (creator + referral), qa_meta (paid social QA campaign qa_locker). No raw UTM values or referrers are sent. The QA link /templates/the-locker?utm_source=facebook&utm_medium=paid_social&utm_campaign=qa_locker tests the entry channel without buying an ad. Production ad URLs should use utm_source=facebook or instagram, utm_medium=paid_social and numeric campaign/ad IDs; do not pass private values.

In Meta Events Manager disable automatic advanced matching and automatic events without code. Use Test Events for public PageView, ViewContent and DemoStarted. For paid ad drop-offs use the GA4 funnel with a session segment for entry_channel=meta_paid and compare counted purchase steps with verified paid orders. Do not treat QA as customer activity. Ad spend, tracking and attribution are independent. The pixel's browser events may be blocked or incomplete; no guarantee of attribution.
