# Neighborhood Safety Watch

A community safety PWA at [pradhan5117np-stack.github.io/CominutiyProject_Safty_watch](https://pradhan5117np-stack.github.io/CominutiyProject_Safty_watch/). The live app uses a shared Supabase database and a replaceable phone-auth provider. The current demo provider displays random OTPs inside the app and is **not secure or suitable for production**. The [single-browser demo](https://pradhan5117np-stack.github.io/CominutiyProject_Safty_watch/?demo=1) stores local-only data and does **not** sync across devices.

See [docs/SETUP_ONCE.md](docs/SETUP_ONCE.md), [docs/DEMO.md](docs/DEMO.md), [docs/STATUS.md](docs/STATUS.md) and the [presentation self-check](https://pradhan5117np-stack.github.io/CominutiyProject_Safty_watch/#/check).

## Run locally

The app includes registration, SOS, private chat and audio calls, photos, lost and found, mapped hazards, water and drainage updates, camera request approvals with private video sharing, announcements, care requests, restricted child reports, moderation, call history and membership controls.

```bash
npm install
npm run dev:demo
```

Open the local URL shown by Vite. Open its LAN URL on a phone on the same Wi-Fi. The desktop view includes a QR code. `npm run preview:mobile` serves a production build after `npm run build`.

For a temporary HTTPS preview on another network, run `cloudflared tunnel --url http://localhost:5173` with cloudflared installed, then open its temporary URL. This does not configure the shared Supabase backend.

## Cloud setup

Follow [docs/SETUP_ONCE.md](docs/SETUP_ONCE.md) to configure Supabase email auth, apply the SQL and deploy. GitHub Pages uses the public URL and anon key from repository Actions variables. The full repeatable schema is [supabase/setup.sql](supabase/setup.sql), and forward changes are in [supabase/migrations](supabase/migrations).

## Important limits

- Demo OTPs appear in an in-app banner. Phone accounts use a deterministic synthetic email/password derived in the browser; this is a demo recovery mechanism, **not identity verification or secure authentication**. Replace the demo AuthProvider with an SMS provider before real use.
- Phone numbers are stored in owner-only private contacts. The first member becomes community admin automatically; later members join as regular members without admin approval.
- Older anonymous accounts can be linked to phone recovery on the device that still has the session. They cannot be recovered on a second device until that link has happened.
- The app does not contact police or an ambulance. The `112` button opens the device dialer.
- Audio calls require microphone permission and an open app on both devices. Cross-network TURN credentials come from an authenticated Edge Function; configure a TURN provider before claiming calls work across networks.
- Location sharing requires browser permission and an HTTPS origin (or localhost). It stops when the SOS ends.
- If the Supabase project is paused or its variables are missing, cloud features will not work. Missing variables deliberately switch to local mode.
- If the shared demo is opened publicly, configure Supabase Auth protections such as CAPTCHA/Turnstile to reduce automated account creation.
- Install on phones using the [phone guide and QR](docs/INSTALL.md).

Current feature verification and gaps are in [docs/STATUS.md](docs/STATUS.md).
