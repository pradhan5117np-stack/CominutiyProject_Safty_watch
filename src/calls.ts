import { createClient } from "@supabase/supabase-js";

export type CallSignal = {
  id: string;
  from: string;
  to: string;
  type: "offer" | "answer" | "candidate" | "end" | "reject";
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};

class Signaler {
  private local = new BroadcastChannel("safety-watch-calls");
  private listeners = new Set<(signal: CallSignal) => void>();
  private cloud: ReturnType<ReturnType<typeof createClient>["channel"]> | null =
    null;
  private ready: Promise<void> = Promise.resolve();
  constructor() {
    this.local.onmessage = (event) => this.dispatch(event.data as CallSignal);
    const url = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
    if (url && key) {
      const client = createClient(url, key);
      this.cloud = client.channel("safety-watch-call-signals", {
        config: { broadcast: { self: false } },
      });
      this.cloud.on("broadcast", { event: "signal" }, (message) =>
        this.dispatch(message.payload as CallSignal),
      );
      this.ready = new Promise((resolve) => {
        this.cloud!.subscribe((status) => {
          if (status === "SUBSCRIBED") resolve();
        });
      });
    }
  }
  private dispatch(signal: CallSignal) {
    for (const listener of this.listeners) listener(signal);
  }
  subscribe(listener: (signal: CallSignal) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  async send(signal: CallSignal) {
    this.local.postMessage(signal);
    if (this.cloud) {
      await this.ready;
      await this.cloud.send({
        type: "broadcast",
        event: "signal",
        payload: signal,
      });
    }
  }
}
export const signaler = new Signaler();
