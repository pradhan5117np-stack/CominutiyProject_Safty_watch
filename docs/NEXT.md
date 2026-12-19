# Hosted release gate

The owner reran [`supabase/setup.sql`](../supabase/setup.sql) successfully, including authenticated table grants. GitHub Pages is deployed with the Supabase URL and public publishable key. The owner chose Google sign-in because email delivery did not work. The application now uses Google OAuth; its provider client must be set in Google Cloud Console and Supabase as described in [`SETUP_ONCE.md`](SETUP_ONCE.md). The owner then needs to sign in and complete the first profile registration; the first registered member becomes community administrator.

After Google is enabled, sign in with the intended administrator account and complete profile registration. Then test a second Google account on another browser or device. Confirm SOS and location, chat and calls, private reports and footage, reconnect behavior and installability. Track evidence in [`STATUS.md`](STATUS.md).
