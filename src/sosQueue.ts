import { type Sos } from "./data";
export type PendingSos = {
  id: string;
  queuedAt: number;
  payload: Omit<Sos, "id" | "created_at" | "updated_at">;
};
export const SOS_RETRY_WINDOW = 120000;
const key = (userId: string) => `safety-pending-sos:${userId}`;
export const expiredSos = (request: PendingSos, now = Date.now()) =>
  now - request.queuedAt >= SOS_RETRY_WINDOW;
export function pendingSos(userId: string): PendingSos | null {
  try {
    const value = JSON.parse(
      localStorage.getItem(key(userId)) || "null",
    ) as PendingSos | null;
    return value?.payload?.sender_id === userId &&
      typeof value.id === "string" &&
      Number.isFinite(value.queuedAt)
      ? value
      : null;
  } catch {
    return null;
  }
}
export function queueSos(request: PendingSos) {
  localStorage.setItem(key(request.payload.sender_id), JSON.stringify(request));
  window.dispatchEvent(new Event("safety-sos-queue"));
}
export function clearPendingSos(userId: string) {
  localStorage.removeItem(key(userId));
  window.dispatchEvent(new Event("safety-sos-queue"));
}
