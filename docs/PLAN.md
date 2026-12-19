# Release plan

The local demo and most requested workflows are implemented. The interface has a responsive desktop workspace and detailed mobile dashboard. Google OAuth replaces insecure synthetic cloud accounts and the non-working Supabase email delivery. Moderation, escort requests, restricted child reports, private footage sharing, call history, busy states and a visible short SOS retry are implemented.

The owner has applied [`setup.sql`](../supabase/setup.sql) and GitHub Pages is built with the Supabase project URL and publishable key. Google OAuth is not yet enabled in Supabase. The owner needs to add a web OAuth client from Google Cloud to the Supabase Google provider, then sign in and register the first administrator. After that, test two distinct Google accounts, including an unrelated account for private data access.

The remaining verification is hosted Google OAuth, cloud Realtime delivery, WebRTC on two networks, browser install prompts on Android and iOS, cloud offline retry after reconnect, and human review of Hindi and Kannada copy. [`STATUS.md`](STATUS.md) tracks evidence and unresolved items. [`SETUP_ONCE.md`](SETUP_ONCE.md) gives the exact Google setup sequence.
