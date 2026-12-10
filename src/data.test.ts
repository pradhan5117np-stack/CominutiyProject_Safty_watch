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
