# Presentation readiness

Last reviewed: 2026-12-20

Live app: <https://pradhan5117np-stack.github.io/CominutiyProject_Safty_watch/>

Source revision: current `main` deployment

## Verified

- The GitHub Pages deployment for the current app revision completed successfully.
- The app opens from the public Pages URL and the live bundle includes the `SIT 23rd` registration option.
- TypeScript checks, lint, unit tests, database tests, formatting checks, production build, browser end-to-end tests, accessibility checks, and PWA checks passed for the current source revision.
- Supabase anonymous sign-in is enabled for project `zlfvnxsemycpnlxqgtjo`.
- The registration RPC and first-admin setup-code hash are present in Supabase.
- All existing member profiles are active, and the database trigger now activates new registrations immediately.
- No Supabase critical security issues were returned by the checked advisor query. Warning-level security and performance findings remain and should be reviewed before a public production launch.
- The PWA can be installed from a supported mobile browser. It is not a native App Store or Play Store package.
- `docs/DEMO.md` contains the seven-minute, five-presenter walkthrough and presentation roles.

## Still needs live-device acceptance

The hosted project already has member profiles. The following flows have not yet been accepted with multiple real devices against the hosted service:

- Registration and directory updates from the five presenter devices. Existing pending registrations were activated by the no-review membership change.
- Realtime SOS creation, location visibility, acknowledgement, and closure.
- Realtime private chat and alert/photo upload.
- Lost and found, hazard map, water/drainage updates, announcements, and language switching on phones.
- Audio call setup across separate Wi-Fi/mobile networks. The `turn-credentials` Edge Function is active, but an active function alone does not prove TURN credentials or media connectivity work.
- Install/open behavior on the specific Android and iPhone models used for the presentation.

These are explicit team acceptance checks in the demo guide. Do not describe them as passed until teammates complete them on separate devices.

## Demo account and identity notes

- Each presenter must register on their own browser/device. Anonymous Supabase identities are device/browser-bound and do not let a person sign in by phone number on another device.
- The phone number entered during registration is unverified and is not a login credential; access uses a device-bound anonymous Supabase session.
- Use the existing community-admin session on its original browser/device. The one-time first-admin code is only for a project that has no community admin yet. Other presenters register with the code field blank and receive access immediately; no admin approval is required.
- The code is held in the local `FIRST_ADMIN_CODE.txt` file outside the repository. Do not put it in the repo, screenshots, or presentation materials.
- One supplied phone number has only nine digits and fails the app’s 10–15 digit validation. Correct that number before that presenter registers.
- The demo guide uses SIT 23rd as the current community/street selection. The app supports the other configured street options as well.

## Presentation fallback

If venue connectivity is weak, use the screenshots and narrated fallback in `docs/DEMO.md`. Keep one device on the public site as the live host and use a previously captured screenshot only to explain a flow that cannot complete over the network. The screenshots are illustrative and must not be presented as proof of live service behavior.
