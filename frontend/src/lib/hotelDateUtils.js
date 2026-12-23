const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(val) {
  const s = String(val || "").trim();
  if (!ISO_DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function getLocalTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysIso(isoDate, days) {
  if (!isValidIsoDate(isoDate)) return "";
  const dt = new Date(`${isoDate}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + Number(days || 0));
  return dt.toISOString().slice(0, 10);
}

export function computeStayNights(checkIn, checkOut) {
  if (!isValidIsoDate(checkIn) || !isValidIsoDate(checkOut)) return 0;
  const startMs = new Date(`${checkIn}T00:00:00Z`).getTime();
  const endMs = new Date(`${checkOut}T00:00:00Z`).getTime();
  const diff = Math.round((endMs - startMs) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
}
