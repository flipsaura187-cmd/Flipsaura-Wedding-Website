/**
 * Validates submitted listing image URLs to block temporary expiring Google Places
 * session URLs and hotlink/ORB-blocked WeddingWire URLs while preserving all
 * valid Cloudinary, local, and other supported image URLs.
 */

const BLOCKED_RULES = [
  {
    code: "BLOCKED_WEDDINGWIRE_URL",
    label: "cdn0.weddingwire.in",
    reason:
      "External WeddingWire image URLs (cdn0.weddingwire.in) are blocked by browsers and cannot be saved. Please upload images to Cloudinary instead.",
    matches(parsed, rawLower) {
      if (parsed) {
        const host = (parsed.hostname || "").toLowerCase();
        return host === "cdn0.weddingwire.in" || host === "weddingwire.in" || host.endsWith(".weddingwire.in");
      }
      return /(^|\/\/|\.)weddingwire\.in(\/|$|\?|#)/i.test(rawLower);
    },
  },
  {
    code: "BLOCKED_GOOGLE_GPS_CS_URL",
    label: "lh3.googleusercontent.com/gps-cs/",
    reason:
      "Temporary Google Places image URLs (lh3.googleusercontent.com/gps-cs/) expire with HTTP 403 and cannot be saved. Please upload permanent images to Cloudinary instead.",
    matches(parsed, rawLower) {
      if (parsed) {
        const host = (parsed.hostname || "").toLowerCase();
        const pathname = (parsed.pathname || "").toLowerCase();
        return host === "lh3.googleusercontent.com" && /^\/gps-cs(-s)?(\/|$)/.test(pathname);
      }
      return /lh3\.googleusercontent\.com\/gps-cs(-s)?(\/|$)/i.test(rawLower);
    },
  },
];

/**
 * Safely checks whether a single image URL matches a blocked pattern.
 * Never throws on malformed URLs or non-string inputs.
 */
export function checkBlockedImageUrl(rawUrl) {
  if (typeof rawUrl !== "string") {
    return { blocked: false };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith("/")) {
    return { blocked: false };
  }

  let parsed = null;
  try {
    parsed = new URL(trimmed);
  } catch {
    parsed = null;
  }

  const rawLower = trimmed.toLowerCase();
  for (const rule of BLOCKED_RULES) {
    if (rule.matches(parsed, rawLower)) {
      return {
        blocked: true,
        code: rule.code,
        label: rule.label,
        reason: rule.reason,
        url: trimmed,
      };
    }
  }

  return { blocked: false };
}

export function isBlockedImageUrl(rawUrl) {
  return checkBlockedImageUrl(rawUrl).blocked;
}

function collectPayloadImageEntries(body) {
  const entries = [];
  if (!body || typeof body !== "object") return entries;

  const pushArray = (arr, field) => {
    if (Array.isArray(arr)) {
      for (const u of arr) entries.push({ field, url: u });
    } else if (typeof arr === "string") {
      entries.push({ field, url: arr });
    }
  };

  if (Object.prototype.hasOwnProperty.call(body, "images")) {
    pushArray(body.images, "images");
  }

  if (Array.isArray(body.albums)) {
    for (const album of body.albums) {
      if (!album || typeof album !== "object") continue;
      if (typeof album.coverImage === "string") {
        entries.push({ field: "albums.coverImage", url: album.coverImage });
      }
      pushArray(album.images, "albums.images");
    }
  }

  if (Array.isArray(body.categoryPhotos)) {
    for (const group of body.categoryPhotos) {
      if (!group || typeof group !== "object") continue;
      pushArray(group.images, "categoryPhotos.images");
    }
  }

  if (body.categoryPhotosMap && typeof body.categoryPhotosMap === "object" && !Array.isArray(body.categoryPhotosMap)) {
    for (const [key, arr] of Object.entries(body.categoryPhotosMap)) {
      pushArray(arr, `categoryPhotosMap.${key}`);
    }
  }

  if (Array.isArray(body.rooms)) {
    for (const room of body.rooms) {
      if (!room || typeof room !== "object") continue;
      pushArray(room.images, "rooms.images");
    }
  }

  return entries;
}

/**
 * Validates all image URL fields present in a createItem or updateItem request body.
 * Returns { ok: true } or { ok: false, error: string, blockedUrls: Array }.
 */
export function validateItemImagePayload(body) {
  const entries = collectPayloadImageEntries(body);
  const blockedUrls = [];

  for (const entry of entries) {
    const check = checkBlockedImageUrl(entry.url);
    if (check.blocked) {
      blockedUrls.push({
        field: entry.field,
        url: check.url,
        code: check.code,
        label: check.label,
        reason: check.reason,
      });
    }
  }

  if (blockedUrls.length > 0) {
    const first = blockedUrls[0];
    return {
      ok: false,
      error: first.reason,
      blockedUrls: blockedUrls.map(({ field, url, code }) => ({ field, url, code })),
    };
  }

  return { ok: true };
}
