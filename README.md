# Neighborhood Safety Watch

A community safety PWA at [pradhan5117np-stack.github.io/CominutiyProject_Safty_watch](https://pradhan5117np-stack.github.io/CominutiyProject_Safty_watch/). The live app uses Supabase anonymous sessions and a shared Postgres database; the initial setup must enable anonymous Auth and apply the current SQL. The [single-browser demo](https://pradhan5117np-stack.github.io/CominutiyProject_Safty_watch/?demo=1) stores local-only data and does **not** sync across devices. See [docs/SETUP_ONCE.md](docs/SETUP_ONCE.md), [docs/DEMO.md](docs/DEMO.md) and [docs/STATUS.md](docs/STATUS.md).

## Run locally

The demo includes registration, SOS, private chat and audio calls, photos, lost and found, mapped hazards, water and drainage updates, camera request approvals with private video sharing, announcements, care requests, restricted child reports, moderation, call history and membership controls. The current release gates are in [docs/PLAN.md](docs/PLAN.md).

The home screen provides shortcuts for finding a neighbor, opening chats and reporting safety concerns. The bottom bar has Home, Safety, Community and More. See [docs/INPUTS.md](docs/INPUTS.md) for the account access and launch decisions needed to complete the cloud release.

```bash
npm install
npm run dev:demo
```

Open the local URL shown by Vite. Open its LAN URL on a phone on the same Wi-Fi. The desktop view includes a QR code. `npm run preview:mobile` serves a production build after `npm run build`.

## Cloud setup

Follow [docs/SETUP_ONCE.md](docs/SETUP_ONCE.md) to enable anonymous sign-in, apply the schema and configure the first-admin code. GitHub Pages already has the public URL and key. Local demo mode uses `npm run dev:demo`; the full repeatable SQL setup is [supabase/setup.sql](supabase/setup.sql).

## Important limits

- Cloud members enter their own name and phone; phone numbers are unverified and private. New accounts are pending until an admin approves them. Anonymous sessions persist in the same browser and are lost after sign-out, clearing site data or switching devices.
- The app does not contact police or an ambulance. The `112` button opens the device dialer.
- Audio calls require microphone permission and an open app on both devices. Cross-network TURN credentials come from an authenticated Edge Function; configure a TURN provider before claiming calls work across networks.
- Location sharing requires browser permission and an HTTPS origin (or localhost). It stops when the SOS ends.
- If the Supabase project is paused or its variables are missing, cloud features will not work. Missing variables deliberately switch to local mode.
- Install on phones using the [phone guide and QR](docs/INSTALL.md).
- AI category generation and push alerts are hidden until the live community flows pass device testing.

Current feature verification and gaps are in [docs/STATUS.md](docs/STATUS.md).
