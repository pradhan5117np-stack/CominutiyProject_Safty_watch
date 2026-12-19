import { tr } from "./localize";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Flag, Shield, ArrowLeft } from "lucide-react";
import { service, isAdmin, type Profile, type Snapshot } from "./data";

export function ReportAction({
  me,
  targetType,
  targetId,
}: {
  me: Profile;
  targetType: "alert" | "member";
  targetId: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await service.reportContent(me.id, targetType, targetId, reason);
      setSent(true);
      setOpen(false);
      setReason("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send report.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="report-action">
      {sent ? (
        <p role="status" className="muted">
          {tr("Report sent to community administrators.")}
        </p>
      ) : (
        <button className="text-button" onClick={() => setOpen(!open)}>
          <Flag size={16} /> {tr("Report")}{" "}
          {targetType === "alert" ? tr("this alert") : tr("member")}
        </button>
      )}
      {open && (
        <form className="stack report-form" onSubmit={(e) => void submit(e)}>
          <label>
            {tr("Reason for report")}
            <textarea
              required
              minLength={5}
              maxLength={2000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={tr(
                "Describe the concern so an administrator can review it.",
              )}
            />
          </label>
          <p className="muted">
            {tr("Your report is visible to you and community administrators.")}
          </p>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy ? tr("Sending…") : tr("Send report")}
          </button>
          <button
            className="secondary"
            type="button"
            onClick={() => setOpen(false)}
          >
            {tr("Cancel")}
          </button>
        </form>
      )}
    </div>
  );
}

export function ConversationControls({
  me,
  other,
  data,
  reload,
}: {
  me: Profile;
  other: Profile;
  data: Snapshot;
  reload: () => Promise<void>;
}) {
  const blocked = data.blocks.some(
    (b) => b.blocker_id === me.id && b.blocked_id === other.id,
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <details className="conversation-controls">
      <summary>
        <Shield size={16} />
        {tr("Privacy and safety")}
      </summary>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <p className="muted">
        {tr(
          "Blocking stops new messages and incoming calls from this member. Previous messages stay in your conversation.",
        )}
      </p>
      <button
        className="secondary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            await service.setBlock(me.id, other.id, !blocked);
            await reload();
          } catch (err) {
            setError(
              err instanceof Error ? err.message : "Could not update block.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {blocked ? tr("Unblock member") : tr("Block member")}
      </button>
      <ReportAction me={me} targetType="member" targetId={other.id} />
    </details>
  );
}

export function ModerationPage({
  me,
  data,
  reload,
}: {
  me: Profile;
  data: Snapshot;
  reload: () => Promise<void>;
}) {
  const [filter, setFilter] = useState("open");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!isAdmin(me))
    return (
      <div className="page">
        <h1>{tr("Admin access required")}</h1>
        <Link to="/">{tr("Return home")}</Link>
      </div>
    );
  const reports = data.reports.filter(
    (r) => filter === "all" || r.status === filter,
  );
  async function review(id: string, status: "reviewed" | "dismissed") {
    setBusy(true);
    setError("");
    try {
      await service.reviewReport(id, status, me.id);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update report.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page">
      <Link
        className="round outline"
        to="/admin"
        aria-label={tr("Back to administration")}
      >
        <ArrowLeft />
      </Link>
      <h1 className="headline">
        <span>{tr("Content")}</span>
        <strong>{tr("Review queue")}</strong>
      </h1>
      <p className="muted">
        {tr(
          "Review community concerns. Closing a report records your review; it does not remove the reported item.",
        )}
      </p>
      <div className="report-filters">
        {["open", "reviewed", "dismissed", "all"].map((value) => (
          <button
            key={value}
            className={`pill ${filter === value ? "active" : ""}`}
            onClick={() => setFilter(value)}
          >
            {value[0].toUpperCase() + value.slice(1)}
          </button>
        ))}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!reports.length && (
        <div className="simple-card">
          <h2>
            {tr("No")} {filter === "all" ? "" : filter} {tr("reports")}
          </h2>
          <p className="muted">
            {tr("Reports from members will appear here.")}
          </p>
        </div>
      )}
      {reports.map((r) => (
        <article className="simple-card" key={r.id}>
          <small className="eyebrow">
            {r.target_type} {tr("report ·")} {r.status}
          </small>
          <h2>{r.reason}</h2>
          <p className="muted">
            {tr("Submitted")}
            {new Date(r.created_at).toLocaleString()}
          </p>
          <Link
            className="text-button"
            to={
              r.target_type === "alert"
                ? `/alert/${r.target_id}`
                : `/chat/${r.target_id}`
            }
          >
            {tr("View reported")}
            {r.target_type}
          </Link>
          {r.status === "open" && (
            <div className="record-actions">
              <button
                className="primary"
                disabled={busy}
                onClick={() => void review(r.id, "reviewed")}
              >
                {tr("Mark reviewed")}
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => void review(r.id, "dismissed")}
              >
                {tr("Dismiss report")}
              </button>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
