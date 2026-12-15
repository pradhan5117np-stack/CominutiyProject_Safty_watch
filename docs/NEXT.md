# Remaining steps

1. Connect Supabase or follow `docs/SETUP_ONCE.md`: create a project, execute `supabase/setup.sql`, disable Confirm email for the documented demo auth, and set the public URL and anon key in GitHub repository variables. Redeploy and run the SOS, chat, location and call flows on separate devices. Cloud behavior remains unverified.
2. Implement data-service operations and working screens for hazards, water and drainage, lost and found, CCTV ownership and footage requests. Existing tables and empty screens do not satisfy these flows.
3. Complete photo attachments, content reporting, escort requests, restricted child-safety reports, announcements, audit views and configurable membership approval. Verify authorization in Supabase as each feature is added.
4. Complete translations for every user-visible string in English, Kannada and Hindi; check light mode and both larger text settings on every route.
5. Add a moving-location assertion to the SOS browser test; verify escalation, offline SOS retry, and install through a phone browser. Review all eight mobile screenshots against `docs/design/reference.pdf`.
6. After feature changes, run `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`, `npm run test:e2e`, and `npm run test:a11y`. Start the dev server before browser tests. Run `node scripts/pwa.mjs <production-url>` to verify the production manifest, service worker and offline shell.
7. Commit and push each completed feature, verify the deployment workflow, and update `docs/STATUS.md` with observed results.
