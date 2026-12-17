# Completion plan

Updated 2026-12-17. The project has two release gates: a useful local demo and a verified cloud deployment. A deployed page alone does not satisfy the cloud gate.

## Implemented in this improvement pass

- Replace empty utility screens with searchable reports, open/resolved filters, hazard maps, water schedules, drainage reports, camera registration and owner review of footage requests.
- Create a hazard automatically when a drainage report is filed.
- Add announcements, an activity view, configurable membership approval and narrower admin permissions.
- Add resized photo attachments to alerts and private chats. Re-encode images to remove embedded metadata before storage.
- Add field validation, saving/error states, accessible labels, and a missing-page route.
- Exercise new workflows in two tabs, plus permission logic and accessibility checks.

## Cloud gate — access required

1. Connect the Supabase account to this chat, or configure the public project URL and anon key as documented in SETUP_ONCE.md. No connected Supabase account is currently available to the agent.
2. For a fresh database run setup.sql once. For a project created from the earlier schema, apply improvements.sql once.
3. Run the same tests with separate authenticated browser contexts. Local tabs deliberately share one browser store; this is not evidence of cross-device synchronization.
4. Verify RLS using owner, recipient, unrelated resident, street admin, community admin and pending member sessions. Check photo storage access and expired camera requests explicitly.
5. Set GitHub Actions variables, redeploy, and verify on two physical devices with HTTPS, microphone permission and geolocation permission.

## Remaining product work

1. Complete content reporting and blocking, escort requests, restricted child-safety reports, and call history/busy handling.
2. Complete all English, Kannada and Hindi strings, including validation and notifications; review every screen in light mode and both larger text sizes.
3. Add expiring footage file delivery. Current camera approval records permission to arrange footage with its owner; the app does not serve footage.
4. Verify SOS escalation and add durable offline retry without silently sending stale emergency requests. Test cancellation, expiry and reconnection explicitly.
5. Review every reference screen, install on Android/iOS, and verify offline reload and reconnect behavior.

## Release discipline

- Keep STATUS.md explicit about local evidence, cloud evidence and missing behavior.
- Before publishing feature changes, run build/type checking, lint, formatting, unit tests, two-tab browser checks and relevant accessibility checks.
- Before real personal data is used, replace the documented demo authentication with verified phone authentication and finish cloud authorization tests.
- Publish completed increments and keep the repository deployable. Do not describe the entire specification as complete until every required flow passes its release gate.
