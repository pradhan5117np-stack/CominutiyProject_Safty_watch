# Hosted release gate

The app code now targets shared Supabase anonymous sessions and the current repeatable SQL migration contains a one-time server-side first-admin code check. Supabase still reported anonymous sign-ins disabled on the last read. Apply the click-by-click steps in [SETUP_ONCE.md](SETUP_ONCE.md): enable anonymous Auth, run the complete `supabase/setup.sql`, and set a generated code hash. A connected Supabase dashboard integration is needed to apply or inspect project configuration from this chat.

Then use four separate devices: first register the Admin with the one-time setup code; register and approve Resident, Volunteer and Senior Citizen; test SOS, GPS permission and map visibility, acknowledgements, closing, categorized photo alerts, messages on another device, Kannada/Hindi, posts and admin clear. Refresh and reopen each browser to confirm its anonymous session remains.

For calls across mobile networks, set a TURN provider’s shared secret in Supabase Edge Function secrets and deploy `turn-credentials`. Test both directions on independent networks. Without TURN configuration, the client tries direct STUN only.

AI suggestions and push notifications remain hidden until the above checks pass. Track evidence and the final pass/fail list in [STATUS.md](STATUS.md); use [DEMO.md](DEMO.md) for the presentation run-through.
