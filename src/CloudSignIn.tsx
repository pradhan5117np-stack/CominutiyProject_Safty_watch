import { useState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { tr } from "./localize";
import { errorMessage, supabase } from "./supabase";
import type { Language } from "./i18n";

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.7h11a9.4 9.4 0 0 1-4.1 6.2v5h6.6c3.9-3.6 6.1-8.7 6.1-14.8Z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5a12.2 12.2 0 0 1-6.9 2 12.1 12.1 0 0 1-11.4-8.4H5.8v5.1A20 20 0 0 0 24 44Z"
      />
      <path
        fill="#FBBC05"
        d="M12.6 27.8a12 12 0 0 1 0-7.6v-5.1H5.8a20 20 0 0 0 0 17.8l6.8-5.1Z"
      />
      <path
        fill="#EA4335"
        d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.8 15.1l6.8 5.1A12.1 12.1 0 0 1 24 12Z"
      />
    </svg>
  );
}

export function CloudSignIn({
  language,
  setLanguage,
}: {
  language: Language;
  setLanguage: (value: Language) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signInWithGoogle() {
    if (!supabase || busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}${window.location.pathname}`,
          queryParams: { prompt: "select_account" },
        },
      });
      if (authError) throw authError;
    } catch (err) {
      setError(errorMessage(err, "Could not start Google sign-in. Try again."));
      setBusy(false);
    }
  }

  return (
    <div className="cloud-auth">
      <label className="cloud-auth-language">
        {tr("Language")}
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value as Language)}
        >
          <option value="en">English</option>
          <option value="kn">ಕನ್ನಡ</option>
          <option value="hi">हिन्दी</option>
        </select>
      </label>
      <div className="cloud-auth-brand">
        <ShieldCheck size={30} />
        <span>
          {tr("Safety Watch")}
          <small>{tr("NEIGHBORHOOD NETWORK")}</small>
        </span>
      </div>
      <div className="cloud-auth-symbol">
        <GoogleMark />
      </div>
      <span className="section-kicker">{tr("YOUR COMMUNITY STARTS HERE")}</span>
      <h1>
        {tr("A safer neighborhood.")}
        <br />
        <span>{tr("Connected by you.")}</span>
      </h1>
      <p className="muted">
        {tr(
          "Sign in securely with Google. Connect with neighbors, share updates and look out for each other.",
        )}
      </p>
      <button
        className="google-signin"
        type="button"
        onClick={signInWithGoogle}
        disabled={busy || !supabase}
      >
        <GoogleMark />
        <span>{busy ? tr("Please wait…") : tr("Continue with Google")}</span>
        <ArrowRight size={18} aria-hidden="true" />
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="cloud-auth-note">
        <ShieldCheck size={16} />
        {tr(
          "Your email stays private. Your profile is shared with approved community members.",
        )}
      </p>
    </div>
  );
}
