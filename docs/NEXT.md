# Remaining steps

1. Connect Supabase or follow `docs/SETUP_ONCE.md`: create a project, execute `supabase/setup.sql`, disable Confirm email for the documented demo auth, and set the public URL and anon key in GitHub repository variables. Redeploy and run the SOS, chat, location and call flows on separate devices. Cloud behavior remains unverified.
2. Apply `supabase/improvements.sql` to an existing project created from the earlier schema. New projects should use `setup.sql`, which already includes it. Verify the new utility workflows, camera requests and private photos with separate cloud accounts.
3. Complete content reporting and blocking, escort requests, restricted child-safety reports, call history/busy handling, and expiring footage delivery. Current camera approvals record permission to arrange footage with the owner; video delivery is not implemented. See `docs/PLAN.md` for the revised release gates.
4. Complete translations for every user-visible string in English, Kannada and Hindi; check light mode and both larger text settings on every route.
5. Add a moving-location assertion to the SOS browser test; verify escalation, offline SOS retry, and install through a phone browser. Review all eight mobile screenshots against `docs/design/reference.pdf`.
6. After feature changes, run `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`, `npm run test:e2e`, and `npm run test:a11y`. Start the dev server before browser tests. Run `node scripts/pwa.mjs <production-url>` to verify the production manifest, service worker and offline shell.
7. Commit and push each completed feature, verify the deployment workflow, and update `docs/STATUS.md` with observed results.
