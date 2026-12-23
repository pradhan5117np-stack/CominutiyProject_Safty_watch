# One-time setup for the shared demo

Project: `zlfvnxsemycpnlxqgtjo`. Public app: https://pradhan5117np-stack.github.io/CominutiyProject_Safty_watch/ . The browser uses only the public anon key. Never put a service-role key, TURN secret, phone credential, or other private key in the app, GitHub, or chat.

## 1. Configure Supabase Auth

1. Open Supabase project `zlfvnxsemycpnlxqgtjo` and go to **Authentication → Sign In / Providers → Email**.
2. Enable email/password sign-in and turn **Confirm email** off. The app creates synthetic `.invalid` email addresses from member phone numbers, so confirmation messages cannot be delivered.
3. The current demo sends no real SMS. It generates a random six-digit code in the browser, displays it in a **Demo SMS** banner, and auto-fills it after about 1.5 seconds when **Auto-fill demo code** is on. This provides no identity assurance and must not be used for real safety or production accounts.
4. Before opening the shared demo publicly, configure Auth protections such as CAPTCHA/Turnstile to reduce automated account creation.

Phone login maps the number to a synthetic Supabase email and a deterministic browser-derived password. This is a demo recovery mechanism, not a secure secret. A real SMS AuthProvider must replace it before public production use. Phone numbers are kept in the owner-only `private_contacts` table.

Older anonymous accounts are linked to phone recovery when their existing browser session opens the updated app. Each such member should open the updated app on the device that still holds their session before clearing site data or signing out; an unlinked anonymous account cannot be recovered on another device.

## 2. Apply the database

1. Open `supabase/setup.sql` in this repository and copy the entire file.
2. In Supabase open **SQL Editor → New query**, paste it, and click **Run**. It is safe to rerun and preserves existing member and community records.
3. The first registered member becomes community admin automatically if no community admin exists. Later members get the regular member role and immediate approved access. There is no setup code.

For a migration-based deployment, apply the new file in `supabase/migrations` after the existing migration. It removes the old private first-admin code hash and installs the same phone registration and first-admin behavior.

## 3. Publish the app

The repository Actions variables should contain `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Push to `main`, then open GitHub **Actions → Deploy to GitHub Pages** and confirm the newest run is green. Use the live link above without `?demo=1` for shared data. `?demo=1` is browser-local only.

## 4. Set up calls across networks

The app asks a private Supabase Edge Function for one-hour TURN credentials. No TURN password is built into the public site. Obtain URLs and a shared authentication secret from a provider that supports time-limited HMAC credentials.

1. Install the Supabase CLI and sign in with `npx supabase login`.
2. From the repository root run `npx supabase link --project-ref zlfvnxsemycpnlxqgtjo`.
3. In PowerShell set TURN URLs in JSON form, for example `turn:YOUR_HOST:3478?transport=udp` and `turns:YOUR_HOST:5349?transport=tcp`.
4. Run `npx supabase secrets set TURN_URLS='["turn:YOUR_HOST:3478?transport=udp","turns:YOUR_HOST:5349?transport=tcp"]' TURN_SHARED_SECRET='PASTE_PROVIDER_SECRET_HERE'` with real values. This stores them in Supabase Edge Function secrets, not GitHub variables.
5. Run `npx supabase functions deploy turn-credentials`. The function requires a signed-in user and approved membership. Without configured TURN, calls may fail across different networks.
6. Test calls between a phone on mobile data and a device on another network before claiming cross-network audio works.

## 5. Presentation and reset

Open the `/#/check` page on every device before presenting. Follow the [demo script](DEMO.md) and [phone install guide](INSTALL.md). Admin can clear presentation activity from Settings; this preserves member accounts and settings.

The app's `112` action opens the device dialer; it does not contact emergency services. Location requires HTTPS and permission. Calls require microphone permission and both apps open. Supabase free projects can pause when unused.
