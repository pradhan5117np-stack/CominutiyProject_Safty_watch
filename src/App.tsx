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
  X,
  ImagePlus,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import L from "leaflet";
import {
  chatId,
  cloudConfigured,
  displayName,
  isAdmin,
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

const empty: Snapshot = {
  community: blankCommunity(),
  autoApprove: true,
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
      aria-label="Safety Watch star"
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
  return <div className="map" ref={node} aria-label="Shared location map" />;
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
  const [code, setCode] = useState("");
  const [typed, setTyped] = useState("");
  const [expires, setExpires] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState(false);
  const attempt = useRef(0);
  const verify = useCallback(
    async (
      value: string,
      expected: string,
      deadline: number,
      token: number,
    ) => {
      if (token !== attempt.current) return;
      if (Date.now() > deadline || value !== expected) {
        setError("The code is incorrect or expired. Send a new code.");
        return;
      }
      setLoading(true);
      try {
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
  const sendCode = () => {
    const normalized = phone.replace(/\D/g, "");
    if (normalized.length < 10 || normalized.length > 15) {
      setError("Enter a valid mobile number.");
      return;
    }
    const bytes = new Uint32Array(1);
    crypto.getRandomValues(bytes);
    const next = String(100000 + (bytes[0] % 900000));
    const deadline = Date.now() + 300000;
    const token = ++attempt.current;
    setCode(next);
    setTyped("");
    setExpires(deadline);
    setError("");
    setBanner(true);
    if (autoFill)
      window.setTimeout(() => {
        if (token === attempt.current) {
          setTyped(next);
          void verify(next, next, deadline, token);
        }
      }, 1500);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!code) {
      sendCode();
      return;
    }
    void verify(typed, code, expires, attempt.current);
  };
  return (
    <div className="auth-page">
      <div className="language-pills">
        <Pill active={language === "en"} onClick={() => setLanguage("en")}>
          English
        </Pill>
        <Pill active={language === "kn"} onClick={() => setLanguage("kn")}>
          ಕನ್ನಡ
        </Pill>
        <Pill active={language === "hi"} onClick={() => setLanguage("hi")}>
          हिन्दी
        </Pill>
      </div>
      {banner && (
        <div className="sms-banner" role="status">
          <span>
            Demo SMS · Your code is <b>{code}</b>
          </span>
          <button
            aria-label="Copy demo code"
            onClick={() => void navigator.clipboard?.writeText(code)}
          >
            <Copy size={18} />
          </button>
          <button
            aria-label="Dismiss demo SMS"
            onClick={() => setBanner(false)}
          >
            <X size={18} />
          </button>
        </div>
      )}
      <StarMark />
      <Heading first={t(language, "welcome")} second={t(language, "appName")} />
      <p className="muted intro">
        Sign in with your mobile number. Other residents never see it.
      </p>
      <form onSubmit={submit} className="auth-form">
        <label htmlFor="phone">{t(language, "mobile")}</label>
        <input
          id="phone"
          inputMode="tel"
          autoComplete="tel"
          placeholder="+91 00000 00000"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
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
          aria-label="Six digit code"
          inputMode="numeric"
          maxLength={6}
          value={typed}
          onChange={(e) => setTyped(e.target.value.replace(/\D/g, ""))}
        />
        {code && (
          <button className="text-button" type="button" onClick={sendCode}>
            Resend code
          </button>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary auth-submit" disabled={loading}>
          {loading
            ? "Checking…"
            : code
              ? t(language, "verify")
              : t(language, "send")}
        </button>
      </form>
      <p className="auth-footer">
        Location is shared only during an SOS you send.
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
  const [street, setStreet] = useState("Street A");
  const [house, setHouse] = useState("");
  const [role, setRole] = useState<Registration["role"]>("Resident");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (name.trim().length < 2 || street.trim().length < 2 || !house.trim()) {
      setError("Enter your name, street and house number.");
      return;
    }
    setBusy(true);
    try {
      const phone = sessionStorage.getItem("safety-watch-phone") || "";
      const profile = await service.register(id, phone, {
        name: name.trim(),
        street: street.trim(),
        house: house.trim(),
        role,
        language,
      });
      onDone(profile);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Registration failed.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page registration">
      <div className="eyebrow">Your neighborhood</div>
      <Heading first="Join your" second="Community" />
      <p className="muted">
        Introduce yourself to the people on your street. Your number stays
        private.
      </p>
      <form className="stack" onSubmit={submit}>
        <label>
          {t(language, "fullName")}
          <input
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            required
          />
        </label>
        <label>
          {t(language, "street")}
          {custom ? (
            <input
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder="Street name"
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
              <option>Street A</option>
              <option>Street B</option>
              <option value="new">Add my street</option>
            </select>
          )}
        </label>
        <label>
          {t(language, "house")}
          <input
            value={house}
            maxLength={30}
            onChange={(e) => setHouse(e.target.value)}
            placeholder="House number"
            required
          />
        </label>
        <label>
          Preferred language
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
          >
            <option value="en">English</option>
            <option value="kn">ಕನ್ನಡ</option>
            <option value="hi">हिन्दी</option>
          </select>
        </label>
        <label>
          Role
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as Registration["role"])}
          >
            <option>Resident</option>
            <option>Emergency volunteer</option>
            <option>Senior resident</option>
            <option>Parent or guardian</option>
          </select>
        </label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? "Joining…" : "Join community"}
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
  const latest = data.alerts.find((a) => a.status === "published");
  const unread = data.notices.filter(
    (n) => n.user_id === me.id && !n.read_at,
  ).length;
  return (
    <div className="page home-page">
      <div className="home-header">
        <Link to="/settings" aria-label={`${initials(me.name)} settings`}>
          <Avatar name={me.name} />
        </Link>
        <div className="home-greeting">
          <b>Hi, {me.name.split(" ")[0]}</b>
          <small>
            {me.street} · House {me.house}
          </small>
        </div>
        <Link
          to="/notifications"
          className="round outline bell"
          aria-label="Notifications"
        >
          <Bell size={22} />
          {unread > 0 && <i />}
        </Link>
      </div>
      <Heading
        first={t(language, "yourSafety")}
        second={t(language, "overview")}
      />
      <Link className="sos-card" to="/sos">
        <div>
          <h2>Emergency SOS</h2>
          <p>Alerts nearby volunteers first. 112 is always one tap away.</p>
        </div>
        <span>SOS</span>
      </Link>
      {latest ? (
        <Link to={`/alert/${latest.id}`} className="featured-alert">
          <div>
            <span className={`severity ${latest.severity.toLowerCase()}`}>
              {latest.severity}
            </span>
            <small>Active alert</small>
          </div>
          <h2>{latest.title}</h2>
          <p>
            {me.street} · {since(latest.created_at)} · AI-suggested severity
          </p>
        </Link>
      ) : (
        <Link to="/alerts" className="featured-alert quiet">
          <h2>No active alerts</h2>
          <p>New community alerts will appear here.</p>
        </Link>
      )}
      <div className="home-tiles">
        <Link to="/water" className="water-tile">
          <div>
            Water supply <Droplet size={20} />
          </div>
          <strong>Schedule</strong>
          <small>Community updates</small>
        </Link>
        <a href="tel:112" className="emergency-tile">
          <div>Emergency</div>
          <strong>112</strong>
          <small>Tap to call</small>
        </a>
      </div>
    </div>
  );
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
    if (!armed) {
      setArmed(true);
      armTimer.current = window.setTimeout(() => setArmed(false), 4000);
      return;
    }
    clearTimeout(armTimer.current);
    setArmed(false);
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
        <span>Nothing is sent until you tap twice</span>
      </div>
      <Heading first="Emergency" second="SOS" />
      {latest ? (
        <Link className="primary" to={`/sos/${latest.id}`}>
          View your active SOS
        </Link>
      ) : (
        <div className="sos-ring">
          <button
            className="sos-button"
            disabled={sending}
            onClick={() => void send()}
          >
            {armed ? "TAP AGAIN" : "SOS"}
          </button>
        </div>
      )}
      {armed && (
        <p role="alert" className="center error">
          Tap again within 4 seconds to send.
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="sos-bottom">
        <h2>If nobody responds</h2>
        <p>1 · Nearby emergency volunteers</p>
        <p>2 · Street administrators</p>
        <p>3 · Additional authorized group</p>
      </div>
      <div className="sos-actions">
        <a className="primary" href="tel:112">
          Call 112
        </a>
        <label className="secondary share-toggle">
          <input
            type="checkbox"
            checked={share}
            onChange={(e) => setShare(e.target.checked)}
          />
          Share location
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
          .catch(() => setGeoError("Could not update location."));
      },
      () =>
        setGeoError("Location permission denied. Your SOS is still active."),
      { enableHighAccuracy: true, maximumAge: 3000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [sos?.id, sos?.status, sos?.location_enabled, mine, me.id]);
  if (!sos)
    return (
      <div className="page">
        <Back />
        <Empty title="SOS unavailable" detail="This request may have ended." />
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
        <span>Emergency request</span>
      </div>
      <Heading
        first={mine ? "Your emergency" : `${displayName(sender)} needs`}
        second="Help"
      />
      <div className="status-card">
        <span className="severity critical">SOS</span>
        <h2>{sos.status.replace("_", " ")}</h2>
        <p>
          {sender?.street} · House {sender?.house} · {since(sos.created_at)}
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
            Open in maps
          </a>
        </>
      ) : (
        <p className="muted">
          {sos.location_enabled
            ? "Waiting for live location…"
            : "Location was not shared."}
        </p>
      )}
      {geoError && (
        <p role="alert" className="error">
          {geoError}
        </p>
      )}
      <div className="responses">
        <h2>Response</h2>
        {data.responses
          .filter((r) => r.sos_id === id)
          .map((r) => (
            <p key={r.id}>
              {displayName(data.profiles.find((p) => p.id === r.responder_id))}{" "}
              · {r.status.replace("_", " ")}
            </p>
          ))}
        {!data.responses.some((r) => r.sos_id === id) && (
          <p>No one has responded yet.</p>
        )}
      </div>
      {!["resolved", "cancelled"].includes(sos.status) && (
        <div className="stack">
          {mine ? (
            <>
              <button className="secondary" onClick={() => setConfirm(true)}>
                {confirm ? "Tap again to cancel SOS" : "Cancel SOS"}
              </button>
              {confirm && (
                <button
                  className="danger"
                  onClick={() => void change("cancelled")}
                >
                  Confirm cancellation
                </button>
              )}
            </>
          ) : (
            <>
              <button
                className="primary"
                onClick={() => void change("acknowledged")}
              >
                Acknowledge
              </button>
              <button
                className="secondary"
                onClick={() => void change("help_arranged")}
              >
                Help arranged
              </button>
              <button
                className="secondary"
                onClick={() => void change("in_progress")}
              >
                In progress
              </button>
              <button
                className="secondary"
                onClick={() => void change("resolved")}
              >
                Resolved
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
            aria-label="Search alerts"
            onClick={() => document.getElementById("alert-search")?.focus()}
          >
            <Search />
          </button>
          <Link
            className="round outline"
            aria-label="Notifications"
            to="/notifications"
          >
            <Bell />
          </Link>
        </div>
      </div>
      <Heading first="Community" second={t(language, "alerts")} />
      <input
        id="alert-search"
        className="search-field"
        placeholder="Search alerts"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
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
                {alert.status === "pending" ? "Under review" : alert.status}
              </small>
            </div>
          </Link>
        ))}
        {!alerts.length && (
          <Empty
            title="No alerts yet"
            detail="Share a concern to keep your community informed."
          />
        )}
      </div>
      <Link
        className="floating-add round white"
        to="/alerts/new"
        aria-label="Create alert"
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
  const [suggested, setSuggested] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const severity = severityFor(category);
  const submit = async () => {
    if (busy) return;
    if (!title.trim() || !description.trim()) {
      setError("Add a title and details.");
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
        <span>Step {step} of 3</span>
      </div>
      {step === 1 ? (
        <>
          <Heading first="Choose a" second="Category" />
          <p className="muted">
            Pick the closest match. The dot shows the usual severity.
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
            AI suggests a severity and shows approved safety steps after you
            describe the incident.
          </p>
          <button
            className="primary bottom-action"
            disabled={!category}
            onClick={() => setStep(2)}
          >
            Continue
          </button>
        </>
      ) : step === 2 ? (
        <>
          <Heading first="Describe the" second="Incident" />
          <div className="stack">
            <label>
              Title
              <input
                value={title}
                maxLength={120}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What happened?"
              />
            </label>
            <label>
              Details
              <textarea
                value={description}
                maxLength={2000}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add details that would help neighbors"
                rows={6}
              />
            </label>
            <label>
              Photo (optional)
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
                  Remove photo
                </button>
              </p>
            )}
            <button
              className="primary"
              disabled={!title.trim() || !description.trim()}
              onClick={() => setStep(3)}
            >
              Review alert
            </button>
          </div>
        </>
      ) : (
        <>
          <Heading first="Review your" second="Alert" />
          <div className="alert-card first">
            <span className={`severity ${severity.toLowerCase()}`}>
              {severity}
            </span>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          <div className="suggestion">
            <b>AI-suggested</b>
            <p>
              {category === "Fire"
                ? "Move away from the area and call emergency services if needed."
                : "Share only details you can confirm. Keep a safe distance."}
            </p>
            <div>
              <button className="secondary" onClick={() => setSuggested(true)}>
                Use suggestion
              </button>
              <button
                className="text-button"
                onClick={() => setSuggested(false)}
              >
                Keep mine
              </button>
            </div>
          </div>
          <p className="muted">
            {severity === "Critical"
              ? "Critical alerts publish immediately."
              : "This alert will go to admin review."}
          </p>
          {suggested && (
            <p className="muted">
              Suggestion selected. Approved safety guidance is shown above.
            </p>
          )}
          {error && <p className="error">{error}</p>}
          <button
            className="primary"
            disabled={busy}
            onClick={() => void submit()}
          >
            {busy ? "Publishing…" : "Publish alert"}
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
        <Empty title="Alert not found" detail="It may have been removed." />
      </div>
    );
  return (
    <div className="page detail-page">
      <Back />
      <div className="spacer" />
      <span className={`severity ${alert.severity.toLowerCase()}`}>
        {alert.severity}
      </span>
      <Heading first={alert.category} second="Alert" />
      <h2>{alert.title}</h2>
      <p>{alert.description}</p>
      {alert.image_path && (
        <Photo path={alert.image_path} kind="alert" alt="Alert photo" />
      )}
      <p className="muted">
        {since(alert.created_at)} · {alert.status}
      </p>
      <div className="suggestion">
        <b>AI-suggested safety guidance</b>
        <p>
          Keep a safe distance, check official guidance, and call 112 if there
          is immediate danger.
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
          Approve alert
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
        <span>Phone numbers stay hidden</span>
        <Link className="round white" to="/directory" aria-label="Start chat">
          <Plus />
        </Link>
      </div>
      <Heading first="Private" second="Chats" />
      <input
        className="search-field"
        placeholder="Search chats"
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
                    {profile.street} · House {profile.house}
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
          title="No chats yet"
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
        <Empty title="Member not found" detail="This person may have left." />
      </div>
    );
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim() || sending) return;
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
    if (!file || sending) return;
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
            {other.street} · House {other.house}
          </small>
        </div>
        <button
          className="round white"
          aria-label="Call"
          onClick={() => navigate(`/call/${other.id}`)}
        >
          <Phone size={21} />
        </button>
      </header>
      <main className="message-scroll">
        <p className="chat-privacy">
          Today · Your number is hidden in this chat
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
                  📍 View shared location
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
              {message.sender_id === me.id && message.read_at ? " · Read" : ""}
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
          aria-label="Attach photo"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => void sendPhoto(e.target.files?.[0])}
        />
        <button
          type="button"
          aria-label="Send photo"
          disabled={sending}
          onClick={() => photoInput.current?.click()}
        >
          <ImagePlus size={20} />
        </button>
        <button type="button" aria-label="Share location" onClick={share}>
          <Plus />
        </button>
        <input
          aria-label="Message"
          placeholder="Message"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <button
          className="round white"
          aria-label="Send message"
          disabled={sending}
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
  useEffect(() => {
    if (status !== "Connected") return;
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [status]);
  useEffect(() => {
    if (!otherId || !other) return;
    let disposed = false;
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
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        if (disposed) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStream.current = stream;
        const pc = new RTCPeerConnection({
          iceServers: [
            { urls: "stun:stun.l.google.com:19302" },
            ...(import.meta.env.VITE_TURN_URL
              ? [
                  {
                    urls: import.meta.env.VITE_TURN_URL,
                    username: import.meta.env.VITE_TURN_USERNAME,
                    credential: import.meta.env.VITE_TURN_CREDENTIAL,
                  },
                ]
              : []),
          ],
        });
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
          if (pc.connectionState === "connected") setStatus("Connected");
          if (pc.connectionState === "failed") setStatus("Could not connect");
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
      if (signal.type === "end" || signal.type === "reject") {
        setStatus(signal.type === "end" ? "Call ended" : "Call declined");
        peer.current?.close();
        localStream.current?.getTracks().forEach((t) => t.stop());
        finished.current = true;
      }
    });
    return () => {
      disposed = true;
      unsubscribe();
      peer.current?.close();
      localStream.current?.getTracks().forEach((t) => t.stop());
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
        <Empty title="Member not found" detail="The call cannot start." />
      </div>
    );
  const end = () => {
    finished.current = true;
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
          Internet call · {status === "Connected" ? "Good connection" : status}
        </span>
      </div>
      <div className="call-identity">
        <div className="call-ring">
          <Avatar name={other.name} size="large" />
        </div>
        <h1>{other.name}</h1>
        <p>
          {other.street} · House {other.house}
        </p>
        <h2>
          {status}
          {status === "Connected" &&
            ` · ${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`}
        </h2>
      </div>
      <div className="call-controls">
        <button onClick={toggleMute}>
          <span>{muted ? <MicOff /> : <Mic />}</span>Mute
        </button>
        <button onClick={() => void toggleSpeaker()}>
          <span>{speaker ? <Volume2 /> : <VolumeX />}</span>Speaker
        </button>
        <button onClick={end}>
          <span className="end">
            <Phone />
          </span>
          End
        </button>
      </div>
      <p className="call-footer">Calls need internet and are not recorded.</p>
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
        <span>Community members</span>
        <Link className="round outline" to="/settings" aria-label="Settings">
          <SettingsIcon />
        </Link>
      </div>
      <Heading first="Member" second={t(language, "directory")} />
      <input
        className="search-field"
        placeholder="Search members"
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
                  {p.street} · House {p.house}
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
          title="No other members yet"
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
      <Heading first="Your" second="Notifications" />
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
        <Empty title="All clear" detail="Updates will appear here." />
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
        <span>Neighbors helping neighbors</span>
        <button
          className="round white"
          aria-label="New help request"
          onClick={() => setAdding(true)}
        >
          <Plus />
        </button>
      </div>
      <Heading first="Help" second="Requests" />
      {adding && (
        <form className="stack" onSubmit={(e) => void submit(e)}>
          <input
            placeholder="What do you need?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <textarea
            placeholder="Details"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <button className="primary">Share request</button>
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
                Mark closed
              </button>
            )}
          </div>
        ))
      ) : (
        <Empty
          title="No help requests"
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
      <div className="eyebrow">Stay prepared</div>
      <Heading first="Community" second="Safety" />
      <Link className="feature-link red" to="/sos">
        <Shield />
        Emergency SOS
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/alerts">
        <AlertTriangle />
        Community alerts
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/help">
        <Users />
        Help requests
        <ChevronRight />
      </Link>
      <h2 className="section-title">Active SOS</h2>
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
        <p className="muted">No active requests.</p>
      )}
    </div>
  );
}
function CommunityPage() {
  return (
    <div className="page">
      <div className="eyebrow">Stay connected</div>
      <Heading first="Your" second="Community" />
      <Link className="feature-link" to="/announcements">
        <Bell />
        Announcements
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/chats">
        <MessageCircle />
        Private chats
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/directory">
        <Users />
        Member directory
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/help">
        <Shield />
        Help requests
        <ChevronRight />
      </Link>
    </div>
  );
}
function ExplorePage() {
  return (
    <div className="page">
      <div className="eyebrow">Around you</div>
      <Heading first="Explore your" second="Neighborhood" />
      <Link className="feature-link" to="/alerts">
        <AlertTriangle />
        Alerts
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/hazards">
        <MapPin />
        Hazard map
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/lost-found">
        <Search />
        Lost and found
        <ChevronRight />
      </Link>
    </div>
  );
}
function UtilitiesPage() {
  return (
    <div className="page">
      <div className="eyebrow">Useful services</div>
      <Heading first="Daily" second="Utilities" />
      <Link className="feature-link" to="/water">
        <Droplet />
        Water supply
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/cctv">
        <Shield />
        CCTV registry
        <ChevronRight />
      </Link>
      <Link className="feature-link" to="/directory">
        <BookOpen />
        Directory
        <ChevronRight />
      </Link>
    </div>
  );
}

function SettingsPage({
  me,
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
  return (
    <div className="page">
      <div className="subheader">
        <Back />
        <span>Preferences</span>
      </div>
      <Heading first="Your" second="Settings" />
      <div className="settings-card">
        <Avatar name={me.name} />
        <div>
          <b>{me.name}</b>
          <small>
            {me.street} · House {me.house}
          </small>
          <small>{me.role}</small>
        </div>
      </div>
      <label className="setting-row">
        Language
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value as Language)}
        >
          <option value="en">English</option>
          <option value="kn">ಕನ್ನಡ</option>
          <option value="hi">हिन्दी</option>
        </select>
      </label>
      <label className="setting-row">
        Theme
        <select value={theme} onChange={(e) => setTheme(e.target.value)}>
          <option value="dark">Dark</option>
          <option value="light">Light</option>
        </select>
      </label>
      <label className="setting-row">
        Text size
        <select value={textSize} onChange={(e) => setTextSize(e.target.value)}>
          <option value="1">Standard</option>
          <option value="1.25">Large</option>
          <option value="1.5">Extra large</option>
        </select>
      </label>
      <label className="setting-row">
        Auto-fill demo code
        <input
          type="checkbox"
          checked={autoFill}
          onChange={(e) => setAutoFill(e.target.checked)}
        />
      </label>
      <p className="muted">
        Demo sign-in is not secure. Use real SMS authentication before public
        use.
      </p>
      {isAdmin(me) && (
        <Link className="feature-link" to="/admin">
          Community administration
          <ChevronRight />
        </Link>
      )}
      {isAdmin(me) && (
        <Link className="feature-link" to="/members">
          <Users />
          Manage members
          <ChevronRight />
        </Link>
      )}
      <button className="secondary" onClick={signOut}>
        Sign out / switch account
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
          title="Admin only"
          detail="Ask your community admin for access."
        />
      </div>
    );
  return (
    <div className="page">
      <Back />
      <div className="spacer" />
      <Heading first="Manage" second="Members" />
      <p className="muted">{data.profiles.length} registered members</p>
      {data.profiles.map((p) => (
        <div className="member-admin" key={p.id}>
          <div className="member-row">
            <Avatar name={p.name} />
            <div>
              <b>{p.name}</b>
              <small>
                {p.street} · House {p.house}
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
            <option value="none">Member</option>
            <option value="street_admin">Street admin</option>
            <option value="community_admin">Community admin</option>
          </select>
          <label>
            Approved{" "}
            <input
              type="checkbox"
              checked={p.approved}
              disabled={
                p.id === me.id ||
                (me.admin_role !== "community_admin" &&
                  (p.street !== me.street || p.admin_role !== "none"))
              }
              onChange={async (e) => {
                await service.setRole(
                  p.id,
                  { approved: e.target.checked },
                  me.id,
                );
                await reload();
              }}
            />
          </label>
        </div>
      ))}
    </div>
  );
}
function QrPage() {
  return (
    <div className="page qr-page">
      <Back />
      <Heading first="Open on" second="Your phone" />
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
  { path: "/explore", label: "explore", icon: MapPin },
  { path: "/utilities", label: "utilities", icon: Droplet },
  { path: "/directory", label: "directory", icon: BookOpen },
] as const;
function Navigation({ language }: { language: Language }) {
  const loc = useLocation();
  return (
    <nav className="tabbar" aria-label="Main navigation">
      {tabs.map((tab) => {
        const active =
          loc.pathname === tab.path ||
          (tab.path === "/safety" &&
            ["/sos", "/alerts"].some((p) => loc.pathname.startsWith(p))) ||
          (tab.path === "/community" && loc.pathname.startsWith("/chat"));
        const Icon = tab.icon;
        return (
          <Link
            key={tab.path}
            to={tab.path}
            className={active ? "active" : ""}
            aria-label={t(language, tab.label)}
          >
            <Icon size={21} strokeWidth={1.8} />
            {active && <span>{t(language, tab.label)}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export default function App() {
  const [id, setId] = useState(
    sessionStorage.getItem("safety-watch-user") || "",
  );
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
  const [dismissedAlarm, setDismissedAlarm] = useState("");
  const navigate = useNavigate();
  const route = useLocation();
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
    void service
      .profile(id)
      .then(setMe)
      .catch(() => setMe(null));
    void reload();
    return service.subscribe(() => void reload());
  }, [id, reload]);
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
    if (!id) return;
    return signaler.subscribe((signal) => {
      if (signal.to === id && signal.type === "offer") setIncomingCall(signal);
      if (
        signal.to === id &&
        (signal.type === "end" || signal.type === "reject")
      )
        setIncomingCall(null);
    });
  }, [id]);
  const setLanguage = (v: Language) => {
    setLanguageState(v);
    localStorage.setItem("safety-watch-language", v);
    document.documentElement.lang = v;
  };
  const setAutoFill = (v: boolean) => {
    setAutoFillState(v);
    localStorage.setItem("safety-watch-autofill", v ? "on" : "off");
  };
  const signOut = () => {
    sessionStorage.removeItem("safety-watch-user");
    sessionStorage.removeItem("safety-watch-phone");
    setId("");
    setMe(null);
    navigate("/");
  };
  const onReady = (nextId: string, profile: Profile | null) => {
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
  return (
    <div className="desktop">
      <div className="phone-frame">
        {offline && (
          <div className="offline-banner">
            {cloudConfigured
              ? "Offline · cloud actions need a connection"
              : "Offline · local demo is available"}
          </div>
        )}
        {error && (
          <div className="system-error" role="alert">
            {error}
          </div>
        )}
        {!id ? (
          <SignIn
            onReady={onReady}
            language={language}
            setLanguage={setLanguage}
            autoFill={autoFill}
          />
        ) : !me ? (
          <Registration
            id={id}
            onDone={(p) => {
              setMe(p);
              void reload();
              navigate("/");
            }}
            language={language}
            setLanguage={setLanguage}
          />
        ) : !me.approved ? (
          <div className="page">
            <Heading first="Membership" second="Pending" />
            <p>An admin will review your registration.</p>
            <button className="secondary" onClick={signOut}>
              Sign out
            </button>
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
                      <Heading first="Page" second="Not found" />
                      <Link className="primary" to="/">
                        Return home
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
                aria-label="Emergency SOS"
              >
                <div className="alarm-symbol">SOS</div>
                <h2>
                  {displayName(
                    data.profiles.find((p) => p.id === activeAlarm.sender_id),
                  )}{" "}
                  needs help
                </h2>
                <p>{activeAlarm.street} · Live emergency request</p>
                <Link className="primary" to={`/sos/${activeAlarm.id}`}>
                  View and respond
                </Link>
                <button
                  className="text-button"
                  onClick={() => setDismissedAlarm(activeAlarm.id)}
                >
                  Dismiss alarm
                </button>
              </div>
            )}
            {incomingCall && !route.pathname.startsWith("/call/") && (
              <div
                className="incoming-call"
                role="alertdialog"
                aria-label="Incoming audio call"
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
                  is calling
                </h2>
                <p>Internet audio call</p>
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
                    Accept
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
                    Reject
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
            <Star /> Safety Watch
          </div>
          <h2>Open on your phone</h2>
          <QRCodeSVG
            value={publicUrl}
            bgColor="#ffffff"
            fgColor="#000000"
            size={170}
          />
          <p>{publicUrl}</p>
          <button className="secondary" onClick={signOut}>
            Sign out / switch account
          </button>
          <p className="muted">Open another account in a private window.</p>
          <div className="mode-badge">
            {cloudConfigured
              ? "Cloud mode"
              : "Local demo · not shared across devices"}
          </div>
        </aside>
      )}
    </div>
  );
}
