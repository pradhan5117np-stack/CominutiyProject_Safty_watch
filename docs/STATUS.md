# Release status

Updated 2026-12-20. The repository has the live Supabase URL and public publishable key in Pages build variables. The production app previously used an unavailable Google/email flow. It now uses persistent Supabase anonymous sessions, private unverified phone contacts, a server-checked one-time first-admin code, pending member approval, and an admin-only reset. The earlier direct Supabase Auth settings check showed anonymous sign-ins disabled, so hosted registration cannot be called ready until that dashboard setting and the new `setup.sql` are applied.

## Verification matrix

| Status | Capability | Evidence or remaining work |
| --- | --- | --- |
| PASS | Existing professional responsive interface | Existing pages and design retained; mobile and desktop E2E flows run against the browser demo. |
| PASS | Local demo registration, membership and admin | Browser E2E covers first admin, directory, admin promotion and returning local user. This is not cloud identity proof. |
| PASS | Local demo SOS, location, acknowledgement and close | E2E flow uses browser tabs and simulated location. Real devices and Supabase delivery remain to test. |
| PASS | Local alerts, category and image flow | E2E verifies alert creation and photo UI. Cloud Storage photo access is not verified. |
| PASS | Local chat, message receipt and image UI | Browser E2E verifies tab-to-tab delivery/read receipt. Supabase Realtime delivery needs devices. |
| PASS | Local lost-found, hazards, drainage, water and announcements | E2E covers each record lifecycle in local browser mode. Hosted writes and Realtime remain untested. |
| PASS | English, Kannada and Hindi controls | Browser E2E changes to Kannada and Hindi locally; human translation review remains. |
| PASS | First-admin code and approval database function checks | PGlite policy suite rejects a wrong code, verifies the private hash is unreadable to app roles, consumes the code, and enforces pending-member limits. Hosted Postgres migration still needs applying. |
| PASS | Admin-only demo reset database check | Local Postgres policy test confirms a regular member is denied; community admin clears activity while accounts remain. Hosted reset still needs testing. |
| PASS | Automated code, SQL, browser and PWA checks | `typecheck`, `lint`, 7 unit tests, 13 database checks, E2E flows, 15 accessibility screens, format check, build, PWA manifest/service worker and offline shell passed locally. GitHub Actions reruns these checks before deployment. |
| NOT TESTED | Hosted anonymous sign-in and session restoration | Enable anonymous Auth, apply new SQL, then refresh and reopen each browser without signing out. |
| NOT TESTED | Approval and directory across four devices | Test one Admin plus Resident, Volunteer and Senior Citizen on separate devices and confirm the pending/approved transitions. |
| NOT TESTED | Shared SOS/location, alert photo and private chat across phones | Test on real devices over Wi-Fi/mobile data and verify each record on a second device. |
| NOT TESTED | WebRTC audio across independent networks | Deploy TURN Edge Function with a provider secret and test two-way audio, hangup, and a mobile-data/Wi-Fi pairing. STUN-only can fail. |
| NOT TESTED | Push notifications and AI incident suggestion | Intentionally hidden until every first-priority shared feature is verified. |

## Team presentation

The 7-minute four-presenter script is in [DEMO.md](DEMO.md), the phone QR/install steps are in [INSTALL.md](INSTALL.md), and [screenshots](screenshots/) provide fallback visuals for weak internet. The local `?demo=1` route is one-browser-only and is not evidence of a live shared service.

## What still needs owner setup

Follow [SETUP_ONCE.md](SETUP_ONCE.md) to enable anonymous Auth, run the complete current `supabase/setup.sql`, set the one-time first-admin code hash, and configure/deploy TURN. A connected Supabase dashboard integration is not currently available in this session, and the app's anonymous Auth setting was disabled when last checked. Do not claim a full live multi-device release until the `NOT TESTED` rows pass on the team’s actual devices.
