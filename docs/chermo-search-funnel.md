# CHERMO organic search and referrals

## What to measure

After release, check GA4 DebugView in a consented test browser. Use a new tab reached from an actual search result. Rejecting analytics should send no events. The preview on localhost always skips Google.

Register the event-scoped dimension Entry channel with parameter `entry_channel`. The value `search` is a same-tab estimate from recognised search referrers. Other visits, hidden referrers and some app browsers can appear as `other`. Compare with GA4 Session default channel group and Search Console. These measures can differ. Never send gift links, personal details or coupon strings.

In Explore → Funnel exploration, use indirectly followed steps within the same session. Filter the first step to Entry channel = search. Save as CHERMO organic gifts.

| Event | Where to look if people leave |
| --- | --- |
| page_view | Do the title and opening answer the search? |
| gift_demo | Are example links easy to find? |
| gift_editor | Does Make It Mine return to the right design after sign-in? |
| gift_review | Check required photos and validation messages on mobile. |
| begin_checkout | Check the price and coupon explanation. |
| purchase | Compare against verified paid orders. |

Use an open funnel separately for returning buyers. Check template_selected and template_preview as optional interactions. For the classic order form, measure public discovery only. The automated editor reports purchases after successful live publication. Ad blockers, denied consent, closed tabs and webhook-only completions may leave gaps. Reconcile revenue with the payment ledger. Never make a second payment to fix analytics.

## Earn mentions

Use only public URLs. Ask for a genuine review. Disclose paid or gifted partnerships. Do not trade links or require ranking credit.

| Audience | Useful resource to offer | Suggested public destination |
| --- | --- | --- |
| Student magazine or campus photography club | A short tutorial on making a photo strip from a campus day | https://www.chermo.in/memory-studio/ |
| Birthday gifting creator | A recorded walkthrough of the date unlock with sample photos | https://www.chermo.in/birthday-memory-page |
| Long-distance relationship newsletter | Three prompts for a letter or anniversary album | https://www.chermo.in/anniversary-memory-page |
| Independent Indian gifting blogger | Three examples to try before choosing a digital gift | https://www.chermo.in/blog/make-a-personalised-digital-gift/ |

### Birthday creator draft

Hi, I’m Vansh, the founder of CHERMO. I made a birthday website where someone opens a locker with their birthday and finds letters and photos. Would you like to try the demo for your next gift guide? Here’s the walkthrough https://www.chermo.in/birthday-memory-page. I’d love to know what felt confusing, too.

### Photography club draft

Hi, I’m Vansh from CHERMO. If your club is planning a campus photo walk, you can turn three shots from the day into a free photo strip at https://www.chermo.in/memory-studio/. Would a short tutorial with sample photos be useful for your members?

### Newsletter draft

Hi, I’m Vansh. I put together a gift guide for couples celebrating in different cities. One idea is to pair an early photo with a recent one taken in the same place and write down what stayed the same. If it helps your readers, the full guide is at https://www.chermo.in/anniversary-memory-page.

### Follow-up

Record the publication, public article URL, mention date and destination after a mention goes live. Compare the 28 days before and after release in Search Console for India and mobile. Exclude brand queries with the regex chermo|cheramo. Track non-brand clicks and impressions by landing page, then compare demo starts, reviews and paid gifts. Report actual outcomes only.
