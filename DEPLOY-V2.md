# CHERMO shared deployment

The current repository has one Express entry point in `server/server.js` for Render and one Vercel output in `public-dist`. Keep the existing projects and domains.

## Before enabling

Keep the existing Google OAuth redirect for manual orders. In the existing Google Cloud web client, append the callback shown by Supabase under Authentication → Providers → Google. Enable that provider with the same web client credentials. In Supabase Authentication → URL Configuration, allow `https://www.chermo.in/api/v2/google/callback`. Keep the existing site URL and redirect entries. Restart Render after provider changes because the SDK settings are loaded during initialization.

The Locker Google button appears only when Supabase reports Google enabled. Google login for manual orders and Google login for the Locker use different sessions. A user who already paid should verify My Gifts using the same Supabase identity before sharing.

1. Record both existing deployment IDs. Verify usable Neon and Supabase backups, including the private Storage objects. Source archives do not contain cloud data.
2. Check the existing Render service uses the matching repository and revision, Node 22, the server lockfile and `node server.js` from `server/`. Keep existing Neon, OAuth, email and Razorpay settings. Do not run seed, migration or import scripts.
3. Configure `V2_SUPABASE_URL`, `V2_SUPABASE_PUBLISHABLE_KEY` and `V2_SUPABASE_SECRET_KEY` on Render only. Use the existing private chermo-v2 bucket and existing V2 tables. Keep the trial configuration local.
4. Confirm the existing live merchant account and signed `payment.captured` webhook at `/api/payment/webhook`. Check `RAZORPAY_WEBHOOK_SECRET` matches the signing secret. New hosted checkout requires it.
5. Enable `V2_ENABLED=1` on Render first. Verify `/api/health`, the public catalogue and `/api/v2/auth/me`. Verify original Google sign-in, manual orders, admin and pricing on the deployed service before enabling navigation.
6. Set `V2_ENABLED=1` in the existing Vercel project and rebuild. Verify the www domain proxies `/api/v2/*` and `/m/:slug/:token` to the existing Render hostname in vercel.json. Check the session cookie survives the proxy and test photo size limits. Sign into My Gifts with the existing Supabase account, then copy the paid gift's hosted link. Test it on another device. No second payment is required.

## Boundaries and rollback

Google and Neon accounts continue to serve manual orders. Locker sign-in uses Supabase independently. Never merge accounts by matching email alone. New Locker prices and offers come from Neon. Locked amounts, coupon codes, photos and publication stay in Supabase. The admin view lists the latest 50 live-mode Locker orders separately. Neon redemption reports exclude them.

To remove the automated entry points, unset V2_ENABLED on Vercel and rebuild. Keep Render enabled for outstanding payments and existing gift links. Reverting the Render deployment also disables those links. Never delete records to roll back.
