export function nowUtcIso(now = new Date()): string {
  return now.toISOString();
}

export function formatIst(utcIso: string | Date | null | undefined, timeZone = "Asia/Kolkata"): string {
  if (!utcIso) return "Never";
  const date = typeof utcIso === "string" ? new Date(utcIso) : utcIso;
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date) + " IST";
}

export function istDateFolder(now = new Date(), timeZone = "Asia/Kolkata"): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return parts; // YYYY-MM-DD
}

export function addHoursIso(utcIso: string, hours: number): string {
  const ms = new Date(utcIso).getTime() + hours * 3600 * 1000;
  return new Date(ms).toISOString();
}
