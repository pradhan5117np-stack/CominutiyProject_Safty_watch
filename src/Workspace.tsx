import { tr } from "./localize";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  Bell,
  BookOpen,
  Camera,
  Droplet,
  Home,
  LogOut,
  MapPin,
  MessageCircle,
  Search,
  Settings,
  Shield,
  Users,
} from "lucide-react";
import { isAdmin, type Profile, type Snapshot } from "./data";
import { t, type Language } from "./i18n";

const navigation = [
  {
    group: "Workspace",
    items: [
      { to: "/", label: "Overview", icon: Home },
      { to: "/safety", label: "Safety center", icon: Shield },
      { to: "/alerts", label: "Community alerts", icon: Bell },
      { to: "/chats", label: "Private messages", icon: MessageCircle },
      { to: "/call-history", label: "Call history", icon: Activity },
    ],
  },
  {
    group: "Neighborhood",
    items: [
      { to: "/directory", label: "Member directory", icon: Users },
      { to: "/hazards", label: "Hazard map", icon: MapPin },
      { to: "/help", label: "Help requests", icon: BookOpen },
      { to: "/escort", label: "Community care", icon: Shield },
      { to: "/lost-found", label: "Lost and found", icon: Search },
      { to: "/water", label: "Water and drainage", icon: Droplet },
      { to: "/cctv", label: "Camera registry", icon: Camera },
      { to: "/announcements", label: "Announcements", icon: Activity },
    ],
  },
];
export function WorkspaceSidebar({
  me,
  signOut,
}: {
  me: Profile;
  signOut: () => void;
}) {
  const [query, setQuery] = useState("");
  const { pathname } = useLocation();
  return (
    <aside className="workspace-sidebar">
      <Link className="workspace-brand" to="/">
        <Shield size={30} />
        <span>
          {tr("Safety Watch")}
          <small>{tr("NEIGHBORHOOD NETWORK")}</small>
        </span>
      </Link>
      <label className="workspace-search">
        <Search size={17} />
        <input
          aria-label={tr("Find a service")}
          placeholder={tr("Find a service")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <nav aria-label={tr("Workspace navigation")}>
        {navigation.map((group) => (
          <div key={group.group} className="sidebar-group">
            <p>{group.group}</p>
            {group.items
              .filter((item) =>
                item.label.toLowerCase().includes(query.toLowerCase()),
              )
              .map(({ to, label, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  aria-current={pathname === to ? "page" : undefined}
                >
                  <Icon size={19} />
                  <span>{label}</span>
                </Link>
              ))}
          </div>
        ))}
        {isAdmin(me) && (
          <Link
            to="/admin"
            aria-current={pathname === "/admin" ? "page" : undefined}
          >
            <Shield size={19} />
            {tr("Administration")}
          </Link>
        )}
        <Link
          to="/settings"
          aria-current={pathname === "/settings" ? "page" : undefined}
        >
          <Settings size={19} />
          {tr("Settings")}
        </Link>
      </nav>
      <div className="sidebar-account">
        <span className="workspace-avatar">
          {me.name.charAt(0).toUpperCase()}
        </span>
        <div>
          <b>{me.name}</b>
          <small>
            {me.street} {tr("· House")} {me.house}
          </small>
        </div>
        <button aria-label={tr("Sign out")} onClick={signOut}>
          <LogOut size={18} />
        </button>
      </div>
      <Link className="sidebar-phone" to="/qr">
        {tr("Open on your phone")}
        <ArrowUpRight size={16} />
      </Link>
    </aside>
  );
}

export function Dashboard({
  me,
  data,
  language,
}: {
  me: Profile;
  data: Snapshot;
  language: Language;
}) {
  const alerts = data.alerts
    .filter((alert) => alert.status === "published")
    .sort((left, right) => right.created_at.localeCompare(left.created_at));
  const featuredAlert = alerts[0];
  const notices = data.notices.filter(
    (notice) => notice.user_id === me.id && !notice.read_at,
  ).length;
  const schedules = data.community.water_schedules
    .filter(
      (schedule) =>
        schedule.street === me.street &&
        !!schedule.ends_at &&
        Date.parse(schedule.ends_at) > Date.now(),
    )
    .sort((left, right) =>
      (left.starts_at || "").localeCompare(right.starts_at || ""),
    );
  const nextWater = schedules[0];
  const waterTime = nextWater?.starts_at
    ? new Date(nextWater.starts_at).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      })
    : "";

  return (
    <div className="page home-page professional-dashboard">
      <header className="dashboard-header">
        <span className="dashboard-avatar" aria-hidden="true">
          {me.name.charAt(0).toUpperCase()}
        </span>
        <div className="home-greeting">
          <b>
            {tr("Hi,")} {me.name.split(" ")[0]}
          </b>
          <small>
            {me.street} - {tr("House")} {me.house}
          </small>
        </div>
        <div className="dashboard-header-actions">
          <Link
            className="round outline"
            to="/notifications"
            aria-label={tr("Notifications")}
          >
            <Bell size={21} />
            {notices > 0 && <span className="notification-dot" />}
          </Link>
        </div>
      </header>
      <h2 className="headline home-headline">
        <span>{t(language, "yourSafety")}</span>
        <strong>{t(language, "overview")}</strong>
      </h2>
      <Link className="sos-card dashboard-sos" to="/sos">
        <div>
          <h2>{tr("Emergency SOS")}</h2>
          <p>{tr("Nearby volunteers first. 112 is always one tap away.")}</p>
        </div>
        <span>{tr("SOS")}</span>
      </Link>
      {featuredAlert ? (
        <Link className="featured-alert home-featured-alert" to="/alerts">
          <div>
            <span
              className={"severity " + featuredAlert.severity.toLowerCase()}
            >
              {featuredAlert.severity}
            </span>
            <small>{tr("Active alert")}</small>
          </div>
          <h2>{featuredAlert.title}</h2>
          <p>{featuredAlert.category}</p>
        </Link>
      ) : (
        <div className="featured-alert quiet home-featured-alert">
          <div>
            <span className="severity normal">{tr("Clear")}</span>
            <small>{tr("Community alerts")}</small>
          </div>
          <h2>{tr("No active alerts")}</h2>
          <p>{tr("New community reports will appear here.")}</p>
        </div>
      )}
      <div className="home-tiles">
        <Link className="water-tile" to="/water">
          <div>
            {tr("Water supply")} <Droplet size={18} aria-hidden="true" />
          </div>
          <strong>{waterTime || tr("Updates")}</strong>
          <small>
            {nextWater
              ? nextWater.source
              : tr("No schedule posted for your street")}
          </small>
        </Link>
        <a className="emergency-tile" href="tel:112">
          <div>{tr("Emergency")}</div>
          <strong>112</strong>
          <small>{tr("Tap to call")}</small>
        </a>
      </div>
    </div>
  );
}
