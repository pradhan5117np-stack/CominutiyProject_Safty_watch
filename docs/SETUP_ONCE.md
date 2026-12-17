# One-time cloud setup

1. Create a Supabase project at [supabase.com](https://supabase.com). Wait for it to finish provisioning.
2. In **Authentication → Sign In / Providers → Email**, turn **Confirm email** off and save. Demo sign-in requires an immediate session.
3. Open **SQL Editor**, create a new query, paste the whole contents of [`supabase/setup.sql`](../supabase/setup.sql), and run it once. Check for a success message. The file creates tables, policies, RPCs, realtime publication entries, storage buckets, and generic safety guides.
4. In **Project Settings → API**, copy the project URL and **anon public** key. Do not copy or store a service-role key.
5. In this project, copy `.env.example` to `.env.local`, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then restart `npm run dev`.
6. For GitHub Pages, open the repository's **Settings → Secrets and variables → Actions → Variables**. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Open **Settings → Pages**, select **GitHub Actions** as the source, then push to `main` or run the workflow manually.
7. Open two separate browsers or devices with the deployed URL. Register distinct numbers and names. Verify that the second member appears in Directory and that SOS arrives across devices.

The demo SMS is displayed inside the app. It is not a real SMS. The number-derived cloud password is predictable, so this project is for demonstration only until real phone verification replaces it.

## Updating an existing project

If you previously ran the earlier setup, run [`supabase/improvements.sql`](../supabase/improvements.sql) once in SQL Editor. It adds photo support, membership controls, community activity triggers, camera review and Realtime for the new utility screens. New projects should use `setup.sql`, which already includes this migration. The migration has not been executed against a connected cloud project in this session.

Camera approval expires after 24 hours and records permission to arrange footage with the owner. Video delivery is not implemented. Photos use private Storage buckets and signed URLs; their access policies still require verification with separate cloud accounts.
