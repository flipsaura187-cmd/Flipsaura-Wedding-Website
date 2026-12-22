import crypto from "crypto";
import sanitizeHtml from "sanitize-html";
import { z } from "zod";

export const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const RESERVED_INVITATION_SLUGS = new Set([
  "admin",
  "vendor",
  "vendors",
  "api",
  "auth",
  "login",
  "register",
  "verify-otp",
  "forgot-password",
  "reset-password",
  "account",
  "checkout",
  "invites",
  "invitations",
  "invite-builder",
  "builder",
  "preview",
  "public",
  "webhook",
  "payment",
  "payments",
  "events",
  "venues",
  "venue-details",
  "vehicles",
  "blogs",
  "categories",
  "product",
  "about",
  "contact",
  "privacy-policy",
  "terms-of-service",
  "refund-cancellation-policy",
  "shipping-policy",
  "health",
  "whatsapp-connect",
  "portal",
  "vendor-portal",
]);

export function isValidObjectId(id) {
  return typeof id === "string" && OBJECT_ID_REGEX.test(id.trim());
}

/**
 * Decodes HTML-encoded ampersands emitted by sanitize-html (or stored by earlier saves)
 * while keeping '&lt;' / '&gt;' escaped so HTML/XSS tags cannot be reconstituted.
 */
export function decodePlainAmpersand(value) {
  if (value === undefined || value === null) return "";
  return String(value).replace(/&amp;/g, "&");
}

export function sanitizePlainText(value, maxLength = 500) {
  if (value === undefined || value === null) return "";
  const stripped = sanitizeHtml(String(value), {
    allowedTags: [],
    allowedAttributes: {},
  });
  return decodePlainAmpersand(stripped).replace(/\r\n/g, "\n").trim().slice(0, maxLength);
}

export const APPROVED_MUSIC_TRACK_KEYS = new Set([
  "shehnai-soft",
  "sitar-velvet",
  "sufi-moonlight",
  "romantic-piano",
  "flute-serenade",
  "royal-harp",
]);

function clampNumber(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function normalizePhotoSlotForRead(rawSlot) {
  const slot = rawSlot && typeof rawSlot === "object" ? rawSlot : {};
  return {
    url: slot.url || "",
    focalX: clampNumber(slot.focalX, 0, 100, 50),
    focalY: clampNumber(slot.focalY, 0, 100, 50),
    zoom: clampNumber(slot.zoom, 1, 2.5, 1),
  };
}

export function normalizeInvitationContentForRead(rawContent = {}) {
  const content = rawContent && typeof rawContent === "object" ? rawContent : {};
  const family = content.familyDetails && typeof content.familyDetails === "object" ? content.familyDetails : {};
  const venue = content.primaryVenue && typeof content.primaryVenue === "object" ? content.primaryVenue : {};
  const loveStory = content.loveStory && typeof content.loveStory === "object" ? content.loveStory : {};
  const coverCrop = content.coverPhotoCrop && typeof content.coverPhotoCrop === "object" ? content.coverPhotoCrop : {};
  const events = Array.isArray(content.events) ? content.events : [];
  const gallery = Array.isArray(content.gallery) ? content.gallery : [];

  return {
    brideName: decodePlainAmpersand(content.brideName || ""),
    groomName: decodePlainAmpersand(content.groomName || ""),
    brideBio: decodePlainAmpersand(content.brideBio || ""),
    groomBio: decodePlainAmpersand(content.groomBio || ""),
    monogramInitials: decodePlainAmpersand(content.monogramInitials || ""),
    headerBlessing: decodePlainAmpersand(content.headerBlessing || ""),
    weddingDate: decodePlainAmpersand(content.weddingDate || ""),
    weddingTime: decodePlainAmpersand(content.weddingTime || ""),
    coverImageUrl: content.coverImageUrl || "",
    coverPhotoCrop: {
      focalX: clampNumber(coverCrop.focalX, 0, 100, 50),
      focalY: clampNumber(coverCrop.focalY, 0, 100, 50),
      zoom: clampNumber(coverCrop.zoom, 1, 2.5, 1),
    },
    bridePhoto: normalizePhotoSlotForRead(content.bridePhoto),
    groomPhoto: normalizePhotoSlotForRead(content.groomPhoto),
    venuePhoto: normalizePhotoSlotForRead(content.venuePhoto),
    coverHeadline: decodePlainAmpersand(content.coverHeadline || ""),
    coverTagline: decodePlainAmpersand(content.coverTagline || ""),
    sealCtaLabel: decodePlainAmpersand(content.sealCtaLabel || ""),
    formalInviteLabel: decodePlainAmpersand(content.formalInviteLabel || ""),
    openingAnimationEnabled: content.openingAnimationEnabled !== false,
    loveStory: {
      title: decodePlainAmpersand(loveStory.title || "Our Love Story"),
      narrative: decodePlainAmpersand(loveStory.narrative || ""),
    },
    familyDetails: {
      brideParents: decodePlainAmpersand(family.brideParents || ""),
      brideFamilyNote: decodePlainAmpersand(family.brideFamilyNote || ""),
      groomParents: decodePlainAmpersand(family.groomParents || ""),
      groomFamilyNote: decodePlainAmpersand(family.groomFamilyNote || ""),
    },
    events: events.map((ev) => ({
      ...ev,
      id: decodePlainAmpersand(ev?.id || ""),
      type: decodePlainAmpersand(ev?.type || "") || "Wedding",
      title: decodePlainAmpersand(ev?.title || ""),
      date: decodePlainAmpersand(ev?.date || ""),
      time: decodePlainAmpersand(ev?.time || ""),
      venueName: decodePlainAmpersand(ev?.venueName || ""),
      manualAddress: decodePlainAmpersand(ev?.manualAddress || ""),
      dressCode: decodePlainAmpersand(ev?.dressCode || ""),
    })),
    primaryVenue: {
      venueName: decodePlainAmpersand(venue.venueName || ""),
      manualAddress: decodePlainAmpersand(venue.manualAddress || ""),
      landmark: decodePlainAmpersand(venue.landmark || ""),
      mapUrl: String(venue.mapUrl || "").trim(),
    },
    gallery: gallery.map((item) => ({
      ...item,
      caption: decodePlainAmpersand(item?.caption || ""),
      category: item?.category || "couple",
      focalX: clampNumber(item?.focalX, 0, 100, 50),
      focalY: clampNumber(item?.focalY, 0, 100, 50),
      zoom: clampNumber(item?.zoom, 1, 2.5, 1),
    })),
    personalMessage: decodePlainAmpersand(content.personalMessage || ""),
    dressCodeNote: decodePlainAmpersand(content.dressCodeNote || ""),
    specialNotes: decodePlainAmpersand(content.specialNotes || ""),
    thankYouNote: decodePlainAmpersand(content.thankYouNote || ""),
    music: content.music || { enabled: false, trackKey: "shehnai-soft" },
    rsvpEnabled: Boolean(content.rsvpEnabled),
    guestWishesEnabled: Boolean(content.guestWishesEnabled),
  };
}

export function normalizeSlug(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function validateSlugFormat(rawSlug) {
  const slug = String(rawSlug || "").trim().toLowerCase();
  if (!slug || slug.length < 3 || slug.length > 60) {
    return { valid: false, reason: "Slug must be between 3 and 60 characters" };
  }
  if (!SLUG_REGEX.test(slug)) {
    return {
      valid: false,
      reason: "Slug may only contain lowercase letters, numbers, and single hyphens",
    };
  }
  if (RESERVED_INVITATION_SLUGS.has(slug)) {
    return { valid: false, reason: "This slug is reserved by BEPLANR" };
  }
  return { valid: true, slug };
}

export function generateDefaultSlug({ brideName = "", groomName = "", seedId = "" } = {}) {
  const bridePart = normalizeSlug(brideName).slice(0, 18);
  const groomPart = normalizeSlug(groomName).slice(0, 18);
  const suffix =
    (seedId ? String(seedId).replace(/[^a-z0-9]/gi, "").slice(-4).toLowerCase() : "") ||
    crypto.randomBytes(3).toString("hex");

  let base = "beplanr-invite";
  if (bridePart && groomPart) {
    base = `${bridePart}-weds-${groomPart}`;
  } else if (bridePart || groomPart) {
    base = `${bridePart || groomPart}-wedding`;
  }

  const candidate = normalizeSlug(`${base}-${suffix}`).slice(0, 60);
  if (validateSlugFormat(candidate).valid) {
    return candidate;
  }
  return `invite-${crypto.randomBytes(4).toString("hex")}`;
}

export function getApprovedCloudinaryClouds() {
  const clouds = new Set();
  const configured = String(process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  if (configured) {
    clouds.add(configured);
  }
  const extraClouds = String(process.env.CLOUDINARY_APPROVED_CLOUD_NAMES || "").trim();
  if (extraClouds) {
    for (const entry of extraClouds.split(",")) {
      const clean = entry.trim();
      if (clean) clouds.add(clean);
    }
  }
  return clouds;
}

export function isSafeHttpsUrl(rawUrl) {
  if (rawUrl === undefined || rawUrl === null || String(rawUrl).trim() === "") {
    return true;
  }
  const str = String(rawUrl).trim();
  if (str.length > 600) return false;
  const lower = str.toLowerCase();
  if (
    lower.startsWith("data:") ||
    lower.startsWith("javascript:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("file:")
  ) {
    return false;
  }
  try {
    const parsed = new URL(str);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.search || parsed.hash) return false;

    const host = parsed.hostname.toLowerCase();
    if (host !== "res.cloudinary.com") {
      return false;
    }

    const decodedPath = decodeURIComponent(parsed.pathname || "");
    if (decodedPath.includes("..") || decodedPath.includes("\\")) {
      return false;
    }

    const parts = parsed.pathname.split("/").filter(Boolean);
    // Expected Cloudinary delivery path: /<cloud_name>/image/upload/<...>
    if (parts.length < 4) return false;

    const [cloudName, resourceType, deliveryType, ...rest] = parts;
    if (!getApprovedCloudinaryClouds().has(cloudName)) return false;
    if (resourceType !== "image" || deliveryType !== "upload") return false;
    if (rest.length === 0) return false;

    const lastSeg = rest[rest.length - 1];
    if (!lastSeg) return false;
    const dotIdx = lastSeg.lastIndexOf(".");
    if (dotIdx !== -1) {
      const ext = lastSeg.slice(dotIdx + 1).toLowerCase();
      if (!["jpg", "jpeg", "png", "webp"].includes(ext)) {
        return false;
      }
    }

    return true;
  } catch {
    return false;
  }
}

export function isSafeGoogleMapsUrl(rawUrl) {
  if (rawUrl === undefined || rawUrl === null || String(rawUrl).trim() === "") {
    return true;
  }
  const str = String(rawUrl).trim();
  if (str.length > 600) return false;
  const lower = str.toLowerCase();
  if (
    lower.startsWith("data:") ||
    lower.startsWith("javascript:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("file:")
  ) {
    return false;
  }
  try {
    const parsed = new URL(str);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === "maps.google.com" ||
      host === "www.google.com" ||
      host === "google.com" ||
      host === "maps.app.goo.gl" ||
      host === "goo.gl"
    );
  } catch {
    return false;
  }
}

const RawEventSchema = z
  .object({
    id: z.string().max(64).optional(),
    type: z.enum(["Haldi", "Mehendi", "Sangeet", "Wedding", "Reception", "Custom"]).optional(),
    title: z.string().max(120).optional(),
    date: z.string().max(40).optional(),
    time: z.string().max(40).optional(),
    venueName: z.string().max(180).optional(),
    manualAddress: z.string().max(400).optional(),
    dressCode: z.string().max(120).optional(),
  })
  .strict();

const RawPhotoCropSchema = z
  .object({
    focalX: z.number().min(0).max(100).optional(),
    focalY: z.number().min(0).max(100).optional(),
    zoom: z.number().min(1).max(2.5).optional(),
  })
  .strict();

const RawPhotoSlotSchema = z
  .object({
    url: z.string().max(600).optional(),
    focalX: z.number().min(0).max(100).optional(),
    focalY: z.number().min(0).max(100).optional(),
    zoom: z.number().min(1).max(2.5).optional(),
  })
  .strict();

const RawGallerySchema = z
  .object({
    url: z.string().min(1).max(600),
    caption: z.string().max(200).optional(),
    category: z.enum(["couple", "bride", "groom", "venue", "family", "ceremony", "other"]).optional(),
    focalX: z.number().min(0).max(100).optional(),
    focalY: z.number().min(0).max(100).optional(),
    zoom: z.number().min(1).max(2.5).optional(),
    order: z.number().int().min(0).max(100).optional(),
  })
  .strict();

export const InvitationContentInputSchema = z
  .object({
    brideName: z.string().max(100).optional(),
    groomName: z.string().max(100).optional(),
    brideBio: z.string().max(320).optional(),
    groomBio: z.string().max(320).optional(),
    monogramInitials: z.string().max(16).optional(),
    headerBlessing: z.string().max(200).optional(),
    weddingDate: z.string().max(40).optional(),
    weddingTime: z.string().max(40).optional(),
    coverImageUrl: z.string().max(600).optional(),
    coverPhotoCrop: RawPhotoCropSchema.optional(),
    bridePhoto: RawPhotoSlotSchema.optional(),
    groomPhoto: RawPhotoSlotSchema.optional(),
    venuePhoto: RawPhotoSlotSchema.optional(),
    coverHeadline: z.string().max(160).optional(),
    coverTagline: z.string().max(60).optional(),
    sealCtaLabel: z.string().max(36).optional(),
    formalInviteLabel: z.string().max(60).optional(),
    openingAnimationEnabled: z.boolean().optional(),
    loveStory: z
      .object({
        title: z.string().max(140).optional(),
        narrative: z.string().max(2000).optional(),
      })
      .strict()
      .optional(),
    familyDetails: z
      .object({
        brideParents: z.string().max(250).optional(),
        brideFamilyNote: z.string().max(500).optional(),
        groomParents: z.string().max(250).optional(),
        groomFamilyNote: z.string().max(500).optional(),
      })
      .strict()
      .optional(),
    events: z.array(RawEventSchema).max(25).optional(),
    primaryVenue: z
      .object({
        venueName: z.string().max(180).optional(),
        manualAddress: z.string().max(450).optional(),
        landmark: z.string().max(160).optional(),
        mapUrl: z.string().max(600).optional(),
      })
      .strict()
      .optional(),
    gallery: z.array(RawGallerySchema).max(20).optional(),
    personalMessage: z.string().max(1200).optional(),
    dressCodeNote: z.string().max(240).optional(),
    specialNotes: z.string().max(500).optional(),
    thankYouNote: z.string().max(320).optional(),
    music: z
      .object({
        enabled: z.boolean().optional(),
        trackKey: z.string().max(60).optional(),
      })
      .strict()
      .optional(),
    rsvpEnabled: z.boolean().optional(),
    guestWishesEnabled: z.boolean().optional(),
  })
  .strict();

export function sanitizeContentPayload(rawContent = {}, existingContent = {}) {
  const parsed = InvitationContentInputSchema.safeParse(rawContent);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      error: issue?.message || "Invalid invitation content fields",
    };
  }

  const input = parsed.data;

  const venueMapUrl =
    input.primaryVenue?.mapUrl !== undefined
      ? String(input.primaryVenue.mapUrl || "").trim()
      : existingContent?.primaryVenue?.mapUrl || "";

  if (!isSafeGoogleMapsUrl(venueMapUrl)) {
    return {
      ok: false,
      error: "primaryVenue.mapUrl must be a valid HTTPS Google Maps link",
    };
  }

  const coverImageUrl =
    input.coverImageUrl !== undefined
      ? String(input.coverImageUrl || "").trim()
      : existingContent?.coverImageUrl || "";

  if (!isSafeHttpsUrl(coverImageUrl)) {
    return {
      ok: false,
      error: "coverImageUrl must be a valid HTTPS image URL (data URIs are not permitted)",
    };
  }

  const sanitizePhotoSlotInput = (rawSlot, existingSlot, fieldLabel) => {
    const existing = normalizePhotoSlotForRead(existingSlot);
    if (rawSlot === undefined) return { ok: true, slot: existing };
    const cleanUrl = rawSlot.url !== undefined ? String(rawSlot.url || "").trim() : existing.url;
    if (!isSafeHttpsUrl(cleanUrl)) {
      return {
        ok: false,
        error: `${fieldLabel} must be a valid HTTPS image URL (data URIs are not permitted)`,
      };
    }
    return {
      ok: true,
      slot: {
        url: cleanUrl,
        focalX: clampNumber(rawSlot.focalX, 0, 100, existing.focalX),
        focalY: clampNumber(rawSlot.focalY, 0, 100, existing.focalY),
        zoom: clampNumber(rawSlot.zoom, 1, 2.5, existing.zoom),
      },
    };
  };

  const bridePhotoRes = sanitizePhotoSlotInput(input.bridePhoto, existingContent?.bridePhoto, "bridePhoto");
  if (!bridePhotoRes.ok) return bridePhotoRes;
  const groomPhotoRes = sanitizePhotoSlotInput(input.groomPhoto, existingContent?.groomPhoto, "groomPhoto");
  if (!groomPhotoRes.ok) return groomPhotoRes;
  const venuePhotoRes = sanitizePhotoSlotInput(input.venuePhoto, existingContent?.venuePhoto, "venuePhoto");
  if (!venuePhotoRes.ok) return venuePhotoRes;

  const existingCoverCrop = existingContent?.coverPhotoCrop || {};
  const coverPhotoCrop = {
    focalX: clampNumber(input.coverPhotoCrop?.focalX, 0, 100, clampNumber(existingCoverCrop.focalX, 0, 100, 50)),
    focalY: clampNumber(input.coverPhotoCrop?.focalY, 0, 100, clampNumber(existingCoverCrop.focalY, 0, 100, 50)),
    zoom: clampNumber(input.coverPhotoCrop?.zoom, 1, 2.5, clampNumber(existingCoverCrop.zoom, 1, 2.5, 1)),
  };

  let sanitizedGallery = Array.isArray(existingContent?.gallery) ? existingContent.gallery : [];
  if (input.gallery !== undefined) {
    sanitizedGallery = [];
    for (let i = 0; i < input.gallery.length; i++) {
      const item = input.gallery[i];
      const cleanUrl = String(item.url || "").trim();
      if (!cleanUrl || !isSafeHttpsUrl(cleanUrl)) {
        return {
          ok: false,
          error: `Gallery image #${i + 1} must be a valid HTTPS URL (data URIs are not permitted)`,
        };
      }
      sanitizedGallery.push({
        url: cleanUrl,
        caption: sanitizePlainText(item.caption || "", 160),
        category: item.category || "couple",
        focalX: clampNumber(item.focalX, 0, 100, 50),
        focalY: clampNumber(item.focalY, 0, 100, 50),
        zoom: clampNumber(item.zoom, 1, 2.5, 1),
        order: typeof item.order === "number" ? item.order : i,
      });
    }
  }

  let sanitizedEvents = Array.isArray(existingContent?.events) ? existingContent.events : [];
  if (input.events !== undefined) {
    sanitizedEvents = input.events.map((ev, idx) => ({
      id: sanitizePlainText(ev.id || `evt_${idx + 1}`, 64) || `evt_${idx + 1}`,
      type: ev.type || "Wedding",
      title: sanitizePlainText(ev.title || "", 100),
      date: sanitizePlainText(ev.date || "", 40),
      time: sanitizePlainText(ev.time || "", 40),
      venueName: sanitizePlainText(ev.venueName || "", 160),
      manualAddress: sanitizePlainText(ev.manualAddress || "", 350),
      dressCode: sanitizePlainText(ev.dressCode || "", 100),
    }));
  }

  const next = {
    brideName:
      input.brideName !== undefined
        ? sanitizePlainText(input.brideName, 80)
        : existingContent?.brideName || "",
    groomName:
      input.groomName !== undefined
        ? sanitizePlainText(input.groomName, 80)
        : existingContent?.groomName || "",
    brideBio:
      input.brideBio !== undefined
        ? sanitizePlainText(input.brideBio, 320)
        : existingContent?.brideBio || "",
    groomBio:
      input.groomBio !== undefined
        ? sanitizePlainText(input.groomBio, 320)
        : existingContent?.groomBio || "",
    monogramInitials:
      input.monogramInitials !== undefined
        ? sanitizePlainText(input.monogramInitials, 12)
        : existingContent?.monogramInitials || "",
    headerBlessing:
      input.headerBlessing !== undefined
        ? sanitizePlainText(input.headerBlessing, 180)
        : existingContent?.headerBlessing || "",
    weddingDate:
      input.weddingDate !== undefined
        ? sanitizePlainText(input.weddingDate, 40)
        : existingContent?.weddingDate || "",
    weddingTime:
      input.weddingTime !== undefined
        ? sanitizePlainText(input.weddingTime, 40)
        : existingContent?.weddingTime || "",
    coverImageUrl,
    coverPhotoCrop,
    bridePhoto: bridePhotoRes.slot,
    groomPhoto: groomPhotoRes.slot,
    venuePhoto: venuePhotoRes.slot,
    coverHeadline:
      input.coverHeadline !== undefined
        ? sanitizePlainText(input.coverHeadline, 140)
        : existingContent?.coverHeadline || "",
    coverTagline:
      input.coverTagline !== undefined
        ? sanitizePlainText(input.coverTagline, 60)
        : existingContent?.coverTagline || "",
    sealCtaLabel:
      input.sealCtaLabel !== undefined
        ? sanitizePlainText(input.sealCtaLabel, 36)
        : existingContent?.sealCtaLabel || "",
    formalInviteLabel:
      input.formalInviteLabel !== undefined
        ? sanitizePlainText(input.formalInviteLabel, 60)
        : existingContent?.formalInviteLabel || "",
    openingAnimationEnabled:
      input.openingAnimationEnabled !== undefined
        ? Boolean(input.openingAnimationEnabled)
        : existingContent?.openingAnimationEnabled ?? true,
    loveStory: {
      title:
        input.loveStory?.title !== undefined
          ? sanitizePlainText(input.loveStory.title, 120)
          : existingContent?.loveStory?.title || "Our Love Story",
      narrative:
        input.loveStory?.narrative !== undefined
          ? sanitizePlainText(input.loveStory.narrative, 1500)
          : existingContent?.loveStory?.narrative || "",
    },
    familyDetails: {
      brideParents:
        input.familyDetails?.brideParents !== undefined
          ? sanitizePlainText(input.familyDetails.brideParents, 220)
          : existingContent?.familyDetails?.brideParents || "",
      brideFamilyNote:
        input.familyDetails?.brideFamilyNote !== undefined
          ? sanitizePlainText(input.familyDetails.brideFamilyNote, 400)
          : existingContent?.familyDetails?.brideFamilyNote || "",
      groomParents:
        input.familyDetails?.groomParents !== undefined
          ? sanitizePlainText(input.familyDetails.groomParents, 220)
          : existingContent?.familyDetails?.groomParents || "",
      groomFamilyNote:
        input.familyDetails?.groomFamilyNote !== undefined
          ? sanitizePlainText(input.familyDetails.groomFamilyNote, 400)
          : existingContent?.familyDetails?.groomFamilyNote || "",
    },
    events: sanitizedEvents,
    primaryVenue: {
      venueName:
        input.primaryVenue?.venueName !== undefined
          ? sanitizePlainText(input.primaryVenue.venueName, 160)
          : existingContent?.primaryVenue?.venueName || "",
      manualAddress:
        input.primaryVenue?.manualAddress !== undefined
          ? sanitizePlainText(input.primaryVenue.manualAddress, 400)
          : existingContent?.primaryVenue?.manualAddress || "",
      landmark:
        input.primaryVenue?.landmark !== undefined
          ? sanitizePlainText(input.primaryVenue.landmark, 140)
          : existingContent?.primaryVenue?.landmark || "",
      mapUrl: venueMapUrl,
    },
    gallery: sanitizedGallery,
    personalMessage:
      input.personalMessage !== undefined
        ? sanitizePlainText(input.personalMessage, 1000)
        : existingContent?.personalMessage || "",
    dressCodeNote:
      input.dressCodeNote !== undefined
        ? sanitizePlainText(input.dressCodeNote, 240)
        : existingContent?.dressCodeNote || "",
    specialNotes:
      input.specialNotes !== undefined
        ? sanitizePlainText(input.specialNotes, 500)
        : existingContent?.specialNotes || "",
    thankYouNote:
      input.thankYouNote !== undefined
        ? sanitizePlainText(input.thankYouNote, 320)
        : existingContent?.thankYouNote || "",
    music: {
      enabled:
        input.music?.enabled !== undefined
          ? Boolean(input.music.enabled)
          : Boolean(existingContent?.music?.enabled),
      trackKey:
        input.music?.trackKey !== undefined
          ? sanitizePlainText(input.music.trackKey, 60) || "shehnai-soft"
          : existingContent?.music?.trackKey || "shehnai-soft",
    },
    rsvpEnabled:
      input.rsvpEnabled !== undefined
        ? Boolean(input.rsvpEnabled)
        : Boolean(existingContent?.rsvpEnabled),
    guestWishesEnabled:
      input.guestWishesEnabled !== undefined
        ? Boolean(input.guestWishesEnabled)
        : Boolean(existingContent?.guestWishesEnabled),
  };

  return { ok: true, content: next };
}

export function validateContentAgainstPackage(content, pkg) {
  if (!pkg || !pkg.limits) {
    return { ok: false, errors: ["Package limits missing"] };
  }
  const errors = [];
  const limits = pkg.limits;
  const isPremiumOrHigher = pkg.code === "premium" || pkg.code === "luxury";
  const allowPortraitPhotos =
    typeof limits.allowPortraitPhotos === "boolean" ? limits.allowPortraitPhotos : isPremiumOrHigher;
  const allowVenuePhoto =
    typeof limits.allowVenuePhoto === "boolean" ? limits.allowVenuePhoto : isPremiumOrHigher;
  const allowPhotoCrop =
    typeof limits.allowPhotoCrop === "boolean" ? limits.allowPhotoCrop : isPremiumOrHigher;

  const eventsCount = Array.isArray(content?.events) ? content.events.length : 0;
  if (eventsCount > limits.maxEvents) {
    errors.push(`Selected package allows up to ${limits.maxEvents} events (currently ${eventsCount})`);
  }

  const photosCount = Array.isArray(content?.gallery) ? content.gallery.length : 0;
  if (photosCount > limits.maxGalleryPhotos) {
    errors.push(
      `Selected package allows up to ${limits.maxGalleryPhotos} gallery photos (currently ${photosCount})`
    );
  }

  if ((content?.bridePhoto?.url || content?.groomPhoto?.url) && !allowPortraitPhotos) {
    errors.push("Bride & Groom portrait uploads require the Premium (₹499) or Luxury (₹699) package");
  }

  if (content?.venuePhoto?.url && !allowVenuePhoto) {
    errors.push("Wedding venue photo upload requires the Premium (₹499) or Luxury (₹699) package");
  }

  const hasCustomCrop = (slot) =>
    slot &&
    (Math.abs(Number(slot.focalX ?? 50) - 50) > 0.5 ||
      Math.abs(Number(slot.focalY ?? 50) - 50) > 0.5 ||
      Math.abs(Number(slot.zoom ?? 1) - 1) > 0.01);
  if (
    !allowPhotoCrop &&
    (hasCustomCrop(content?.coverPhotoCrop) ||
      (Array.isArray(content?.gallery) && content.gallery.some(hasCustomCrop)))
  ) {
    errors.push("Custom photo cropping and framing requires the Premium (₹499) or Luxury (₹699) package");
  }

  if (content?.music?.enabled && !limits.allowMusic) {
    errors.push("Background music is not included in the Basic package");
  }

  if (content?.music?.enabled && content?.music?.trackKey && !APPROVED_MUSIC_TRACK_KEYS.has(content.music.trackKey)) {
    errors.push("Selected background music track is not recognized");
  }

  if (Boolean(content?.loveStory?.narrative?.trim()) && !limits.allowLoveStory) {
    errors.push("Our Love Story is not included in the Basic package");
  }

  if (content?.rsvpEnabled && !limits.allowRsvp) {
    errors.push("Guest RSVP is available exclusively in the Luxury (₹699) package");
  }

  if (content?.guestWishesEnabled && !limits.allowGuestWishes) {
    errors.push("Guest Wishes is available exclusively in the Luxury (₹699) package");
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, errors: [] };
}

const LEGACY_VERCEL_HOSTS = new Set([
  "flipsaura-site.vercel.app",
  "flipsaura-wedding-website.vercel.app",
]);

function isLegacyVercelHost(hostname = "") {
  const host = String(hostname || "").trim().toLowerCase();
  return (
    LEGACY_VERCEL_HOSTS.has(host) ||
    (host.startsWith("flipsaura") && host.endsWith(".vercel.app"))
  );
}

export function sanitizePublicBaseUrl(rawUrl, fallback = "https://beplanr.com") {
  const trimmed = String(rawUrl || "").trim().replace(/\/+$/, "");
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (isLegacyVercelHost(parsed.hostname)) {
      return "https://beplanr.com";
    }
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return fallback;
  }
}

export function getPublicSiteBaseUrl() {
  const candidates = [
    process.env.PUBLIC_SITE_URL,
    process.env.CLIENT_URL,
    process.env.FRONTEND_ORIGIN,
    process.env.NEXT_PUBLIC_SITE_URL,
  ]
    .map((v) => String(v || "").trim())
    .filter(Boolean);

  // Prefer any explicitly configured non-legacy domain (e.g., https://beplanr.com or localhost in dev)
  const preferred = candidates.find((candidate) => {
    try {
      const parsed = new URL(candidate);
      return !isLegacyVercelHost(parsed.hostname);
    } catch {
      return false;
    }
  });

  if (preferred) {
    return sanitizePublicBaseUrl(preferred, "https://beplanr.com");
  }

  return "https://beplanr.com";
}

export function buildPublicInvitationUrl(slug) {
  if (!slug) return "";
  return `${getPublicSiteBaseUrl()}/i/${encodeURIComponent(slug)}`;
}

export const PREVIEW_TOKEN_REGEX = /^[0-9a-f]{32,64}$/i;

export function generatePreviewToken() {
  return crypto.randomBytes(24).toString("hex");
}

export function isValidPreviewToken(rawToken) {
  if (typeof rawToken !== "string") return false;
  return PREVIEW_TOKEN_REGEX.test(rawToken.trim());
}

export function buildPreviewShareUrl(token) {
  if (!token || !isValidPreviewToken(token)) return "";
  return `${getPublicSiteBaseUrl()}/preview/${encodeURIComponent(token.trim().toLowerCase())}`;
}

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const ALLOWED_HEADING_FONTS = new Set([
  "Playfair Display",
  "Cormorant Garamond",
  "DM Sans",
  "Cinzel",
  "Great Vibes",
]);

export function sanitizeDesignPreferences(rawPrefs) {
  if (!rawPrefs || typeof rawPrefs !== "object") return null;
  const result = {};
  if (typeof rawPrefs.primaryWine === "string" && HEX_COLOR_REGEX.test(rawPrefs.primaryWine.trim())) {
    result.primaryWine = rawPrefs.primaryWine.trim().toUpperCase();
  }
  if (typeof rawPrefs.accentGold === "string" && HEX_COLOR_REGEX.test(rawPrefs.accentGold.trim())) {
    result.accentGold = rawPrefs.accentGold.trim().toUpperCase();
  }
  if (typeof rawPrefs.headingFont === "string" && ALLOWED_HEADING_FONTS.has(rawPrefs.headingFont.trim())) {
    result.headingFont = rawPrefs.headingFont.trim();
  }
  if (typeof rawPrefs.showDressCode === "boolean") {
    result.showDressCode = rawPrefs.showDressCode;
  }
  if (typeof rawPrefs.showHospitality === "boolean") {
    result.showHospitality = rawPrefs.showHospitality;
  }
  if (rawPrefs.familyDisplayOrder === "bride-first" || rawPrefs.familyDisplayOrder === "groom-first") {
    result.familyDisplayOrder = rawPrefs.familyDisplayOrder;
  }
  if (rawPrefs.colorTheme === "burgundy-gold" || rawPrefs.colorTheme === "cream-blush-botanical") {
    result.colorTheme = rawPrefs.colorTheme;
  }
  return Object.keys(result).length > 0 ? result : null;
}

/**
 * Strictly sanitized public preview payload for unpaid shared previews.
 * Never exposes owner ID, internal document ID, slug, payment refs, or editing metadata.
 */
export function buildSharedPreviewPayload(invitation) {
  if (!invitation) return null;
  const content = normalizeInvitationContentForRead(invitation.content || {});
  const design = invitation.designSnapshot && typeof invitation.designSnapshot === "object"
    ? { ...invitation.designSnapshot }
    : {};
  return {
    status: "PREVIEW",
    watermarked: true,
    watermarkLabel: "UNPAID PREVIEW",
    templateSlug: invitation.templateSlug,
    layoutKey: invitation.layoutKeySnapshot,
    design,
    packageTier: invitation.selectedPackageCode || "basic",
    content,
    updatedAt: invitation.updatedAt || invitation.lastEditedAt || null,
  };
}

export function buildPreviewSharePayload(invitation) {
  const previewUrl = buildPreviewShareUrl(invitation?.previewToken);
  const bride = decodePlainAmpersand(invitation?.content?.brideName || "Bride") || "Bride";
  const groom = decodePlainAmpersand(invitation?.content?.groomName || "Groom") || "Groom";
  const message = `Preview our draft wedding invitation for ${groom} & ${bride} (Unpaid Preview):\n${previewUrl}`;
  return {
    previewUrl,
    previewToken: String(invitation?.previewToken || "").toLowerCase(),
    watermarked: true,
    watermarkLabel: "UNPAID PREVIEW",
    shareText: message,
    whatsappShareUrl: previewUrl ? `https://wa.me/?text=${encodeURIComponent(message)}` : "",
  };
}

export function buildPublicInvitationPayload(invitation) {
  if (!invitation) return null;
  const content = normalizeInvitationContentForRead(invitation.content || {});
  return {
    id: String(invitation._id),
    slug: invitation.slug,
    status: invitation.status,
    templateSlug: invitation.templateSlug,
    layoutKey: invitation.layoutKeySnapshot,
    design: invitation.designSnapshot || {},
    packageTier: invitation.paidPackageCode || invitation.selectedPackageCode || "basic",
    publishedAt: invitation.publishedAt,
    lastEditedAt: invitation.lastEditedAt,
    viewCount: invitation.viewCount || 0,
    publicUrl: buildPublicInvitationUrl(invitation.slug),
    content,
  };
}

export function buildWhatsAppSharePayload(invitation) {
  const publicUrl = buildPublicInvitationUrl(invitation.slug);
  const bride = decodePlainAmpersand(invitation?.content?.brideName || "Bride") || "Bride";
  const groom = decodePlainAmpersand(invitation?.content?.groomName || "Groom") || "Groom";
  const weddingDate = decodePlainAmpersand(invitation?.content?.weddingDate || "");
  const venue = decodePlainAmpersand(invitation?.content?.primaryVenue?.venueName || "");

  const lines = [
    `You're cordially invited to the wedding of ${bride} & ${groom}!`,
  ];
  if (weddingDate) lines.push(`Date: ${weddingDate}`);
  if (venue) lines.push(`Venue: ${venue}`);
  lines.push(`Open our digital invitation: ${publicUrl}`);

  const message = lines.join("\n");
  return {
    publicUrl,
    shareText: message,
    whatsappShareUrl: `https://wa.me/?text=${encodeURIComponent(message)}`,
  };
}

function escapeMetaHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function optimizeCloudinaryOgImageUrl(rawUrl) {
  const fallbackImage = `${getPublicSiteBaseUrl()}/Beplanr_logo_full_transparent.png`;
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed || !isSafeHttpsUrl(trimmed)) {
    return { url: fallbackImage, isCustomCover: false };
  }

  try {
    const parsed = new URL(trimmed);
    const parts = parsed.pathname.split("/").filter(Boolean);
    const [cloudName, resourceType, deliveryType, ...rest] = parts;
    if (!cloudName || resourceType !== "image" || deliveryType !== "upload" || rest.length === 0) {
      return { url: fallbackImage, isCustomCover: false };
    }

    // Strip any leading existing Cloudinary transformation segments before applying crisp 1200x630 social transform.
    const cleanRest = [...rest];
    while (
      cleanRest.length > 1 &&
      !/^v\d+$/.test(cleanRest[0]) &&
      /(?:^|,)[a-z]{1,4}_[^/]+/.test(cleanRest[0])
    ) {
      cleanRest.shift();
    }

    const ogTransform = "w_1200,h_630,c_fill,g_auto,f_jpg,q_80";
    const transformedUrl = `https://res.cloudinary.com/${cloudName}/image/upload/${ogTransform}/${cleanRest.join("/")}`;
    return { url: transformedUrl, isCustomCover: true };
  } catch {
    return { url: fallbackImage, isCustomCover: false };
  }
}

export function buildOpenGraphMeta(invitation) {
  const publicUrl = buildPublicInvitationUrl(invitation.slug);
  const bride = decodePlainAmpersand(invitation?.content?.brideName || "Bride") || "Bride";
  const groom = decodePlainAmpersand(invitation?.content?.groomName || "Groom") || "Groom";
  const weddingDate = decodePlainAmpersand(invitation?.content?.weddingDate || "");
  const venueName = decodePlainAmpersand(invitation?.content?.primaryVenue?.venueName || "");
  const datePart = weddingDate ? ` on ${weddingDate}` : "";
  const venuePart = venueName ? ` at ${venueName}` : "";

  const title = `${bride} & ${groom} Wedding Invitation | Beplanr`;
  const description = `Join us to celebrate the wedding of ${bride} and ${groom}${datePart}${venuePart}. Tap to open the invitation.`;
  const ogImg = optimizeCloudinaryOgImageUrl(invitation?.content?.coverImageUrl);

  return {
    title,
    description,
    image: ogImg.url,
    imageWidth: ogImg.isCustomCover ? 1200 : undefined,
    imageHeight: ogImg.isCustomCover ? 630 : undefined,
    url: publicUrl,
    type: "website",
  };
}

export function renderOpenGraphHtml(invitation) {
  const og = buildOpenGraphMeta(invitation);
  const safeTitle = escapeMetaHtml(og.title);
  const safeDesc = escapeMetaHtml(og.description);
  const safeImg = escapeMetaHtml(og.image);
  const safeUrl = escapeMetaHtml(og.url);
  const sizeMeta =
    og.imageWidth && og.imageHeight
      ? `\n    <meta property="og:image:width" content="${og.imageWidth}" />\n    <meta property="og:image:height" content="${og.imageHeight}" />`
      : "";

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDesc}" />
    <link rel="canonical" href="${safeUrl}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Beplanr" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:image" content="${safeImg}" />${sizeMeta}
    <meta property="og:url" content="${safeUrl}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${safeImg}" />
  </head>
  <body>
    <main>
      <h1>${safeTitle}</h1>
      <p>${safeDesc}</p>
      <p><a href="${safeUrl}">Open Wedding Invitation</a></p>
    </main>
  </body>
</html>`;
}
