# Neighborhood Safety Watch

A community safety PWA at [pradhan5117np-stack.github.io/CominutiyProject_Safty_watch](https://pradhan5117np-stack.github.io/CominutiyProject_Safty_watch/). Use the [public demo](https://pradhan5117np-stack.github.io/CominutiyProject_Safty_watch/?demo=1) to demonstrate the app without cloud accounts. Demo data stays in the current browser through `localStorage` and `BroadcastChannel`; it does **not** sync across devices. The main app is configured for Supabase cloud data, Postgres access policies, Realtime and private Storage. Google OAuth must be enabled in Supabase before members can sign in. See [docs/SETUP_ONCE.md](docs/SETUP_ONCE.md) and [docs/STATUS.md](docs/STATUS.md).

## Run locally

The demo includes registration, SOS, private chat and audio calls, photos, lost and found, mapped hazards, water and drainage updates, camera request approvals with private video sharing, announcements, care requests, restricted child reports, moderation, call history and membership controls. The current release gates are in [docs/PLAN.md](docs/PLAN.md).

The home screen provides shortcuts for finding a neighbor, opening chats and reporting safety concerns. The bottom bar has Home, Safety, Community and More. See [docs/INPUTS.md](docs/INPUTS.md) for the account access and launch decisions needed to complete the cloud release.

```bash
npm install
npm run dev:demo
```

Open the local URL shown by Vite. Open its LAN URL on a phone on the same Wi-Fi. The desktop view includes a QR code. `npm run preview:mobile` serves a production build after `npm run build`.

## Cloud setup

Follow [docs/SETUP_ONCE.md](docs/SETUP_ONCE.md) to configure Google OAuth for the existing Supabase project. Its schema and GitHub Pages cloud variables are configured. Local cloud mode uses `.env.local`; local demo mode uses `npm run dev:demo`. The full SQL setup is [supabase/setup.sql](supabase/setup.sql).

## Important limits

- Local demo codes appear inside the app and do not verify identity. Cloud mode signs users in with Google OAuth and requires the returned Google email to be verified.
- The app does not contact police or an ambulance. The `112` button opens the device dialer.
- Audio calls require microphone permission and an open app on both devices. Public STUN may fail on some networks; configure TURN variables for better reachability.
- Location sharing requires browser permission and an HTTPS origin (or localhost). It stops when the SOS ends.
- If the Supabase project is paused or its variables are missing, cloud features will not work. Missing variables deliberately switch to local mode.
- On iPhone, use Safari's **Share → Add to Home Screen** to install.

Current feature verification and gaps are in [docs/STATUS.md](docs/STATUS.md).
