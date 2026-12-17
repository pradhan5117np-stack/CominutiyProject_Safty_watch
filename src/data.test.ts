import { beforeEach, expect, test, vi } from "vitest";
import { LocalService, type Registration } from "./data";

const values = new Map<string, string>();
class MemoryStorage {
  getItem(key: string) {
    return values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    values.set(key, value);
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
  vi.stubGlobal("localStorage", new MemoryStorage());
  vi.stubGlobal("BroadcastChannel", MemoryChannel);
  vi.stubGlobal("window", {
    dispatchEvent() {},
    addEventListener() {},
    removeEventListener() {},
  });
});

test("the first registered member becomes admin and a returning number keeps its profile", async () => {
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
  const second = await service.login("9000000002");
  expect(
    (await service.register(second, "9000000002", details("Second member")))
      .admin_role,
  ).toBe("none");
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

test("membership approval is configurable and residents cannot change roles", async () => {
  const service = new LocalService();
  const admin = await service.login("9000000001");
  await service.register(admin, "9000000001", details("Admin member"));
  await service.setAutoApprove(false, admin);
  const resident = await service.login("9000000002");
  expect(
    (await service.register(resident, "9000000002", details("New member")))
      .approved,
  ).toBe(false);
  await expect(service.setAutoApprove(true, resident)).rejects.toThrow();
  await expect(
    service.setRole(admin, { admin_role: "none" }, resident),
  ).rejects.toThrow();
  await service.setRole(resident, { approved: true }, admin);
  expect((await service.profile(resident))?.approved).toBe(true);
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
