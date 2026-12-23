# Verification status

Last reviewed: 2026-12-23

## Phase 2: phone login and registration

- **PASSED — local OTP provider:** Vitest covers six-digit generation, one-use verification, expiration after five minutes, and the 30-second resend delay.
- **PASSED — local registration:** Playwright verified an auto-filled demo OTP, member registration, and returning phone login in a second isolated browser context using copied local demo storage.
- **PASSED — database registration:** PGlite verified the first member becomes the only community admin, following members are approved regular members, duplicate phone registration is rejected, setup and migration are repeatable, and existing profile/community data survives.
- **PASSED — source checks:** TypeScript, ESLint, unit tests, and the PGlite database suite passed after the Phase 2 changes.
- **BLOCKED — hosted Supabase registration:** the deployed app reached Supabase Auth, but member registration failed because the hosted PostgREST schema cache does not contain `public.register_member(member_name, member_street, member_house, member_language, member_role, member_phone)`. Apply `supabase/migrations/20261223090000_phone_auth_first_admin.sql` (or rerun the current `supabase/setup.sql`) in the hosted project, then rerun hosted acceptance. Recovery and cross-device sign-in remain unverified.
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
- **BLOCKED — hosted Supabase Auth and Realtime acceptance:** the deployed app is cloud-configured, but the hosted database is missing the current registration RPC. The check stopped at registration; hosted SOS, chat, and `/check` signals were not exercised.
- **UNVERIFIED — hosted uploads and cross-network TURN:** these need a separate accepted test after the hosted database migration is applied and TURN is configured.

## Live service checks

Supabase Realtime, uploads, and calls require separate-device acceptance against the configured hosted project. Audio across networks requires configured TURN. Location requires HTTPS and user permission. The `112` action opens the dialer and does not contact emergency services. Supabase free projects may pause when unused.
