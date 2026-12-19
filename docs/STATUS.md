# Release status

Updated 2026-12-19. The owner ran Supabase setup successfully. Read-only REST probes resolved all 32 application table routes while denying anonymous access; the Auth settings show email sign-in and registration enabled. GitHub Actions repository variables now provide the public Supabase URL and publishable key. Workflow run `50962584079` passed its build and deployed commit `3b1d5f5` to Pages with cloud mode enabled. After the owner’s setup run, the migration gained explicit authenticated API grants. The owner must rerun current `supabase/setup.sql` before first account registration. Supabase accepted a sign-in email request for the first administrator; profile registration and authenticated data access await setup completion and email verification.

| Capability | Status | Evidence or limit |
| --- | --- | --- |
| Professional mobile and desktop interface | PASSED locally | Dashboard, sidebar, labeled mobile navigation, visual review |
| Local registration, membership, admin settings | PASSED locally | Vitest and two-tab Playwright |
| SOS, location, response, chat, photos, WebRTC call | PASSED locally | Two-tab Playwright browser flow |
| Block and report moderation | PASSED locally | Browser flow, unit tests and PostgreSQL policy tests |
| Escort and restricted child reports | PASSED locally | Browser flow and PostgreSQL policy tests |
| Camera request and expiring private video | PASSED locally | Browser flow and PostgreSQL policy tests for owner, recipient, unrelated member and expiry |
| Call history | PASSED locally | Two-user browser flow |
| Busy call handling | IMPLEMENTED, UNVERIFIED | Needs a two-caller cloud test |
| Idempotent SOS retry and escalation | IMPLEMENTED, UNVERIFIED | Retry stops after two minutes and keeps an unconfirmed banner; cloud reconnection and scheduler need hosted verification |
| Email link or code authentication | IMPLEMENTED, EMAIL SENT | Auth email is enabled and the first administrator’s sign-in request was accepted; email verification and profile creation await the owner |
| Hindi and Kannada interface | PARTIAL | 435 static interface strings translated; dynamic copy and human review remain |
| Supabase schema and access controls | SCHEMA PRESENT, CURRENT GRANTS PENDING | REST resolves all 32 app table routes and denies anonymous reads. Owner should rerun current `setup.sql` to apply authenticated table grants. Local PostgreSQL policy tests cover membership, messages, blocks, reports, call privacy, child reports, escort assignment and footage expiry |
| Cloud cross-device behavior | AWAITING FIRST SIGN-IN | Continue after the administrator reruns setup, verifies email and registers; test a second verified member on another browser |
| GitHub Pages deployment | PASSED IN CLOUD MODE | GitHub Actions run `50962584079` succeeded; the deployed app bundle contains the configured project URL and public publishable key |
| PWA and offline shell | PASSED | The live Pages site responds with HTTP 200 and its manifest responds with HTTP 200 |

Automated checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:database`, `npm run test:e2e`, `npm run test:a11y`, `npm run format:check`, and `npm run build`. CI runs these before Pages deployment. A local demo pass is not evidence of multi-device cloud behavior.
