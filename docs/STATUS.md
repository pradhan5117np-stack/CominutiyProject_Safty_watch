# Release status

Updated 2026-12-19. The public GitHub Pages app is a **local demo** until the Supabase schema is applied and repository variables are set. The provided project URL and public key are configured only in ignored `.env.local`. A direct probe reached Supabase Auth but found `public.profiles` missing. The agent did not have a connected Supabase session or plugin to apply the migration.

| Capability | Status | Evidence or limit |
| --- | --- | --- |
| Professional mobile and desktop interface | PASSED locally | Dashboard, sidebar, labeled mobile navigation, visual review |
| Local registration, membership, admin settings | PASSED locally | Vitest and two-tab Playwright |
| SOS, location, response, chat, photos, WebRTC call | PASSED locally | Two-tab Playwright browser flow |
| Block and report moderation | PASSED locally | Browser flow, unit tests and PostgreSQL policy tests |
| Escort and restricted child reports | PASSED locally | Browser flow and PostgreSQL policy tests |
| Camera request and expiring private video | PASSED locally | Browser flow and PostgreSQL policy tests for owner, recipient, unrelated member and expiry |
| Call history and busy handling | PASSED locally | Browser flow and code path; busy state still needs a two-caller cloud test |
| Idempotent SOS retry and escalation | IMPLEMENTED, UNVERIFIED | Retry stops after two minutes and keeps an unconfirmed banner; cloud reconnection and scheduler need hosted verification |
| Email link or code authentication | IMPLEMENTED, UNVERIFIED | Uses Supabase Auth; live email delivery and redirect need hosted verification |
| Hindi and Kannada interface | PARTIAL | 435 static interface strings translated; dynamic copy and human review remain |
| Supabase schema and access controls | PASSED locally, UNVERIFIED hosted | PGlite executed complete schema and upgrade twice; checked pending membership, messages, blocks, reports, call privacy, child reports, escort assignment and footage expiry |
| Cloud cross-device behavior | BLOCKED | Supabase project app tables have not been created |
| GitHub Pages cloud deployment | BLOCKED | Repository build variables will be set only after hosted schema and auth checks |
| PWA and offline shell | PASSED in prior deployed version | Manifest, service worker and offline reload checked on Pages; new build needs redeploy check |

Automated checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:database`, `npm run test:e2e`, `npm run test:a11y`, `npm run format:check`, and `npm run build`. CI runs these before Pages deployment. A local demo pass is not evidence of multi-device cloud behavior.
