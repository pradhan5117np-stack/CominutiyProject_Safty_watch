# Status

Last updated: 2026-12-18. The public demo is deployed. The full specification is not complete; the missing capabilities are listed below. Cloud mode has not been configured with project credentials, so the deployed app uses local demo storage and does not share data across devices. PLAN.md defines the remaining release gates.

| Capability | Status | Evidence or gap |
| --- | --- | --- |
| Typecheck | PASSED | `npm run build` includes TypeScript check |
| Lint | PASSED | `npm run lint` |
| Unit tests | PASSED | `npm test`: 5 tests, including membership permissions, drainage, schedule validation and camera approvals |
| Browser accessibility | PASSED | axe: 0 WCAG A/AA violations on core screens and five new forms, including the water form in light theme with extra-large text |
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
| Lost and found, hazards and drainage | PASSED | Two-tab create, resolve and filter checks; drainage creates a hazard; hazard location and map implemented |
| Water schedules | PASSED | Two-tab schedule display; unit checks reject invalid times and resident-created Official schedules |
| CCTV registry and request approval | PASSED | Two-tab registration, request and owner approval; unit checks enforce owner decisions and expiry |
| Footage file delivery | FAILED | Approval records are supported; video storage/delivery is not implemented |
| Announcements | PASSED | Admin publishes; second tab receives the announcement |
| Configurable membership approval | PASSED | Unit checks cover pending registration, admin approval and denied resident changes |
| Activity log | UNVERIFIED | Local audit records and admin view implemented; cloud triggers not executed |
| Photo attachments | PASSED | Browser checks uploaded and decoded an alert photo and a live chat photo on the receiving tab; cloud Storage access remains unverified |
| Cloud migrations and photo access policies | UNVERIFIED | No connected Supabase project; setup.sql and improvements.sql prepared |
| Moderation reporting, blocking, escort and restricted child reports | FAILED | Not implemented |
| Complete call history/busy states and offline SOS retry | FAILED | Not implemented |
| Complete Kannada and Hindi translations | FAILED | Core labels only |
| Visual parity with all eight PDF screens | UNVERIFIED | Home, chats and call screenshots reviewed; other screens remain |
| GitHub Pages deployment | PASSED | Workflow run 49072386388 succeeded; public app and manifest return HTTP 200 |
