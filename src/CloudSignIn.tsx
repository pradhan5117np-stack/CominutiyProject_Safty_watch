import { useState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { tr } from "./localize";
import { errorMessage, supabase } from "./supabase";
import type { Language } from "./i18n";

export function CloudSignIn({
  language,
  setLanguage,
}: {
  language: Language;
  setLanguage: (value: Language) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function join() {
    if (!supabase || busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: authError } = await supabase.auth.signInAnonymously();
      if (authError) throw authError;
    } catch (err) {
      setError(errorMessage(err, "Could not join the live demo. Try again."));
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
        <ShieldCheck size={34} />
      </div>
      <span className="section-kicker">{tr("YOUR COMMUNITY STARTS HERE")}</span>
      <h1>
        {tr("A safer neighborhood.")}
        <br />
        <span>{tr("Connected by you.")}</span>
      </h1>
      <p className="muted">
        {tr(
          "Join the shared live demo. An administrator reviews new members before they can see community information.",
        )}
      </p>
      <button
        className="auth-continue"
        type="button"
        onClick={join}
        disabled={busy || !supabase}
      >
        <ShieldCheck size={20} aria-hidden="true" />
        <span>{busy ? tr("Please wait…") : tr("Join live demo")}</span>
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
          "Your phone number is unverified and stays private. Keep this browser to retain your demo sign-in.",
        )}
      </p>
    </div>
  );
}
