/**
 * Template #7 (Royal Plum Velvet) & Template #8 (Burgundy Blossom Atelier)
 * Clean, Optional Event Time Formatting & Persistence Utilities.
 *
 * Strictly scoped to Templates 7 and 8 — Templates 1–6 remain untouched.
 */

const TEMPLATE_7_AND_8_SLUGS = new Set([
  "royal-plum-velvet-envelope",
  "burgundy-blossom-atelier",
]);

const TEMPLATE_7_AND_8_LAYOUTS = new Set([
  "plum-velvet-envelope",
  "burgundy-blossom-3d",
]);

const STRAY_PERIOD_LABEL_RE = /^(?:morning|afternoon|evening|night|midday|noon|midnight)$/i;

/**
 * Returns true ONLY for Template 7 (Royal Plum Velvet) and Template 8 (Burgundy Blossom Atelier).
 */
export function isTemplate7Or8(templateOrSlug) {
  if (!templateOrSlug) return false;
  if (typeof templateOrSlug === "string") {
    const clean = templateOrSlug.trim().toLowerCase();
    return TEMPLATE_7_AND_8_SLUGS.has(clean) || TEMPLATE_7_AND_8_LAYOUTS.has(clean);
  }
  const slug = String(templateOrSlug.slug || templateOrSlug.templateSlug || "")
    .trim()
    .toLowerCase();
  const layoutKey = String(templateOrSlug.layoutKey || "")
    .trim()
    .toLowerCase();
  return TEMPLATE_7_AND_8_SLUGS.has(slug) || TEMPLATE_7_AND_8_LAYOUTS.has(layoutKey);
}

/**
 * Splits a raw time string (including legacy/corrupted strings like
 * "7:30 PM - MORNING - 10:30 PM - 10:30 PM") into clean, deduplicated time tokens,
 * removing stray automatic time-of-day labels (MORNING, AFTERNOON, EVENING, NIGHT).
 */
function extractCleanTimeTokens(...inputs) {
  const seen = new Set();
  const tokens = [];

  for (const raw of inputs) {
    const str = String(raw || "").trim();
    if (!str) continue;

    // Split on common range/bullet separators while preserving times like "7:30 PM" or "7:30 PM onwards"
    const parts = str.split(/\s*(?:[-–—|•·]+|\bto\b)\s*/i);
    for (const part of parts) {
      const cleaned = part.replace(/\s+/g, " ").trim();
      if (!cleaned) continue;
      if (STRAY_PERIOD_LABEL_RE.test(cleaned)) continue;

      const dedupeKey = cleaned.toLowerCase().replace(/\s+/g, "");
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      tokens.push(cleaned);
    }
  }

  return tokens;
}

/**
 * Formats optional start and/or end times cleanly for Templates 7 & 8:
 * - Both start & end -> "7:30 PM – 10:30 PM"
 * - Only start       -> "7:30 PM"
 * - Only end         -> "10:30 PM"
 * - Neither          -> ""
 * Deduplicates repeated times and removes stray MORNING/AFTERNOON/EVENING labels.
 */
export function formatCleanTimeRange(startTime = "", endTime = "") {
  const tokens = extractCleanTimeTokens(startTime, endTime);
  if (tokens.length === 0) return "";
  if (tokens.length === 1) return tokens[0];
  return `${tokens[0]} – ${tokens[1]}`;
}

/**
 * Splits a saved backend weddingTime string back into separate optional builder
 * inputs `{ startTime, endTime }` so reopening a draft never duplicates end times
 * or injects a fallback default time.
 */
export function splitSavedTimeRange(savedTime = "") {
  const tokens = extractCleanTimeTokens(savedTime);
  if (tokens.length === 0) return { startTime: "", endTime: "" };
  if (tokens.length === 1) return { startTime: tokens[0], endTime: "" };
  return { startTime: tokens[0], endTime: tokens[1] };
}
