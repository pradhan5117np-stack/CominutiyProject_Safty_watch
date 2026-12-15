# Status

Last updated: 2026-12-15. The public demo is deployed. The full specification is not complete; the missing capabilities are listed below. Cloud mode has not been configured with project credentials, so the deployed app uses local demo storage and does not share data across devices.

| Capability | Status | Evidence or gap |
| --- | --- | --- |
| Typecheck | PASSED | `npm run build` includes TypeScript check |
| Lint | PASSED | `npm run lint` |
| Unit tests | PASSED | `npm test`: 2 tests |
| Browser accessibility | PASSED | axe: 0 WCAG A/AA violations on sign in, home, alerts, SOS, chats |
| Production build | PASSED | `npm run build`; service worker generated |
| Production dependency audit | PASSED | `npm audit --omit=dev --audit-level=moderate`: 0 vulnerabilities |
| Local registration and admin first member | PASSED | Playwright registration and first-member admin access; Vitest first-admin check |
| Returning-number login | PASSED | Playwright sign out and random-code sign in returns to the same profile with existing directory data |
| Live local Directory | PASSED | Playwright two-tab smoke check |
| Live local SOS | PASSED | Playwright two-tab smoke check |
| SOS acknowledgement | PASSED | Playwright two-tab status check |
| SOS live location | PASSED | Playwright mocked geolocation, map link on responder tab |
| Live local chat and unread count | PASSED | Playwright two-tab message and unread badge check |
| Chat read receipts | PASSED | Playwright two-tab read state check |
| Audio call signalling and connection | PASSED | Playwright two-tab ringing and connected check with fake microphone |
| Supabase cross-device flow | UNVERIFIED | No project URL or anon key provided |
| PWA manifest and service worker | PASSED | Playwright checked the deployed manifest, required icon sizes and controlling service worker |
| Offline shell | PASSED | Deployed app reloaded with the browser context offline and displayed the sign-in screen |
| PWA installation | UNVERIFIED | Browser install prompt not checked |
| Admin promotion | PASSED | Playwright two-tab promotion check |
| Alert creation | PASSED | Playwright three-step creation and feed check |
| Help requests | PASSED | Playwright two-tab creation, live display and close status |
| Hazard, water, lost and found, CCTV | FAILED | Database tables and empty screens only |
| Photo attachments, moderation reporting, escort requests | FAILED | Not implemented |
| Complete Kannada and Hindi translations | FAILED | Core labels only |
| Visual parity with all eight PDF screens | UNVERIFIED | Home, chats and call screenshots reviewed; other screens remain |
| GitHub Pages deployment | PASSED | Workflow run 49072386388 succeeded; public app and manifest return HTTP 200 |
