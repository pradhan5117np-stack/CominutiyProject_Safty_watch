import { tr } from "./localize";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Link,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  ContactRound,
  Copy,
  Droplet,
  Home as HomeIcon,
  MapPin,
  MessageCircle,
  Mic,
  MicOff,
  Phone,
  Plus,
  Search,
  Send,
  Settings as SettingsIcon,
  Shield,
  Star,
  Users,
  Volume2,
  VolumeX,
  ImagePlus,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { authProvider, type AuthChallenge } from "./auth";
import { CarePage } from "./CarePages";
import { OfflineSos } from "./OfflineSos";
import { queueSos, pendingSos } from "./sosQueue";
import { CallHistory } from "./CallHistory";
import { PreDemoCheck } from "./PreDemoCheck";
import { errorMessage, supabase } from "./supabase";
import L from "leaflet";
import {
  chatId,
  cloudConfigured,
  displayName,
  isAdmin,
  isLocalDemoDataSession,
  isRateLimitedDemoSession,
  clearDemoSession,
  service,
  type Alert,
  type Profile,
  type Registration,
  type Snapshot,
  type Sos,
} from "./data";
import { t, type Language } from "./i18n";
import { signaler, type CallSignal } from "./calls";
import { blankCommunity } from "./community";
import { CommunityRecordsPage, AdminOverview } from "./CommunityPages";
import { Photo } from "./Photo";
import { Dashboard, WorkspaceSidebar } from "./Workspace";
import {
  ConversationControls,
  ModerationPage,
  ReportAction,
} from "./SafetyTools";

const empty: Snapshot = {
  escalationSeconds: 60,
  blocks: [],
  reports: [],
  community: blankCommunity(),
  profiles: [],
  alerts: [],
  sos: [],
  responses: [],
  locations: [],
  messages: [],
  notices: [],
  help: [],
};
const categories = [
  "Security",
  "Suspicious activity",
  "Theft",
  "Medical emergency",
  "Fire",
  "Flood",
  "Lost child",
  "Water or drainage",
];
const severityFor = (category: string): Alert["severity"] =>
  ["Fire", "Medical emergency", "Lost child"].includes(category)
    ? "Critical"
    : ["Theft", "Flood"].includes(category)
      ? "High"
      : ["Security", "Suspicious activity"].includes(category)
        ? "Medium"
        : "Normal";
const publicUrl = location.href.split("#")[0];
const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0]?.toUpperCase())
    .join("");
const since = (value: string) => {
  const minutes = Math.max(
    1,
    Math.round((Date.now() - new Date(value).getTime()) / 60000),
  );
  return minutes < 60
    ? `${minutes} min ago`
    : minutes < 1440
      ? `${Math.floor(minutes / 60)} hr ago`
      : new Date(value).toLocaleDateString();
};

function Heading({ first, second }: { first: string; second: string }) {
  return (
    <h1 className="headline">
      <span>{first}</span>
      <strong>{second}</strong>
    </h1>
  );
}
function Back({ label = "Back" }: { label?: string }) {
  const navigate = useNavigate();
  return (
    <button
      className="round outline"
      aria-label={label}
      onClick={() => navigate(-1)}
    >
      <ArrowLeft size={22} />
    </button>
  );
}
function Avatar({
  name,
  size = "normal",
}: {
  name: string;
  size?: "normal" | "large";
}) {
  return <span className={`avatar ${size}`}>{initials(name)}</span>;
}
function StarMark() {
  const points = Array.from({ length: 14 }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI) / 7;
    const radius = index % 2 ? 14 : 29;
    return `${32 + Math.cos(angle) * radius},${32 + Math.sin(angle) * radius}`;
  }).join(" ");
  return (
    <svg
      className="star-mark"
      viewBox="0 0 64 64"
      role="img"
      aria-label={tr("Safety Watch star")}
    >
      <polygon points={points} fill="currentColor" />
    </svg>
  );
}
function Pill({
  children,
  active,
  onClick,
}: {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button className={`pill ${active ? "active" : ""}`} onClick={onClick}>
      {children}
    </button>
  );
}
function Empty({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="empty">
      <Star size={28} />
      <h2>{title}</h2>
      <p>{detail}</p>
    </div>
  );
}
function LocationMap({ lat, lng }: { lat: number; lng: number }) {
  const node = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!node.current) return;
    const map = L.map(node.current).setView([lat, lng], 15);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap",
    }).addTo(map);
    const marker = L.circleMarker([lat, lng], {
      radius: 12,
      color: "#CF2630",
      fillColor: "#CF2630",
      fillOpacity: 1,
    }).addTo(map);
    return () => {
      marker.remove();
      map.remove();
    };
  }, [lat, lng]);
  return (
    <div className="map" ref={node} aria-label={tr("Shared location map")} />
  );
}

function SignIn({
  onReady,
  language,
  setLanguage,
  autoFill,
}: {
  onReady: (id: string, profile: Profile | null) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  autoFill: boolean;
}) {
  const [phone, setPhone] = useState("");
  const [typed, setTyped] = useState("");
  const [challenge, setChallenge] = useState<AuthChallenge | null>(null);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const attempt = useRef(0);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);
  const remaining = challenge
    ? Math.max(0, Math.ceil((challenge.resendAt - now) / 1000))
    : 0;
  const verify = useCallback(
    async (value: string, active: AuthChallenge | null, token: number) => {
      if (token !== attempt.current) return;
      if (!active || Date.now() >= active.expiresAt) {
        setError(tr("The code is incorrect or expired. Send a new code."));
        return;
      }
      setLoading(true);
      try {
        const valid = await authProvider.verifyCode(phone, active.id, value);
        if (!valid) {
          setError(tr("The code is incorrect or expired. Send a new code."));
          return;
        }
        const normalized = phone.replace(/\D/g, "");
        const id = await service.login(normalized);
        const member = await service.profile(id);
        attempt.current++;
        sessionStorage.setItem("safety-watch-user", id);
        sessionStorage.setItem("safety-watch-phone", normalized);
        onReady(id, member);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not sign in.");
      } finally {
        setLoading(false);
      }
    },
    [phone, onReady],
  );
  const sendCode = async () => {
    const normalized = phone.replace(/\D/g, "");
    if (normalized.length < 10 || normalized.length > 15) {
      setError(tr("Enter a valid mobile number."));
      return;
    }
    const token = ++attempt.current;
    setSending(true);
    setTyped("");
    setError("");
    try {
      const next = await authProvider.sendCode(normalized);
      if (token !== attempt.current) return;
      setChallenge(next);
      if (autoFill && next.demoCode) {
        window.setTimeout(() => {
          if (token === attempt.current) {
            setTyped(next.demoCode || "");
            void verify(next.demoCode || "", next, token);
          }
        }, 1500);
      }
    } catch (e) {
      setError(errorMessage(e, "Could not send a demo code."));
    } finally {
      setSending(false);
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!challenge) {
      void sendCode();
      return;
    }
    void verify(typed, challenge, attempt.current);
  };
  return (
    <div className={`auth-page ${challenge ? "has-sms-banner" : ""}`}>
      <div className="language-pills">
        <Pill active={language === "en"} onClick={() => setLanguage("en")}>
          {tr("English")}
        </Pill>
        <Pill active={language === "kn"} onClick={() => setLanguage("kn")}>
          ಕನ್ನಡ
        </Pill>
        <Pill active={language === "hi"} onClick={() => setLanguage("hi")}>
          हिन्दी
        </Pill>
      </div>
      {challenge?.demoCode && (
        <div className="sms-banner" role="status">
          <span>
            {tr("Demo SMS · Your code is")} <b>{challenge.demoCode}</b>
          </span>
          <button
            aria-label={tr("Copy demo code")}
            onClick={() =>
              void navigator.clipboard?.writeText(challenge.demoCode || "")
            }
          >
            <Copy size={18} />
          </button>
        </div>
      )}
      <StarMark />
      <Heading first={t(language, "welcome")} second={t(language, "appName")} />
      <p className="muted intro">
        {tr("Sign in with your mobile number. Other residents never see it.")}
      </p>
      <form onSubmit={submit} className="auth-form">
        <label htmlFor="phone">{t(language, "mobile")}</label>
        <input
          id="phone"
          inputMode="tel"
          autoComplete="tel"
          placeholder="+91 00000 00000"
          value={phone}
          onChange={(e) => {
            attempt.current++;
            setChallenge(null);
            setTyped("");
            setPhone(e.target.value);
          }}
        />
        <label htmlFor="otp">{t(language, "code")}</label>
        <div
          className="otp"
          id="otp"
          onClick={() => document.getElementById("otp-input")?.focus()}
        >
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className={typed.length === i ? "current" : ""}>
              {typed[i] || ""}
            </span>
          ))}
        </div>
        <input
          className="otp-hidden"
          id="otp-input"
          aria-label={tr("Six digit code")}
          inputMode="numeric"
          maxLength={6}
          value={typed}
          onChange={(e) => setTyped(e.target.value.replace(/\D/g, ""))}
        />
        {challenge && (
          <button
            className="text-button"
            type="button"
            disabled={remaining > 0 || sending || loading}
            onClick={() => void sendCode()}
          >
            {remaining > 0
              ? `${tr("Resend code in")} 0:${String(remaining).padStart(2, "0")}`
              : tr("Resend code")}
          </button>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary auth-submit" disabled={loading || sending}>
          {loading || sending
            ? tr("Checking…")
            : challenge
              ? t(language, "verify")
              : t(language, "send")}
        </button>
      </form>
      <p className="auth-footer">
        {tr("Location is shared only during an SOS you send.")}
      </p>
    </div>
  );
}

function Registration({
  id,
  onDone,
  language,
  setLanguage,
}: {
  id: string;
  onDone: (profile: Profile) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
}) {
  const [name, setName] = useState("");
  const [phone] = useState(sessionStorage.getItem("safety-watch-phone") || "");
  const [street, setStreet] = useState("Street A");
  const [house, setHouse] = useState("");
  const [role, setRole] = useState<Registration["role"]>("Resident");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (name.trim().length < 2 || street.trim().length < 2 || !house.trim()) {
      setError(tr("Enter your name, street and house number."));
      return;
    }
    const enteredPhone = phone.replace(/\D/g, "");
    if (!/^[0-9]{10,15}$/.test(enteredPhone)) {
      setError(tr("Sign in with your mobile number before registering."));
      return;
    }
    setBusy(true);
    try {
      const profile = await service.register(id, enteredPhone, {
        name: name.trim(),
        street: street.trim(),
        house: house.trim(),
        role,
        language,
      });
      onDone(profile);
    } catch (e) {
      setError(errorMessage(e, "Registration failed."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page registration">
      <div className="eyebrow">{tr("Your neighborhood")}</div>
      <Heading first={tr("Join your")} second={tr("Community")} />
      <p className="muted">
        {tr(
          "Introduce yourself to the people on your street. Your contact details stay private.",
        )}
      </p>
      <form className="stack" onSubmit={submit}>
        <label>
          {t(language, "fullName")}
          <input
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            placeholder={tr("Your name")}
            required
          />
        </label>
        <label>
          {t(language, "street")}
          {custom ? (
            <input
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder={tr("Street name")}
              required
            />
          ) : (
            <select
              value={street}
              onChange={(e) => {
                if (e.target.value === "new") {
                  setCustom(true);
                  setStreet("");
                } else setStreet(e.target.value);
              }}
            >
              <option value="Street A">{tr("Street A")}</option>
              <option value="SIT 23rd">SIT 23rd</option>
              <option value="Street B">{tr("Street B")}</option>
              <option value="new">{tr("Add my street")}</option>
            </select>
          )}
        </label>
        <label>
          {t(language, "house")}
          <input
            value={house}
            maxLength={30}
            onChange={(e) => setHouse(e.target.value)}
            placeholder={tr("House number")}
            required
          />
        </label>
        <label>
          {tr("Preferred language")}
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
          >
            <option value="en">{tr("English")}</option>
            <option value="kn">ಕನ್ನಡ</option>
            <option value="hi">हिन्दी</option>
          </select>
        </label>
        <label>
          {tr("Role")}
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as Registration["role"])}
          >
            <option value="Resident">{tr("Resident")}</option>
            <option value="Emergency volunteer">
              {tr("Emergency volunteer")}
            </option>
            <option value="Senior resident">{tr("Senior resident")}</option>
            <option value="Parent or guardian">
              {tr("Parent or guardian")}
            </option>
          </select>
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          {busy ? tr("Joining…") : tr("Join community")}
        </button>
      </form>
    </div>
  );
}

type PageProps = {
  me: Profile;
  data: Snapshot;
  reload: () => Promise<void>;
  language: Language;
};
function HomePage({ me, data, language }: PageProps) {
  return <Dashboard me={me} data={data} language={language} />;
}

function SosPage({ me, data, reload }: PageProps) {
  const navigate = useNavigate();
  const [share, setShare] = useState(true);
  const [armed, setArmed] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const latest = data.sos.find(
    (s) =>
      s.sender_id === me.id && !["resolved", "cancelled"].includes(s.status),
  );
  const armTimer = useRef<number | undefined>(undefined);
  const send = async () => {
    if (cloudConfigured && pendingSos(me.id)) {
      setError(
        tr(
          "An SOS is already waiting for delivery. Check the delivery banner before sending again.",
        ),
      );
      return;
    }
    if (!armed) {
      setArmed(true);
      armTimer.current = window.setTimeout(() => setArmed(false), 4000);
      return;
    }
    clearTimeout(armTimer.current);
    setArmed(false);
    if (cloudConfigured) {
      try {
        queueSos({
          id: crypto.randomUUID(),
          queuedAt: Date.now(),
          payload: {
            sender_id: me.id,
            street: me.street,
            status: "active",
            location_enabled: share,
          },
        });
      } catch {
        setError(
          tr(
            "Your browser could not save the retry request. Please call 112 or try again.",
          ),
        );
      }
      return;
    }
    setSending(true);
    try {
      const sos = await service.addSos({
        sender_id: me.id,
        street: me.street,
        status: "active",
        location_enabled: share,
      });
      await reload();
      navigate(`/sos/${sos.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send SOS.");
    } finally {
      setSending(false);
    }
  };
  return (
    <div className="page sos-page">
      <div className="subheader">
        <Back />
        <span>{tr("Nothing is sent until you tap twice")}</span>
      </div>
      <Heading first={tr("Emergency")} second={tr("SOS")} />
      {latest ? (
        <Link className="primary" to={`/sos/${latest.id}`}>
          {tr("View your active SOS")}
        </Link>
      ) : (
        <div className="sos-ring">
          <button
            className="sos-button"
            disabled={sending}
            onClick={() => void send()}
          >
            {armed ? tr("TAP AGAIN") : tr("SOS")}
          </button>
        </div>
      )}
      {armed && (
        <p role="alert" className="center error">
          {tr("Tap again within 4 seconds to send.")}
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="sos-bottom">
        <h2>{tr("If nobody responds")}</h2>
        <p>{tr("1 · Nearby emergency volunteers")}</p>
        <p>{tr("2 · Street administrators")}</p>
        <p>{tr("3 · Community administrators")}</p>
      </div>
      <div className="sos-actions">
        <a className="primary" href="tel:112">
          {tr("Call 112")}
        </a>
        <label className="secondary share-toggle">
          <input
            type="checkbox"
            checked={share}
            onChange={(e) => setShare(e.target.checked)}
          />
          {tr("Share location")}
        </label>
      </div>
    </div>
  );
}

function SosDetail({ me, data, reload }: PageProps) {
  const { id } = useParams();
  const sos = data.sos.find((s) => s.id === id);
  const [confirm, setConfirm] = useState(false);
  const [geoError, setGeoError] = useState("");
  const sender = data.profiles.find((p) => p.id === sos?.sender_id);
  const location = data.locations.find((l) => l.sos_id === id);
  const mine = sos?.sender_id === me.id;
  useEffect(() => {
    if (
      !sos ||
      !mine ||
      !sos.location_enabled ||
      ["resolved", "cancelled"].includes(sos.status) ||
      !navigator.geolocation
    )
      return;
    let last = 0;
    const watch = navigator.geolocation.watchPosition(
      (position) => {
        if (Date.now() - last < 5000) return;
        last = Date.now();
        void service
          .updateLocation(
            sos.id,
            me.id,
            position.coords.latitude,
            position.coords.longitude,
          )
          .catch(() => setGeoError(tr("Could not update location.")));
      },
      () =>
        setGeoError(
          tr("Location permission denied. Your SOS is still active."),
        ),
      { enableHighAccuracy: true, maximumAge: 3000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [sos?.id, sos?.status, sos?.location_enabled, mine, me.id]);
  if (!sos)
    return (
      <div className="page">
        <Back />
        <Empty
          title={tr("SOS unavailable")}
          detail="This request may have ended."
        />
      </div>
    );
  const change = async (status: Sos["status"]) => {
    await service.updateSos(sos.id, { status });
    if (!mine) await service.respond(sos.id, me.id, status);
    if (status === "resolved" || status === "cancelled")
      await service.notify(
        sos.sender_id,
        "SOS ended",
        `Status: ${status.replace("_", " ")}`,
      );
    await reload();
  };
  return (
    <div className="page detail-page">
      <div className="subheader">
        <Back />
        <span>{tr("Emergency request")}</span>
      </div>
      <Heading
        first={mine ? tr("Your emergency") : `${displayName(sender)} needs`}
        second={tr("Help")}
      />
      <div className="status-card">
        <span className="severity critical">{tr("SOS")}</span>
        <h2>{sos.status.replace("_", " ")}</h2>
        <p>
          {sender?.street} {tr("· House")} {sender?.house} ·{" "}
          {since(sos.created_at)}
        </p>
      </div>
      {location ? (
        <>
          <LocationMap lat={location.lat} lng={location.lng} />
          <a
            className="secondary"
            target="_blank"
            rel="noreferrer"
            href={`https://www.google.com/maps?q=${location.lat},${location.lng}`}
          >
            {tr("Open in maps")}
          </a>
        </>
      ) : (
        <p className="muted">
          {sos.location_enabled
            ? tr("Waiting for live location…")
            : tr("Location was not shared.")}
        </p>
      )}
      {geoError && (
        <p role="alert" className="error">
          {geoError}
        </p>
      )}
      <div className="responses">
        <h2>{tr("Response")}</h2>
        {data.community.sos_escalations
          .filter((entry) => entry.sos_id === id)
          .map((entry) => (
            <p key={entry.id}>
              {tr("Escalation")} {entry.stage} {tr("· Reminder sent")}
            </p>
          ))}
        {data.responses
          .filter((r) => r.sos_id === id)
          .map((r) => (
            <p key={r.id}>
              {displayName(data.profiles.find((p) => p.id === r.responder_id))}{" "}
              · {r.status.replace("_", " ")}
            </p>
          ))}
        {!data.responses.some((r) => r.sos_id === id) && (
          <p>{tr("No one has responded yet.")}</p>
        )}
      </div>
      {!["resolved", "cancelled"].includes(sos.status) && (
        <div className="stack">
          {mine ? (
            <>
              <button className="secondary" onClick={() => setConfirm(true)}>
                {confirm ? tr("Tap again to cancel SOS") : tr("Cancel SOS")}
              </button>
              {confirm && (
                <button
                  className="danger"
                  onClick={() => void change("cancelled")}
                >
                  {tr("Confirm cancellation")}
                </button>
              )}
            </>
          ) : (
            <>
              <button
                className="primary"
                onClick={() => void change("acknowledged")}
              >
                {tr("Acknowledge")}
              </button>
              <button
                className="secondary"
                onClick={() => void change("help_arranged")}
              >
                {tr("Help arranged")}
              </button>
              <button
                className="secondary"
                onClick={() => void change("in_progress")}
              >
                {tr("In progress")}
              </button>
              <button
                className="secondary"
                onClick={() => void change("resolved")}
              >
                {tr("Resolved")}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function AlertsPage({ me, data, language }: PageProps) {
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    if (searchOpen) document.getElementById("alert-search")?.focus();
  }, [searchOpen]);
  const alerts = data.alerts.filter(
    (a) =>
      (a.status === "published" || a.author_id === me.id || isAdmin(me)) &&
      (filter === "All" ||
        a.category.toLowerCase().includes(filter.toLowerCase())) &&
      `${a.title} ${a.description}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div className="page alerts-page">
      <div className="topline">
        <span>
          {data.profiles
            .map((p) => p.street)
            .filter((s, i, a) => a.indexOf(s) === i)
            .join(" · ") || me.street}
        </span>
        <div>
          <button
            className="round outline"
            aria-label={tr("Search alerts")}
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((open) => !open)}
          >
            <Search />
          </button>
          <Link
            className="round outline"
            aria-label={tr("Notifications")}
            to="/notifications"
          >
            <Bell />
          </Link>
        </div>
      </div>
      <Heading first={tr("Community")} second={t(language, "alerts")} />
      {searchOpen && (
        <input
          id="alert-search"
          className="search-field"
          placeholder={tr("Search alerts")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      <div className="filter-row">
        {["All", "Security", "Fire", "Water"].map((value) => (
          <Pill
            key={value}
            active={filter === value}
            onClick={() => setFilter(value)}
          >
            {value}
          </Pill>
        ))}
      </div>
      <div className="alert-list">
        {alerts.map((alert, i) => (
          <Link
            className={`alert-card ${i === 0 ? "first" : ""}`}
            key={alert.id}
            to={`/alert/${alert.id}`}
          >
            <div>
              <span className={`severity ${alert.severity.toLowerCase()}`}>
                {alert.severity}
              </span>
              <small>{alert.category}</small>
            </div>
            <h2>{alert.title}</h2>
            <div>
              <small>{since(alert.created_at)}</small>
              <small>
                {alert.status === "pending" ? tr("Under review") : alert.status}
              </small>
            </div>
          </Link>
        ))}
        {!alerts.length && (
          <Empty
            title={tr("No alerts yet")}
            detail="Share a concern to keep your community informed."
          />
        )}
      </div>
      <Link
        className="floating-add round white"
        to="/alerts/new"
        aria-label={tr("Create alert")}
      >
        <Plus size={28} />
      </Link>
    </div>
  );
}

function NewAlert({ me, reload }: PageProps) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [category, setCategory] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const severity = severityFor(category);
  const submit = async () => {
    if (busy) return;
    if (!title.trim() || !description.trim()) {
      setError(tr("Add a title and details."));
      return;
    }
    setBusy(true);
    try {
      const image_path = photo ? await service.uploadPhoto(photo, me.id) : null;
      await service.addAlert({
        image_path,
        author_id: me.id,
        category,
        title: title.trim(),
        description: description.trim(),
        severity,
        status: severity === "Critical" ? "published" : "pending",
      });
      await reload();
      navigate("/alerts");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not publish alert.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page new-alert">
      <div className="subheader">
        <Back />
        <span>
          {tr("Step")} {step} {tr("of 3")}
        </span>
      </div>
      {step === 1 ? (
        <>
          <Heading first={tr("Choose a")} second={tr("Category")} />
          <p className="muted">
            {tr("Pick the closest match. The dot shows the usual severity.")}
          </p>
          <div className="category-grid">
            {categories.map((item) => (
              <button
                key={item}
                className={`category-tile ${category === item ? "selected" : ""}`}
                onClick={() => setCategory(item)}
              >
                <span className={`dot ${severityFor(item).toLowerCase()}`} />
                {item}
                {category === item && <Check size={18} />}
              </button>
            ))}
          </div>
          <p className="muted">
            {tr(
              "Choose the closest category. A safety volunteer can review the details you share.",
            )}
          </p>
          <button
            className="primary bottom-action"
            disabled={!category}
            onClick={() => setStep(2)}
          >
            {tr("Continue")}
          </button>
        </>
      ) : step === 2 ? (
        <>
          <Heading first={tr("Describe the")} second={tr("Incident")} />
          <div className="stack">
            <label>
              {tr("Title")}
              <input
                value={title}
                maxLength={120}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={tr("What happened?")}
              />
            </label>
            <label>
              {tr("Details")}
              <textarea
                value={description}
                maxLength={2000}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={tr("Add details that would help neighbors")}
                rows={6}
              />
            </label>
            <label>
              {tr("Photo (optional)")}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setPhoto(e.target.files?.[0] || null)}
              />
            </label>
            {photo && (
              <p className="muted">
                {photo.name}{" "}
                <button className="text-button" onClick={() => setPhoto(null)}>
                  {tr("Remove photo")}
                </button>
              </p>
            )}
            <button
              className="primary"
              disabled={!title.trim() || !description.trim()}
              onClick={() => setStep(3)}
            >
              {tr("Review alert")}
            </button>
          </div>
        </>
      ) : (
        <>
          <Heading first={tr("Review your")} second={tr("Alert")} />
          <div className="alert-card first">
            <span className={`severity ${severity.toLowerCase()}`}>
              {severity}
            </span>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          <div className="suggestion">
            <b>{tr("Safety guidance")}</b>
            <p>
              {category === "Fire"
                ? tr(
                    "Move away from the area and call emergency services if needed.",
                  )
                : tr(
                    "Share only details you can confirm. Keep a safe distance.",
                  )}
            </p>
          </div>
          <p className="muted">
            {severity === "Critical"
              ? tr("Critical alerts publish immediately.")
              : tr("This alert will go to admin review.")}
          </p>
          {error && <p className="error">{error}</p>}
          <button
            className="primary"
            disabled={busy}
            onClick={() => void submit()}
          >
            {busy ? tr("Publishing…") : tr("Publish alert")}
          </button>
        </>
      )}
    </div>
  );
}

function AlertDetail({ me, data, reload }: PageProps) {
  const { id } = useParams();
  const alert = data.alerts.find((a) => a.id === id);
  if (!alert)
    return (
      <div className="page">
        <Back />
        <Empty
          title={tr("Alert not found")}
          detail="It may have been removed."
        />
      </div>
    );
  return (
    <div className="page detail-page">
      <Back />
      <div className="spacer" />
      <span className={`severity ${alert.severity.toLowerCase()}`}>
        {alert.severity}
      </span>
      <Heading first={alert.category} second={tr("Alert")} />
      <h2>{alert.title}</h2>
      <p>{alert.description}</p>
      <ReportAction me={me} targetType="alert" targetId={alert.id} />
      {alert.image_path && (
        <Photo path={alert.image_path} kind="alert" alt="Alert photo" />
      )}
      <p className="muted">
        {since(alert.created_at)} · {alert.status}
      </p>
      <div className="suggestion">
        <b>{tr("Safety guidance")}</b>
        <p>
          {tr(
            "Keep a safe distance, check official guidance, and call 112 if there is immediate danger.",
          )}
        </p>
      </div>
      {isAdmin(me) && alert.status === "pending" && (
        <button
          className="primary"
          onClick={async () => {
            await service.updateAlert(alert.id, { status: "published" });
            await reload();
          }}
        >
          {tr("Approve alert")}
        </button>
      )}
    </div>
  );
}

function ChatsPage({ me, data }: PageProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const contacts = data.profiles
    .filter((p) => p.id !== me.id)
    .map((profile) => ({
      profile,
      messages: data.messages
        .filter((m) => m.chat_id === chatId(me.id, profile.id))
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    }))
    .filter(
      ({ profile, messages }) =>
        messages.length &&
        (filter === "All" || profile.street === filter) &&
        profile.name.toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      b.messages[0].created_at.localeCompare(a.messages[0].created_at),
    );
  return (
    <div className="page chats-page">
      <div className="topline">
        <span>{tr("Phone numbers stay hidden")}</span>
        <Link
          className="round white"
          to="/directory"
          aria-label={tr("Start chat")}
        >
          <Plus />
        </Link>
      </div>
      <Heading first={tr("Private")} second={tr("Chats")} />
      <input
        className="search-field"
        placeholder={tr("Search chats")}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="filter-row">
        {["All", ...new Set(data.profiles.map((p) => p.street))].map(
          (value) => (
            <Pill
              key={value}
              active={filter === value}
              onClick={() => setFilter(value)}
            >
              {value}
            </Pill>
          ),
        )}
      </div>
      {contacts.length ? (
        <div className="chat-list">
          {contacts.map(({ profile, messages }) => {
            const unread = messages.filter(
              (m) => m.recipient_id === me.id && !m.read_at,
            ).length;
            return (
              <Link
                key={profile.id}
                className="chat-row"
                to={`/chat/${profile.id}`}
              >
                <Avatar name={profile.name} />
                <span>
                  <b>{profile.name}</b>
                  <small>
                    {profile.street} {tr("· House")} {profile.house}
                  </small>
                  <em>{messages[0].body}</em>
                </span>
                <span className="chat-meta">
                  <small>
                    {new Date(messages[0].created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </small>
                  {unread > 0 && <b>{unread}</b>}
                </span>
              </Link>
            );
          })}
        </div>
      ) : (
        <Empty
          title={tr("No chats yet")}
          detail="Open Directory to start a private conversation."
        />
      )}
    </div>
  );
}

function ChatPage({ me, data, reload }: PageProps) {
  const { id } = useParams();
  const other = data.profiles.find((p) => p.id === id);
  const [body, setBody] = useState("");
  const [sendError, setSendError] = useState("");
  const [sending, setSending] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const chat = id ? chatId(me.id, id) : "";
  const blocked = data.blocks.some(
    (b) => b.blocker_id === me.id && b.blocked_id === id,
  );
  const messages = data.messages
    .filter((m) => m.chat_id === chat)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (chat) void service.readChat(chat, me.id).then(reload);
  }, [chat, me.id, messages.length]);
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);
  if (!other)
    return (
      <div className="page">
        <Back />
        <Empty
          title={tr("Member not found")}
          detail="This person may have left."
        />
      </div>
    );
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim() || sending || blocked) return;
    setSending(true);
    setSendError("");
    try {
      await service.sendMessage({
        chat_id: chat,
        sender_id: me.id,
        recipient_id: other.id,
        body: body.trim(),
        kind: "text",
      });
      setBody("");
      await reload();
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : "Message could not be sent.",
      );
    } finally {
      setSending(false);
    }
  };
  const sendPhoto = async (file?: File) => {
    if (!file || sending || blocked) return;
    setSending(true);
    setSendError("");
    try {
      const path = await service.uploadPhoto(file, me.id, other.id);
      await service.sendMessage({
        chat_id: chat,
        sender_id: me.id,
        recipient_id: other.id,
        body: path,
        kind: "image",
      });
      await reload();
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : "Photo could not be sent.",
      );
    } finally {
      setSending(false);
      if (photoInput.current) photoInput.current.value = "";
    }
  };
  const share = () =>
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await service.sendMessage({
          chat_id: chat,
          sender_id: me.id,
          recipient_id: other.id,
          body: `${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`,
          kind: "location",
        });
        await reload();
      },
      () => alert("Location permission was denied."),
    );
  return (
    <div className="chat-page">
      <header className="chat-header">
        <Back />
        <Avatar name={other.name} />
        <div>
          <b>{other.name}</b>
          <small>
            {other.street} {tr("· House")} {other.house}
          </small>
        </div>
        <button
          className="round white"
          aria-label={tr("Call")}
          disabled={blocked}
          onClick={() => navigate(`/call/${other.id}`)}
        >
          <Phone size={21} />
        </button>
      </header>
      <main className="message-scroll">
        <ConversationControls
          me={me}
          other={other}
          data={data}
          reload={reload}
        />
        {blocked && (
          <p role="status" className="muted">
            {tr(
              "You blocked this member. Unblock them in Privacy and safety to resume this conversation.",
            )}
          </p>
        )}
        <p className="chat-privacy">
          {tr("Today · Your number is hidden in this chat")}
        </p>
        {messages.map((message) => (
          <div
            key={message.id}
            className={`bubble-wrap ${message.sender_id === me.id ? "out" : "in"}`}
          >
            <div className="bubble">
              {message.kind === "image" ? (
                <Photo path={message.body} kind="chat" />
              ) : message.kind === "location" ? (
                <a
                  href={`https://www.google.com/maps?q=${message.body}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {tr("📍 View shared location")}
                </a>
              ) : (
                message.body
              )}
            </div>
            <small>
              {new Date(message.created_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
              {message.sender_id === me.id && message.read_at
                ? tr("· Read")
                : ""}
            </small>
          </div>
        ))}
        <div ref={bottom} />
        {sendError && (
          <p role="alert" className="error">
            {sendError}
          </p>
        )}
      </main>
      <form className="composer" onSubmit={(e) => void send(e)}>
        <input
          ref={photoInput}
          type="file"
          aria-label={tr("Attach photo")}
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => void sendPhoto(e.target.files?.[0])}
        />
        <button
          type="button"
          aria-label={tr("Send photo")}
          disabled={sending || blocked}
          onClick={() => photoInput.current?.click()}
        >
          <ImagePlus size={20} />
        </button>
        <button
          type="button"
          aria-label={tr("Share location")}
          onClick={share}
          disabled={blocked}
        >
          <Plus />
        </button>
        <input
          aria-label={tr("Message")}
          disabled={blocked}
          placeholder={tr("Message")}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <button
          className="round white"
          aria-label={tr("Send message")}
          disabled={sending || blocked}
        >
          <Send size={20} />
        </button>
      </form>
    </div>
  );
}

function waitForIceGathering(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      pc.removeEventListener("icegatheringstatechange", check);
      resolve();
    };
    const check = () => {
      if (pc.iceGatheringState === "complete") done();
    };
    const timer = window.setTimeout(done, 2500);
    pc.addEventListener("icegatheringstatechange", check);
  });
}

function CallPage({ me, data }: PageProps) {
  const { id: otherId } = useParams();
  const route = useLocation();
  const navigate = useNavigate();
  const offer = (route.state as { offer?: CallSignal } | null)?.offer;
  const other = data.profiles.find((p) => p.id === otherId);
  const callId = useRef(offer?.id || crypto.randomUUID());
  const peer = useRef<RTCPeerConnection | null>(null);
  const localStream = useRef<MediaStream | null>(null);
  const remoteAudio = useRef<HTMLAudioElement>(null);
  const queuedCandidates = useRef<RTCIceCandidateInit[]>([]);
  const [status, setStatus] = useState(offer ? "Connecting…" : "Calling…");
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const finished = useRef(false);
  const callerId = offer?.from || me.id;
  const calleeId = offer?.to || otherId || "";
  const record = (value: string) =>
    service
      .recordCall(callId.current, callerId, calleeId, value, me.id)
      .catch(() => {});
  const callStatus = useRef(status);
  callStatus.current = status;
  useEffect(() => {
    if (status !== "Connected") return;
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [status]);
  useEffect(() => {
    if (!otherId || !other) return;
    let disposed = false;
    const blocked = data.blocks.some(
      (b) => b.blocker_id === me.id && b.blocked_id === otherId,
    );
    if (blocked) {
      setStatus("Unblock this member before calling.");
      return;
    }
    const timeout = window.setTimeout(() => {
      if (finished.current || callStatus.current === "Connected") return;
      setStatus("No answer");
      void record("missed");
      finished.current = true;
      peer.current?.close();
      localStream.current?.getTracks().forEach((track) => track.stop());
      void signaler.send({
        id: callId.current,
        from: me.id,
        to: otherId,
        type: "end",
      });
    }, 45000);
    const flushCandidates = async () => {
      const pc = peer.current;
      if (!pc?.remoteDescription) return;
      const pending = queuedCandidates.current.splice(0);
      for (const candidate of pending) {
        try {
          await pc.addIceCandidate(candidate);
        } catch {
          // A candidate can expire while a call is ending.
        }
      }
    };
    const start = async () => {
      try {
        if (!offer) await record("ringing");
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        if (disposed) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStream.current = stream;
        const iceServers: RTCIceServer[] = [
          { urls: "stun:stun.l.google.com:19302" },
        ];
        if (supabase) {
          const relay = await supabase.functions.invoke("turn-credentials");
          if (relay.error || !Array.isArray(relay.data?.iceServers)) {
            setStatus(
              tr("Private call relay unavailable; trying a direct connection."),
            );
          } else {
            iceServers.push(...relay.data.iceServers);
          }
        }
        const pc = new RTCPeerConnection({ iceServers });
        peer.current = pc;
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));
        pc.ontrack = (event) => {
          if (remoteAudio.current)
            remoteAudio.current.srcObject = event.streams[0];
        };
        pc.onicecandidate = (event) => {
          if (event.candidate)
            void signaler.send({
              id: callId.current,
              from: me.id,
              to: otherId,
              type: "candidate",
              candidate: event.candidate.toJSON(),
            });
        };
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === "connected") {
            setStatus("Connected");
            void record("connected");
          }
          if (pc.connectionState === "failed") {
            setStatus("Could not connect");
            void record("failed");
          }
        };
        if (offer?.sdp) {
          await pc.setRemoteDescription(offer.sdp);
          await flushCandidates();
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await waitForIceGathering(pc);
          await signaler.send({
            id: callId.current,
            from: me.id,
            to: otherId,
            type: "answer",
            sdp: pc.localDescription?.toJSON() || answer,
          });
        } else {
          const createdOffer = await pc.createOffer();
          await pc.setLocalDescription(createdOffer);
          await waitForIceGathering(pc);
          await signaler.send({
            id: callId.current,
            from: me.id,
            to: otherId,
            type: "offer",
            sdp: pc.localDescription?.toJSON() || createdOffer,
          });
        }
        await flushCandidates();
      } catch (e) {
        void record("failed");
        peer.current?.close();
        localStream.current?.getTracks().forEach((track) => track.stop());
        setStatus(e instanceof Error ? e.message : "Microphone unavailable");
      }
    };
    void start();
    const unsubscribe = signaler.subscribe((signal) => {
      if (signal.id !== callId.current || signal.to !== me.id) return;
      if (signal.type === "answer" && signal.sdp && peer.current)
        void peer.current
          .setRemoteDescription(signal.sdp)
          .then(flushCandidates)
          .catch(() => setStatus("Could not connect"));
      if (signal.type === "candidate" && signal.candidate) {
        if (peer.current?.remoteDescription)
          void peer.current.addIceCandidate(signal.candidate).catch(() => {});
        else queuedCandidates.current.push(signal.candidate);
      }
      if (
        signal.type === "end" ||
        signal.type === "reject" ||
        signal.type === "busy"
      ) {
        void record(
          signal.type === "end"
            ? "ended"
            : signal.type === "busy"
              ? "busy"
              : "declined",
        );
        setStatus(
          signal.type === "end"
            ? "Call ended"
            : signal.type === "busy"
              ? "Member is busy"
              : "Call declined",
        );
        peer.current?.close();
        localStream.current?.getTracks().forEach((t) => t.stop());
        finished.current = true;
      }
    });
    return () => {
      disposed = true;
      clearTimeout(timeout);
      unsubscribe();
      peer.current?.close();
      localStream.current?.getTracks().forEach((t) => t.stop());
      if (!finished.current) void record("ended");
      if (!finished.current)
        void signaler.send({
          id: callId.current,
          from: me.id,
          to: otherId,
          type: "end",
        });
    };
  }, [me.id, otherId]);
  if (!other)
    return (
      <div className="page">
        <Back />
        <Empty title={tr("Member not found")} detail="The call cannot start." />
      </div>
    );
  const end = () => {
    finished.current = true;
    void record("ended");
    void signaler.send({
      id: callId.current,
      from: me.id,
      to: other.id,
      type: "end",
    });
    peer.current?.close();
    localStream.current?.getTracks().forEach((t) => t.stop());
    navigate(`/chat/${other.id}`);
  };
  const toggleMute = () => {
    const next = !muted;
    localStream.current?.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
    setMuted(next);
  };
  const toggleSpeaker = async () => {
    const next = !speaker;
    if (remoteAudio.current) remoteAudio.current.muted = !next;
    setSpeaker(next);
  };
  return (
    <div className="call-page">
      <div className="subheader">
        <Back />
        <span>
          {tr("Internet call ·")}
          {status === "Connected" ? tr("Good connection") : status}
        </span>
      </div>
      <div className="call-identity">
        <div className="call-ring">
          <Avatar name={other.name} size="large" />
        </div>
        <h1>{other.name}</h1>
        <p>
          {other.street} {tr("· House")} {other.house}
        </p>
        <h2>
          {status}
          {status === "Connected" &&
            ` · ${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`}
        </h2>
      </div>
      <div className="call-controls">
        <button onClick={toggleMute}>
          <span>{muted ? <MicOff /> : <Mic />}</span>
          {tr("Mute")}
        </button>
        <button onClick={() => void toggleSpeaker()}>
          <span>{speaker ? <Volume2 /> : <VolumeX />}</span>
          {tr("Speaker")}
        </button>
        <button onClick={end}>
          <span className="end">
            <Phone />
          </span>
          {tr("End")}
        </button>
      </div>
      <p className="call-footer">
        {tr("Calls need internet and are not recorded.")}
      </p>
      <audio ref={remoteAudio} autoPlay playsInline />
    </div>
  );
}

function DirectoryPage({ me, data, language }: PageProps) {
  const [query, setQuery] = useState("");
  const people = data.profiles.filter(
    (p) =>
      p.id !== me.id &&
      p.approved &&
      `${p.name} ${p.street} ${p.house}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <div className="page">
      <div className="topline">
        <span>{tr("Community members")}</span>
        <Link
          className="round outline"
          to="/settings"
          aria-label={tr("Settings")}
        >
          <SettingsIcon />
        </Link>
      </div>
      <Heading first={tr("Member")} second={t(language, "directory")} />
      <input
        className="search-field"
        placeholder={tr("Search members")}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {people.length ? (
        <div className="member-list">
          {people.map((p) => (
            <div key={p.id} className="member-row">
              <Avatar name={p.name} />
              <div>
                <b>{p.name}</b>
                <small>
                  {p.street} {tr("· House")} {p.house}
                </small>
                <small>{p.role}</small>
              </div>
              <Link
                className="round white"
                to={`/chat/${p.id}`}
                aria-label={`Chat with ${p.name}`}
              >
                <MessageCircle size={20} />
              </Link>
            </div>
          ))}
        </div>
      ) : (
        <Empty
          title={tr("No other members yet")}
          detail="People will appear here after they register."
        />
      )}
    </div>
  );
}

function NotificationsPage({ me, data, reload }: PageProps) {
  const notices = data.notices.filter((n) => n.user_id === me.id);
  return (
    <div className="page">
      <Back />
      <div className="spacer" />
      <Heading first={tr("Your")} second={tr("Notifications")} />
      {notices.length ? (
        notices.map((n) => (
          <button
            className={`notice ${n.read_at ? "" : "unread"}`}
            key={n.id}
            onClick={async () => {
              await service.readNotice(n.id);
              await reload();
            }}
          >
            <b>{n.title}</b>
            <span>{n.body}</span>
            <small>{since(n.created_at)}</small>
          </button>
        ))
      ) : (
        <Empty title={tr("All clear")} detail="Updates will appear here." />
      )}
    </div>
  );
}

function HelpPage({ me, data, reload }: PageProps) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    await service.addHelp(me.id, title.trim(), body.trim());
    setAdding(false);
    setTitle("");
    setBody("");
    await reload();
  };
  return (
    <div className="page">
      <div className="topline">
        <span>{tr("Neighbors helping neighbors")}</span>
        <button
          className="round white"
          aria-label={tr("New help request")}
          onClick={() => setAdding(true)}
        >
          <Plus />
        </button>
      </div>
      <Heading first={tr("Help")} second={tr("Requests")} />
      {adding && (
        <form className="stack" onSubmit={(e) => void submit(e)}>
          <label>
            {tr("What do you need?")}
            <input
              placeholder={tr("What do you need?")}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              minLength={2}
              maxLength={120}
            />
          </label>
          <label>
            {tr("Helpful details")}
            <textarea
              placeholder={tr("Details")}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
              minLength={2}
              maxLength={2000}
            />
          </label>
          <button className="primary">{tr("Share request")}</button>
        </form>
      )}
      {data.help.length ? (
        data.help.map((h) => (
          <div className="simple-card" key={h.id}>
            <b>{h.title}</b>
            <p>{h.body}</p>
            <small>
              {displayName(data.profiles.find((p) => p.id === h.author_id))} ·{" "}
              {h.status}
            </small>
            {h.author_id === me.id && h.status === "open" && (
              <button
                className="text-button"
                onClick={async () => {
                  await service.updateHelp(h.id, "closed");
                  await reload();
                }}
              >
                {tr("Mark closed")}
              </button>
            )}
          </div>
        ))
      ) : (
        <Empty
          title={tr("No help requests")}
          detail="Ask your community for help when you need it."
        />
      )}
    </div>
  );
}

function SafetyPage({ me, data }: PageProps) {
  const active = data.sos.filter(
    (s) =>
      !["resolved", "cancelled"].includes(s.status) &&
      (s.street === me.street ||
        me.role === "Emergency volunteer" ||
        isAdmin(me)),
  );
  return (
    <div className="page">
      <div className="eyebrow">{tr("Stay prepared")}</div>
      <Heading first={tr("Community")} second={tr("Safety")} />
      <p className="muted">
        {tr("Reminders escalate every")} {data.escalationSeconds}{" "}
        {tr("seconds while an authorized member has the app open.")}
      </p>
      <Link className="feature-link red" to="/sos">
        <Shield />
        {tr("Emergency SOS")}
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/alerts">
        <AlertTriangle />
        {tr("Community alerts")}
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/help">
        <Users />
        {tr("Help requests")}
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/escort">
        <Users />
        {tr("Walk together · Escort requests")}
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/child-safety">
        <Shield />
        {tr("Restricted child-safety reports")}
        <ChevronRight />
      </Link>
      <h2 className="section-title">{tr("Active SOS")}</h2>
      {active.length ? (
        active.map((s) => (
          <Link className="simple-card" key={s.id} to={`/sos/${s.id}`}>
            <b>
              {displayName(data.profiles.find((p) => p.id === s.sender_id))}
            </b>
            <p>
              {s.street} · {s.status.replace("_", " ")}
            </p>
          </Link>
        ))
      ) : (
        <p className="muted">{tr("No active requests.")}</p>
      )}
    </div>
  );
}
function CommunityPage() {
  return (
    <div className="page">
      <div className="eyebrow">{tr("Stay connected")}</div>
      <Heading first={tr("Your")} second={tr("Community")} />
      <Link className="feature-link" to="/announcements">
        <Bell />
        {tr("Announcements")}
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/chats">
        <MessageCircle />
        {tr("Private chats")}
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/call-history">
        <Phone />
        {tr("Call history")}
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/directory">
        <Users />
        {tr("Member directory")}
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/help">
        <Shield />
        {tr("Help requests")}
        <ChevronRight />
      </Link>
    </div>
  );
}
function ExplorePage() {
  return (
    <div className="page">
      <div className="eyebrow">{tr("Around you")}</div>
      <Heading first={tr("Explore your")} second={tr("Neighborhood")} />
      <Link className="feature-link" to="/alerts">
        <AlertTriangle />
        {tr("Alerts")}
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/hazards">
        <MapPin />
        {tr("Hazard map")}
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/lost-found">
        <Search />
        {tr("Lost and found")}
        <ChevronRight />
      </Link>
    </div>
  );
}
function UtilitiesPage() {
  return (
    <div className="page">
      <div className="eyebrow">{tr("Useful services")}</div>
      <Heading first={tr("Daily")} second={tr("Utilities")} />
      <Link className="feature-link" to="/water">
        <Droplet />
        {tr("Water supply")}
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/cctv">
        <Shield />
        {tr("CCTV registry")}
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/directory">
        <BookOpen />
        {tr("Directory")}
        <ChevronRight />
      </Link>
    </div>
  );
}
function MorePage() {
  return (
    <div className="page">
      <div className="eyebrow">{tr("Find what you need")}</div>
      <Heading first={tr("More")} second={tr("Services")} />
      <h2 className="section-title">{tr("People and updates")}</h2>
      <Link className="feature-link" to="/directory">
        <BookOpen />
        {tr("Directory")}
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/announcements">
        <Bell />
        {tr("Announcements")}
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/help">
        <Users />
        {tr("Help requests")}
        <ChevronRight />
      </Link>
      <h2 className="section-title">{tr("Around the neighborhood")}</h2>
      <Link className="feature-link" to="/explore">
        <MapPin />
        {tr("Hazards and lost items")}
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/utilities">
        <Droplet />
        {tr("Water and cameras")}
        <ChevronRight />
      </Link>
      <h2 className="section-title">{tr("Your account")}</h2>
      <Link className="feature-link" to="/settings">
        <SettingsIcon />
        {tr("Settings and accessibility")}
        <ChevronRight />
      </Link>
    </div>
  );
}

function SettingsPage({
  me,
  reload,
  language,
  setLanguage,
  theme,
  setTheme,
  textSize,
  setTextSize,
  autoFill,
  setAutoFill,
  signOut,
}: PageProps & {
  setLanguage: (v: Language) => void;
  theme: string;
  setTheme: (v: string) => void;
  textSize: string;
  setTextSize: (v: string) => void;
  autoFill: boolean;
  setAutoFill: (v: boolean) => void;
  signOut: () => void;
}) {
  const [resetWord, setResetWord] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [resetMessage, setResetMessage] = useState("");
  const clearActivity = async () => {
    if (!supabase || resetWord !== "CLEAR" || resetBusy) return;
    setResetBusy(true);
    setResetMessage("");
    try {
      const { error } = await supabase.rpc("clear_demo_activity");
      if (error) throw error;
      setResetWord("");
      setResetMessage(tr("Demo activity cleared."));
      await reload();
    } catch (error) {
      setResetMessage(errorMessage(error, "Could not clear demo activity."));
    } finally {
      setResetBusy(false);
    }
  };
  return (
    <div className="page">
      <div className="subheader">
        <Back />
        <span>{tr("Preferences")}</span>
      </div>
      <Heading first={tr("Your")} second={tr("Settings")} />
      <Link className="feature-link" to="/check">
        <Check />
        {tr("Pre-demo self-check")}
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/more">
        <Compass />
        {tr("More community tools")}
        <ChevronRight />
      </Link>
      <div className="settings-card">
        <Avatar name={me.name} />
        <div>
          <b>{me.name}</b>
          <small>
            {me.street} {tr("· House")} {me.house}
          </small>
          <small>{me.role}</small>
        </div>
      </div>
      <label className="setting-row">
        {tr("Language")}
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value as Language)}
        >
          <option value="en">{tr("English")}</option>
          <option value="kn">ಕನ್ನಡ</option>
          <option value="hi">हिन्दी</option>
        </select>
      </label>
      <label className="setting-row">
        {tr("Theme")}
        <select value={theme} onChange={(e) => setTheme(e.target.value)}>
          <option value="dark">{tr("Dark")}</option>
          <option value="light">{tr("Light")}</option>
        </select>
      </label>
      <label className="setting-row">
        {tr("Text size")}
        <select value={textSize} onChange={(e) => setTextSize(e.target.value)}>
          <option value="1">{tr("Standard")}</option>
          <option value="1.25">{tr("Large")}</option>
          <option value="1.5">{tr("Extra large")}</option>
        </select>
      </label>
      <label className="setting-row">
        {tr("Auto-fill demo code")}
        <input
          type="checkbox"
          checked={autoFill}
          onChange={(e) => setAutoFill(e.target.checked)}
        />
      </label>
      <p className="muted">
        {tr("Demo SMS codes are displayed in this app and are not secure.")}
      </p>
      {isAdmin(me) && (
        <Link className="feature-link" to="/admin">
          {tr("Community administration")}
          <ChevronRight />
        </Link>
      )}
      {isAdmin(me) && (
        <Link className="feature-link" to="/members">
          <Users />
          {tr("Manage members")}
          <ChevronRight />
        </Link>
      )}
      {cloudConfigured && me.admin_role === "community_admin" && (
        <details className="cloud-auth-code">
          <summary>{tr("Clear demo activity")}</summary>
          <p className="muted">
            {tr(
              "Deletes alerts, SOS, chats and community posts. Member accounts stay registered.",
            )}
          </p>
          <label>
            {tr("Type CLEAR to confirm")}
            <input
              value={resetWord}
              onChange={(e) => setResetWord(e.target.value)}
              autoComplete="off"
            />
          </label>
          <button
            className="secondary"
            type="button"
            disabled={resetWord !== "CLEAR" || resetBusy}
            onClick={clearActivity}
          >
            {tr("Clear demo activity")}
          </button>
          {resetMessage && <p role="status">{resetMessage}</p>}
        </details>
      )}
      <button className="secondary" onClick={signOut}>
        {cloudConfigured ? tr("Sign out") : tr("Sign out / switch account")}
      </button>
    </div>
  );
}
function MembersPage({ me, data, reload }: PageProps) {
  if (!isAdmin(me))
    return (
      <div className="page">
        <Back />
        <Empty
          title={tr("Admin only")}
          detail="Ask your community admin for access."
        />
      </div>
    );
  return (
    <div className="page">
      <Back />
      <div className="spacer" />
      <Heading first={tr("Manage")} second={tr("Members")} />
      <p className="muted">
        {data.profiles.length} {tr("registered members")}
      </p>
      {data.profiles.map((p) => (
        <div className="member-admin" key={p.id}>
          <div className="member-row">
            <Avatar name={p.name} />
            <div>
              <b>{p.name}</b>
              <small>
                {p.street} {tr("· House")} {p.house}
              </small>
            </div>
          </div>
          <select
            aria-label={`Role for ${p.name}`}
            value={p.admin_role}
            disabled={p.id === me.id || me.admin_role !== "community_admin"}
            onChange={async (e) => {
              await service.setRole(
                p.id,
                {
                  admin_role: e.target.value as Profile["admin_role"],
                },
                me.id,
              );
              await reload();
            }}
          >
            <option value="none">{tr("Member")}</option>
            <option value="street_admin">{tr("Street admin")}</option>
            <option value="community_admin">{tr("Community admin")}</option>
          </select>
        </div>
      ))}
    </div>
  );
}
function QrPage() {
  return (
    <div className="page qr-page">
      <Back />
      <Heading first={tr("Open on")} second={tr("Your phone")} />
      <QRCodeSVG
        value={publicUrl}
        size={240}
        bgColor="#ffffff"
        fgColor="#000000"
      />
      <p>{publicUrl}</p>
    </div>
  );
}

const tabs = [
  { path: "/", label: "home", icon: HomeIcon },
  { path: "/safety", label: "safety", icon: Shield },
  { path: "/community", label: "community", icon: Users },
  { path: "/explore", label: "explore", icon: Compass },
  { path: "/utilities", label: "utilities", icon: Droplet },
  { path: "/directory", label: "directory", icon: ContactRound },
] as const;
const tabRoutes: Record<(typeof tabs)[number]["label"], string[]> = {
  home: ["/"],
  safety: ["/safety", "/sos", "/alerts", "/alert"],
  community: [
    "/community",
    "/chats",
    "/chat",
    "/help",
    "/escort",
    "/child-safety",
    "/announcements",
  ],
  explore: ["/explore", "/hazards", "/lost-found"],
  utilities: [
    "/utilities",
    "/water",
    "/drainage",
    "/cctv",
    "/footage-requests",
  ],
  directory: ["/directory"],
};
function Navigation({ language }: { language: Language }) {
  const loc = useLocation();
  return (
    <nav className="tabbar" aria-label={tr("Main navigation")}>
      {tabs.map((tab) => {
        const active = tabRoutes[tab.label].some(
          (path) =>
            loc.pathname === path ||
            (path !== "/" && loc.pathname.startsWith(`${path}/`)),
        );
        const Icon = tab.icon;
        return (
          <Link
            key={tab.path}
            to={tab.path}
            className={active ? "active" : ""}
            aria-label={t(language, tab.label)}
            aria-current={active ? "page" : undefined}
          >
            <Icon size={21} strokeWidth={1.8} />
            <span>{t(language, tab.label)}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export default function App() {
  const [rateLimitedSession, setRateLimitedSession] = useState(
    isRateLimitedDemoSession,
  );
  const [localDemoData, setLocalDemoData] = useState(isLocalDemoDataSession);
  const [id, setId] = useState(() =>
    cloudConfigured && !isRateLimitedDemoSession()
      ? ""
      : sessionStorage.getItem("safety-watch-user") || "",
  );
  const [authLoading, setAuthLoading] = useState(
    cloudConfigured && !isRateLimitedDemoSession(),
  );
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [me, setMe] = useState<Profile | null>(null);
  const [data, setData] = useState<Snapshot>(empty);
  const [language, setLanguageState] = useState<Language>(
    (localStorage.getItem("safety-watch-language") as Language) || "en",
  );
  const [theme, setThemeState] = useState(
    localStorage.getItem("safety-watch-theme") || "dark",
  );
  const [textSize, setTextSizeState] = useState(
    localStorage.getItem("safety-watch-size") || "1",
  );
  const [autoFill, setAutoFillState] = useState(
    localStorage.getItem("safety-watch-autofill") !== "off",
  );
  const [offline, setOffline] = useState(!navigator.onLine);
  const [error, setError] = useState("");
  const [incomingCall, setIncomingCall] = useState<CallSignal | null>(null);
  const incomingRef = useRef<CallSignal | null>(null);
  incomingRef.current = incomingCall;
  const [dismissedAlarm, setDismissedAlarm] = useState("");
  const navigate = useNavigate();
  const route = useLocation();
  useEffect(() => {
    if (!supabase || rateLimitedSession) return;
    // Supabase restores and verifies the PKCE session before emitting INITIAL_SESSION.
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setId(session?.user.id || "");
        setAuthLoading(false);
        if (!session) {
          setMe(null);
          setData(empty);
        }
      },
    );
    return () => listener.subscription.unsubscribe();
  }, [rateLimitedSession]);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  useEffect(() => {
    if (!cloudConfigured || rateLimitedSession || !id || !me || me.id !== id)
      return;
    void service.recoverCurrentPhoneAccount(id).catch((e: unknown) => {
      setError(
        errorMessage(
          e,
          "Your account remains signed in here, but phone recovery was not linked.",
        ),
      );
    });
  }, [id, me?.id, rateLimitedSession]);
  const reload = useCallback(async () => {
    try {
      const next = await service.snapshot();
      setData(next);
      if (id) setMe(await service.profile(id));
      setError("");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not load community data.",
      );
    }
  }, [id]);
  useEffect(() => {
    if (!id) return;
    let active = true;
    setProfileLoading(true);
    setProfileError("");
    void service
      .profile(id)
      .then((profile) => {
        if (active) setMe(profile);
      })
      .catch((e) => {
        if (active)
          setProfileError(errorMessage(e, "Could not load your profile."));
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    void reload();
    const unsubscribe = service.subscribe(() => void reload());
    return () => {
      active = false;
      unsubscribe();
    };
  }, [id, localDemoData, reload]);
  useEffect(() => {
    const online = () => setOffline(!navigator.onLine);
    window.addEventListener("online", online);
    window.addEventListener("offline", online);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", online);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.fontSize = `${Number(textSize) * 16}px`;
    localStorage.setItem("safety-watch-theme", theme);
    localStorage.setItem("safety-watch-size", textSize);
  }, [theme, textSize]);
  useEffect(() => {
    if (!id || rateLimitedSession) return;
    return signaler.connect(id);
  }, [id, rateLimitedSession]);
  useEffect(() => {
    if (!id || rateLimitedSession) return;
    const unsubscribe = signaler.subscribe((signal) => {
      if (signal.to === id && signal.type === "offer") {
        if (
          data.blocks.some(
            (b) => b.blocker_id === id && b.blocked_id === signal.from,
          ) ||
          route.pathname.startsWith("/call/") ||
          incomingRef.current
        ) {
          void signaler.send({
            id: signal.id,
            from: id,
            to: signal.from,
            type:
              route.pathname.startsWith("/call/") || incomingRef.current
                ? "busy"
                : "reject",
          });
          return;
        }
        setIncomingCall(signal);
      }
      if (
        signal.to === id &&
        (signal.type === "end" || signal.type === "reject") &&
        incomingRef.current?.id === signal.id
      )
        setIncomingCall(null);
    });
    return unsubscribe;
  }, [id, data.blocks, rateLimitedSession, route.pathname]);
  const setLanguage = useCallback((v: Language) => {
    setLanguageState(v);
    localStorage.setItem("safety-watch-language", v);
    document.documentElement.lang = v;
  }, []);
  const setAutoFill = (v: boolean) => {
    setAutoFillState(v);
    localStorage.setItem("safety-watch-autofill", v ? "on" : "off");
  };
  const signOut = () => {
    if (supabase && !rateLimitedSession)
      void supabase.auth
        .signOut({ scope: "local" })
        .catch((e) => setError(errorMessage(e, "Could not sign out.")));
    clearDemoSession();
    setRateLimitedSession(false);
    setLocalDemoData(false);
    sessionStorage.removeItem("safety-watch-user");
    sessionStorage.removeItem("safety-watch-phone");
    setId("");
    setMe(null);
    setData(empty);
    setIncomingCall(null);
    setError("");
    setProfileError("");
    navigate("/");
  };
  const onReady = (nextId: string, profile: Profile | null) => {
    setRateLimitedSession(isRateLimitedDemoSession());
    setLocalDemoData(isLocalDemoDataSession());
    setId(nextId);
    setMe(profile);
    if (profile) navigate("/");
    else navigate("/register");
  };
  const activeAlarm =
    me &&
    data.sos.find(
      (s) =>
        s.sender_id !== me.id &&
        s.status === "active" &&
        s.id !== dismissedAlarm &&
        route.pathname !== `/sos/${s.id}` &&
        (s.street === me.street ||
          me.role === "Emergency volunteer" ||
          isAdmin(me)),
    );
  useEffect(() => {
    if (!activeAlarm) return;
    navigator.vibrate?.([300, 200, 300]);
    try {
      const context = new AudioContext();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = 700;
      gain.gain.value = 0.08;
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      const timer = window.setTimeout(() => {
        oscillator.stop();
        void context.close();
      }, 900);
      return () => {
        clearTimeout(timer);
        try {
          oscillator.stop();
        } catch {
          /* already stopped */
        }
        void context.close();
      };
    } catch {
      return;
    }
  }, [activeAlarm?.id]);
  const pageProps = me ? { me, data, reload, language } : null;
  useEffect(() => {
    if (!me?.approved) return;
    const check = () => {
      for (const request of data.sos)
        if (
          request.status === "active" &&
          (request.sender_id === me.id ||
            isAdmin(me) ||
            me.role === "Emergency volunteer")
        )
          void service.escalateSos(request.id, me.id).catch(() => {});
    };
    check();
    const timer = window.setInterval(check, 10000);
    return () => clearInterval(timer);
  }, [me?.id, me?.approved, data.sos]);
  return (
    <div className={`desktop ${me?.approved ? "workspace" : ""}`}>
      {me?.approved && <WorkspaceSidebar me={me} signOut={signOut} />}
      <div className="phone-frame">
        {rateLimitedSession && (
          <div className="demo-session-notice" role="status">
            Demo session (rate-limited)
          </div>
        )}
        {cloudConfigured && !rateLimitedSession && me?.approved && (
          <OfflineSos key={me.id} me={me} reload={reload} />
        )}
        {offline && (
          <div className="offline-banner">
            {cloudConfigured && !rateLimitedSession
              ? tr("Offline · cloud actions need a connection")
              : tr("Offline · local demo is available")}
          </div>
        )}
        {error && (
          <div className="system-error" role="alert">
            {error}
          </div>
        )}
        {authLoading || profileLoading ? (
          <div className="auth-page" role="status">
            <Shield size={32} />
            <h1>{tr("Opening your community…")}</h1>
          </div>
        ) : !id ? (
          <SignIn
            onReady={onReady}
            language={language}
            setLanguage={setLanguage}
            autoFill={autoFill}
          />
        ) : profileError ? (
          <div className="auth-page">
            <h1>{tr("Community unavailable")}</h1>
            <p className="muted">
              {tr(
                "Your sign-in succeeded, but the community could not be loaded. Please try again or contact your community organizer.",
              )}
            </p>
            <p className="error" role="alert">
              {profileError}
            </p>
            <button
              className="primary"
              onClick={() => window.location.reload()}
            >
              {tr("Try again")}
            </button>
            <button className="secondary" onClick={signOut}>
              {tr("Sign out")}
            </button>
          </div>
        ) : !me ? (
          <div className="screen">
            <Registration
              id={id}
              onDone={(p) => {
                setMe(p);
                setLocalDemoData(isLocalDemoDataSession());
                void reload();
                navigate("/");
              }}
              language={language}
              setLanguage={setLanguage}
            />
          </div>
        ) : !me.approved ? (
          <div className="screen">
            <div className="page">
              <Heading first={tr("Membership")} second={tr("Pending")} />
              <p>{tr("An admin will review your registration.")}</p>
              <button className="secondary" onClick={signOut}>
                {tr("Sign out")}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="screen">
              <Routes>
                <Route path="/" element={<HomePage {...pageProps!} />} />
                <Route
                  path="/register"
                  element={<HomePage {...pageProps!} />}
                />
                <Route path="/sos" element={<SosPage {...pageProps!} />} />
                <Route
                  path="/sos/:id"
                  element={<SosDetail {...pageProps!} />}
                />
                <Route
                  path="/alerts"
                  element={<AlertsPage {...pageProps!} />}
                />
                <Route
                  path="/alerts/new"
                  element={<NewAlert {...pageProps!} />}
                />
                <Route
                  path="/alert/:id"
                  element={<AlertDetail {...pageProps!} />}
                />
                <Route path="/chats" element={<ChatsPage {...pageProps!} />} />
                <Route
                  path="/chat/:id"
                  element={<ChatPage {...pageProps!} />}
                />
                <Route
                  path="/call/:id"
                  element={<CallPage {...pageProps!} />}
                />
                <Route
                  path="/directory"
                  element={<DirectoryPage {...pageProps!} />}
                />
                <Route
                  path="/notifications"
                  element={<NotificationsPage {...pageProps!} />}
                />
                <Route path="/help" element={<HelpPage {...pageProps!} />} />
                <Route
                  path="/safety"
                  element={<SafetyPage {...pageProps!} />}
                />
                <Route path="/community" element={<CommunityPage />} />
                <Route
                  path="/call-history"
                  element={<CallHistory {...pageProps!} />}
                />
                <Route path="/escort" element={<CarePage {...pageProps!} />} />
                <Route
                  path="/child-safety"
                  element={<CarePage {...pageProps!} restricted />}
                />
                <Route path="/more" element={<MorePage />} />
                <Route
                  path="/moderation"
                  element={<ModerationPage {...pageProps!} />}
                />
                <Route path="/explore" element={<ExplorePage />} />
                <Route path="/utilities" element={<UtilitiesPage />} />
                <Route
                  path="/water"
                  element={
                    <CommunityRecordsPage
                      {...pageProps!}
                      table="water_schedules"
                      key="water_schedules"
                    />
                  }
                />
                <Route
                  path="/hazards"
                  element={
                    <CommunityRecordsPage
                      {...pageProps!}
                      table="hazards"
                      key="hazards"
                    />
                  }
                />
                <Route
                  path="/lost-found"
                  element={
                    <CommunityRecordsPage
                      {...pageProps!}
                      table="lost_found"
                      key="lost_found"
                    />
                  }
                />
                <Route
                  path="/cctv"
                  element={
                    <CommunityRecordsPage
                      {...pageProps!}
                      table="cctv_cameras"
                      key="cctv_cameras"
                    />
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <SettingsPage
                      {...pageProps!}
                      setLanguage={setLanguage}
                      theme={theme}
                      setTheme={setThemeState}
                      textSize={textSize}
                      setTextSize={setTextSizeState}
                      autoFill={autoFill}
                      setAutoFill={setAutoFill}
                      signOut={signOut}
                    />
                  }
                />
                <Route
                  path="/check"
                  element={
                    <PreDemoCheck
                      me={me}
                      language={language}
                      setLanguage={setLanguage}
                    />
                  }
                />
                <Route
                  path="/members"
                  element={<MembersPage {...pageProps!} />}
                />
                <Route path="/qr" element={<QrPage />} />
                <Route
                  path="/drainage"
                  element={
                    <CommunityRecordsPage
                      {...pageProps!}
                      table="drainage_reports"
                      key="drainage_reports"
                    />
                  }
                />
                <Route
                  path="/footage-requests"
                  element={
                    <CommunityRecordsPage
                      {...pageProps!}
                      table="cctv_requests"
                      key="cctv_requests"
                    />
                  }
                />
                <Route
                  path="/announcements"
                  element={
                    <CommunityRecordsPage
                      {...pageProps!}
                      table="announcements"
                      key="announcements"
                    />
                  }
                />
                <Route
                  path="/audit"
                  element={
                    <CommunityRecordsPage
                      {...pageProps!}
                      table="audit_logs"
                      key="audit_logs"
                    />
                  }
                />
                <Route
                  path="/admin"
                  element={<AdminOverview {...pageProps!} />}
                />
                <Route
                  path="*"
                  element={
                    <div className="page">
                      <Heading first={tr("Page")} second={tr("Not found")} />
                      <Link className="primary" to="/">
                        {tr("Return home")}
                      </Link>
                    </div>
                  }
                />
              </Routes>
            </div>
            {!route.pathname.startsWith("/chat/") &&
              !route.pathname.startsWith("/call/") && (
                <Navigation language={language} />
              )}
            {activeAlarm && (
              <div
                className="alarm-overlay"
                role="alertdialog"
                aria-label={tr("Emergency SOS")}
              >
                <div className="alarm-symbol">{tr("SOS")}</div>
                <h2>
                  {displayName(
                    data.profiles.find((p) => p.id === activeAlarm.sender_id),
                  )}{" "}
                  {tr("needs help")}
                </h2>
                <p>
                  {activeAlarm.street} {tr("· Live emergency request")}
                </p>
                <Link className="primary" to={`/sos/${activeAlarm.id}`}>
                  {tr("View and respond")}
                </Link>
                <button
                  className="text-button"
                  onClick={() => setDismissedAlarm(activeAlarm.id)}
                >
                  {tr("Dismiss alarm")}
                </button>
              </div>
            )}
            {incomingCall && !route.pathname.startsWith("/call/") && (
              <div
                className="incoming-call"
                role="alertdialog"
                aria-label={tr("Incoming audio call")}
              >
                <Avatar
                  name={displayName(
                    data.profiles.find((p) => p.id === incomingCall.from),
                  )}
                  size="large"
                />
                <h2>
                  {displayName(
                    data.profiles.find((p) => p.id === incomingCall.from),
                  )}{" "}
                  {tr("is calling")}
                </h2>
                <p>{tr("Internet audio call")}</p>
                <div>
                  <button
                    className="primary"
                    onClick={() => {
                      navigate(`/call/${incomingCall.from}`, {
                        state: { offer: incomingCall },
                      });
                      setIncomingCall(null);
                    }}
                  >
                    {tr("Accept")}
                  </button>
                  <button
                    className="danger"
                    onClick={() => {
                      void signaler.send({
                        id: incomingCall.id,
                        from: id,
                        to: incomingCall.from,
                        type: "reject",
                      });
                      setIncomingCall(null);
                    }}
                  >
                    {tr("Reject")}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      {me && (
        <aside className="demo-panel">
          <div className="demo-panel-title">
            <Star />
            {tr("Safety Watch")}
          </div>
          <h2>{tr("Open on your phone")}</h2>
          <QRCodeSVG
            value={publicUrl}
            bgColor="#ffffff"
            fgColor="#000000"
            size={170}
          />
          <p>{publicUrl}</p>
          <button className="secondary" onClick={signOut}>
            {tr("Sign out / switch account")}
          </button>
          <p className="muted">
            {tr("Open another account in a private window.")}
          </p>
          <Link className="feature-link" to="/check">
            <Check />
            {tr("Pre-demo self-check")}
            <ChevronRight />
          </Link>
          <div className="mode-badge">
            {cloudConfigured && !rateLimitedSession
              ? tr("Cloud mode")
              : tr("Local demo · not shared across devices")}
          </div>
        </aside>
      )}
    </div>
  );
}
