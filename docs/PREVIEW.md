# Preview on phones

The published live URL uses the shared cloud database after one-time Auth and SQL setup. The `?demo=1` URL uses local browser data only. See the [phone install guide and QR](INSTALL.md) for the published app.

Run `npm run dev -- --host`. Vite prints `Local` and `Network` URLs. Use the `Network` URL on a phone on the same Wi-Fi, or scan the desktop QR code. The `/#/qr` route also shows a QR code for the current URL.

For a phone on a different network, install `cloudflared` and run `cloudflared tunnel --url http://localhost:5173`. Use its temporary HTTPS URL. This quick tunnel is optional; Supabase cloud mode still requires setup and deployed environment variables.

For a production preview, run `npm run build` and then `npm run preview:mobile`.
