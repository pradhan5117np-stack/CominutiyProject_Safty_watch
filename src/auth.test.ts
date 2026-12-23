import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DemoOtpProvider } from "./auth";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-23T00:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

test("demo OTPs are random, one-use, expire, and enforce a resend delay", async () => {
  const provider = new DemoOtpProvider();
  const first = await provider.sendCode("+91 70000 00000");
  expect(first.demoCode).toMatch(/^\d{6}$/);
  expect(first.expiresAt - Date.now()).toBe(5 * 60_000);
  expect(first.resendAt - Date.now()).toBe(30_000);
  await expect(provider.sendCode("917000000000")).rejects.toThrow(
    "Wait before requesting another demo code.",
  );

  expect(
    await provider.verifyCode("917000000000", first.id, first.demoCode || ""),
  ).toBe(true);
  expect(
    await provider.verifyCode("917000000000", first.id, first.demoCode || ""),
  ).toBe(false);

  vi.setSystemTime(new Date(Date.now() + 30_000));
  const resent = await provider.sendCode("917000000000");
  expect(resent.id).not.toBe(first.id);
  expect(
    await provider.verifyCode("917000000000", first.id, first.demoCode || ""),
  ).toBe(false);
  expect(
    await provider.verifyCode("917000000000", resent.id, resent.demoCode || ""),
  ).toBe(true);
});

test("demo OTP expires after five minutes", async () => {
  const provider = new DemoOtpProvider();
  const challenge = await provider.sendCode("7000000000");
  vi.setSystemTime(new Date(Date.now() + 5 * 60_000));
  expect(
    await provider.verifyCode(
      "7000000000",
      challenge.id,
      challenge.demoCode || "",
    ),
  ).toBe(false);
});
