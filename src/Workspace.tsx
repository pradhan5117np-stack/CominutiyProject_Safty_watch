import { tr } from "./localize";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  Bell,
  BookOpen,
  Camera,
  ChevronRight,
  Droplet,
  Home,
  LogOut,
  MapPin,
  MessageCircle,
  Plus,
  Search,
  Settings,
  Shield,
  Users,
} from "lucide-react";
import { cloudConfigured, isAdmin, type Profile, type Snapshot } from "./data";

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

const timeLabel = (value: string) =>
  new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
export function Dashboard({ me, data }: { me: Profile; data: Snapshot }) {
  const active = data.sos.filter(
    (s) =>
      !["resolved", "cancelled"].includes(s.status) &&
      (s.street === me.street ||
        me.role === "Emergency volunteer" ||
        isAdmin(me)),
  );
  const alerts = data.alerts
    .filter((a) => a.status === "published")
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const unread = data.messages.filter(
    (m) => m.recipient_id === me.id && !m.read_at,
  ).length;
  const notices = data.notices.filter(
    (n) => n.user_id === me.id && !n.read_at,
  ).length;
  const announcements = [...data.community.announcements]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 3);
  const schedules = data.community.water_schedules
    .filter(
      (s) =>
        s.street === me.street &&
        !!s.ends_at &&
        Date.parse(s.ends_at) > Date.now(),
    )
    .sort((a, b) => (a.starts_at || "").localeCompare(b.starts_at || ""));
  const nextWater = schedules[0];
  return (
    <div className="page home-page professional-dashboard">
      <header className="dashboard-header">
        <div>
          <div className="eyebrow">
            {me.street} {tr("· House")} {me.house}
          </div>
          <h1>
            {tr("Hi,")} {me.name.split(" ")[0]}
          </h1>
          <p>{tr("Your neighborhood, connected.")}</p>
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
          <Link
            className="workspace-avatar"
            to="/settings"
            aria-label={tr("Your settings")}
          >
            {me.name.charAt(0).toUpperCase()}
          </Link>
        </div>
      </header>
      <div className="dashboard-title">
        <div>
          <span className="section-kicker">{tr("COMMUNITY OVERVIEW")}</span>
          <h2>{tr("Stay informed. Stay connected.")}</h2>
        </div>
        <span className="connection-label">
          <i />
          {cloudConfigured ? tr("Cloud workspace") : tr("Local demo")}
        </span>
      </div>
      <div className="dashboard-metrics">
        <Link to="/safety">
          <span>
            <Shield size={18} />
            {tr("Active SOS")}
          </span>
          <strong className={active.length ? "critical-text" : ""}>
            {active.length}
          </strong>
          <small>
            {active.length
              ? tr("Requests need attention")
              : tr("No active requests")}
          </small>
        </Link>
        <Link to="/alerts">
          <span>
            <Bell size={18} />
            {tr("Published alerts")}
          </span>
          <strong>{alerts.length}</strong>
          <small>{tr("View community updates")}</small>
        </Link>
        <Link to="/chats">
          <span>
            <MessageCircle size={18} />
            {tr("Unread messages")}
          </span>
          <strong>{unread}</strong>
          <small>{tr("Private conversations")}</small>
        </Link>
      </div>
      <div className="dashboard-columns">
        <div className="dashboard-main">
          <Link className="dashboard-sos" to="/sos">
            <div>
              <span className="section-kicker">{tr("WHEN YOU NEED HELP")}</span>
              <h2>{tr("Emergency SOS")}</h2>
              <p>
                {tr(
                  "Send an alert to your street, volunteers and administrators.",
                )}
              </p>
              <small>{tr("Review first. Tap twice to send.")}</small>
            </div>
            <span className="sos-orb">{tr("SOS")}</span>
          </Link>
          <section className="dashboard-section">
            <div className="section-heading">
              <h2>{tr("Community alerts")}</h2>
              <Link to="/alerts">
                {tr("View all")}
                <ChevronRight size={16} />
              </Link>
            </div>
            {alerts.length ? (
              alerts.slice(0, 3).map((a) => (
                <Link
                  key={a.id}
                  className="dashboard-alert"
                  to={`/alert/${a.id}`}
                >
                  <div>
                    <span className={`severity ${a.severity.toLowerCase()}`}>
                      {a.severity}
                    </span>
                    <small>{timeLabel(a.created_at)}</small>
                  </div>
                  <h3>{a.title}</h3>
                  <p>{a.description}</p>
                  <span className="alert-category">
                    {a.category}
                    <ArrowUpRight size={16} />
                  </span>
                </Link>
              ))
            ) : (
              <div className="dashboard-empty">
                <Shield size={28} />
                <h3>{tr("No published alerts")}</h3>
                <p>{tr("Updates from your community will appear here.")}</p>
              </div>
            )}
            <Link className="secondary" to="/alerts/new">
              <Plus size={18} />
              {tr("Report an alert")}
            </Link>
          </section>
          <section className="dashboard-section">
            <div className="section-heading">
              <h2>{tr("Neighborhood services")}</h2>
              <Link to="/more">
                {tr("All services")}
                <ChevronRight size={16} />
              </Link>
            </div>
            <div className="service-grid">
              {[
                {
                  to: "/directory",
                  icon: Users,
                  title: "Find a neighbor",
                  detail: `${data.profiles.length} registered members`,
                },
                {
                  to: "/hazards",
                  icon: MapPin,
                  title: "Hazard map",
                  detail: "Report and track local hazards",
                },
                {
                  to: "/help",
                  icon: BookOpen,
                  title: "Help requests",
                  detail: "Support someone nearby",
                },
                {
                  to: "/chats",
                  icon: MessageCircle,
                  title: "Open chats",
                  detail: "Keep your phone number private",
                },
              ].map(({ to, icon: Icon, title, detail }) => (
                <Link key={to} to={to}>
                  <span className="service-icon">
                    <Icon size={22} />
                  </span>
                  <b>{title}</b>
                  <small>{detail}</small>
                  <ArrowUpRight className="service-arrow" size={17} />
                </Link>
              ))}
            </div>
          </section>
        </div>
        <div className="dashboard-aside">
          <section className="water-panel">
            <span className="section-kicker">
              <Droplet size={17} />
              {tr("WATER SUPPLY")}
            </span>
            <h2>
              {nextWater
                ? tr("Next scheduled supply")
                : tr("Your street’s schedule")}
            </h2>
            <p>
              {nextWater
                ? new Date(nextWater.starts_at!).toLocaleString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })
                : tr("No upcoming schedule has been shared for your street.")}
            </p>
            {nextWater && <small>{nextWater.source}</small>}
            <Link to="/water">
              {tr("View water updates")}
              <ArrowUpRight size={18} />
            </Link>
          </section>
          <section className="dashboard-section community-board">
            <div className="section-heading">
              <h2>{tr("Community board")}</h2>
              <Link to="/announcements" aria-label={tr("All announcements")}>
                <ArrowUpRight size={19} />
              </Link>
            </div>
            {announcements.length ? (
              announcements.map((a) => (
                <Link className="board-item" to="/announcements" key={a.id}>
                  <small>{timeLabel(a.created_at)}</small>
                  <b>{a.title}</b>
                  <p>{a.body}</p>
                </Link>
              ))
            ) : (
              <p className="muted">
                {tr("Community announcements will appear here.")}
              </p>
            )}
            <Link className="board-footer" to="/community">
              {tr("Explore your community")}
              <ChevronRight size={17} />
            </Link>
          </section>
          <a className="emergency-contact" href="tel:112">
            <span className="service-icon">
              <Shield size={22} />
            </span>
            <div>
              <small>{tr("Emergency services")}</small>
              <strong>{tr("Call 112")}</strong>
            </div>
            <ArrowUpRight size={20} />
          </a>
          {isAdmin(me) && (
            <Link className="admin-summary" to="/admin">
              <Shield size={20} />
              <div>
                <b>{tr("Community administration")}</b>
                <small>
                  {data.profiles.filter((p) => !p.approved).length}
                  {tr("pending members ·")}{" "}
                  {data.alerts.filter((a) => a.status === "pending").length}{" "}
                  {tr("alerts to review")}
                </small>
              </div>
              <ChevronRight size={18} />
            </Link>
          )}
          <p className="dashboard-footnote">
            {cloudConfigured
              ? tr("Your data is shared with authorized community members.")
              : tr(
                  "Local demo data is shared between tabs in this browser. Cloud setup is pending.",
                )}
          </p>
        </div>
      </div>
    </div>
  );
}
