import { tr } from "./localize";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { service, type Profile } from "./data";
import { clearPendingSos, expiredSos, pendingSos } from "./sosQueue";

export function OfflineSos({
  me,
  reload,
}: {
  me: Profile;
  reload: () => Promise<void>;
}) {
  const [request, setRequest] = useState(() => pendingSos(me.id));
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);
  const [sent, setSent] = useState("");
  const running = useRef(false);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    let mounted = true;
    const check = async () => {
      const next = pendingSos(me.id);
      setRequest(next);
      setExpired(next ? expiredSos(next) : false);
      if (!next || expiredSos(next) || !navigator.onLine || running.current)
        return;
      running.current = true;
      setBusy(true);
      try {
        const result = await service.addSos(next.payload, next.id);
        clearPendingSos(me.id);
        if (mounted) {
          setSent(result.id);
          await reload();
          if (mounted && location.pathname === "/sos")
            navigate(`/sos/${result.id}`);
        }
      } catch {
        /* Retain the same id until delivery is confirmed or retry expires. */
      } finally {
        running.current = false;
        if (mounted) setBusy(false);
      }
    };
    const update = () => {
      void check();
    };
    window.addEventListener("safety-sos-queue", update);
    window.addEventListener("online", update);
    window.addEventListener("storage", update);
    const interval = window.setInterval(update, 5000);
    update();
    return () => {
      mounted = false;
      clearInterval(interval);
      window.removeEventListener("safety-sos-queue", update);
      window.removeEventListener("online", update);
      window.removeEventListener("storage", update);
    };
  }, [location.pathname, me.id, navigate, reload]);
  if (sent && !request)
    return (
      <div className="sos-queue" role="status">
        <b>{tr("Your SOS was delivered.")}</b>
        <Link to={`/sos/${sent}`} onClick={() => setSent("")}>
          {tr("View your SOS and share location")}
        </Link>
        <button onClick={() => setSent("")}>{tr("Dismiss")}</button>
      </div>
    );
  if (!request) return null;
  return (
    <div className="sos-queue" role="alert">
      <b>
        {expired
          ? tr("SOS delivery unconfirmed. Automatic retry has stopped.")
          : busy
            ? tr("Trying to deliver your SOS…")
            : tr("SOS delivery unconfirmed. Waiting for connection.")}
      </b>
      <p>
        {expired
          ? tr("Check active requests before sending again.")
          : tr(
              "The app will retry for up to two minutes while open. Call 112 if you need immediate help.",
            )}
      </p>
      <div>
        <a href="tel:112">{tr("Call 112")}</a>
        <Link to="/safety">{tr("Check active requests")}</Link>
        <button disabled={busy} onClick={() => clearPendingSos(me.id)}>
          {tr("Stop retrying")}
        </button>
      </div>
    </div>
  );
}
