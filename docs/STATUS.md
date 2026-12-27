# Verification status

Last reviewed: 2026-12-27

## Phone login and registration

- **PASSED — one-screen join:** the 10-digit mobile number, name, street, house number, language and role are entered on the Join your Community screen. There is no demo OTP step.
- **PASSED — one phone, one profile:** local login reuses the profile mapped to that number; a regression test checks that a repeated registration cannot create a second profile.
- **PASSED — rate-limit fallback:** a Supabase Auth 429 switches to local demo storage before profile lookup, and the local service continues the join flow.
- **PASSED — register_member contract:** `src/data.ts` passes `member_name`, `member_street`, `member_house`, `member_language`, `member_role` and `member_phone` to the RPC.
- **PASSED — unit tests:** `npm test` (9 tests).
- **PASSED — production build:** `npm run build`.
- **PASSED — local end-to-end:** updated Playwright checks cover registration, returning phone login, the three-context demo, SOS, location, chat, language switching and desktop layout.
- **UNVERIFIED — hosted acceptance:** no live Supabase Auth or registration request was made during this UI change.

The `?demo=1` mode stores demo data in browser local storage and does not sync across devices. The synthetic phone account mapping does not verify ownership of a number and is not secure authentication for production use.

## Pre-demo and service checks

- **PASSED — local self-check page:** Playwright verified the Settings link, local self-message round trip, language probe, actionable cloud/TURN failure text and Copy results.
- **UNVERIFIED — hosted Realtime, uploads and cross-network TURN:** these need separate-device acceptance against the configured hosted project. Audio across networks requires configured TURN. Location requires HTTPS and user permission. The `112` action opens the dialer and does not contact emergency services. Supabase free projects may pause when unused.