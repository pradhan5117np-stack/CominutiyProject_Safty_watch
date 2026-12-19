# Release plan

The local demo and most requested workflows are implemented. The interface now has a responsive desktop workspace and a detailed mobile dashboard. Email sign-in replaces the insecure synthetic cloud accounts. Moderation, escort requests, restricted child reports, private footage sharing, call history, busy states and a visible short SOS retry are implemented.

The release still has one external access gate: connect Supabase or apply [`setup.sql`](../supabase/setup.sql) in the project SQL Editor. The public key cannot do this. The hosted project was probed and does not have `public.profiles`. After migration, test verified email sign-in and two distinct cloud accounts, including an unrelated account for private data access. Then add the two public build variables to GitHub Actions and redeploy.

The remaining verification is cloud Realtime delivery, WebRTC on two networks, browser install prompts on Android and iOS, hosted Auth redirects and email delivery, cloud offline retry after reconnect, and human review of Hindi and Kannada copy. [`STATUS.md`](STATUS.md) tracks evidence and unresolved items. [`SETUP_ONCE.md`](SETUP_ONCE.md) gives the exact setup sequence.
