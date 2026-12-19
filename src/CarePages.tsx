import { tr } from "./localize";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Plus, ShieldCheck, Users } from "lucide-react";
import { service, displayName, type Profile, type Snapshot } from "./data";
import { errorMessage } from "./supabase";

export function CarePage({
  me,
  data,
  reload,
  restricted = false,
}: {
  me: Profile;
  data: Snapshot;
  reload: () => Promise<void>;
  restricted?: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState("active");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const table = restricted ? "child_reports" : "escort_requests";
  const title = restricted ? "Child safety" : "Walk together";
  const records = data.community[table]
    .filter(
      (r) =>
        (!restricted ||
          r.author_id === me.id ||
          me.admin_role === "community_admin") &&
        (filter === "all" ||
          (filter === "active"
            ? ["open", "accepted"].includes(r.status || "")
            : r.author_id === me.id)),
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  async function action(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
      await reload();
    } catch (err) {
      setError(errorMessage(err, "Could not save this request."));
    } finally {
      setBusy(false);
    }
  }
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    await action(async () => {
      await service.createRecord(
        table,
        {
          title: String(form.get("title") || "").trim(),
          body: String(form.get("body") || "").trim(),
          status: "open",
          ...(!restricted ? { street: me.street } : {}),
        },
        me.id,
      );
      setAdding(false);
    });
  }
  return (
    <div className="page care-page">
      <div className="topline">
        <Link
          className="round outline"
          to="/safety"
          aria-label={tr("Back to safety")}
        >
          <ArrowLeft />
        </Link>
        <button
          className="round white"
          aria-label={`New ${title} request`}
          onClick={() => setAdding(true)}
        >
          <Plus />
        </button>
      </div>
      <h1 className="headline">
        <span>{tr("Community care")}</span>
        <strong>{title}</strong>
      </h1>
      <div className="simple-card care-intro">
        {restricted ? <ShieldCheck /> : <Users />}
        <p>
          {restricted
            ? tr(
                "Reports are visible only to you and community administrators. Share only the details needed to help; use 112 for immediate danger.",
              )
            : tr(
                "Request company for a walk or offer to accompany a neighbor. Agree on a public meeting point in private chat. Members are not background-checked by this app.",
              )}
        </p>
      </div>
      {!restricted && (
        <div className="record-actions">
          <Link className="secondary" to="/alerts/new">
            {tr("Share a street safety alert")}
          </Link>
          <Link className="secondary" to="/child-safety">
            {tr("Child safety reports")}
          </Link>
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {adding && (
        <form className="simple-card stack" onSubmit={create}>
          <h2>
            {restricted ? tr("New restricted report") : tr("Request an escort")}
          </h2>
          <label>
            {restricted
              ? tr("Brief concern")
              : tr("Public meeting point and time")}
            <input name="title" required minLength={2} maxLength={120} />
          </label>
          <label>
            {tr("Details")}
            <textarea name="body" required minLength={2} maxLength={2000} />
          </label>
          <button className="primary" disabled={busy}>
            {busy
              ? tr("Saving…")
              : restricted
                ? tr("Send restricted report")
                : tr("Share escort request")}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => setAdding(false)}
          >
            {tr("Cancel")}
          </button>
        </form>
      )}
      <div className="report-filters">
        {["active", "mine", "all"].map((value) => (
          <button
            key={value}
            className={`pill ${filter === value ? "active" : ""}`}
            onClick={() => setFilter(value)}
          >
            {value === "mine"
              ? tr("My requests")
              : value === "active"
                ? tr("Active")
                : tr("All")}
          </button>
        ))}
      </div>
      {!records.length && (
        <div className="simple-card">
          <h2>{tr("No requests here")}</h2>
          <p className="muted">
            {tr("Your community care requests will appear here.")}
          </p>
        </div>
      )}
      {records.map((r) => {
        const mine = r.author_id === me.id;
        const participant = mine || r.assigned_id === me.id;
        const helper = data.profiles.find((p) => p.id === r.assigned_id);
        return (
          <article className="simple-card" key={r.id}>
            <small className="eyebrow">
              {r.status} · {new Date(r.created_at).toLocaleDateString()}
            </small>
            <h2>{r.title}</h2>
            <p>{r.body}</p>
            {!restricted && (
              <p className="muted">
                {displayName(data.profiles.find((p) => p.id === r.author_id))} ·{" "}
                {r.street}
                {helper ? ` · Accompanied by ${helper.name}` : ""}
              </p>
            )}
            <div className="record-actions">
              {!restricted && r.status === "open" && !mine && (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    void action(() =>
                      service.updateRecord(table, r.id, "accepted", me.id),
                    )
                  }
                >
                  {tr("Offer to accompany")}
                </button>
              )}
              {!restricted && participant && r.status === "accepted" && (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    void action(() =>
                      service.updateRecord(table, r.id, "completed", me.id),
                    )
                  }
                >
                  {tr("Complete walk")}
                </button>
              )}
              {!restricted &&
                mine &&
                ["open", "accepted"].includes(r.status || "") && (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      void action(() =>
                        service.updateRecord(table, r.id, "cancelled", me.id),
                      )
                    }
                  >
                    {tr("Cancel request")}
                  </button>
                )}
              {restricted && r.status === "open" && (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    void action(() =>
                      service.updateRecord(table, r.id, "resolved", me.id),
                    )
                  }
                >
                  {tr("Mark resolved")}
                </button>
              )}
              {!mine && (
                <Link className="secondary" to={`/chat/${r.author_id}`}>
                  {tr("Contact requester")}
                </Link>
              )}
              {mine && helper && (
                <Link className="secondary" to={`/chat/${helper.id}`}>
                  {tr("Contact companion")}
                </Link>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
