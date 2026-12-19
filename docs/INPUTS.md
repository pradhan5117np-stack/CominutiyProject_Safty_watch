# Remaining launch access and decisions

The project URL and publishable key are configured locally and in GitHub Actions. The owner applied the database schema. Google OAuth was selected after Supabase email delivery did not work. Google Cloud OAuth client setup and enabling the Google provider in Supabase remain owner-managed dashboard steps; see [`SETUP_ONCE.md`](SETUP_ONCE.md). Keep the OAuth client secret in Supabase only.

For a community launch, identify the intended first administrator and register that person first. Replace the generic Street A and Street B entries with real streets if desired. Decide whether automatic approval should remain enabled. A community administrator can change the SOS reminder interval and member approval setting in the app.

Private camera footage delivery, reporting, blocking, escort requests and restricted child reports are implemented. Multi-account cloud behavior remains unverified until the schema is applied to the connected project. No real names or personal details should be used in the local demo because local browser storage is not an authenticated service.
