import { beforeEach, expect, test, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  clearDemoSession,
  isLocalDemoDataSession,
  isRateLimitedDemoSession,
  LocalService,
  RATE_LIMITED_DEMO_SESSION_KEY,
  SupabaseService,
  type Registration,
} from "./data";

const values = new Map<string, string>();
const sessionValues = new Map<string, string>();
class MemoryStorage {
  constructor(private readonly store: Map<string, string>) {}
  getItem(key: string) {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.store.set(key, value);
  }
  removeItem(key: string) {
    this.store.delete(key);
  }
}
class MemoryChannel {
  postMessage() {}
  addEventListener() {}
  removeEventListener() {}
}
const details = (name: string): Registration => ({
  name,
  street: "Street A",
  house: "7",
  language: "en",
  role: "Resident",
});

beforeEach(() => {
  values.clear();
  sessionValues.clear();
  vi.stubGlobal("localStorage", new MemoryStorage(values));
  vi.stubGlobal("sessionStorage", new MemoryStorage(sessionValues));
  vi.stubGlobal("BroadcastChannel", MemoryChannel);
  vi.stubGlobal("window", {
    dispatchEvent() {},
    addEventListener() {},
    removeEventListener() {},
  });
  clearDemoSession();
});

test("email rate limiting switches to local before the profile lookup", async () => {
  const from = vi.fn();
  const client = {
    auth: {
      signInWithPassword: vi.fn().mockResolvedValue({
        data: { user: null },
        error: { message: "Invalid login credentials" },
      }),
      signUp: vi.fn().mockResolvedValue({
        data: { user: null, session: null },
        error: { status: 429, message: "email rate limit exceeded" },
      }),
    },
    from,
  } as unknown as SupabaseClient;
  const service = new SupabaseService(client);
  const phone = "9000000099";

  const id = await service.login(phone);

  expect(id).toBeTruthy();
  expect(isRateLimitedDemoSession()).toBe(true);
  expect(await service.profile(id)).toBeNull();
  expect(from).not.toHaveBeenCalled();
  expect(await new LocalService().login(phone)).toBe(id);
});

test("rate-limited registration tries Supabase then saves locally on RLS denial", async () => {
  sessionStorage.setItem(RATE_LIMITED_DEMO_SESSION_KEY, "rate-limited");
  const rpc = vi.fn().mockResolvedValue({
    data: null,
    error: { status: 401, code: "PGRST301", message: "JWT missing" },
  });
  const client = { rpc } as unknown as SupabaseClient;
  const service = new SupabaseService(client);
  const memberId = "demo-member-1";
  const phone = "9000000098";

  const profile = await service.register(
    memberId,
    phone,
    details("Demo member"),
  );

  expect(rpc).toHaveBeenCalledWith("register_member", {
    member_name: "Demo member",
    member_street: "Street A",
    member_house: "7",
    member_language: "en",
    member_role: "Resident",
    member_phone: phone,
  });
  expect(profile.id).toBe(memberId);
  expect(await new LocalService().profile(memberId)).toEqual(profile);
  expect(isLocalDemoDataSession()).toBe(true);
});

test("a returning number opens its existing profile without a duplicate", async () => {
  const service = new LocalService();
  const first = await service.login("9000000001");
  const profile = await service.register(
    first,
    "9000000001",
    details("First member"),
  );
  expect(profile.admin_role).toBe("community_admin");
  expect(await service.login("9000000001")).toBe(first);
  expect((await service.profile(first))?.name).toBe("First member");
  expect(
    await service.register(
      "duplicate-id",
      "9000000001",
      details("Duplicate member"),
    ),
  ).toEqual(profile);
  const second = await service.login("9000000002");
  expect(
    (await service.register(second, "9000000002", details("Second member")))
      .admin_role,
  ).toBe("none");
  expect((await service.snapshot()).profiles).toHaveLength(2);
});

test("ending an SOS clears its shared location", async () => {
  const service = new LocalService();
  const member = await service.login("9000000001");
  await service.register(member, "9000000001", details("First member"));
  const sos = await service.addSos({
    sender_id: member,
    street: "Street A",
    status: "active",
    location_enabled: true,
  });
  await service.updateLocation(sos.id, member, 12.9716, 77.5946);
  expect((await service.snapshot()).locations).toHaveLength(1);
  await service.updateSos(sos.id, { status: "resolved" });
  expect((await service.snapshot()).locations).toHaveLength(0);
});

test("members join immediately and residents cannot change roles", async () => {
  const service = new LocalService();
  const admin = await service.login("9000000001");
  await service.register(admin, "9000000001", details("Admin member"));
  const resident = await service.login("9000000002");
  expect(
    (await service.register(resident, "9000000002", details("New member")))
      .approved,
  ).toBe(true);
  await expect(
    service.setRole(admin, { admin_role: "none" }, resident),
  ).rejects.toThrow();
});

test("drainage creates a hazard and invalid water schedules are rejected", async () => {
  const service = new LocalService();
  const admin = await service.login("9000000001");
  await service.register(admin, "9000000001", details("Admin member"));
  const resident = await service.login("9000000002");
  await service.register(resident, "9000000002", details("Resident member"));
  await service.createRecord(
    "drainage_reports",
    { title: "Blocked drain", body: "Water on the footpath", status: "open" },
    resident,
  );
  expect((await service.snapshot()).community.hazards[0].title).toBe(
    "Drainage: Blocked drain",
  );
  const schedule = {
    street: "Street A",
    starts_at: "2027-01-01T08:00:00Z",
    ends_at: "2027-01-01T09:00:00Z",
    source: "Official",
  };
  await expect(
    service.createRecord("water_schedules", schedule, resident),
  ).rejects.toThrow(/admin/);
  await expect(
    service.createRecord(
      "water_schedules",
      { ...schedule, ends_at: schedule.starts_at },
      admin,
    ),
  ).rejects.toThrow(/end time/);
  await service.createRecord("water_schedules", schedule, admin);
  expect((await service.snapshot()).community.water_schedules).toHaveLength(1);
});

test("camera requests require owner approval and receive an expiry", async () => {
  const service = new LocalService();
  const owner = await service.login("9000000001");
  await service.register(owner, "9000000001", details("Camera owner"));
  const requester = await service.login("9000000002");
  await service.register(requester, "9000000002", details("Requesting member"));
  await service.createRecord(
    "cctv_cameras",
    { street: "Street A", description: "Main gate" },
    owner,
  );
  const camera = (await service.snapshot()).community.cctv_cameras[0];
  await service.createRecord(
    "cctv_requests",
    {
      camera_id: camera.id,
      reason: "Check the gate at noon",
      status: "pending",
    },
    requester,
  );
  const request = (await service.snapshot()).community.cctv_requests[0];
  await expect(
    service.updateRecord("cctv_requests", request.id, "approved", requester),
  ).rejects.toThrow(/owner/);
  await service.updateRecord("cctv_requests", request.id, "approved", owner);
  const approved = (await service.snapshot()).community.cctv_requests[0];
  expect(approved.status).toBe("approved");
  expect(Date.parse(approved.expires_at!)).toBeGreaterThan(Date.now());
  await expect(
    service.updateRecord("cctv_requests", request.id, "rejected", owner),
  ).rejects.toThrow();
});

test("blocking prevents messages in both directions and unblocking restores chat", async () => {
  const service = new LocalService();
  const first = await service.login("9000000001");
  const second = await service.login("9000000002");
  await service.register(first, "9000000001", details("First member"));
  await service.register(second, "9000000002", details("Second member"));
  const message = {
    chat_id: [first, second].sort().join(":"),
    sender_id: first,
    recipient_id: second,
    body: "Hello",
    kind: "text" as const,
  };
  await service.setBlock(first, second, true);
  await expect(service.sendMessage(message)).rejects.toThrow(/unavailable/);
  await expect(
    service.sendMessage({ ...message, sender_id: second, recipient_id: first }),
  ).rejects.toThrow(/unavailable/);
  expect((await service.snapshot()).messages).toHaveLength(0);
  await service.setBlock(first, second, false);
  await service.sendMessage(message);
  expect((await service.snapshot()).messages).toHaveLength(1);
  await expect(service.setBlock(first, first, true)).rejects.toThrow();
});

test("reports validate their target and only an approved admin can close them", async () => {
  const service = new LocalService();
  const admin = await service.login("9000000001");
  const resident = await service.login("9000000002");
  await service.register(admin, "9000000001", details("Admin member"));
  await service.register(resident, "9000000002", details("Resident member"));
  await expect(
    service.reportContent(resident, "member", "missing", "Unwanted messages"),
  ).rejects.toThrow(/no longer available/);
  await expect(
    service.reportContent(resident, "member", admin, " "),
  ).rejects.toThrow();
  await service.reportContent(resident, "member", admin, "Unwanted messages");
  const report = (await service.snapshot()).reports[0];
  await expect(
    service.reviewReport(report.id, "dismissed", resident),
  ).rejects.toThrow(/Admin/);
  await service.reviewReport(report.id, "reviewed", admin);
  expect((await service.snapshot()).reports[0].status).toBe("reviewed");
  expect((await service.snapshot()).community.audit_logs[0].target_id).toBe(
    report.id,
  );
  await expect(
    service.reviewReport(report.id, "dismissed", admin),
  ).rejects.toThrow();
});
