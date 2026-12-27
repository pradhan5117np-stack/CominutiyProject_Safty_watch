import { type SupabaseClient } from "@supabase/supabase-js";
import { cloudConfigured, supabase } from "./supabase";
export { cloudConfigured } from "./supabase";
import { preparePhoto, blobDataUrl } from "./photos";
import { validateFootage, saveLocalFootage, readLocalFootage } from "./footage";
import {
  blankCommunity,
  communityTables,
  validateRecord,
  type CommunityData,
  type CommunityTable,
  type CommunityInput,
  type CommunityRecord,
} from "./community";

export type Role =
  "Resident" | "Emergency volunteer" | "Senior resident" | "Parent or guardian";
export type Profile = {
  id: string;
  name: string;
  street: string;
  house: string;
  language: string;
  role: Role;
  admin_role: "none" | "street_admin" | "community_admin";
  approved: boolean;
  created_at: string;
};
export type MemberAdminUpdate = Pick<Partial<Profile>, "admin_role">;
export const RATE_LIMITED_DEMO_SESSION_KEY = "safety-watch-demo-session";
export const LOCAL_DEMO_DATA_SESSION_KEY = "safety-watch-demo-data";

export function isRateLimitedDemoSession() {
  return (
    typeof sessionStorage !== "undefined" &&
    sessionStorage.getItem(RATE_LIMITED_DEMO_SESSION_KEY) === "rate-limited"
  );
}

export function isLocalDemoDataSession() {
  return (
    typeof sessionStorage !== "undefined" &&
    sessionStorage.getItem(LOCAL_DEMO_DATA_SESSION_KEY) === "1"
  );
}

export function isEmailAuthRateLimitError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const candidate = error as {
    status?: unknown;
    message?: unknown;
    code?: unknown;
  };
  const status = Number(candidate.status);
  const detail = `${String(candidate.message || "")} ${String(candidate.code || "")}`;
  return (
    status === 429 ||
    /email.{0,30}rate.?limit|rate.?limit.{0,30}email/i.test(detail)
  );
}

function isRegistrationAccessError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const candidate = error as {
    status?: unknown;
    message?: unknown;
    code?: unknown;
  };
  const status = Number(candidate.status);
  const code = String(candidate.code || "");
  const detail = String(candidate.message || "");
  return (
    status === 401 ||
    status === 403 ||
    ["42501", "PGRST202", "PGRST301"].includes(code) ||
    /permission|row.level security|jwt|sign in before joining|schema cache|could not find function/i.test(
      detail,
    )
  );
}
export type Alert = {
  image_path?: string | null;
  id: string;
  author_id: string;
  category: string;
  title: string;
  description: string;
  severity: "Normal" | "Medium" | "High" | "Critical";
  status: "pending" | "published" | "resolved";
  created_at: string;
};
export type Sos = {
  id: string;
  sender_id: string;
  street: string;
  status:
    | "active"
    | "acknowledged"
    | "help_arranged"
    | "in_progress"
    | "resolved"
    | "cancelled";
  location_enabled: boolean;
  created_at: string;
  updated_at: string;
};
export type SosResponse = {
  id: string;
  sos_id: string;
  responder_id: string;
  status: string;
  created_at: string;
};
export type SosLocation = {
  sos_id: string;
  sender_id: string;
  lat: number;
  lng: number;
  updated_at: string;
};
export type Message = {
  id: string;
  chat_id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  kind: "text" | "location" | "image";
  created_at: string;
  read_at: string | null;
};
export type Notice = {
  id: string;
  user_id: string;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
};
export type HelpRequest = {
  id: string;
  author_id: string;
  title: string;
  body: string;
  status: "open" | "closed";
  created_at: string;
};
export type Snapshot = {
  escalationSeconds: number;
  blocks: MemberBlock[];
  reports: ContentReport[];
  community: CommunityData;
  profiles: Profile[];
  alerts: Alert[];
  sos: Sos[];
  responses: SosResponse[];
  locations: SosLocation[];
  messages: Message[];
  notices: Notice[];
  help: HelpRequest[];
};
export type Registration = Pick<
  Profile,
  "name" | "street" | "house" | "language" | "role"
>;

export type MemberBlock = {
  blocker_id: string;
  blocked_id: string;
  created_at: string;
};
export type ContentReport = {
  id: string;
  reporter_id: string;
  target_type: "alert" | "member";
  target_id: string;
  reason: string;
  status: "open" | "reviewed" | "dismissed";
  created_at: string;
};

export interface DataService {
  escalateSos(sosId: string, actorId: string): Promise<void>;
  setEscalationSeconds(seconds: number, actorId: string): Promise<void>;
  recordCall(
    id: string,
    callerId: string,
    calleeId: string,
    status: string,
    actorId: string,
  ): Promise<void>;
  uploadFootage(file: File, requestId: string, actorId: string): Promise<void>;
  footageUrl(requestId: string, viewerId: string): Promise<string>;
  setBlock(
    blockerId: string,
    blockedId: string,
    blocked: boolean,
  ): Promise<void>;
  reportContent(
    reporterId: string,
    targetType: "alert" | "member",
    targetId: string,
    reason: string,
  ): Promise<void>;
  reviewReport(
    id: string,
    status: "reviewed" | "dismissed",
    actorId: string,
  ): Promise<void>;
  uploadPhoto(
    file: File,
    ownerId: string,
    recipientId?: string,
  ): Promise<string>;
  photoUrl(path: string, kind: "alert" | "chat"): Promise<string>;
  createRecord(
    table: CommunityTable,
    input: CommunityInput,
    actorId: string,
  ): Promise<void>;
  updateRecord(
    table: CommunityTable,
    id: string,
    status: string,
    actorId: string,
  ): Promise<void>;
  readonly mode: "local" | "cloud";
  login(phone: string): Promise<string>;
  profile(id: string): Promise<Profile | null>;
  register(id: string, phone: string, details: Registration): Promise<Profile>;
  recoverCurrentPhoneAccount(id: string): Promise<void>;
  snapshot(): Promise<Snapshot>;
  subscribe(onChange: () => void): () => void;
  addAlert(alert: Omit<Alert, "id" | "created_at">): Promise<void>;
  updateAlert(id: string, patch: Partial<Alert>): Promise<void>;
  addSos(
    sos: Omit<Sos, "id" | "created_at" | "updated_at">,
    requestId?: string,
  ): Promise<Sos>;
  updateSos(id: string, patch: Partial<Sos>): Promise<void>;
  respond(sosId: string, responderId: string, status: string): Promise<void>;
  updateLocation(
    sosId: string,
    senderId: string,
    lat: number,
    lng: number,
  ): Promise<void>;
  sendMessage(
    message: Omit<Message, "id" | "created_at" | "read_at">,
  ): Promise<void>;
  readChat(chatId: string, readerId: string): Promise<void>;
  notify(userId: string, title: string, body: string): Promise<void>;
  readNotice(id: string): Promise<void>;
  setRole(id: string, patch: MemberAdminUpdate, actorId: string): Promise<void>;
  addHelp(authorId: string, title: string, body: string): Promise<void>;
  updateHelp(id: string, status: HelpRequest["status"]): Promise<void>;
}

const blank = (): Snapshot => ({
  escalationSeconds: 60,
  blocks: [],
  reports: [],
  community: blankCommunity(),
  profiles: [],
  alerts: [],
  sos: [],
  responses: [],
  locations: [],
  messages: [],
  notices: [],
  help: [],
});
const now = () => new Date().toISOString();
const uid = () => crypto.randomUUID();
export const chatId = (a: string, b: string) => [a, b].sort().join(":");
export const displayName = (profile?: Profile | null) =>
  profile?.name || "Community member";
export const isAdmin = (profile?: Profile | null) =>
  !!profile && profile.admin_role !== "none";

type LocalDb = Snapshot & { phones: Record<string, string> };
const LOCAL_KEY = "safety-watch-db-v1";
export class LocalService implements DataService {
  readonly mode = "local";
  async setEscalationSeconds(seconds: number, actorId: string) {
    const db = this.read();
    const actor = db.profiles.find((p) => p.id === actorId);
    if (
      !actor?.approved ||
      actor.admin_role !== "community_admin" ||
      !Number.isInteger(seconds) ||
      seconds < 30 ||
      seconds > 600
    )
      throw new Error(
        "Choose an interval between 30 and 600 seconds as community admin.",
      );
    db.escalationSeconds = seconds;
    this.write(db);
  }
  async escalateSos(sosId: string, actorId: string) {
    const db = this.read();
    const request = db.sos.find((s) => s.id === sosId);
    const actor = db.profiles.find((p) => p.id === actorId);
    if (
      !request ||
      !actor?.approved ||
      !(
        isAdmin(actor) ||
        actor.role === "Emergency volunteer" ||
        actor.id === request.sender_id
      )
    )
      return;
    if (request.status !== "active") return;
    const due = Math.min(
      3,
      Math.floor(
        (Date.now() - Date.parse(request.created_at)) /
          (db.escalationSeconds * 1000),
      ),
    );
    let changed = false;
    for (let stage = 1; stage <= due; stage++) {
      if (
        db.community.sos_escalations.some(
          (r) => r.sos_id === sosId && r.stage === stage,
        )
      )
        continue;
      db.community.sos_escalations.push({
        id: uid(),
        sos_id: sosId,
        stage,
        created_at: now(),
      });
      const recipients = db.profiles.filter(
        (p) =>
          p.approved &&
          (stage === 1
            ? p.role === "Emergency volunteer"
            : stage === 2
              ? p.admin_role === "street_admin" && p.street === request.street
              : p.admin_role === "community_admin"),
      );
      recipients.forEach((p) =>
        db.notices.unshift({
          id: uid(),
          user_id: p.id,
          title: "SOS needs a response",
          body: `${request.street}: no response yet. Escalation ${stage}.`,
          created_at: now(),
          read_at: null,
        }),
      );
      changed = true;
    }
    if (changed) this.write(db);
  }
  async recordCall(
    id: string,
    callerId: string,
    calleeId: string,
    status: string,
    actorId: string,
  ) {
    if (
      ![callerId, calleeId].includes(actorId) ||
      callerId === calleeId ||
      ![
        "ringing",
        "connected",
        "ended",
        "declined",
        "busy",
        "missed",
        "failed",
      ].includes(status)
    )
      throw new Error("Invalid call update.");
    const db = this.read();
    const existing = db.community.call_sessions.find((r) => r.id === id);
    if (
      existing &&
      (existing.caller_id !== callerId || existing.callee_id !== calleeId)
    )
      throw new Error("Call participants do not match.");
    if (existing?.ended_at) return;
    if (
      ![callerId, calleeId].every((memberId) =>
        db.profiles.some((p) => p.id === memberId && p.approved),
      )
    )
      throw new Error("Approved membership required.");
    const record: CommunityRecord = existing || {
      id,
      caller_id: callerId,
      callee_id: calleeId,
      created_at: now(),
      started_at: now(),
    };
    record.status = status;
    if (!["ringing", "connected"].includes(status)) record.ended_at = now();
    if (!existing) db.community.call_sessions.unshift(record);
    this.write(db);
  }
  async uploadFootage(file: File, requestId: string, actorId: string) {
    validateFootage(file);
    const db = this.read();
    const request = db.community.cctv_requests.find((r) => r.id === requestId);
    const camera = db.community.cctv_cameras.find(
      (c) => c.id === request?.camera_id,
    );
    if (
      !request ||
      camera?.owner_id !== actorId ||
      request.status !== "approved" ||
      Date.parse(request.expires_at || "") <= Date.now()
    )
      throw new Error(
        "Only the camera owner can upload during an active approval.",
      );
    const path = `${actorId}/${requestId}/${uid()}`;
    await saveLocalFootage(path, file);
    request.footage_path = path;
    db.community.audit_logs.unshift({
      id: uid(),
      actor_id: actorId,
      action: "Shared approved footage",
      target_id: requestId,
      created_at: now(),
    });
    this.write(db);
  }
  async footageUrl(requestId: string, viewerId: string) {
    const db = this.read();
    const request = db.community.cctv_requests.find((r) => r.id === requestId);
    const camera = db.community.cctv_cameras.find(
      (c) => c.id === request?.camera_id,
    );
    if (
      !request?.footage_path ||
      request.status !== "approved" ||
      !Number.isFinite(Date.parse(request.expires_at || "")) ||
      Date.parse(request.expires_at!) <= Date.now() ||
      ![request.requester_id, camera?.owner_id].includes(viewerId)
    )
      throw new Error("Footage is unavailable or its approval has expired.");
    return URL.createObjectURL(await readLocalFootage(request.footage_path));
  }
  async setBlock(blockerId: string, blockedId: string, blocked: boolean) {
    const db = this.read();
    if (
      blockerId === blockedId ||
      !db.profiles.some((p) => p.id === blockerId && p.approved) ||
      !db.profiles.some((p) => p.id === blockedId)
    )
      throw new Error("Member unavailable.");
    db.blocks = db.blocks.filter(
      (b) => !(b.blocker_id === blockerId && b.blocked_id === blockedId),
    );
    if (blocked)
      db.blocks.push({
        blocker_id: blockerId,
        blocked_id: blockedId,
        created_at: now(),
      });
    this.write(db);
  }
  async reportContent(
    reporterId: string,
    targetType: "alert" | "member",
    targetId: string,
    reason: string,
  ) {
    const db = this.read();
    if (
      !db.profiles.some((p) => p.id === reporterId && p.approved) ||
      reason.trim().length < 5 ||
      reason.length > 2000
    )
      throw new Error("Add a reason between 5 and 2,000 characters.");
    const exists =
      targetType === "alert"
        ? db.alerts.some((a) => a.id === targetId)
        : db.profiles.some((p) => p.id === targetId);
    if (!exists) throw new Error("The reported item is no longer available.");
    db.reports.unshift({
      id: uid(),
      reporter_id: reporterId,
      target_type: targetType,
      target_id: targetId,
      reason: reason.trim(),
      status: "open",
      created_at: now(),
    });
    this.write(db);
  }
  async reviewReport(
    id: string,
    status: "reviewed" | "dismissed",
    actorId: string,
  ) {
    const db = this.read();
    const actor = db.profiles.find((p) => p.id === actorId);
    if (!actor?.approved || !isAdmin(actor))
      throw new Error("Admin access required.");
    const report = db.reports.find((r) => r.id === id);
    if (
      !report ||
      report.status !== "open" ||
      !["reviewed", "dismissed"].includes(status)
    )
      throw new Error("Report unavailable.");
    report.status = status;
    db.community.audit_logs.unshift({
      id: uid(),
      actor_id: actorId,
      action: `Content report ${status}`,
      target_id: id,
      created_at: now(),
    });
    this.write(db);
  }
  async uploadPhoto(file: File, ownerId: string, recipientId?: string) {
    const blob = await preparePhoto(file);
    const path = `${ownerId}/${recipientId || "alerts"}/${uid()}.webp`;
    try {
      localStorage.setItem(`safety-photo:${path}`, await blobDataUrl(blob));
    } catch {
      throw new Error(
        "Local photo storage is full. Try a smaller photo or configure cloud storage.",
      );
    }
    return path;
  }
  async photoUrl(path: string, _kind: "alert" | "chat") {
    void _kind;
    const value = localStorage.getItem(`safety-photo:${path}`);
    if (!value) throw new Error("Photo unavailable.");
    return value;
  }
  private channel = new BroadcastChannel("safety-watch");
  private read(): LocalDb {
    try {
      const stored = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
      return {
        ...blank(),
        phones: {},
        ...stored,
        profiles: Array.isArray(stored.profiles)
          ? stored.profiles.map((profile: Profile) => ({
              ...profile,
              approved: true,
            }))
          : [],
        community: { ...blankCommunity(), ...stored.community },
      };
    } catch {
      return { ...blank(), phones: {} };
    }
  }
  private write(db: LocalDb) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(db));
    this.channel.postMessage("change");
    window.dispatchEvent(new Event("safety-watch-change"));
  }
  async login(phone: string) {
    const db = this.read();
    if (!db.phones[phone]) {
      db.phones[phone] = uid();
      this.write(db);
    }
    return db.phones[phone];
  }
  async profile(id: string) {
    return this.read().profiles.find((p) => p.id === id) || null;
  }
  async recoverCurrentPhoneAccount(_id: string) {
    void _id;
  }
  async register(id: string, phone: string, details: Registration) {
    const db = this.read();
    const phoneProfileId = db.phones[phone];
    const phoneProfile = db.profiles.find((p) => p.id === phoneProfileId);
    if (phoneProfile) return phoneProfile;
    const existing = db.profiles.find((p) => p.id === id);
    if (existing) return existing;
    const profile: Profile = {
      id,
      ...details,
      admin_role: db.profiles.length ? "none" : "community_admin",
      approved: true,
      created_at: now(),
    };
    db.phones[phone] = id;
    db.profiles.push(profile);
    this.write(db);
    if (isRateLimitedDemoSession())
      sessionStorage.setItem(LOCAL_DEMO_DATA_SESSION_KEY, "1");
    return profile;
  }
  async snapshot() {
    const { phones: _phones, ...data } = this.read();
    void _phones;
    return data;
  }
  subscribe(onChange: () => void) {
    const local = () => onChange();
    this.channel.addEventListener("message", local);
    window.addEventListener("storage", local);
    window.addEventListener("safety-watch-change", local);
    return () => {
      this.channel.removeEventListener("message", local);
      window.removeEventListener("storage", local);
      window.removeEventListener("safety-watch-change", local);
    };
  }
  async addAlert(alert: Omit<Alert, "id" | "created_at">) {
    const db = this.read();
    db.alerts.unshift({ ...alert, id: uid(), created_at: now() });
    this.write(db);
  }
  async updateAlert(id: string, patch: Partial<Alert>) {
    const db = this.read();
    db.alerts = db.alerts.map((a) => (a.id === id ? { ...a, ...patch } : a));
    this.write(db);
  }
  async addSos(
    sos: Omit<Sos, "id" | "created_at" | "updated_at">,
    requestId?: string,
  ) {
    const db = this.read();
    const existing = db.sos.find(
      (s) =>
        s.id === requestId ||
        (s.sender_id === sos.sender_id &&
          !["resolved", "cancelled"].includes(s.status)),
    );
    if (existing) return existing;
    const record = {
      ...sos,
      id: requestId || uid(),
      created_at: now(),
      updated_at: now(),
    };
    db.sos.unshift(record);
    this.write(db);
    return record;
  }
  async updateSos(id: string, patch: Partial<Sos>) {
    const db = this.read();
    db.sos = db.sos.map((s) =>
      s.id === id ? { ...s, ...patch, updated_at: now() } : s,
    );
    if (patch.status === "resolved" || patch.status === "cancelled")
      db.locations = db.locations.filter((l) => l.sos_id !== id);
    this.write(db);
  }
  async respond(sosId: string, responderId: string, status: string) {
    const db = this.read();
    db.responses.push({
      id: uid(),
      sos_id: sosId,
      responder_id: responderId,
      status,
      created_at: now(),
    });
    this.write(db);
  }
  async updateLocation(
    sosId: string,
    senderId: string,
    lat: number,
    lng: number,
  ) {
    const db = this.read();
    db.locations = db.locations.filter((l) => l.sos_id !== sosId);
    db.locations.push({
      sos_id: sosId,
      sender_id: senderId,
      lat,
      lng,
      updated_at: now(),
    });
    this.write(db);
  }
  async sendMessage(message: Omit<Message, "id" | "created_at" | "read_at">) {
    const db = this.read();
    if (
      db.blocks.some(
        (b) =>
          (b.blocker_id === message.sender_id &&
            b.blocked_id === message.recipient_id) ||
          (b.blocked_id === message.sender_id &&
            b.blocker_id === message.recipient_id),
      )
    )
      throw new Error("Messages are unavailable for this conversation.");
    db.messages.push({
      ...message,
      id: uid(),
      created_at: now(),
      read_at: null,
    });
    this.write(db);
  }
  async readChat(chat: string, readerId: string) {
    const db = this.read();
    db.messages = db.messages.map((m) =>
      m.chat_id === chat && m.recipient_id === readerId
        ? { ...m, read_at: now() }
        : m,
    );
    this.write(db);
  }
  async notify(userId: string, title: string, body: string) {
    const db = this.read();
    db.notices.unshift({
      id: uid(),
      user_id: userId,
      title,
      body,
      read_at: null,
      created_at: now(),
    });
    this.write(db);
  }
  async readNotice(id: string) {
    const db = this.read();
    db.notices = db.notices.map((n) =>
      n.id === id ? { ...n, read_at: now() } : n,
    );
    this.write(db);
  }
  async setRole(id: string, patch: MemberAdminUpdate, actorId: string) {
    const db = this.read();
    const actor = db.profiles.find((p) => p.id === actorId);
    const target = db.profiles.find((p) => p.id === id);
    if (
      !actor?.approved ||
      !isAdmin(actor) ||
      !target ||
      id === actorId ||
      (actor.admin_role !== "community_admin" &&
        (patch.admin_role !== undefined ||
          target.street !== actor.street ||
          target.admin_role !== "none"))
    )
      throw new Error("You cannot change this membership.");
    db.profiles = db.profiles.map((p) =>
      p.id === id
        ? {
            ...p,
            ...(patch.admin_role !== undefined
              ? { admin_role: patch.admin_role }
              : {}),
          }
        : p,
    );
    db.community.audit_logs.unshift({
      id: uid(),
      actor_id: actorId,
      action: "Updated membership",
      target_id: id,
      created_at: now(),
    });
    this.write(db);
  }
  async addHelp(authorId: string, title: string, body: string) {
    const db = this.read();
    db.help.unshift({
      id: uid(),
      author_id: authorId,
      title,
      body,
      status: "open",
      created_at: now(),
    });
    this.write(db);
  }
  async updateHelp(id: string, status: HelpRequest["status"]) {
    const db = this.read();
    db.help = db.help.map((h) => (h.id === id ? { ...h, status } : h));
    this.write(db);
  }
  async createRecord(
    table: CommunityTable,
    input: CommunityInput,
    actorId: string,
  ) {
    const db = this.read();
    const actor = db.profiles.find((p) => p.id === actorId);
    if (!actor?.approved)
      throw new Error("An approved membership is required.");
    validateRecord(table, input, isAdmin(actor));
    const owner =
      table === "cctv_cameras"
        ? { owner_id: actorId }
        : table === "cctv_requests"
          ? { requester_id: actorId }
          : { author_id: actorId };
    if (
      table === "cctv_requests" &&
      !db.community.cctv_cameras.some((c) => c.id === input.camera_id)
    )
      throw new Error("Camera not found.");
    const record = {
      ...input,
      ...owner,
      id: uid(),
      created_at: now(),
      ...(["escort_requests", "child_reports"].includes(table)
        ? { status: "open", assigned_id: null }
        : {}),
    };
    db.community[table].unshift(record);
    if (table === "drainage_reports")
      db.community.hazards.unshift({
        id: uid(),
        author_id: actorId,
        title: `Drainage: ${input.title}`,
        body: input.body,
        status: "open",
        created_at: now(),
      });
    db.community.audit_logs.unshift({
      id: uid(),
      actor_id: actorId,
      action: `Created ${table}`,
      target_id: record.id,
      created_at: now(),
    });
    this.write(db);
  }
  async updateRecord(
    table: CommunityTable,
    id: string,
    status: string,
    actorId: string,
  ) {
    const db = this.read();
    const record = db.community[table].find((r) => r.id === id);
    const actor = db.profiles.find((p) => p.id === actorId);
    if (!record || !actor?.approved) throw new Error("Record unavailable.");
    if (table === "cctv_requests") {
      const camera = db.community.cctv_cameras.find(
        (c) => c.id === record.camera_id,
      );
      if (
        camera?.owner_id !== actorId ||
        !["approved", "rejected"].includes(status) ||
        record.status !== "pending"
      )
        throw new Error("Only the camera owner can review pending requests.");
      record.expires_at =
        status === "approved"
          ? new Date(Date.now() + 86400000).toISOString()
          : null;
    } else if (table === "escort_requests") {
      if (
        status === "accepted" &&
        record.status === "open" &&
        record.author_id !== actorId
      )
        record.assigned_id = actorId;
      else if (
        status === "cancelled" &&
        record.author_id === actorId &&
        ["open", "accepted"].includes(record.status || "")
      ) {
        /* requester cancelled */
      } else if (
        status === "completed" &&
        record.status === "accepted" &&
        [record.author_id, record.assigned_id].includes(actorId)
      ) {
        /* participant completed */
      } else throw new Error("This escort request cannot be updated.");
    } else if (table === "child_reports") {
      if (
        !["open", "resolved"].includes(status) ||
        (record.author_id !== actorId && actor.admin_role !== "community_admin")
      )
        throw new Error(
          "This report is restricted to its author and community administrators.",
        );
    } else if (
      !["hazards", "lost_found", "drainage_reports"].includes(table) ||
      !["open", "resolved"].includes(status) ||
      (record.author_id !== actorId && !isAdmin(actor))
    )
      throw new Error("You cannot update this report.");
    record.status = status;
    db.community.audit_logs.unshift({
      id: uid(),
      actor_id: actorId,
      action: `${table}: ${status}`,
      target_id: id,
      created_at: now(),
    });
    this.write(db);
  }
}

export class SupabaseService implements DataService {
  readonly mode = "cloud";
  private client: SupabaseClient;
  constructor(client: SupabaseClient | null = supabase) {
    if (!client) throw new Error("Supabase is not configured.");
    this.client = client;
  }
  async escalateSos(sosId: string, _actorId: string) {
    const { error } = await this.client.rpc("escalate_sos", {
      request_id: sosId,
    });
    if (error) throw error;
  }
  async setEscalationSeconds(seconds: number, _actorId: string) {
    if (!Number.isInteger(seconds) || seconds < 30 || seconds > 600)
      throw new Error("Choose an interval between 30 and 600 seconds.");
    const { error } = await this.client
      .from("settings")
      .upsert({ key: "sos_escalation_seconds", value: seconds });
    if (error) throw error;
  }
  async recordCall(
    id: string,
    callerId: string,
    calleeId: string,
    status: string,
    _actorId: string,
  ) {
    const { error } = await this.client.rpc("record_call", {
      call_id: id,
      caller: callerId,
      callee: calleeId,
      call_status: status,
    });
    if (error) throw error;
  }
  async uploadFootage(file: File, requestId: string, actorId: string) {
    validateFootage(file);
    const path = `${actorId}/${requestId}/${uid()}.${file.type === "video/mp4" ? "mp4" : "webm"}`;
    const { error } = await this.client.storage
      .from("camera-footage")
      .upload(path, file, { contentType: file.type });
    if (error) throw error;
    const attached = await this.client.rpc("attach_footage", {
      request_id: requestId,
      file_path: path,
    });
    if (attached.error) {
      await this.client.storage.from("camera-footage").remove([path]);
      throw attached.error;
    }
  }
  async footageUrl(requestId: string, _viewerId: string) {
    const { data: request, error } = await this.client
      .from("cctv_requests")
      .select("footage_path,expires_at,status")
      .eq("id", requestId)
      .single();
    if (error) throw error;
    const seconds = Math.floor(
      (Date.parse(request.expires_at) - Date.now()) / 1000,
    );
    if (
      !request.footage_path ||
      request.status !== "approved" ||
      !Number.isFinite(seconds) ||
      seconds < 1
    )
      throw new Error("Footage is unavailable or its approval has expired.");
    const result = await this.client.storage
      .from("camera-footage")
      .createSignedUrl(request.footage_path, Math.min(seconds, 60));
    if (result.error) throw result.error;
    return result.data.signedUrl;
  }
  async setBlock(blockerId: string, blockedId: string, blocked: boolean) {
    const result = blocked
      ? await this.client
          .from("member_blocks")
          .upsert({ blocker_id: blockerId, blocked_id: blockedId })
      : await this.client
          .from("member_blocks")
          .delete()
          .eq("blocker_id", blockerId)
          .eq("blocked_id", blockedId);
    if (result.error) throw result.error;
  }
  async reportContent(
    reporterId: string,
    targetType: "alert" | "member",
    targetId: string,
    reason: string,
  ) {
    if (reason.trim().length < 5 || reason.length > 2000)
      throw new Error("Add a reason between 5 and 2,000 characters.");
    await this.insert("content_reports", {
      reporter_id: reporterId,
      target_type: targetType,
      target_id: targetId,
      reason: reason.trim(),
    });
  }
  async reviewReport(
    id: string,
    status: "reviewed" | "dismissed",
    _actorId: string,
  ) {
    void _actorId;
    const { error } = await this.client.rpc("review_content_report", {
      report_id: id,
      decision: status,
    });
    if (error) throw error;
  }
  async uploadPhoto(file: File, ownerId: string, recipientId?: string) {
    const blob = await preparePhoto(file);
    const path = `${ownerId}/${recipientId || "alerts"}/${uid()}.webp`;
    const { error } = await this.client.storage
      .from(recipientId ? "chat-media" : "alert-media")
      .upload(path, blob, { contentType: "image/webp" });
    if (error) throw error;
    return path;
  }
  async photoUrl(path: string, kind: "alert" | "chat") {
    const { data, error } = await this.client.storage
      .from(`${kind}-media`)
      .createSignedUrl(path, 3600);
    if (error) throw error;
    return data.signedUrl;
  }
  private async rows<T>(table: string): Promise<T[]> {
    const { data, error } = await this.client.from(table).select("*");
    if (error) throw error;
    return (data || []) as T[];
  }
  private async insert(table: string, data: object) {
    const result = await this.client.from(table).insert(data);
    if (result.error) throw result.error;
  }
  private async update(table: string, id: string, data: object) {
    const result = await this.client.from(table).update(data).eq("id", id);
    if (result.error) throw result.error;
  }
  private async credentials(phone: string) {
    const normalized = phone.replace(/\D/g, "");
    if (!/^\d{10,15}$/.test(normalized)) {
      throw new Error("Enter a valid mobile number.");
    }
    const email = `member-${normalized}@members.safetywatch.example`;
    const material = new TextEncoder().encode(
      `neighborhood-safety-watch-phone-account-v1:${normalized}`,
    );
    const key = await crypto.subtle.importKey(
      "raw",
      material,
      "PBKDF2",
      false,
      ["deriveBits"],
    );
    const bits = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: new TextEncoder().encode("safety-watch-demo-phone-v1"),
        iterations: 120_000,
      },
      key,
      256,
    );
    const password = Array.from(new Uint8Array(bits), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    return { email, password };
  }
  async login(phone: string): Promise<string> {
    const { email, password } = await this.credentials(phone);
    const signedIn = await this.client.auth.signInWithPassword({
      email,
      password,
    });
    if (!signedIn.error && signedIn.data.user) return signedIn.data.user.id;
    if (isEmailAuthRateLimitError(signedIn.error))
      return startRateLimitedDemoSession(phone);
    if (signedIn.error?.message !== "Invalid login credentials") {
      throw signedIn.error || new Error("Could not sign in.");
    }
    const created = await this.client.auth.signUp({ email, password });
    if (created.error) {
      if (isEmailAuthRateLimitError(created.error))
        return startRateLimitedDemoSession(phone);
      throw created.error;
    }
    if (!created.data.session || !created.data.user) {
      throw new Error(
        "Phone sign-in needs Supabase email confirmations turned off for the synthetic .invalid email accounts.",
      );
    }
    return created.data.user.id;
  }
  async profile(id: string) {
    if (isRateLimitedDemoSession()) return localDemoService.profile(id);
    const { data, error } = await this.client
      .from("profiles")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data as Profile | null;
  }
  async register(id: string, phone: string, details: Registration) {
    const { data, error } = await this.client.rpc("register_member", {
      member_name: details.name,
      member_street: details.street,
      member_house: details.house,
      member_language: details.language,
      member_role: details.role,
      member_phone: phone,
    });
    if (error) {
      if (isRateLimitedDemoSession() && isRegistrationAccessError(error)) {
        const profile = await localDemoService.register(id, phone, details);
        sessionStorage.setItem(LOCAL_DEMO_DATA_SESSION_KEY, "1");
        service = localDemoService;
        return profile;
      }
      throw error;
    }
    return data as Profile;
  }
  async recoverCurrentPhoneAccount(id: string) {
    const { data: userResult, error: userError } =
      await this.client.auth.getUser();
    if (userError) throw userError;
    const user = userResult.user;
    if (!user || user.id !== id || !user.is_anonymous) return;
    const { data: contact, error } = await this.client
      .from("private_contacts")
      .select("phone")
      .eq("owner_id", id)
      .maybeSingle();
    if (error) throw error;
    if (!contact?.phone) return;
    const { email, password } = await this.credentials(contact.phone);
    const linked = await this.client.auth.updateUser({ email, password });
    if (linked.error) throw linked.error;
    const refreshed = await this.client.auth.refreshSession();
    if (refreshed.error) throw refreshed.error;
  }
  async snapshot() {
    const [
      profiles,
      alerts,
      sos,
      responses,
      locations,
      messages,
      notices,
      help,
    ] = await Promise.all([
      this.rows<Profile>("profiles"),
      this.rows<Alert>("alerts"),
      this.rows<Sos>("sos_requests"),
      this.rows<SosResponse>("sos_responses"),
      this.rows<SosLocation>("sos_locations"),
      this.rows<Message>("messages"),
      this.rows<Notice>("notifications"),
      this.rows<HelpRequest>("help_requests"),
    ]);
    const community = blankCommunity();
    const [blocks, reports] = await Promise.all([
      this.rows<MemberBlock>("member_blocks"),
      this.rows<ContentReport>("content_reports"),
    ]);
    await Promise.all(
      communityTables.map(async (table) => {
        community[table] = await this.rows<CommunityRecord>(table);
      }),
    );
    const settings = await this.rows<{ key: string; value: boolean | number }>(
      "settings",
    );
    return {
      escalationSeconds: Number(
        settings.find((s) => s.key === "sos_escalation_seconds")?.value || 60,
      ),
      community,
      blocks,
      reports,
      profiles,
      alerts,
      sos,
      responses,
      locations,
      messages,
      notices,
      help,
    };
  }
  subscribe(onChange: () => void) {
    const channel = this.client
      .channel("community-live")
      .on("postgres_changes", { event: "*", schema: "public" }, onChange)
      .subscribe();
    return () => {
      void this.client.removeChannel(channel);
    };
  }
  async addAlert(alert: Omit<Alert, "id" | "created_at">) {
    await this.insert("alerts", alert);
  }
  async updateAlert(id: string, patch: Partial<Alert>) {
    await this.update("alerts", id, patch);
  }
  async addSos(
    sos: Omit<Sos, "id" | "created_at" | "updated_at">,
    requestId?: string,
  ) {
    const { data, error } = await this.client
      .from("sos_requests")
      .insert({ ...sos, ...(requestId ? { id: requestId } : {}) })
      .select("*")
      .single();
    if (error?.code === "23505" && requestId) {
      const existing = await this.client
        .from("sos_requests")
        .select("*")
        .eq("id", requestId)
        .single();
      if (!existing.error) return existing.data as Sos;
    }
    if (error) throw error;
    return data as Sos;
  }
  async updateSos(id: string, patch: Partial<Sos>) {
    const { error } = await this.client.rpc("update_sos_status", {
      request_id: id,
      new_status: patch.status,
    });
    if (error) throw error;
  }
  async respond(sosId: string, responderId: string, status: string) {
    await this.insert("sos_responses", {
      sos_id: sosId,
      responder_id: responderId,
      status,
    });
  }
  async updateLocation(
    sosId: string,
    senderId: string,
    lat: number,
    lng: number,
  ) {
    const { error } = await this.client.from("sos_locations").upsert({
      sos_id: sosId,
      sender_id: senderId,
      lat,
      lng,
      updated_at: now(),
    });
    if (error) throw error;
  }
  async sendMessage(message: Omit<Message, "id" | "created_at" | "read_at">) {
    await this.insert("messages", message);
  }
  async readChat(chat: string, readerId: string) {
    const { error } = await this.client
      .from("messages")
      .update({ read_at: now() })
      .eq("chat_id", chat)
      .eq("recipient_id", readerId)
      .is("read_at", null);
    if (error) throw error;
  }
  async notify(userId: string, title: string, body: string) {
    await this.insert("notifications", { user_id: userId, title, body });
  }
  async readNotice(id: string) {
    await this.update("notifications", id, { read_at: now() });
  }
  async setRole(id: string, patch: MemberAdminUpdate, _actorId: string) {
    void _actorId;
    const { error } = await this.client.rpc("update_member", {
      member_id: id,
      new_role: patch.admin_role ?? null,
      new_approved: null,
    });
    if (error) throw error;
  }
  async addHelp(authorId: string, title: string, body: string) {
    await this.insert("help_requests", { author_id: authorId, title, body });
  }
  async updateHelp(id: string, status: HelpRequest["status"]) {
    await this.update("help_requests", id, { status });
  }
  async createRecord(
    table: CommunityTable,
    input: CommunityInput,
    actorId: string,
  ) {
    const actor = await this.profile(actorId);
    if (!actor?.approved)
      throw new Error("An approved membership is required.");
    validateRecord(table, input, isAdmin(actor));
    const owner =
      table === "cctv_cameras"
        ? { owner_id: actorId }
        : table === "cctv_requests"
          ? { requester_id: actorId }
          : { author_id: actorId };
    await this.insert(table, { ...input, ...owner });
  }
  async updateRecord(
    table: CommunityTable,
    id: string,
    status: string,
    _actorId: string,
  ) {
    void _actorId;
    if (table === "cctv_requests") {
      const { error } = await this.client.rpc("review_footage_request", {
        request_id: id,
        decision: status,
      });
      if (error) throw error;
    } else if (table === "escort_requests" || table === "child_reports") {
      const { error } = await this.client.rpc("update_care_request", {
        record_table: table,
        request_id: id,
        decision: status,
      });
      if (error) throw error;
    } else {
      if (
        !["hazards", "lost_found", "drainage_reports"].includes(table) ||
        !["open", "resolved"].includes(status)
      )
        throw new Error("Invalid status update.");
      await this.update(table, id, { status });
    }
  }
}

const localDemoService = new LocalService();
const cloudService = cloudConfigured ? new SupabaseService() : null;
export let service: DataService =
  isRateLimitedDemoSession() || isLocalDemoDataSession()
    ? localDemoService
    : (cloudService ?? localDemoService);

async function startRateLimitedDemoSession(phone: string) {
  const id = await localDemoService.login(phone);
  sessionStorage.setItem(RATE_LIMITED_DEMO_SESSION_KEY, "rate-limited");
  service = localDemoService;
  return id;
}

export function clearDemoSession() {
  if (typeof sessionStorage !== "undefined") {
    sessionStorage.removeItem(RATE_LIMITED_DEMO_SESSION_KEY);
    sessionStorage.removeItem(LOCAL_DEMO_DATA_SESSION_KEY);
  }
  service = cloudService ?? localDemoService;
}
