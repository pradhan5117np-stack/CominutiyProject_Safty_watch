import { supabase } from "./supabase";

export type CallSignal = {
  id: string;
  from: string;
  to: string;
  type: "offer" | "answer" | "candidate" | "end" | "reject" | "busy";
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};

type SignalRow = {
  call_id: string;
  sender_id: string;
  recipient_id: string;
  kind: CallSignal["type"];
  payload: Pick<CallSignal, "sdp" | "candidate">;
};
class Signaler {
  private local = new BroadcastChannel("safety-watch-calls");
  private listeners = new Set<(signal: CallSignal) => void>();
  constructor() {
    this.local.onmessage = (event) => {
      if (!supabase) this.dispatch(event.data as CallSignal);
    };
  }
  connect(userId: string) {
    if (!supabase) return () => {};
    const client = supabase;
    const channel = client
      .channel(`call-inbox:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "call_signals",
          filter: `recipient_id=eq.${userId}`,
        },
        ({ new: value }) => {
          const row = value as SignalRow;
          this.dispatch({
            id: row.call_id,
            from: row.sender_id,
            to: row.recipient_id,
            type: row.kind,
            sdp: row.payload.sdp,
            candidate: row.payload.candidate,
          });
        },
      )
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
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
    if (!supabase) {
      this.local.postMessage(signal);
      return;
    }
    const { error } = await supabase.from("call_signals").insert({
      call_id: signal.id,
      sender_id: signal.from,
      recipient_id: signal.to,
      kind: signal.type,
      payload: { sdp: signal.sdp, candidate: signal.candidate },
    });
    if (error && ["offer", "answer"].includes(signal.type))
      throw new Error(
        "The call could not be started. Check your connection and try again.",
      );
  }
}
export const signaler = new Signaler();
