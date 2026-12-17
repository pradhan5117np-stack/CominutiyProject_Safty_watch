# Neighborhood Safety Watch

A community safety PWA demo, deployed at [pradhan5117np-stack.github.io/CominutiyProject_Safty_watch](https://pradhan5117np-stack.github.io/CominutiyProject_Safty_watch/). It uses a local demo store until Supabase is configured. Local mode shares data among tabs in one browser through `localStorage` and `BroadcastChannel`; it does **not** sync across devices. The cloud adapter uses Supabase Auth, Postgres, RLS, and Realtime, but has not been verified against a configured project. The full specification remains incomplete; see [docs/STATUS.md](docs/STATUS.md) for tested features and gaps.

## Run locally

The demo includes registration, SOS, private chat and audio calls, alert photos, chat photos, lost and found, mapped hazards, drainage reports, water schedules, camera-request approvals, announcements and membership controls. Camera approval records permission to arrange footage; video delivery is not included. The current completion plan and release gates are in [docs/PLAN.md](docs/PLAN.md).

```bash
npm install
npm run dev -- --host
```

Open the local URL shown by Vite. Open its LAN URL on a phone on the same Wi-Fi. The desktop view includes a QR code. `npm run preview:mobile` serves a production build after `npm run build`.

## Cloud setup

Follow [docs/SETUP_ONCE.md](docs/SETUP_ONCE.md). Copy `.env.example` to `.env.local` and provide `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the public anon key only). Restart Vite. The GitHub Pages workflow reads these values from repository **variables**. The SQL setup is [supabase/setup.sql](supabase/setup.sql).

## Important limits

- Demo codes appear inside the app, and cloud demo accounts use a password derived from the phone number. This is **not secure authentication**. Replace it with real SMS verification before using real personal data.
- The app does not contact police or an ambulance. The `112` button opens the device dialer.
- Audio calls require microphone permission and an open app on both devices. Public STUN may fail on some networks; configure TURN variables for better reachability.
- Location sharing requires browser permission and an HTTPS origin (or localhost). It stops when the SOS ends.
- If the Supabase project is paused or its variables are missing, cloud features will not work. Missing variables deliberately switch to local mode.
- On iPhone, use Safari's **Share → Add to Home Screen** to install.

Current feature verification and gaps are in [docs/STATUS.md](docs/STATUS.md).
