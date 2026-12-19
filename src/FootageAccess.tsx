import { tr } from "./localize";
import { useEffect, useState } from "react";
import { service, type Profile } from "./data";
import { type CommunityRecord } from "./community";
import { errorMessage } from "./supabase";

export function FootageAccess({
  request,
  ownerId,
  me,
  reload,
}: {
  request: CommunityRecord;
  ownerId?: string;
  me: Profile;
  reload: () => Promise<void>;
}) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(
    Date.parse(request.expires_at || "") <= Date.now(),
  );
  useEffect(() => {
    const left = Date.parse(request.expires_at || "") - Date.now();
    if (!Number.isFinite(left) || left <= 0) {
      setExpired(true);
      return;
    }
    setExpired(false);
    const timer = window.setTimeout(() => {
      setExpired(true);
      setUrl("");
    }, left);
    return () => clearTimeout(timer);
  }, [request.expires_at]);
  useEffect(
    () => () => {
      if (url.startsWith("blob:")) URL.revokeObjectURL(url);
    },
    [url],
  );
  if (request.status !== "approved" || expired) return null;
  if (me.id !== ownerId && me.id !== request.requester_id) return null;
  return (
    <div className="footage-access stack">
      {me.id === ownerId && (
        <label>
          {request.footage_path
            ? tr("Replace approved footage")
            : tr("Upload approved footage")}
          <input
            type="file"
            accept="video/mp4,video/webm"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setBusy(true);
              setError("");
              try {
                await service.uploadFootage(file, request.id, me.id);
                setUrl("");
                await reload();
              } catch (err) {
                setError(errorMessage(err, "Could not upload footage."));
              } finally {
                setBusy(false);
                e.target.value = "";
              }
            }}
          />
          <small className="muted">
            {tr("MP4 or WebM, up to 25 MB. Access ends with this approval.")}
          </small>
        </label>
      )}
      {request.footage_path ? (
        <button
          className="secondary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              setUrl(await service.footageUrl(request.id, me.id));
            } catch (err) {
              setError(errorMessage(err, "Footage is unavailable."));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? tr("Please wait…") : tr("Open approved footage")}
        </button>
      ) : (
        <p className="muted">
          {tr("Waiting for the owner to upload the approved clip.")}
        </p>
      )}
      {url && (
        <video
          className="footage-player"
          controls
          playsInline
          preload="metadata"
          src={url}
          aria-label={tr("Approved camera footage")}
        >
          <track kind="captions" />
        </video>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
