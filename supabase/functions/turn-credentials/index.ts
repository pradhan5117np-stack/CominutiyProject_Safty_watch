import { withSupabase } from "npm:@supabase/server@1";

export default {
  fetch: withSupabase({ auth: "user" }, async (_request, context) => {
    const urlsText = Deno.env.get("TURN_URLS");
    const sharedSecret = Deno.env.get("TURN_SHARED_SECRET");
    if (!urlsText || !sharedSecret) {
      return Response.json(
        { error: "Private TURN service is not configured." },
        { status: 503 },
      );
    }

    let urls: string[];
    try {
      const parsed: unknown = JSON.parse(urlsText);
      if (
        !Array.isArray(parsed) ||
        parsed.length === 0 ||
        parsed.some(
          (url) =>
            typeof url !== "string" || !/^(turn|turns):[^\s]+$/i.test(url),
        )
      ) {
        throw new Error("invalid TURN URLs");
      }
      urls = parsed;
    } catch {
      return Response.json(
        { error: "Private TURN service configuration is invalid." },
        { status: 503 },
      );
    }

    const subject = context.userClaims?.sub;
    if (!subject) {
      return Response.json({ error: "Sign in required." }, { status: 401 });
    }
    const { data: profile, error: profileError } = await context.supabase
      .from("profiles")
      .select("approved")
      .eq("id", subject)
      .maybeSingle();
    if (profileError || !profile?.approved) {
      return Response.json(
        { error: "Approved community membership required." },
        { status: 403 },
      );
    }
    const expiry = Math.floor(Date.now() / 1000) + 60 * 60;
    const username = `${expiry}:${subject}`;
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(sharedSecret),
      { name: "HMAC", hash: "SHA-1" },
      false,
      ["sign"],
    );
    const signature = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(username),
    );
    const credential = btoa(
      Array.from(new Uint8Array(signature), (byte) =>
        String.fromCharCode(byte),
      ).join(""),
    );
    return Response.json({ iceServers: [{ urls, username, credential }] });
  }),
};
