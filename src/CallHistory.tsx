import { tr } from "./localize";
import { Link } from "react-router-dom";
import { ArrowDownLeft, ArrowUpRight, ArrowLeft, Phone } from "lucide-react";
import { displayName, type Profile, type Snapshot } from "./data";
export function CallHistory({ me, data }: { me: Profile; data: Snapshot }) {
  const calls = data.community.call_sessions
    .filter((c) => c.caller_id === me.id || c.callee_id === me.id)
    .sort((a, b) =>
      (b.started_at || b.created_at).localeCompare(
        a.started_at || a.created_at,
      ),
    );
  return (
    <div className="page">
      <Link
        className="round outline"
        to="/chats"
        aria-label={tr("Back to chats")}
      >
        <ArrowLeft />
      </Link>
      <h1 className="headline">
        <span>{tr("Your")}</span>
        <strong>{tr("Call history")}</strong>
      </h1>
      <p className="muted">
        {tr("Only call details are saved. Audio is never recorded.")}
      </p>
      {!calls.length && (
        <div className="simple-card">
          <Phone />
          <h2>{tr("No calls yet")}</h2>
          <p className="muted">
            {tr("Start a call from a private conversation.")}
          </p>
        </div>
      )}
      {calls.map((c) => {
        const outgoing = c.caller_id === me.id;
        const otherId = outgoing ? c.callee_id : c.caller_id;
        return (
          <article className="simple-card call-history-row" key={c.id}>
            {outgoing ? <ArrowUpRight /> : <ArrowDownLeft />}
            <div>
              <h2>
                {displayName(data.profiles.find((p) => p.id === otherId))}
              </h2>
              <p>
                {outgoing ? tr("Outgoing") : tr("Incoming")} · {c.status}
              </p>
              <small className="muted">
                {new Date(c.started_at || c.created_at).toLocaleString()}
              </small>
            </div>
            <Link
              className="round outline"
              to={`/chat/${otherId}`}
              aria-label={tr("Open conversation")}
            >
              <Phone size={20} />
            </Link>
          </article>
        );
      })}
    </div>
  );
}
