import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Plus, MapPin, Search, X } from "lucide-react";
import L from "leaflet";
import {
  service,
  isAdmin,
  displayName,
  type Profile,
  type Snapshot,
} from "./data";
import {
  type CommunityTable,
  type CommunityInput,
  type CommunityRecord,
} from "./community";

type Props = { me: Profile; data: Snapshot; reload: () => Promise<void> };
const titles: Record<CommunityTable, string> = {
  lost_found: "Lost and found",
  hazards: "Hazard map",
  water_schedules: "Water supply",
  drainage_reports: "Drainage reports",
  cctv_cameras: "CCTV registry",
  cctv_requests: "Footage requests",
  announcements: "Announcements",
  audit_logs: "Activity log",
};
const dates = (value?: string) =>
  value
    ? new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "";

function HazardMap({ records }: { records: CommunityRecord[] }) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const points = records.filter((r) => r.lat != null && r.lng != null);
    if (!container.current || !points.length) return;
    const map = L.map(container.current, { scrollWheelZoom: false });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    const bounds = L.latLngBounds([]);
    for (const record of points) {
      const position = L.latLng(record.lat!, record.lng!);
      bounds.extend(position);
      const label = document.createElement("span");
      label.textContent = record.title || "Hazard";
      L.circleMarker(position, {
        color: record.status === "resolved" ? "#3dc2a8" : "#f2b24a",
        radius: 10,
      })
        .addTo(map)
        .bindPopup(label);
    }
    map.fitBounds(bounds, { padding: [25, 25], maxZoom: 16 });
    return () => {
      map.remove();
    };
  }, [records]);
  return records.some((r) => r.lat != null) ? (
    <div
      ref={container}
      className="community-map"
      aria-label="Reported hazards map"
    />
  ) : null;
}

export function CommunityRecordsPage({
  me,
  data,
  reload,
  table,
}: Props & { table: CommunityTable }) {
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [requestCamera, setRequestCamera] = useState("");
  const admin = isAdmin(me);
  const isWater = table === "water_schedules";
  const isCamera = table === "cctv_cameras";
  const isAudit = table === "audit_logs";
  const isRequest = table === "cctv_requests";
  const canCreate =
    !isAudit && !isRequest && (table !== "announcements" || admin);
  const statusTable = ["hazards", "lost_found", "drainage_reports"].includes(
    table,
  );
  const records = data.community[table]
    .filter((record) => {
      if (isAudit && !admin) return false;
      if (
        isRequest &&
        record.requester_id !== me.id &&
        !data.community.cctv_cameras.some(
          (c) => c.id === record.camera_id && c.owner_id === me.id,
        ) &&
        !admin
      )
        return false;
      const searchable = [
        record.title,
        record.body,
        record.street,
        record.description,
        record.action,
        record.reason,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return (
        searchable.includes(search.toLowerCase()) &&
        (filter === "all" || record.status === filter)
      );
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  async function action(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
      await reload();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) || "").trim();
    const target = requestCamera ? "cctv_requests" : table;
    let input: CommunityInput;
    if (requestCamera)
      input = {
        camera_id: requestCamera,
        reason: text("reason"),
        status: "pending",
      };
    else if (isWater)
      input = {
        street: text("street"),
        starts_at: new Date(text("starts_at")).toISOString(),
        ends_at: new Date(text("ends_at")).toISOString(),
        source: text("source"),
      };
    else if (isCamera)
      input = { street: text("street"), description: text("description") };
    else
      input = {
        title: text("title"),
        body: text("body"),
        ...(statusTable ? { status: "open" } : {}),
        ...(table === "hazards" && location ? location : {}),
      };
    await action(async () => {
      await service.createRecord(target, input, me.id);
      setAdding(false);
      setRequestCamera("");
      setLocation(null);
    });
  }
  function locate() {
    setError("");
    if (!navigator.geolocation) {
      setError("Location is unavailable. You can still describe the place.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => setLocation({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () =>
        setError(
          "Location could not be read. Describe the place in your report.",
        ),
      { timeout: 10000 },
    );
  }
  return (
    <div className="page records-page">
      <div className="topline">
        <Link
          className="round outline"
          to="/utilities"
          aria-label="Back to utilities"
        >
          <ArrowLeft />
        </Link>
        {canCreate && (
          <button
            className="round white"
            aria-label={`Add ${titles[table]}`}
            onClick={() => {
              setAdding(true);
              setError("");
            }}
          >
            <Plus />
          </button>
        )}
      </div>
      <h1 className="headline">
        <span>Community</span>
        <strong>{titles[table]}</strong>
      </h1>
      {isCamera && (
        <>
          <p className="muted">
            Register a camera you own. Requests go to its owner; camera feeds
            are never shown here.
          </p>
          <Link className="feature-link" to="/footage-requests">
            View footage requests
          </Link>
        </>
      )}
      {isWater && (
        <Link className="feature-link" to="/drainage">
          Report blocked drains or flooding
        </Link>
      )}
      {isRequest && (
        <p className="muted">
          Owner approval lasts 24 hours. Arrange footage directly with the owner
          in private chat. This app does not provide video access.
        </p>
      )}
      {table === "drainage_reports" && (
        <p className="muted">
          Each new drainage report also appears in the hazard list.
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {(adding || requestCamera) && (
        <form className="record-form stack" onSubmit={(e) => void submit(e)}>
          <div className="topline">
            <h2>
              {requestCamera ? "Request footage" : "Add a community update"}
            </h2>
            <button
              type="button"
              className="round outline"
              aria-label="Close form"
              onClick={() => {
                setAdding(false);
                setRequestCamera("");
              }}
            >
              <X />
            </button>
          </div>
          {requestCamera ? (
            <label>
              Reason and time period
              <textarea
                name="reason"
                required
                minLength={2}
                maxLength={2000}
                placeholder="Describe the incident and the date/time needed"
              />
            </label>
          ) : isWater ? (
            <>
              <label>
                Street
                <input
                  name="street"
                  required
                  maxLength={100}
                  defaultValue={me.street}
                />
              </label>
              <label>
                Start time
                <input name="starts_at" type="datetime-local" required />
              </label>
              <label>
                End time
                <input name="ends_at" type="datetime-local" required />
              </label>
              <label>
                Source
                <select name="source" aria-label="Source">
                  <option>Community-reported</option>
                  <option>Estimated</option>
                  {admin && <option>Official</option>}
                </select>
              </label>
            </>
          ) : isCamera ? (
            <>
              <label>
                Street
                <input
                  name="street"
                  required
                  maxLength={100}
                  defaultValue={me.street}
                />
              </label>
              <label>
                Camera coverage
                <textarea
                  name="description"
                  required
                  minLength={2}
                  maxLength={2000}
                  placeholder="Describe the public area covered"
                />
              </label>
            </>
          ) : (
            <>
              <label>
                Title
                <input
                  name="title"
                  required
                  minLength={2}
                  maxLength={120}
                  placeholder={
                    table === "lost_found"
                      ? "Lost or found: item description"
                      : "Short, clear title"
                  }
                />
              </label>
              <label>
                Details
                <textarea
                  name="body"
                  required
                  minLength={2}
                  maxLength={2000}
                  placeholder="Include the location and useful details"
                />
              </label>
              {table === "hazards" && (
                <>
                  <button type="button" className="secondary" onClick={locate}>
                    <MapPin />{" "}
                    {location
                      ? "Update report location"
                      : "Use my current location"}
                  </button>
                  {location && (
                    <p className="muted">
                      Location added to this report.{" "}
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => setLocation(null)}
                      >
                        Remove
                      </button>
                    </p>
                  )}
                </>
              )}
            </>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : requestCamera ? "Send request" : "Save update"}
          </button>
        </form>
      )}
      <label className="record-search">
        <Search size={20} />
        <input
          aria-label={`Search ${titles[table]}`}
          placeholder="Search updates"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {statusTable && (
        <div className="pills">
          {["all", "open", "resolved"].map((value) => (
            <button
              key={value}
              className={`pill ${filter === value ? "active" : ""}`}
              onClick={() => setFilter(value)}
            >
              {value[0].toUpperCase() + value.slice(1)}
            </button>
          ))}
        </div>
      )}
      {table === "hazards" && <HazardMap records={records} />}
      {!records.length && (
        <div className="simple-card">
          <h2>No updates yet</h2>
          <p className="muted">
            {search || filter !== "all"
              ? "Try another search or filter."
              : canCreate
                ? "Use the plus button to share the first update."
                : "Community updates will appear here."}
          </p>
        </div>
      )}
      {records.map((record) => {
        const ownerId =
          record.author_id ||
          record.owner_id ||
          record.requester_id ||
          record.actor_id;
        const owner = data.profiles.find((p) => p.id === ownerId);
        const camera = data.community.cctv_cameras.find(
          (c) => c.id === record.camera_id,
        );
        const expired =
          record.status === "approved" &&
          !!record.expires_at &&
          new Date(record.expires_at).getTime() <= Date.now();
        return (
          <article className="simple-card record-card" key={record.id}>
            <div className="eyebrow">
              {record.source ||
                (expired ? "Expired" : record.status) ||
                (isCamera ? record.street : dates(record.created_at))}
            </div>
            <h2>
              {record.title ||
                record.street ||
                record.action ||
                camera?.description ||
                "Footage request"}
            </h2>
            <p>{record.body || record.description || record.reason}</p>
            {isWater && (
              <p>
                <time>{dates(record.starts_at)}</time>
                <br />
                to <time>{dates(record.ends_at)}</time>
              </p>
            )}
            {record.expires_at && (
              <p className="muted">
                Approval expires: {dates(record.expires_at)}
              </p>
            )}
            <p className="muted">
              {displayName(owner)} · {dates(record.created_at)}
            </p>
            <div className="record-actions">
              {record.lat != null && record.lng != null && (
                <a
                  className="secondary"
                  target="_blank"
                  rel="noreferrer"
                  href={`https://www.openstreetmap.org/?mlat=${record.lat}&mlon=${record.lng}#map=17/${record.lat}/${record.lng}`}
                >
                  Open in maps
                </a>
              )}
              {statusTable && (ownerId === me.id || admin) && (
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() =>
                    void action(() =>
                      service.updateRecord(
                        table,
                        record.id,
                        record.status === "resolved" ? "open" : "resolved",
                        me.id,
                      ),
                    )
                  }
                >
                  {record.status === "resolved" ? "Reopen" : "Mark resolved"}
                </button>
              )}
              {isCamera && ownerId !== me.id && (
                <button
                  className="primary"
                  onClick={() => {
                    setRequestCamera(record.id);
                    setAdding(false);
                    setError("");
                  }}
                >
                  Request footage
                </button>
              )}
              {isRequest &&
                camera?.owner_id === me.id &&
                record.status === "pending" && (
                  <>
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() =>
                        void action(() =>
                          service.updateRecord(
                            table,
                            record.id,
                            "approved",
                            me.id,
                          ),
                        )
                      }
                    >
                      Approve for 24 hours
                    </button>
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() =>
                        void action(() =>
                          service.updateRecord(
                            table,
                            record.id,
                            "rejected",
                            me.id,
                          ),
                        )
                      }
                    >
                      Reject
                    </button>
                  </>
                )}
              {ownerId && ownerId !== me.id && !isAudit && (
                <Link className="text-button" to={`/chat/${ownerId}`}>
                  Contact {isCamera ? "owner" : "member"}
                </Link>
              )}
              {isRequest &&
                record.requester_id === me.id &&
                camera?.owner_id && (
                  <Link className="text-button" to={`/chat/${camera.owner_id}`}>
                    Contact camera owner
                  </Link>
                )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function AdminOverview({ me, data, reload }: Props) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!isAdmin(me))
    return (
      <div className="page">
        <h1>Admin access required</h1>
        <Link to="/">Return home</Link>
      </div>
    );
  return (
    <div className="page">
      <Link
        className="round outline"
        to="/settings"
        aria-label="Back to settings"
      >
        <ArrowLeft />
      </Link>
      <h1 className="headline">
        <span>Community</span>
        <strong>Administration</strong>
      </h1>
      <div className="simple-card">
        <h2>
          {data.profiles.filter((p) => !p.approved).length} pending members
        </h2>
        <p>
          {data.alerts.filter((a) => a.status === "pending").length} alerts
          awaiting review
        </p>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {me.admin_role === "community_admin" && (
        <label className="setting-row">
          Auto-approve new members
          <input
            type="checkbox"
            checked={data.autoApprove}
            disabled={busy}
            onChange={async (e) => {
              setBusy(true);
              setError("");
              try {
                await service.setAutoApprove(e.target.checked, me.id);
                await reload();
              } catch (err) {
                setError(
                  err instanceof Error
                    ? err.message
                    : "Could not save setting.",
                );
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
      )}
      <Link className="feature-link" to="/members">
        Manage members
      </Link>
      <Link className="feature-link" to="/alerts">
        Review alerts
      </Link>
      <Link className="feature-link" to="/announcements">
        Publish announcements
      </Link>
      <Link className="feature-link" to="/audit">
        View activity log
      </Link>
    </div>
  );
}
