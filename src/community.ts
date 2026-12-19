export const communityTables = [
  "lost_found",
  "hazards",
  "water_schedules",
  "drainage_reports",
  "cctv_cameras",
  "cctv_requests",
  "announcements",
  "audit_logs",
  "escort_requests",
  "child_reports",
  "call_sessions",
  "sos_escalations",
] as const;
export type CommunityTable = (typeof communityTables)[number];
export type CommunityRecord = {
  id: string;
  created_at: string;
  author_id?: string;
  owner_id?: string;
  requester_id?: string;
  title?: string;
  body?: string;
  status?: string;
  street?: string;
  lat?: number | null;
  lng?: number | null;
  source?: string;
  starts_at?: string;
  ends_at?: string;
  description?: string;
  camera_id?: string;
  reason?: string;
  expires_at?: string | null;
  actor_id?: string;
  action?: string;
  target_id?: string;
  assigned_id?: string | null;
  footage_path?: string | null;
  caller_id?: string;
  callee_id?: string;
  started_at?: string;
  ended_at?: string | null;
  sos_id?: string;
  stage?: number;
};
export type CommunityInput = Omit<CommunityRecord, "id" | "created_at">;
export type CommunityData = Record<CommunityTable, CommunityRecord[]>;
export const blankCommunity = (): CommunityData => ({
  lost_found: [],
  hazards: [],
  water_schedules: [],
  drainage_reports: [],
  cctv_cameras: [],
  cctv_requests: [],
  announcements: [],
  audit_logs: [],
  escort_requests: [],
  child_reports: [],
  call_sessions: [],
  sos_escalations: [],
});

export function validateRecord(
  table: CommunityTable,
  input: CommunityInput,
  admin: boolean,
) {
  const required =
    table === "water_schedules"
      ? ["street", "starts_at", "ends_at", "source"]
      : table === "cctv_cameras"
        ? ["street", "description"]
        : table === "cctv_requests"
          ? ["camera_id", "reason"]
          : ["title", "body"];
  if (table === "audit_logs")
    throw new Error("Activity entries are created automatically.");
  for (const key of required) {
    const value = input[key as keyof CommunityInput];
    if (typeof value !== "string" || !value.trim() || value.length > 2000)
      throw new Error("Complete all fields (maximum 2,000 characters).");
  }
  if (
    input.title &&
    (input.title.trim().length < 2 || input.title.length > 120)
  )
    throw new Error("Use a title between 2 and 120 characters.");
  if (table === "announcements" && !admin)
    throw new Error("Only administrators can publish announcements.");
  if (table === "water_schedules") {
    if (
      !["Official", "Community-reported", "Estimated"].includes(
        input.source || "",
      )
    )
      throw new Error("Choose a schedule source.");
    if (input.source === "Official" && !admin)
      throw new Error("Only administrators can publish official schedules.");
    if (
      !Number.isFinite(Date.parse(input.starts_at!)) ||
      !Number.isFinite(Date.parse(input.ends_at!)) ||
      Date.parse(input.ends_at!) <= Date.parse(input.starts_at!)
    )
      throw new Error("The end time must be after the start time.");
  }
  if (
    (input.lat == null) !== (input.lng == null) ||
    (input.lat != null &&
      (!Number.isFinite(input.lat) || Math.abs(input.lat) > 90)) ||
    (input.lng != null &&
      (!Number.isFinite(input.lng) || Math.abs(input.lng) > 180))
  )
    throw new Error("Provide valid latitude and longitude together.");
}
