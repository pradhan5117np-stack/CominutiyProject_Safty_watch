import { tr } from "./localize";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Mail, ShieldCheck } from "lucide-react";
import { errorMessage, supabase } from "./supabase";
import type { Language } from "./i18n";

export function CloudSignIn({
  language,
  setLanguage,
}: {
  language: Language;
  setLanguage: (value: Language) => void;
}) {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  async function send(e: FormEvent) {
    e.preventDefault();
    if (!supabase || busy || cooldown) return;
    setBusy(true);
    setError("");
    try {
      const address = email.trim();
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: address,
        options: {
          emailRedirectTo: `${window.location.origin}${window.location.pathname}`,
        },
      });
      if (authError) throw authError;
      setSentTo(address);
      setCooldown(60);
    } catch (err) {
      setError(
        errorMessage(err, "Could not send the sign-in email. Try again."),
      );
    } finally {
      setBusy(false);
    }
  }
  async function verify(e: FormEvent) {
    e.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: authError } = await supabase.auth.verifyOtp({
        email: sentTo,
        token: token.trim(),
        type: "email",
      });
      if (authError) throw authError;
    } catch (err) {
      setError(
        errorMessage(
          err,
          "The code could not be verified. Request a new email.",
        ),
      );
    } finally {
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
        <Mail size={30} />
      </div>
      <span className="section-kicker">{tr("YOUR COMMUNITY STARTS HERE")}</span>
      <h1>
        {tr("A safer neighborhood.")}
        <br />
        <span>{tr("Connected by you.")}</span>
      </h1>
      <p className="muted">
        {tr(
          "Sign in securely with your email. Connect with neighbors, share updates and look out for each other.",
        )}
      </p>
      <form className="stack" onSubmit={send}>
        <label>
          {tr("Email address")}
          <input
            type="email"
            autoComplete="email"
            placeholder={tr("you@example.com")}
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <button className="primary" disabled={busy || cooldown > 0}>
          {busy
            ? tr("Please wait…")
            : cooldown
              ? `Resend in ${cooldown}s`
              : sentTo
                ? tr("Send another link")
                : tr("Email me a sign-in link")}
          <ArrowRight size={18} />
        </button>
      </form>
      {sentTo && (
        <div className="cloud-auth-sent" role="status">
          <CheckCircle2 size={20} />
          <div>
            <b>{tr("Check your inbox")}</b>
            <p>
              {tr("We sent a sign-in email to")}
              {sentTo}
              {tr(". Open the link in this browser to continue.")}
            </p>
          </div>
        </div>
      )}
      {sentTo && (
        <details className="cloud-auth-code">
          <summary>{tr("My email contains a code")}</summary>
          <form className="stack" onSubmit={verify}>
            <label>
              {tr("Email verification code")}
              <input
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6,10}"
                minLength={6}
                maxLength={10}
                value={token}
                onChange={(e) => setToken(e.target.value.replace(/\D/g, ""))}
              />
            </label>
            <button className="secondary" disabled={busy}>
              {tr("Verify code")}
            </button>
          </form>
        </details>
      )}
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
