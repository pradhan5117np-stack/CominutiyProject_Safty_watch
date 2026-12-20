# Release plan

Keep the existing responsive Safety Watch design and current Postgres/RLS architecture. Use Supabase anonymous sign-in for the live demo. Each presenter enters their own name and unverified phone; membership is active immediately without admin review. The server checks a one-time setup code only when the project needs its first community administrator. Browser refresh and reopening preserve each device's session.

The first delivery gates are registration/directory, SOS/location/acknowledge/close, category/photo alerts, live private chat, multilingual community content and audio calls with short-lived TURN credentials from a server Edge Function. Never grant direct table access beyond existing named RLS policies to solve a failure.

The repo includes the `supabase/demo.sql` migration in the generated `setup.sql`. The owner still needs to enable anonymous Auth, run that full SQL, set the hash of a one-time admin code, deploy the TURN function with provider settings, and complete the separate-device tests. Until then the local `?demo=1` route is only a one-browser preview. Hosted Realtime, anonymous Auth and cross-network audio have not been proven.

The presentation package is in [DEMO.md](DEMO.md), [INSTALL.md](INSTALL.md) and the screenshot files. It includes a seven-minute script for four roles, a phone QR/install guide, weak-network fallback and an admin reset of presentation activity. The reset preserves accounts/settings.

AI category suggestions and push notifications stay hidden. Do not start those until first-priority workflows have been tested on phones and laptops across two networks. See [STATUS.md](STATUS.md) for the proof matrix and [SETUP_ONCE.md](SETUP_ONCE.md) for exact Supabase and TURN setup.
