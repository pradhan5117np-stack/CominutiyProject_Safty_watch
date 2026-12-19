# Hosted release gate

The owner supplied the Supabase project URL and public key and selected verified email sign-in. The remaining account step is to connect the Supabase project to this chat or run [`supabase/setup.sql`](../supabase/setup.sql) in its SQL Editor. The publishable key cannot run migrations. Keep email confirmation enabled and configure the Pages URL under Auth redirect settings as described in [`SETUP_ONCE.md`](SETUP_ONCE.md).

After the schema exists, test with separate verified email accounts on different browsers or devices. Confirm SOS and location, chat and calls, private reports and footage, email redirects, reconnect behavior and installability. Then set the two public GitHub Actions build variables and redeploy. Track evidence in [`STATUS.md`](STATUS.md).
