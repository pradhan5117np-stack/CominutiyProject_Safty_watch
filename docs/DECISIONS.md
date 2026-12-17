# Decisions

- 2026-12-11: Use the supplied GitHub repository as the project root because it contains only an initial README.
- 2026-12-11: Treat the attached PDF as a visual reference. Its example names and alerts are placeholders, so the app starts with no people or incidents.
- 2026-12-11: Use a local browser store before cloud credentials exist; show an explicit local-only badge.
- 2026-12-11: Use client-side random demo OTPs and synthetic Supabase accounts for demo sessions; document that this authentication is insecure.
- 2026-12-11: Keep safety actions explicit: two taps for SOS, a location consent control, and a `tel:112` link.
- 2026-12-11: Deploy with GitHub Pages and HashRouter so client routes work without server rewrites.
- 2026-12-11: Leave untested or unimplemented capabilities marked in STATUS instead of claiming they work.
- 2026-12-11: Include gathered ICE candidates in call offers and answers so fast candidates are not lost before the other screen opens.
- 2026-12-15: Verify the deployed PWA directly and preserve explicit incomplete statuses for missing screens and unconfigured cloud behavior.
- 2026-12-15: Extend browser coverage for first-member admin access, returning-number login, and the help-request lifecycle.
- 2026-12-17: Replace utility placeholders with real local/cloud data operations and maintain explicit cloud verification gates in PLAN.md.
- 2026-12-17: Restrict official water schedules to admins and camera-request decisions to camera owners; audit community changes.
- 2026-12-17: Re-encode and resize uploaded photos before storing them; use private Supabase buckets with participant read policies.
- 2026-12-17: Keep cloud deployment blocked on account access rather than fabricate credentials or claim cross-device behavior from local-tab tests.
