import { createClient, type SupabaseClient } from "@supabase/supabase-js";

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
export type Alert = {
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
  kind: "text" | "location";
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

export interface DataService {
  readonly mode: "local" | "cloud";
  login(phone: string): Promise<string>;
  profile(id: string): Promise<Profile | null>;
  register(id: string, phone: string, details: Registration): Promise<Profile>;
  snapshot(): Promise<Snapshot>;
  subscribe(onChange: () => void): () => void;
  addAlert(alert: Omit<Alert, "id" | "created_at">): Promise<void>;
  updateAlert(id: string, patch: Partial<Alert>): Promise<void>;
  addSos(sos: Omit<Sos, "id" | "created_at" | "updated_at">): Promise<Sos>;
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
  setRole(id: string, patch: Partial<Profile>): Promise<void>;
  addHelp(authorId: string, title: string, body: string): Promise<void>;
  updateHelp(id: string, status: HelpRequest["status"]): Promise<void>;
}

const blank = (): Snapshot => ({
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
  private channel = new BroadcastChannel("safety-watch");
  private read(): LocalDb {
    try {
      return {
        ...blank(),
        phones: {},
        ...JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}"),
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
  async register(id: string, phone: string, details: Registration) {
    const db = this.read();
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
  async addSos(sos: Omit<Sos, "id" | "created_at" | "updated_at">) {
    const db = this.read();
    const record = { ...sos, id: uid(), created_at: now(), updated_at: now() };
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
  async setRole(id: string, patch: Partial<Profile>) {
    const db = this.read();
    db.profiles = db.profiles.map((p) =>
      p.id === id ? { ...p, ...patch } : p,
    );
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
}

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const cloudConfigured = !!url && !!key;
export class SupabaseService implements DataService {
  readonly mode = "cloud";
  private client: SupabaseClient;
  constructor() {
    this.client = createClient(url, key);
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
  async login(phone: string) {
    const email = `phone-${phone}@demo.safetywatch.invalid`;
    const password = `DemoOnly-${phone}-SafetyWatch`;
    const signedIn = await this.client.auth.signInWithPassword({
      email,
      password,
    });
    if (!signedIn.error) return signedIn.data.user.id;
    const signedUp = await this.client.auth.signUp({ email, password });
    if (signedUp.error || !signedUp.data.user || !signedUp.data.session)
      throw new Error(
        "Cloud demo sign-in failed. Turn off Confirm email in Supabase Authentication settings.",
      );
    return signedUp.data.user.id;
  }
  async profile(id: string) {
    const { data, error } = await this.client
      .from("profiles")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data as Profile | null;
  }
  async register(_id: string, phone: string, details: Registration) {
    const { data, error } = await this.client.rpc("register_member", {
      member_name: details.name,
      member_street: details.street,
      member_house: details.house,
      member_language: details.language,
      member_role: details.role,
      member_phone: phone,
    });
    if (error) throw error;
    return data as Profile;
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
    return {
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
  async addSos(sos: Omit<Sos, "id" | "created_at" | "updated_at">) {
    const { data, error } = await this.client
      .from("sos_requests")
      .insert(sos)
      .select("*")
      .single();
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
  async setRole(id: string, patch: Partial<Profile>) {
    await this.update("profiles", id, patch);
  }
  async addHelp(authorId: string, title: string, body: string) {
    await this.insert("help_requests", { author_id: authorId, title, body });
  }
  async updateHelp(id: string, status: HelpRequest["status"]) {
    await this.update("help_requests", id, { status });
  }
}

export const service: DataService = cloudConfigured
  ? new SupabaseService()
  : new LocalService();
