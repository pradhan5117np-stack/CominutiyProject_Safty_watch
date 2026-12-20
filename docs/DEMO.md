# Seven-minute live demo

## Before the team arrives

Use the shared HTTPS URL on four separate phones or laptops. Keep every browser signed in; anonymous accounts are tied to that browser and are lost if someone signs out or clears browser data. The presenter on Admin role must be the first person to register and enter the one-time setup code. Set up the Supabase migration and anonymous Auth first using [SETUP_ONCE.md](SETUP_ONCE.md). Approve each presenter from **More → Settings and accessibility → Manage members** as they join. Use sample names and numbers only; numbers are unverified and private.

Use a photo of a harmless demo object. Ask for location permission on the Resident phone before SOS. Do not send a real emergency alert as a presentation prop. If live audio has not passed on two separate networks, use the saved call screen and say that cross-network audio still needs verification; do not claim it is connected.

## Run of show

| Time | Presenter | Says | Taps |
| --- | --- | --- | --- |
| 0:00–0:40 | Admin | “This is one shared neighborhood app. I’m joining as the organizer, and members keep their number private.” | Tap **Join live demo**. Enter admin name, unverified sample phone, street, house and the one-time admin setup code. Tap **Join community**. Open **More → Settings → Manage members**. |
| 0:40–1:20 | Resident | “I join from my own phone. The number is labelled unverified, and the admin approves new people.” | Tap **Join live demo**; enter a sample identity and register. Admin checks this person’s **Approved** box. Resident opens **Home** and **Directory**. |
| 1:20–2:05 | Volunteer | “I can receive a nearby SOS, see the location only for that response, and acknowledge it.” | Join with role **Emergency volunteer**. Admin approves. On Resident phone open **Safety → SOS**, leave location sharing on, tap SOS twice. Volunteer taps the new SOS and **Acknowledge**. Resident shows the changed status. |
| 2:05–2:45 | Senior citizen | “I can use the same safety information in Kannada or Hindi and change text size.” | Join as **Senior resident**; Admin approves. Senior changes **Settings → Language** to Kannada, chooses larger text and opens **Alerts**. Resident restores English before the next section if needed. |
| 2:45–3:35 | Resident | “A category makes the severity clear. A photo can show neighbors what needs attention.” | Open **Alerts → New alert**. Choose **Water or drainage** or **Security**, enter a fictional title and detail, attach the harmless demo photo, review and submit. Show the card to the other devices. |
| 3:35–4:25 | Volunteer | “The private chat gets messages without exposing phone numbers.” | Open **Directory**, choose the Resident and tap **Message**. Send a short message. Resident replies. Each presenter points out the new message on their own screen. |
| 4:25–5:15 | Resident and Volunteer | “Audio calls use the app’s private signaling and a time-limited relay credential when configured.” | From Resident open the Volunteer conversation and tap **Call**. Volunteer accepts. Verify that audio is heard in both directions. Hang up. If this preflight has not passed across two networks, show `docs/screenshots/call.png` and name the live network test as pending. |
| 5:15–6:20 | Senior citizen and Admin | “Lost items, hazards, water and drainage updates keep routine issues beside the urgent alerts.” | Senior opens **More → Hazards and lost items** and submits a fictional lost item. Admin opens water and drainage, adds a demo update, then posts an announcement. The other phones open Community to see the shared changes. |
| 6:20–7:00 | Admin | “The organizer can approve members and clear activity before the next presentation.” | Open **Manage members** to show approval controls. Open **Settings**, expand **Clear demo activity**, type `CLEAR`, and tap the button only after everyone has seen the data. Member accounts remain. |

## If internet is weak

Do not promise that an offline action reached the group. Cloud members need internet for sign-in, shared writes, Realtime updates, map tiles and calls. The offline shell can open the app, but queued SOS shows a delivery state and must be confirmed after reconnecting.

1. Put the phones on the same known-good Wi-Fi or mobile network before starting; test one Resident and one Volunteer first.
2. If shared updates stop, stop creating records. Show the pre-captured screens below and explain that they are recorded interface examples, not live shared data.
3. Use the local demo only if everyone is on one laptop/browser session and label it **local demo**. Its records do not sync to the phones.
4. For calls, keep the presentation on the call screen unless both people have confirmed two-way audio. Never substitute a silent UI for a working call.
5. Retry live sharing once the network returns, and check that a second device sees the record before continuing.

| Screen | Screenshot |
| --- | --- |
| Shared app sign-in | [cloud-signin.png](screenshots/cloud-signin.png) |
| Home and SOS entry | [home.png](screenshots/home.png), [sos.png](screenshots/sos.png) |
| Alert composition and list | [new-alert.png](screenshots/new-alert.png), [alerts.png](screenshots/alerts.png) |
| Shared messages and call layout | [chat-thread.png](screenshots/chat-thread.png), [call.png](screenshots/call.png) |
| Desktop overview | [desktop-home.png](screenshots/desktop-home.png) |

These screens are fallback visuals. They do not prove cloud delivery, real location permission, or cross-network audio. Re-capture them from the live app after the team finishes the device tests.
