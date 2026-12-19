import { tr } from "./localize";
import { useEffect, useState } from "react";
import { service } from "./data";

export function Photo({
  path,
  kind,
  alt = "Shared photo",
}: {
  path: string;
  kind: "alert" | "chat";
  alt?: string;
}) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void service
      .photoUrl(path, kind)
      .then((value) => {
        if (active) setUrl(value);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [path, kind]);
  return failed ? (
    <p className="muted">{tr("Photo unavailable. Try reloading.")}</p>
  ) : url ? (
    <a href={url} target="_blank" rel="noreferrer">
      <img className="shared-photo" src={url} alt={alt} />
    </a>
  ) : (
    <p className="muted">{tr("Loading photo…")}</p>
  );
}
