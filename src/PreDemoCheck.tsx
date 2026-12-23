import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Copy, RefreshCw } from "lucide-react";
import { t, type Language } from "./i18n";
import { tr } from "./localize";
import { supabase } from "./supabase";
import type { Profile } from "./data";

type CheckResult = {
  key: string;
  label: string;
  passed: boolean;
  detail: string;
  fix: string;
};

const pause = (duration: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, duration));

async function permissionState(name: PermissionName) {
  if (!navigator.permissions) return "unavailable";
  try {
    return (await navigator.permissions.query({ name })).state;
  } catch {
    return "unavailable";
  }
}

async function checkRealtime() {
  if (!supabase) return false;
  const channel = supabase.channel(`pre-demo-check:${crypto.randomUUID()}`);
  try {
    return await new Promise<boolean>((resolve) => {
      let done = false;
      const finish = (value: boolean) => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        resolve(value);
      };
      const timer = window.setTimeout(() => finish(false), 8000);
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") finish(true);
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") finish(false);
      });
    });
  } finally {
    await supabase.removeChannel(channel);
  }
}

async function checkRoundTrip(memberId: string) {
  const nonce = crypto.randomUUID();
  const channelName = `safety-watch-check:${memberId}:${nonce}`;
  if (supabase) {
    const channel = supabase.channel(channelName, {
      config: { broadcast: { self: true } },
    });
    try {
      return await new Promise<boolean>((resolve) => {
        let done = false;
        let sent = false;
        const finish = (value: boolean) => {
          if (done) return;
          done = true;
          window.clearTimeout(timer);
          resolve(value);
        };
        const timer = window.setTimeout(() => finish(false), 8000);
        channel.on("broadcast", { event: "self-check" }, ({ payload }) => {
          if (payload?.nonce === nonce) finish(true);
        });
        channel.subscribe(async (status) => {
          if (status === "SUBSCRIBED" && !sent) {
            sent = true;
            const sentResult = await channel.send({
              type: "broadcast",
              event: "self-check",
              payload: { nonce },
            });
            if (sentResult !== "ok") finish(false);
          }
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT")
            finish(false);
        });
      });
    } finally {
      await supabase.removeChannel(channel);
    }
  }

  if (typeof BroadcastChannel === "undefined") return false;
  return await new Promise<boolean>((resolve) => {
    const receiver = new BroadcastChannel(channelName);
    const sender = new BroadcastChannel(channelName);
    let done = false;
    const finish = (value: boolean) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      receiver.close();
      sender.close();
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(false), 3000);
    receiver.onmessage = ({ data }) => {
      if (data?.nonce === nonce) finish(true);
    };
    sender.postMessage({ nonce });
  });
}

export function PreDemoCheck({
  me,
  language,
  setLanguage,
}: {
  me: Profile;
  language: Language;
  setLanguage: (value: Language) => void;
}) {
  const [results, setResults] = useState<CheckResult[]>([]);
  const [running, setRunning] = useState(false);
  const [permissionBusy, setPermissionBusy] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const languageRef = useRef(language);
  languageRef.current = language;

  const runChecks = useCallback(async () => {
    setRunning(true);
    const next: CheckResult[] = [];
    const add = (
      key: string,
      label: string,
      passed: boolean,
      detail: string,
      fix: string,
    ) => next.push({ key, label, passed, detail, fix });

    try {
      const response = await fetch(window.location.pathname, {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      add(
        "server",
        tr("Server reachable"),
        response.ok,
        response.ok
          ? tr("The app server responded.")
          : tr("The app server returned an error."),
        tr("Reconnect to the network and reopen this app."),
      );
    } catch {
      add(
        "server",
        tr("Server reachable"),
        false,
        tr("The app server could not be reached."),
        tr("Reconnect to the network and reopen this app."),
      );
    }

    add(
      "signed-in",
      tr("Signed in"),
      Boolean(me.id),
      me.id
        ? tr("Your member session is active.")
        : tr("No member session is active."),
      tr("Sign in with your phone number before presenting."),
    );

    let realtime = false;
    try {
      realtime = await checkRealtime();
    } catch {
      realtime = false;
    }
    add(
      "realtime",
      tr("Realtime connected"),
      realtime,
      realtime
        ? tr("Supabase Realtime accepted a channel subscription.")
        : tr("A live Realtime channel did not connect."),
      supabase
        ? tr("Check the connection and Supabase Realtime settings, then retry.")
        : tr("Open the shared cloud app with Supabase configured."),
    );

    const notificationPermission =
      typeof Notification === "undefined"
        ? "unavailable"
        : Notification.permission;
    const locationPermission = await permissionState("geolocation");
    const permissionsOk =
      notificationPermission === "granted" && locationPermission === "granted";
    add(
      "notification-location",
      tr("Notification and location permission"),
      permissionsOk,
      `${tr("Notifications")}: ${notificationPermission}; ${tr("Location")}: ${locationPermission}.`,
      tr("Tap Request permissions and allow notifications and location."),
    );

    const microphonePermission = await permissionState(
      "microphone" as PermissionName,
    );
    add(
      "microphone",
      tr("Microphone permission"),
      microphonePermission === "granted",
      `${tr("Microphone")}: ${microphonePermission}.`,
      tr("Tap Request permissions and allow microphone access."),
    );

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    add(
      "pwa",
      tr("PWA installed"),
      standalone,
      standalone
        ? tr("The app is open in its installed display mode.")
        : tr("The app is open in a browser tab."),
      tr(
        "Install Safety Watch from the browser menu, then open the installed app.",
      ),
    );

    let turnReady = false;
    if (supabase) {
      try {
        const { data, error } =
          await supabase.functions.invoke("turn-credentials");
        const servers = data?.iceServers as
          Array<{ urls?: string | string[] }> | undefined;
        turnReady =
          !error &&
          Boolean(
            servers?.some((server) => {
              const urls = Array.isArray(server.urls)
                ? server.urls
                : [server.urls || ""];
              return urls.some((url) => /^(turn|turns):/i.test(url));
            }),
          );
      } catch {
        turnReady = false;
      }
    }
    add(
      "turn",
      tr("TURN configured"),
      turnReady,
      turnReady
        ? tr("The TURN function returned a relay server.")
        : tr(
            "TURN is not configured or the function is unavailable; calls may fail across different networks.",
          ),
      tr(
        "Configure TURN_URLS and TURN_SHARED_SECRET, then deploy the turn-credentials function.",
      ),
    );

    let languageWorks = false;
    const selector = document.querySelector<HTMLSelectElement>(
      "[data-check-language]",
    );
    const probe = document.querySelector<HTMLElement>(
      "[data-check-language-probe]",
    );
    if (selector && probe) {
      const original = languageRef.current;
      const alternate: Language = original === "en" ? "hi" : "en";
      setLanguage(alternate);
      await pause(80);
      languageWorks =
        document.documentElement.lang === alternate &&
        probe.textContent === t(alternate, "home");
      setLanguage(original);
      await pause(80);
    }
    add(
      "language",
      tr("Language switch works"),
      languageWorks,
      languageWorks
        ? tr("The language selector changed visible interface text.")
        : tr("The language selector did not update interface text."),
      tr("Choose English, Hindi, or Kannada in Settings and retry."),
    );

    let roundTrip = false;
    try {
      roundTrip = await checkRoundTrip(me.id);
    } catch {
      roundTrip = false;
    }
    add(
      "round-trip",
      tr("Self-message round trip"),
      roundTrip,
      roundTrip
        ? tr("This device sent and received a temporary test message.")
        : tr("The temporary test message did not return to this device."),
      supabase
        ? tr("Check the network and Realtime status, then retry.")
        : tr("Keep this local demo tab open and retry the check."),
    );

    setResults(next);
    setRunning(false);
  }, [me.id, setLanguage]);

  useEffect(() => {
    void runChecks();
  }, [runChecks]);

  const requestPermissions = async () => {
    setPermissionBusy(true);
    try {
      if (
        typeof Notification !== "undefined" &&
        Notification.permission === "default"
      ) {
        await Notification.requestPermission();
      }
      await new Promise<void>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          () => resolve(),
          () => resolve(),
          { maximumAge: 0, timeout: 8000 },
        );
      });
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        stream.getTracks().forEach((track) => track.stop());
      }
    } catch {
      // The next check reports denied or unavailable permission with its fix.
    } finally {
      setPermissionBusy(false);
      await runChecks();
    }
  };

  const copyResults = async () => {
    const report = results
      .map(
        ({ label, passed, detail, fix }) =>
          `${passed ? "PASS" : "FIX"} — ${label}: ${detail}${passed ? "" : ` Fix: ${fix}`}`,
      )
      .join("\n");
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(report);
      } else {
        throw new Error("Clipboard API unavailable");
      }
      setCopyStatus(tr("Results copied."));
    } catch {
      const field = document.createElement("textarea");
      field.value = report;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.append(field);
      field.select();
      const copied = document.execCommand("copy");
      field.remove();
      setCopyStatus(
        copied
          ? tr("Results copied.")
          : tr("Clipboard access is unavailable in this browser."),
      );
    }
  };

  return (
    <div className="page pre-demo-check">
      <div className="eyebrow">{tr("Presentation setup")}</div>
      <h1 className="headline">
        <span>{tr("Before the demo")}</span>
        <strong>{tr("Device check")}</strong>
      </h1>
      <p className="muted">
        {tr("Run these checks on every presenter device before you begin.")}
      </p>
      <label className="setting-row">
        {tr("Language")}
        <select
          data-check-language
          value={language}
          onChange={(event) => setLanguage(event.target.value as Language)}
        >
          <option value="en">{tr("English")}</option>
          <option value="kn">{tr("Kannada")}</option>
          <option value="hi">{tr("Hindi")}</option>
        </select>
      </label>
      <span className="check-language-probe" data-check-language-probe>
        {t(language, "home")}
      </span>
      {running && results.length === 0 ? (
        <p className="muted" role="status">
          {tr("Running device checks…")}
        </p>
      ) : (
        <div className="check-list" aria-live="polite">
          {results.map((result) => (
            <article
              className={`check-row ${result.passed ? "pass" : "fail"}`}
              key={result.key}
            >
              <span className="check-icon" aria-hidden="true">
                {result.passed ? (
                  <Check size={18} />
                ) : (
                  <AlertTriangle size={18} />
                )}
              </span>
              <div>
                <b>{result.label}</b>
                <p>{result.detail}</p>
                {!result.passed && <small>{result.fix}</small>}
              </div>
              <strong>{result.passed ? tr("PASS") : tr("FIX")}</strong>
            </article>
          ))}
        </div>
      )}
      <div className="check-actions">
        <button
          className="secondary"
          type="button"
          disabled={permissionBusy || running}
          onClick={() => void requestPermissions()}
        >
          {permissionBusy
            ? tr("Checking permissions…")
            : tr("Request permissions")}
        </button>
        <button
          className="secondary"
          type="button"
          disabled={running}
          onClick={() => void runChecks()}
        >
          <RefreshCw size={17} /> {tr("Run checks again")}
        </button>
        <button
          className="primary"
          type="button"
          disabled={!results.length}
          onClick={() => void copyResults()}
        >
          <Copy size={17} /> {tr("Copy results")}
        </button>
      </div>
      {copyStatus && <p role="status">{copyStatus}</p>}
    </div>
  );
}
