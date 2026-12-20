import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const demoRequested =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("demo") === "1";
export const cloudConfigured = Boolean(url && key) && !demoRequested;
// One client owns the authenticated session used by data and call signalling.
export const supabase = cloudConfigured
  ? createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  : null;

export function errorMessage(error: unknown, fallback: string) {
  if (error && typeof error === "object" && "message" in error)
    return String(error.message);
  return fallback;
}
