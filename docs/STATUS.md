# Release status

Updated 2026-12-19. The owner reran the current Supabase setup successfully. Read-only REST probes resolved all 32 application table routes while denying anonymous access; the Auth settings show email sign-in and registration enabled. GitHub Actions repository variables now provide the public Supabase URL and publishable key. Workflow run `50963267746` passed and deployed commit `670e2a6` to Pages with cloud mode enabled. Supabase accepted the first administrator’s sign-in request at the corrected email address. Profile registration and authenticated data access await the owner’s email verification.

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
| Supabase schema and access controls | SETUP COMPLETED, AUTHENTICATED USE PENDING | Owner confirms current setup completed successfully. Anonymous access is denied. Local PostgreSQL policy tests cover membership, messages, blocks, reports, call privacy, child reports, escort assignment and footage expiry |
| Cloud cross-device behavior | AWAITING FIRST SIGN-IN | Continue after the administrator verifies email and registers; test a second verified member on another browser |
| GitHub Pages deployment | PASSED IN CLOUD MODE | GitHub Actions run `50963267746` succeeded; the deployed app bundle contains the configured project URL and public publishable key |
| PWA and offline shell | PASSED | The live Pages site responds with HTTP 200 and its manifest responds with HTTP 200 |

Automated checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:database`, `npm run test:e2e`, `npm run test:a11y`, `npm run format:check`, and `npm run build`. CI runs these before Pages deployment. A local demo pass is not evidence of multi-device cloud behavior.
