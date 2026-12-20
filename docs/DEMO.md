# Seven-minute five-person live demo

## Before the team arrives

Use the live HTTPS URL on five separate phones or laptops. The app is a cloud-backed installable PWA. Its current sign-in is anonymous: each account stays in the browser/device that created it, and the entered phone number is unverified rather than a login credential. Do not sign out or clear site data during the presentation.

Use the existing community-admin account on the same browser/device where it was first registered. The first-admin setup code is one-time and is only needed if this Supabase project has no community admin yet. Each other presenter registers on their own device with **SIT 23rd** and their listed role; membership opens immediately with no admin review. Check that each phone number has 10–15 digits; correct the fifth number before that person registers.

Install the PWA from the live URL using [INSTALL.md](INSTALL.md). Use a harmless demo photo. Ask the Resident to allow location before SOS. Do not send a real emergency alert as a presentation prop. Do not claim cross-network audio unless two people have heard audio in both directions on separate networks before the presentation.

## Run of show

| Time | Presenter | Says | Taps |
| --- | --- | --- | --- |
| 0:00–0:35 | Admin | “This is one shared neighborhood app. Phone numbers are unverified contact details; members can join without waiting for approval.” | Open the existing admin session on its registered device. Visit **More → Settings → Manage members** to show the member directory and role controls. |
| 0:35–1:05 | Resident | “I join from my own device and can use the community right away.” | Register as **Resident** on a second device. Confirm Home and Directory open immediately. |
| 1:05–1:55 | Volunteer | “A volunteer can receive a nearby SOS, open its location for the response, and acknowledge it.” | Register as **Emergency volunteer** on a third device. Resident opens **Safety → SOS**, enables location sharing, and taps SOS twice. Volunteer acknowledges. Resident shows the changed status. |
| 1:55–2:35 | Senior citizen | “The same safety information is available with larger text and in Kannada or Hindi.” | Register as **Senior resident** on a fourth device. Senior changes **Settings → Language** to Kannada, increases text size, and opens **Alerts**. |
| 2:35–3:15 | Parent or guardian | “A child-safety concern is restricted to the people who need to review it.” | Register as **Parent or guardian** on a fifth device. Submit a fictional concern with no child names or personal details. Admin opens the restricted report. |
| 3:15–3:55 | Resident | “A category makes the alert easy to scan. A photo helps neighbors understand the issue.” | Open **Alerts → New alert**. Choose **Water or drainage** or **Security**, enter fictional details, attach a harmless photo, review, and submit. Confirm another device sees it. |
| 3:55–4:35 | Volunteer | “Private chat messages arrive without sharing phone numbers.” | Open **Directory**, choose the Resident, and tap **Message**. Send a short message; Resident replies. |
| 4:35–5:20 | Resident and Volunteer | “Calls use private signaling and a time-limited relay credential when configured.” | Call and accept. Confirm both sides hear audio, then hang up. If this was not tested across two separate networks, show `screenshots/call.png` and state that cross-network audio is still unverified. |
| 5:20–6:15 | Senior citizen and Admin | “Routine issues sit alongside urgent safety information.” | Senior submits a fictional lost item. Admin adds water and drainage updates and posts an announcement. Other devices confirm the records appear. |
| 6:15–7:00 | Admin | “Members join right away, and the organizer can manage community roles and clear presentation activity.” | Show **Manage members**. Open **Settings → Clear demo activity**, type `CLEAR`, and confirm only after everyone has seen the records. Member accounts remain. |

## If internet is weak

Do not promise that an offline action reached the group. Shared records, authentication, live updates, map tiles, and calls need an internet connection. The offline shell can open, but queued SOS must be confirmed on a second device after reconnection.

1. Test all five devices on their intended Wi-Fi or mobile networks before starting. Confirm the Admin and Volunteer can see one another.
2. If shared updates stop, stop creating records. Show the screenshots below and label them as recorded examples, not live shared data.
3. Use `?demo=1` only for a one-device local preview; those records do not sync to the team.
4. Keep the call section on screenshots unless both people have confirmed two-way audio across separate networks.
5. Resume live sharing after the network returns, then verify each record on a second device before continuing.

| Screen | Screenshot |
| --- | --- |
| Shared app sign-in | [cloud-signin.png](screenshots/cloud-signin.png) |
| Home and SOS entry | [home.png](screenshots/home.png), [sos.png](screenshots/sos.png) |
| Alert composition and list | [new-alert.png](screenshots/new-alert.png), [alerts.png](screenshots/alerts.png) |
| Shared messages and call layout | [chat-thread.png](screenshots/chat-thread.png), [call.png](screenshots/call.png) |
| Desktop overview | [desktop-home.png](screenshots/desktop-home.png) |

These screenshots do not prove cloud delivery, live location permission, or cross-network audio. Re-capture them from the live app after the team completes device testing.
