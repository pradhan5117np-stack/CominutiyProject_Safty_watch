# Five-minute three-presenter demo

Use the live HTTPS app on three phones or laptops. Open `/#/check` on each device first and show the pass/fix results. Use fresh, random names and phone numbers for the demo; do not reuse real contact details.

## Run of show

| Presenter | Says | Shows |
| --- | --- | --- |
| Organizer | “We can check each device before anyone relies on a live safety flow.” | Open **Check this device** (`/#/check`). Show the Supabase, live update, location, microphone and TURN status and its suggested fix. Register with a random name and phone. The first member becomes community admin. |
| Volunteer | “A responder can see the shared community and help acknowledge an SOS.” | Register with a random name and phone as **Emergency volunteer**. |
| Resident | “A member can share an SOS and location with the people responding.” | Register with a random name and phone as a resident. Confirm the new member appears in **Directory**. Open **Safety → SOS**, allow location, and send a clearly fictional demo SOS. |
| Volunteer and organizer | “The responder sees the alarm and live map, then acknowledges the request.” | On the volunteer device, open the incoming SOS and location, then acknowledge it. The organizer shows the member list and promotes a member. |
| Resident and volunteer | “Members can follow up privately.” | From **Directory**, open a private chat and exchange a short message. Start and accept an audio call, then hang up. |

## If a live check fails

- Without Supabase settings or a reachable project, `?demo=1` opens a browser-local preview. It does not sync between devices.
- Location needs HTTPS (or localhost) and browser permission. On iPhone, open the live URL in Safari and use **Share → Add to Home Screen** before the demo. Keep Safari or the installed app open during location sharing and calls.
- Calls need microphone access and both apps open. Without configured TURN, calls may fail across different networks; describe the result as local-only unless cross-network audio was tested.
- If Supabase's free project was paused while unused, resume it and rerun the checks before showing shared data.
- If network or permission checks fail, explain the fix shown on `/check`; do not present local-only actions as shared or send a real emergency request.

The **112** action opens the device dialer. It does not contact emergency services.
