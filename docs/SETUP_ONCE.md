# One-time setup for the shared demo

Project: `zlfvnxsemycpnlxqgtjo`. Public app: https://pradhan5117np-stack.github.io/CominutiyProject_Safty_watch/ . The browser uses only the public publishable key. Never put a Supabase secret/service-role key in the app, GitHub, or chat.

## 1. Turn on anonymous sign-in

1. Sign in to Supabase and open project `zlfvnxsemycpnlxqgtjo`.
2. In the left navigation open **Authentication → Sign In / Providers** (some dashboard versions call this **Providers**).
3. Open **Anonymous**, turn on **Allow anonymous sign-ins**, and save.
4. Leave email and Google settings alone; this app uses anonymous sign-in.

Anonymous accounts survive refresh and reopening in the same browser profile. Signing out, clearing site data, or moving to another device loses that identity. Do not sign out from presentation devices. Anonymous users inherit the signed-in RLS policies. Supabase recommends CAPTCHA/Cloudflare Turnstile to limit bot-created accounts; the anonymous sign-in IP rate limit defaults to 30 per hour.

## 2. Apply the database and first-admin check

1. In this repo open `supabase/setup.sql` and copy the entire file.
2. In Supabase open **SQL Editor → New query**, paste the whole file, and click **Run**. It is safe to rerun: records are preserved, named policies are replaced, and community membership is enabled immediately without admin review.
3. On your PC terminal, run:

```powershell
node -e "const c=require('node:crypto');const code=c.randomBytes(32).toString('hex');console.log('FIRST ADMIN CODE (give only to admin): '+code);console.log('HASH (SQL only): '+c.createHash('sha256').update(code).digest('hex'))"
```

4. Keep the first-admin code for the first presenter only. Copy only the 64-character hash into a new SQL Editor query, replacing `PASTE_HASH_HERE`, then click **Run**:

```sql
update private.demo_config
set setup_code_hash = 'PASTE_HASH_HERE'
where id = true;
```

5. Do not paste the code into Git, docs, issues, or chat. The database stores only the hash in a private schema. The function validates the code once and clears its hash.
6. If the project has no community admin yet, the first person enters the code in **Admin setup code** and becomes community admin. Other members leave the field blank and enter the app immediately; admin approval is not required.

## 3. Publish the app

The repository Actions variables already contain `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Push to `main`. In GitHub open **Actions → Deploy to GitHub Pages** and wait for the newest run to show a green check. Use the live link above (without `?demo=1`) for four devices. `?demo=1` is browser-local only.

## 4. Set up calls across networks

The app asks a private Supabase Edge Function for one-hour TURN credentials. No TURN password is built into the public site. You need TURN service details from a provider that supports time-limited HMAC credentials. Obtain server URLs and the shared authentication secret from that provider.

1. Install the Supabase CLI on your PC using Supabase’s current CLI instructions and sign in with `npx supabase login`.
2. From the repository root run `npx supabase link --project-ref zlfvnxsemycpnlxqgtjo`.
3. In PowerShell set TURN URLs in JSON form, for example `turn:YOUR_HOST:3478?transport=udp` and `turns:YOUR_HOST:5349?transport=tcp`. Replace host and ports with the provider’s values.
4. Run `npx supabase secrets set TURN_URLS='["turn:YOUR_HOST:3478?transport=udp","turns:YOUR_HOST:5349?transport=tcp"]' TURN_SHARED_SECRET='PASTE_PROVIDER_SECRET_HERE'` with real values. This stores them in Supabase Edge Function secrets. Do not put them in `.env` or GitHub variables.
5. Run `npx supabase functions deploy turn-credentials`. The function requires a signed-in user and approved membership. If it is missing or unconfigured, the app tries STUN directly; that may fail across mobile networks.
6. Test calls in both directions between a phone on mobile data and another device on a different network. Do not present cross-network audio as working until both people hear each other and hang up cleanly.

## 5. Presentation and reset

Follow the 7-minute four-presenter [demo script](DEMO.md) and the [phone install guide](INSTALL.md). Admin can clear presentation posts from **Settings → Clear demo activity**, type `CLEAR`, then tap confirm. This removes SOS, chats, photos, alerts, announcements, water/drain/hazard/lost-found entries and other activity. Member accounts and settings remain.

AI category suggestions and push notifications are hidden until the shared workflows are verified. The 112 action opens the device dialer; it does not contact emergency services.

## Verification status

Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:database`, `npm run test:e2e`, `npm run test:a11y`, `npm run test:pwa` and `npm run format:check`. Hosted anonymous login, four-device Realtime and cross-network audio still require setup and live device tests; see [STATUS.md](STATUS.md).
