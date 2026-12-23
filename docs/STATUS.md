# Verification status

Last reviewed: 2026-12-23

## Phase 2: phone login and registration

- **PASSED — local OTP provider:** Vitest covers six-digit generation, one-use verification, expiration after five minutes, and the 30-second resend delay.
- **PASSED — local registration:** Playwright verified an auto-filled demo OTP, member registration, and returning phone login in a second isolated browser context using copied local demo storage.
- **PASSED — database registration:** PGlite verified the first member becomes the only community admin, following members are approved regular members, duplicate phone registration is rejected, setup and migration are repeatable, and existing profile/community data survives.
- **PASSED — source checks:** TypeScript, ESLint, unit tests, and the PGlite database suite passed after the Phase 2 changes.
- **UNVERIFIED — hosted Supabase phone recovery:** no Supabase URL/key environment variables are available in this workspace. The email/password configuration and cross-device sign-in were not exercised against the hosted project.
- **UNVERIFIED — legacy anonymous account linking:** the in-place linking code is present, but requires a real existing Supabase anonymous session and was not exercised against the hosted project.

The local `?demo=1` mode stores shared demo data in browser local storage. The second-context check copies that storage; it does not prove cloud recovery. Demo OTPs are displayed in-app and do not verify control of a phone number. Synthetic phone credentials are demo-only and are not secure authentication.

## Phase 3: pre-demo device checks

- **PASSED — local self-check page:** Playwright verified the Settings link, local self-message round trip, language probe, actionable cloud/TURN failure text, and Copy results. The desktop Demo controls link is also covered.
- **UNVERIFIED — hosted self-check signals:** Supabase Realtime and TURN checks need the configured hosted project; browser permission prompts and installed-PWA mode depend on each presenter device.

## Phase 4: repository cleanup

- **PASSED — cleanup:** removed superseded planning docs and schema fragments, deleted the unused schema composer and cloud sign-in component, removed their stale strings and styles, and updated the three-presenter demo and setup guidance.
- **PASSED — local checks:** TypeScript, ESLint, 9 unit tests, the PGlite database suite, and the production build passed.
- **PASSED — repository format check:** applied the configured Prettier style across the checked source files so the Pages workflow formatting gate is green.

## Phase 5: release verification

- **PASSED — local end-to-end:** random OTP registration, returning login, SOS/location/acknowledgement, two-way private chat, member promotion, and `/check` pass in Playwright. The three-context check copies local demo data between isolated browser contexts; this tests the app flows locally, not hosted Realtime.
- **PASSED — accessibility:** axe reports zero WCAG 2.1 A/AA violations across 15 checked screens.
- **PASSED — PWA:** production manifest and controlling service worker verified, including the offline shell.
- **UNVERIFIED — hosted Supabase:** no `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` are configured in this workspace. Hosted Auth, Realtime, upload, and cross-network TURN behavior were not exercised.

## Live service checks

Supabase Realtime, uploads, and calls require separate-device acceptance against the configured hosted project. Audio across networks requires configured TURN. Location requires HTTPS and user permission. The `112` action opens the dialer and does not contact emergency services. Supabase free projects may pause when unused.
