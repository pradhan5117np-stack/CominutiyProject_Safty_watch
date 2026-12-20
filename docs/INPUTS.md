# Remaining setup needed for the hosted demo

The existing GitHub Pages repo and Supabase URL/public key are configured. The schema was previously applied before the new anonymous-demo migration. Complete [SETUP_ONCE.md](SETUP_ONCE.md) in Supabase: enable anonymous Auth, run the current full SQL, generate and store the first-admin code hash, then deploy the new app.

For reliable audio across separate networks, obtain TURN server URLs and a shared HMAC secret from a TURN provider and place them only in Supabase Edge Function secrets. The provider’s `static-auth-secret`/REST credential mode must match the short-lived `username:expiry` credential format in `supabase/functions/turn-credentials`. The code currently uses STUN direct connections if TURN setup is missing.

Before the presentation, use four different devices, approve the three member presenters from Admin, and test the flows listed in [DEMO.md](DEMO.md). Use a sample photo and unverified sample numbers. Anonymous identities are local to each browser; keep site data and do not sign out. Add CAPTCHA/Turnstile in Supabase Auth if opening the demo to the public, since anonymous Auth can otherwise create accounts up to its IP rate limit.

No service-role key, TURN shared secret, first-admin code or AI key belongs in GitHub Pages variables or the source tree. AI classification and push notifications remain out of scope until the shared workflows pass.
