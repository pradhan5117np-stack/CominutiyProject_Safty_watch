# Remaining steps

1. Extend the local browser test to assert a moving SOS marker and returning-number login.
2. Re-run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`, and `npm run test:a11y` after further changes. Start the dev server before the browser tests.
3. Configure Supabase using `docs/SETUP_ONCE.md` and run the same flows on two devices. Cloud behavior is unverified until credentials are supplied.
4. Complete the still missing screens and workflows listed as FAILED in `docs/STATUS.md`.
5. Review mobile screenshots against the reference PDF and adjust spacing.
6. Commit and push to `main`, then check the Pages workflow and live URL.
