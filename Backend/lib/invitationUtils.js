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

export const HEX_COLOR_REGEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
export const APPROVED_INVITE_FONTS = new Set([
  "Playfair Display",
  "Cormorant Garamond",
  "Cinzel",
  "Great Vibes",
  "DM Sans",
]);

const CUSTOM_LABEL_KEYS = [
  "coverDateBadge",
  "coupleSeparator",
  "portraitsEyebrow",
  "portraitsHeading",
  "brideRoleLabel",
  "groomRoleLabel",
  "loveStoryEyebrow",
  "familyHeading",
  "groomFamilyLabel",
  "brideFamilyLabel",
  "eventsEyebrow",
  "eventsHeading",
  "venueEyebrow",
  "copyAddressLabel",
  "mapButtonLabel",
  "galleryEyebrow",
  "galleryHeading",
  "notesEyebrow",
  "notesHeading",
  "rsvpEyebrow",
  "rsvpHeading",
  "rsvpCtaLabel",
  "wishesEyebrow",
  "wishesHeading",
  "wishesCtaLabel",
  "footerEyebrow",
  "replayCtaLabel",
  "skipIntroLabel",
  "sealBrandLabel",
  "footerSignature",
];

function sanitizeHexColor(val) {
  const clean = String(val || "").trim();
  return HEX_COLOR_REGEX.test(clean) ? clean : "";
}

function sanitizeFontChoice(val) {
  const clean = String(val || "").trim();
  return APPROVED_INVITE_FONTS.has(clean) ? clean : "";
}

function normalizeCustomLabelsForRead(raw = {}) {
  const src = raw && typeof raw === "object" ? raw : {};
  const out = {};
  for (const key of CUSTOM_LABEL_KEYS) {
    out[key] = decodePlainAmpersand(src[key] || "");
  }
  return out;
}

function normalizeDesignStyleForRead(raw = {}) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    primaryWine: sanitizeHexColor(src.primaryWine),
    accentGold: sanitizeHexColor(src.accentGold),
    surfaceBg: sanitizeHexColor(src.surfaceBg),
    inkText: sanitizeHexColor(src.inkText),
    headingFont: sanitizeFontChoice(src.headingFont),
    bodyFont: sanitizeFontChoice(src.bodyFont),
    fontSizeScale: ["sm", "md", "lg"].includes(src.fontSizeScale) ? src.fontSizeScale : "",
    textAlign: ["auto", "center", "left"].includes(src.textAlign) ? src.textAlign : "",
    showCornerOrnaments: src.showCornerOrnaments !== false,
    showTexture: src.showTexture !== false,
    dividerStyle: ["ornament", "hairline", "minimal"].includes(src.dividerStyle)
      ? src.dividerStyle
      : "",
    borderStyle: ["classic", "double", "none"].includes(src.borderStyle) ? src.borderStyle : "",
    backdropOpacity: clampNumber(src.backdropOpacity, 0, 95, 55),
  };
}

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
  const rsvpDetails = content.rsvpDetails && typeof content.rsvpDetails === "object" ? content.rsvpDetails : {};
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
    weddingEndTime: decodePlainAmpersand(content.weddingEndTime || ""),
    timeZone: decodePlainAmpersand(content.timeZone || ""),
    coverImageUrl: content.coverImageUrl || "",
    coverPhotoCrop: {
      focalX: clampNumber(coverCrop.focalX, 0, 100, 50),
      focalY: clampNumber(coverCrop.focalY, 0, 100, 50),
      zoom: clampNumber(coverCrop.zoom, 1, 2.5, 1),
    },
    backgroundPhoto: normalizePhotoSlotForRead(content.backgroundPhoto),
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
    hostNames: decodePlainAmpersand(content.hostNames || ""),
    events: events.map((ev) => ({
      ...ev,
      id: decodePlainAmpersand(ev?.id || ""),
      title: decodePlainAmpersand(ev?.title || ""),
      date: decodePlainAmpersand(ev?.date || ""),
      time: decodePlainAmpersand(ev?.time || ""),
      endTime: decodePlainAmpersand(ev?.endTime || ""),
      venueName: decodePlainAmpersand(ev?.venueName || ""),
      manualAddress: decodePlainAmpersand(ev?.manualAddress || ""),
      dressCode: decodePlainAmpersand(ev?.dressCode || ""),
      description: decodePlainAmpersand(ev?.description || ""),
    })),
    primaryVenue: {
      venueName: decodePlainAmpersand(venue.venueName || ""),
      manualAddress: decodePlainAmpersand(venue.manualAddress || ""),
      landmark: decodePlainAmpersand(venue.landmark || ""),
      mapUrl: String(venue.mapUrl || "").trim(),
    },
    venueInstructions: decodePlainAmpersand(content.venueInstructions || ""),
    rsvpDetails: {
      contactName: decodePlainAmpersand(rsvpDetails.contactName || ""),
      contactPhone: decodePlainAmpersand(rsvpDetails.contactPhone || ""),
      contactEmail: decodePlainAmpersand(rsvpDetails.contactEmail || ""),
      deadline: decodePlainAmpersand(rsvpDetails.deadline || ""),
      note: decodePlainAmpersand(rsvpDetails.note || ""),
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
    customLabels: normalizeCustomLabelsForRead(content.customLabels),
    designStyle: normalizeDesignStyleForRead(content.designStyle),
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
    endTime: z.string().max(40).optional(),
    venueName: z.string().max(180).optional(),
    manualAddress: z.string().max(400).optional(),
    dressCode: z.string().max(120).optional(),
    description: z.string().max(400).optional(),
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

export const CustomLabelsInputSchema = z
  .object({
    coverDateBadge: z.string().max(80).optional(),
    coupleSeparator: z.string().max(16).optional(),
    portraitsEyebrow: z.string().max(80).optional(),
    portraitsHeading: z.string().max(100).optional(),
    brideRoleLabel: z.string().max(40).optional(),
    groomRoleLabel: z.string().max(40).optional(),
    loveStoryEyebrow: z.string().max(80).optional(),
    familyHeading: z.string().max(100).optional(),
    groomFamilyLabel: z.string().max(80).optional(),
    brideFamilyLabel: z.string().max(80).optional(),
    eventsEyebrow: z.string().max(80).optional(),
    eventsHeading: z.string().max(100).optional(),
    venueEyebrow: z.string().max(80).optional(),
    copyAddressLabel: z.string().max(60).optional(),
    mapButtonLabel: z.string().max(60).optional(),
    galleryEyebrow: z.string().max(80).optional(),
    galleryHeading: z.string().max(100).optional(),
    notesEyebrow: z.string().max(80).optional(),
    notesHeading: z.string().max(100).optional(),
    rsvpEyebrow: z.string().max(80).optional(),
    rsvpHeading: z.string().max(100).optional(),
    rsvpCtaLabel: z.string().max(60).optional(),
    wishesEyebrow: z.string().max(80).optional(),
    wishesHeading: z.string().max(100).optional(),
    wishesCtaLabel: z.string().max(60).optional(),
    footerEyebrow: z.string().max(80).optional(),
    replayCtaLabel: z.string().max(60).optional(),
    skipIntroLabel: z.string().max(40).optional(),
    sealBrandLabel: z.string().max(24).optional(),
    footerSignature: z.string().max(120).optional(),
  })
  .strict();

export const RsvpDetailsInputSchema = z
  .object({
    contactName: z.string().max(100).optional(),
    contactPhone: z.string().max(40).optional(),
    contactEmail: z.string().max(120).optional(),
    deadline: z.string().max(60).optional(),
    note: z.string().max(300).optional(),
  })
  .strict();

const HexOrEmptySchema = z
  .string()
  .max(16)
  .refine((v) => !v || HEX_COLOR_REGEX.test(v.trim()), {
    message: "Color must be a valid hex code (e.g. #7F1734)",
  });

const FontOrEmptySchema = z
  .string()
  .max(60)
  .refine((v) => !v || APPROVED_INVITE_FONTS.has(v.trim()), {
    message: "Selected font is not in the approved typography list",
  });

export const DesignStyleInputSchema = z
  .object({
    primaryWine: HexOrEmptySchema.optional(),
    accentGold: HexOrEmptySchema.optional(),
    surfaceBg: HexOrEmptySchema.optional(),
    inkText: HexOrEmptySchema.optional(),
    headingFont: FontOrEmptySchema.optional(),
    bodyFont: FontOrEmptySchema.optional(),
    fontSizeScale: z.enum(["", "sm", "md", "lg"]).optional(),
    textAlign: z.enum(["", "auto", "center", "left"]).optional(),
    showCornerOrnaments: z.boolean().optional(),
    showTexture: z.boolean().optional(),
    dividerStyle: z.enum(["", "ornament", "hairline", "minimal"]).optional(),
    borderStyle: z.enum(["", "classic", "double", "none"]).optional(),
    backdropOpacity: z.number().min(0).max(95).optional(),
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
    weddingEndTime: z.string().max(40).optional(),
    timeZone: z.string().max(60).optional(),
    coverImageUrl: z.string().max(600).optional(),
    coverPhotoCrop: RawPhotoCropSchema.optional(),
    backgroundPhoto: RawPhotoSlotSchema.optional(),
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
    hostNames: z.string().max(220).optional(),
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
    venueInstructions: z.string().max(300).optional(),
    rsvpDetails: RsvpDetailsInputSchema.optional(),
    gallery: z.array(RawGallerySchema).max(20).optional(),
    personalMessage: z.string().max(1200).optional(),
    dressCodeNote: z.string().max(240).optional(),
    specialNotes: z.string().max(500).optional(),
    thankYouNote: z.string().max(320).optional(),
    customLabels: CustomLabelsInputSchema.optional(),
    designStyle: DesignStyleInputSchema.optional(),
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

  const backgroundPhotoRes = sanitizePhotoSlotInput(input.backgroundPhoto, existingContent?.backgroundPhoto, "backgroundPhoto");
  if (!backgroundPhotoRes.ok) return backgroundPhotoRes;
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
      endTime: sanitizePlainText(ev.endTime || "", 40),
      venueName: sanitizePlainText(ev.venueName || "", 160),
      manualAddress: sanitizePlainText(ev.manualAddress || "", 350),
      dressCode: sanitizePlainText(ev.dressCode || "", 100),
      description: sanitizePlainText(ev.description || "", 400),
    }));
  }

  const sanitizedCustomLabels = {};
  for (const key of CUSTOM_LABEL_KEYS) {
    const maxLen = key === "coupleSeparator" ? 16 : key === "sealBrandLabel" ? 24 : 120;
    sanitizedCustomLabels[key] =
      input.customLabels?.[key] !== undefined
        ? sanitizePlainText(input.customLabels[key], maxLen)
        : sanitizePlainText(existingContent?.customLabels?.[key] || "", maxLen);
  }

  const existingDesign = normalizeDesignStyleForRead(existingContent?.designStyle);
  const inputDesign = input.designStyle || {};
  const sanitizedDesignStyle = {
    primaryWine:
      inputDesign.primaryWine !== undefined
        ? sanitizeHexColor(inputDesign.primaryWine)
        : existingDesign.primaryWine,
    accentGold:
      inputDesign.accentGold !== undefined
        ? sanitizeHexColor(inputDesign.accentGold)
        : existingDesign.accentGold,
    surfaceBg:
      inputDesign.surfaceBg !== undefined
        ? sanitizeHexColor(inputDesign.surfaceBg)
        : existingDesign.surfaceBg,
    inkText:
      inputDesign.inkText !== undefined
        ? sanitizeHexColor(inputDesign.inkText)
        : existingDesign.inkText,
    headingFont:
      inputDesign.headingFont !== undefined
        ? sanitizeFontChoice(inputDesign.headingFont)
        : existingDesign.headingFont,
    bodyFont:
      inputDesign.bodyFont !== undefined
        ? sanitizeFontChoice(inputDesign.bodyFont)
        : existingDesign.bodyFont,
    fontSizeScale:
      inputDesign.fontSizeScale !== undefined
        ? inputDesign.fontSizeScale
        : existingDesign.fontSizeScale,
    textAlign:
      inputDesign.textAlign !== undefined
        ? inputDesign.textAlign
        : existingDesign.textAlign,
    showCornerOrnaments:
      inputDesign.showCornerOrnaments !== undefined
        ? Boolean(inputDesign.showCornerOrnaments)
        : existingDesign.showCornerOrnaments,
    showTexture:
      inputDesign.showTexture !== undefined
        ? Boolean(inputDesign.showTexture)
        : existingDesign.showTexture,
    dividerStyle:
      inputDesign.dividerStyle !== undefined
        ? inputDesign.dividerStyle
        : existingDesign.dividerStyle,
    borderStyle:
      inputDesign.borderStyle !== undefined
        ? inputDesign.borderStyle
        : existingDesign.borderStyle,
    backdropOpacity:
      inputDesign.backdropOpacity !== undefined
        ? clampNumber(inputDesign.backdropOpacity, 0, 95, 55)
        : existingDesign.backdropOpacity,
  };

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
    weddingEndTime:
      input.weddingEndTime !== undefined
        ? sanitizePlainText(input.weddingEndTime, 40)
        : existingContent?.weddingEndTime || "",
    timeZone:
      input.timeZone !== undefined
        ? sanitizePlainText(input.timeZone, 60)
        : existingContent?.timeZone || "",
    coverImageUrl,
    coverPhotoCrop,
    backgroundPhoto: backgroundPhotoRes.slot,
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
    hostNames:
      input.hostNames !== undefined
        ? sanitizePlainText(input.hostNames, 220)
        : existingContent?.hostNames || "",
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
    venueInstructions:
      input.venueInstructions !== undefined
        ? sanitizePlainText(input.venueInstructions, 300)
        : existingContent?.venueInstructions || "",
    rsvpDetails: {
      contactName:
        input.rsvpDetails?.contactName !== undefined
          ? sanitizePlainText(input.rsvpDetails.contactName, 100)
          : existingContent?.rsvpDetails?.contactName || "",
      contactPhone:
        input.rsvpDetails?.contactPhone !== undefined
          ? sanitizePlainText(input.rsvpDetails.contactPhone, 40)
          : existingContent?.rsvpDetails?.contactPhone || "",
      contactEmail:
        input.rsvpDetails?.contactEmail !== undefined
          ? sanitizePlainText(input.rsvpDetails.contactEmail, 120)
          : existingContent?.rsvpDetails?.contactEmail || "",
      deadline:
        input.rsvpDetails?.deadline !== undefined
          ? sanitizePlainText(input.rsvpDetails.deadline, 60)
          : existingContent?.rsvpDetails?.deadline || "",
      note:
        input.rsvpDetails?.note !== undefined
          ? sanitizePlainText(input.rsvpDetails.note, 300)
          : existingContent?.rsvpDetails?.note || "",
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
    customLabels: sanitizedCustomLabels,
    designStyle: sanitizedDesignStyle,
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
      hasCustomCrop(content?.backgroundPhoto) ||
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

export function getPublicSiteBaseUrl() {
  const raw =
    process.env.CLIENT_URL ||
    process.env.FRONTEND_ORIGIN ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://beplanr.com";
  return String(raw).trim().replace(/\/+$/, "");
}

export function buildPublicInvitationUrl(slug) {
  if (!slug) return "";
  return `${getPublicSiteBaseUrl()}/i/${encodeURIComponent(slug)}`;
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
