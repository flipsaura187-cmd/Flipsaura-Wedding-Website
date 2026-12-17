import { buildCoupleMonogram } from "@/api/invitations";

export const BUILDER_STORAGE_VERSION = "v1";
export const BUILDER_STORAGE_PREFIX = `beplanr_invite_builder_draft_${BUILDER_STORAGE_VERSION}`;

export const EDITOR_STEPS = [
  { id: "couple", number: 1, title: "Couple Details", shortTitle: "Couple" },
  { id: "wedding", number: 2, title: "Wedding Details", shortTitle: "Wedding" },
  { id: "events", number: 3, title: "Events & Ceremonies", shortTitle: "Events" },
  { id: "venue", number: 4, title: "Venue Details", shortTitle: "Venue" },
  { id: "design", number: 5, title: "Design & Personalization", shortTitle: "Design" },
  { id: "family", number: 6, title: "Family & Gallery", shortTitle: "Gallery" },
  { id: "publish", number: 7, title: "Preview & Package", shortTitle: "Package" },
];

export const APPROVED_FONT_PAIRINGS = [
  { id: "atelier-serif", label: "Playfair & DM Sans", headingFont: "Playfair Display", bodyFont: "DM Sans" },
  { id: "editorial-calligraphy", label: "Cormorant Garamond & DM Sans", headingFont: "Cormorant Garamond", bodyFont: "DM Sans" },
  { id: "royal-monument", label: "Cinzel & DM Sans", headingFont: "Cinzel", bodyFont: "DM Sans" },
  { id: "script-romance", label: "Great Vibes & Cormorant", headingFont: "Great Vibes", bodyFont: "Cormorant Garamond" },
];

export const APPROVED_BODY_FONTS = [
  { id: "DM Sans", label: "DM Sans (Clean Modern)" },
  { id: "Cormorant Garamond", label: "Cormorant Garamond (Editorial)" },
  { id: "Playfair Display", label: "Playfair Display (Classic Serif)" },
];

export const APPROVED_PALETTE_ACCENTS = [
  { id: "royal-wine", label: "Royal Wine & Gold", primaryWine: "#7F1734", accentGold: "#C89D54" },
  { id: "crimson-sanskar", label: "Crimson & Marigold", primaryWine: "#8B1E3F", accentGold: "#D4AF7A" },
  { id: "plum-zari", label: "Deep Plum & Antique", primaryWine: "#5E162B", accentGold: "#B89352" },
  { id: "emerald-starlight", label: "Velvet Burgundy & Champagne", primaryWine: "#6D1432", accentGold: "#D7B26E" },
];

export const EMPTY_CUSTOM_LABELS = {
  coverDateBadge: "",
  coupleSeparator: "",
  portraitsEyebrow: "",
  portraitsHeading: "",
  brideRoleLabel: "",
  groomRoleLabel: "",
  loveStoryEyebrow: "",
  familyHeading: "",
  groomFamilyLabel: "",
  brideFamilyLabel: "",
  eventsEyebrow: "",
  eventsHeading: "",
  venueEyebrow: "",
  copyAddressLabel: "",
  mapButtonLabel: "",
  galleryEyebrow: "",
  galleryHeading: "",
  notesEyebrow: "",
  notesHeading: "",
  rsvpEyebrow: "",
  rsvpHeading: "",
  rsvpCtaLabel: "",
  wishesEyebrow: "",
  wishesHeading: "",
  wishesCtaLabel: "",
  footerEyebrow: "",
  replayCtaLabel: "",
  skipIntroLabel: "",
  sealBrandLabel: "",
  footerSignature: "",
};

export const TIMEZONE_OPTIONS = [
  "Asia/Kolkata (IST)",
  "UTC+00:00 (GMT)",
  "America/New_York (EST)",
  "Europe/London (BST)",
  "Asia/Dubai (GST)",
  "Asia/Singapore (SGT)",
];

export const PRESET_EVENT_OPTIONS = [
  "Haldi",
  "Mehendi",
  "Sangeet",
  "Wedding",
  "Reception",
];

export const EVENT_TYPE_OPTIONS = [
  ...PRESET_EVENT_OPTIONS,
  "Custom",
];

/**
 * Resolves clean display strings for an event without ever exposing literal "Custom".
 */
export function resolveEventDisplay(eventItem, fallback = "Ceremony") {
  const rawType = String(eventItem?.type || "").trim();
  const rawTitle = String(eventItem?.title || "").trim();
  const isCustomType = rawType.toLowerCase() === "custom";
  const safeType = isCustomType ? "" : rawType;
  const heading = rawTitle || safeType || fallback;
  const distinctEyebrowType =
    safeType && rawTitle && rawTitle.toLowerCase() !== safeType.toLowerCase()
      ? safeType
      : "";
  return { heading, eyebrowType: distinctEyebrowType };
}

export const BUILDER_GUEST_HANDOFF_KEY = "beplanr_invite_guest_handoff_v1";

function normalizeDraftOwnerId(userId) {
  const clean = String(userId || "").trim();
  return clean || null;
}

/**
 * Builds versioned localStorage key scoped to both authenticated owner (or "guest")
 * and template slug so drafts from different accounts never collide.
 */
export function getBuilderStorageKey(templateSlug = "default", userId = null) {
  const clean = String(templateSlug || "default").trim().toLowerCase() || "default";
  const scope = normalizeDraftOwnerId(userId) || "guest";
  return `${BUILDER_STORAGE_PREFIX}:${scope}:${clean}`;
}

/**
 * Resolves the authoritative package config object from the loaded backend/catalog package list.
 */
export function resolvePackageConfig(packages = [], packageCode = "basic") {
  const code = String(packageCode || "basic").toLowerCase();
  const match = packages.find((p) => p?.code === code);
  if (match) return match;
  return (
    packages[0] || {
      code: "basic",
      name: "Basic",
      priceInr: 299,
      limits: {
        maxEvents: 2,
        maxGalleryPhotos: 4,
        allowMusic: false,
        allowCustomSlug: false,
        allowLoveStory: false,
        allowCountdown: false,
        allowQrExport: false,
        allowRsvp: false,
        allowGuestWishes: false,
        allowPortraitPhotos: false,
        allowVenuePhoto: false,
        allowPhotoCrop: false,
        allowDownload: false,
        allowedAnimationTiers: ["classic"],
      },
    }
  );
}

/**
 * Checks whether a package code is allowed for a given template.
 */
export function isPackageAllowedForTemplate(template, packageCode) {
  if (!template?.supportedPackages?.length) return true;
  return template.supportedPackages.includes(packageCode);
}

/**
 * Creates a clean initial Phase 4B draft from template sampleContent & selected package.
 */
export function createInitialBuilderDraft(template, preferredPackageCode) {
  const sample = template?.sampleContent || {};
  const supported = Array.isArray(template?.supportedPackages)
    ? template.supportedPackages
    : ["basic", "premium", "luxury"];

  const chosenPkg =
    preferredPackageCode && supported.includes(preferredPackageCode)
      ? preferredPackageCode
      : template?.minPackageCode || supported[0] || "basic";

  const groom = sample.groomName || "Rohan";
  const bride = sample.brideName || "Ananya";

  const defaultVenueName = sample?.primaryVenue?.venueName || "The Heritage Courtyard";
  const defaultAddress =
    sample?.primaryVenue?.manualAddress ||
    "Exhibition Road, Near Gandhi Maidan, Patna, Bihar 800001";

  const initialDesignPrefs = {
    primaryWine: template?.designConfig?.palette?.primaryWine || "#7F1734",
    accentGold: template?.designConfig?.palette?.accentGold || "#C89D54",
    surfaceBg: "",
    inkText: "",
    headingFont: template?.designConfig?.typography?.headingFont || "Playfair Display",
    bodyFont: template?.designConfig?.typography?.bodyFont || "DM Sans",
    fontSizeScale: "md",
    textAlign: "auto",
    showCornerOrnaments: true,
    showTexture: true,
    dividerStyle: "ornament",
    borderStyle: "classic",
    backdropOpacity: 55,
  };

  return {
    version: BUILDER_STORAGE_VERSION,
    ownerId: null,
    draftId: null,
    templateSlug: template?.slug || "ivory-blossom-classic",
    selectedPackageCode: chosenPkg,
    desiredSlug: "",
    weddingEndTime: sample.weddingEndTime || "10:30 PM",
    timeZone: sample.timeZone || "Asia/Kolkata (IST)",
    venueInstructions: sample.venueInstructions || "",
    designPreferences: initialDesignPrefs,
    content: {
      brideName: bride,
      groomName: groom,
      brideBio: sample.brideBio || "",
      groomBio: sample.groomBio || "",
      monogramInitials: sample.monogramInitials || buildCoupleMonogram(groom, bride),
      headerBlessing: sample.headerBlessing || "Together with our families",
      weddingDate: sample.weddingDate || "2026-12-14",
      weddingTime: sample.weddingTime || "7:30 PM",
      weddingEndTime: sample.weddingEndTime || "10:30 PM",
      timeZone: sample.timeZone || "Asia/Kolkata (IST)",
      coverImageUrl: sample.coverImageUrl || "",
      coverPhotoCrop: { focalX: 50, focalY: 50, zoom: 1 },
      backgroundPhoto: { url: "", focalX: 50, focalY: 50, zoom: 1 },
      bridePhoto: { url: "", focalX: 50, focalY: 50, zoom: 1 },
      groomPhoto: { url: "", focalX: 50, focalY: 50, zoom: 1 },
      venuePhoto: { url: "", focalX: 50, focalY: 50, zoom: 1 },
      coverHeadline: sample.coverHeadline || "We Invite You To Celebrate Our Wedding",
      coverTagline: sample.coverTagline || "",
      sealCtaLabel: sample.sealCtaLabel || "",
      formalInviteLabel: sample.formalInviteLabel || "",
      openingAnimationEnabled: sample.openingAnimationEnabled ?? true,
      loveStory: {
        title: sample?.loveStory?.title || "Our Love Story",
        narrative:
          sample?.loveStory?.narrative ||
          "From our very first conversation to promising our forever beneath festive lights, every step has led us to celebrate with you.",
      },
      familyDetails: {
        brideParents: sample?.familyDetails?.brideParents || "Mrs. Kavita & Mr. Rajeshwar Sharma",
        brideFamilyNote: sample?.familyDetails?.brideFamilyNote || "Cordially welcoming you with blessings",
        groomParents: sample?.familyDetails?.groomParents || "Mrs. Sunita & Mr. Vikramaditya Verma",
        groomFamilyNote: sample?.familyDetails?.groomFamilyNote || "Looking forward to celebrating together",
      },
      hostNames: sample?.hostNames || "",
      events:
        Array.isArray(sample?.events) && sample.events.length > 0
          ? sample.events.map((ev, idx) => ({
              id: ev.id || `evt_${idx + 1}`,
              type: ev.type || "Wedding",
              title: ev.title || "",
              date: ev.date || "",
              time: ev.time || "",
              endTime: ev.endTime || "",
              venueName: ev.venueName || "",
              manualAddress: ev.manualAddress || "",
              dressCode: ev.dressCode || "",
              description: ev.description || "",
            }))
          : [
              {
                id: "evt_wedding",
                type: "Wedding",
                title: "Wedding",
                date: sample.weddingDate || "2026-12-14",
                time: sample.weddingTime || "7:30 PM",
                endTime: "",
                venueName: defaultVenueName,
                manualAddress: defaultAddress,
                dressCode: "Traditional Festive",
                description: "",
              },
              {
                id: "evt_reception",
                type: "Reception",
                title: "Reception",
                date: sample.weddingDate || "2026-12-14",
                time: "9:30 PM",
                endTime: "",
                venueName: defaultVenueName,
                manualAddress: defaultAddress,
                dressCode: "Classic Evening Wear",
                description: "",
              },
            ],
      primaryVenue: {
        venueName: defaultVenueName,
        manualAddress: defaultAddress,
        landmark: sample?.primaryVenue?.landmark || "",
        mapUrl: sample?.primaryVenue?.mapUrl || "",
      },
      venueInstructions: sample.venueInstructions || "",
      rsvpDetails: {
        contactName: sample?.rsvpDetails?.contactName || "",
        contactPhone: sample?.rsvpDetails?.contactPhone || "",
        contactEmail: sample?.rsvpDetails?.contactEmail || "",
        deadline: sample?.rsvpDetails?.deadline || "",
        note: sample?.rsvpDetails?.note || "",
      },
      gallery: Array.isArray(sample?.gallery) ? sample.gallery : [],
      personalMessage:
        sample?.personalMessage ||
        "Your gracious presence and blessings mean everything to us as we begin our new chapter.",
      dressCodeNote: sample?.dressCodeNote || "",
      specialNotes: sample?.specialNotes || "",
      thankYouNote: sample?.thankYouNote || "",
      customLabels: { ...EMPTY_CUSTOM_LABELS, ...(sample?.customLabels || {}) },
      designStyle: { ...initialDesignPrefs },
      music: {
        enabled: false,
        trackKey: "shehnai-soft",
      },
      rsvpEnabled: chosenPkg === "luxury",
      guestWishesEnabled: chosenPkg === "luxury",
    },
  };
}

/**
 * Restores a draft from a saved backend Invitation object without overwriting custom design/labels.
 */
export function hydrateDraftFromServer(serverInv, template, fallbackPkgCode = "basic") {
  const base = createInitialBuilderDraft(template, serverInv?.selectedPackageCode || fallbackPkgCode);
  const sc = serverInv?.content || {};
  const sd = sc.designStyle || {};

  const mergedDesign = {
    ...base.designPreferences,
    ...(sd.primaryWine ? { primaryWine: sd.primaryWine } : {}),
    ...(sd.accentGold ? { accentGold: sd.accentGold } : {}),
    ...(sd.surfaceBg !== undefined ? { surfaceBg: sd.surfaceBg } : {}),
    ...(sd.inkText !== undefined ? { inkText: sd.inkText } : {}),
    ...(sd.headingFont ? { headingFont: sd.headingFont } : {}),
    ...(sd.bodyFont ? { bodyFont: sd.bodyFont } : {}),
    ...(sd.fontSizeScale ? { fontSizeScale: sd.fontSizeScale } : {}),
    ...(sd.textAlign ? { textAlign: sd.textAlign } : {}),
    showCornerOrnaments: sd.showCornerOrnaments ?? base.designPreferences.showCornerOrnaments,
    showTexture: sd.showTexture ?? base.designPreferences.showTexture,
    ...(sd.dividerStyle ? { dividerStyle: sd.dividerStyle } : {}),
    ...(sd.borderStyle ? { borderStyle: sd.borderStyle } : {}),
    backdropOpacity:
      typeof sd.backdropOpacity === "number" ? sd.backdropOpacity : base.designPreferences.backdropOpacity,
  };

  // Back-compat for legacy saved drafts where end time was appended to weddingTime ("7:30 PM - 10:30 PM")
  let cleanStartTime = sc.weddingTime || base.content.weddingTime;
  let cleanEndTime = sc.weddingEndTime || "";
  if (!cleanEndTime && typeof cleanStartTime === "string" && cleanStartTime.includes(" - ")) {
    const parts = cleanStartTime.split(" - ");
    cleanStartTime = parts[0]?.trim() || cleanStartTime;
    cleanEndTime = parts.slice(1).join(" - ").trim();
  }

  return {
    ...base,
    draftId: serverInv?.id || null,
    templateSlug: template?.slug || serverInv?.templateSlug || base.templateSlug,
    selectedPackageCode: serverInv?.selectedPackageCode || base.selectedPackageCode,
    desiredSlug: serverInv?.slug || "",
    weddingEndTime: cleanEndTime,
    timeZone: sc.timeZone || base.timeZone,
    venueInstructions: sc.venueInstructions || "",
    designPreferences: mergedDesign,
    content: {
      ...base.content,
      ...sc,
      weddingTime: cleanStartTime,
      weddingEndTime: cleanEndTime,
      timeZone: sc.timeZone || base.timeZone,
      venueInstructions: sc.venueInstructions || "",
      customLabels: {
        ...EMPTY_CUSTOM_LABELS,
        ...(sc.customLabels || {}),
      },
      rsvpDetails: {
        ...base.content.rsvpDetails,
        ...(sc.rsvpDetails || {}),
      },
      designStyle: mergedDesign,
    },
  };
}

/**
 * Serializes local builder state into strict Phase 3 backend InvitationContentInputSchema format,
 * automatically enforcing configured package limits before calling POST/PATCH.
 */
export function serializeDraftForBackend(draft, pkgLimits = {}) {
  const maxEvents = Number(pkgLimits.maxEvents ?? 2);
  const maxGallery = Number(pkgLimits.maxGalleryPhotos ?? 4);
  const content = draft?.content || {};

  const weddingTime = String(content.weddingTime || "").trim().slice(0, 40);
  const weddingEndTime = String(
    content.weddingEndTime !== undefined ? content.weddingEndTime : draft?.weddingEndTime || ""
  )
    .trim()
    .slice(0, 40);
  const timeZone = String(
    content.timeZone !== undefined ? content.timeZone : draft?.timeZone || ""
  )
    .trim()
    .slice(0, 60);
  const venueInstructions = String(
    content.venueInstructions !== undefined
      ? content.venueInstructions
      : draft?.venueInstructions || ""
  )
    .trim()
    .slice(0, 300);

  const safeEvents = (content.events || []).slice(0, maxEvents).map((ev, idx) => {
    const cleanType = EVENT_TYPE_OPTIONS.includes(ev.type) ? ev.type : "Custom";
    const fallbackTitle = cleanType !== "Custom" ? cleanType : "";
    return {
      id: String(ev.id || `evt_${idx + 1}`).slice(0, 64),
      type: cleanType,
      title: String(ev.title || fallbackTitle).slice(0, 120),
      date: String(ev.date || "").slice(0, 40),
      time: String(ev.time || "").slice(0, 40),
      endTime: String(ev.endTime || "").slice(0, 40),
      venueName: String(ev.venueName || "").slice(0, 180),
      manualAddress: String(ev.manualAddress || "").slice(0, 400),
      dressCode: String(ev.dressCode || "").slice(0, 120),
      description: String(ev.description || "").slice(0, 400),
    };
  });

  const safeGallery = (content.gallery || []).slice(0, maxGallery).map((item, idx) => ({
    url: String(item.url || "").trim(),
    caption: String(item.caption || "").slice(0, 200),
    category: ["couple", "bride", "groom", "venue", "family", "ceremony", "other"].includes(item.category)
      ? item.category
      : "couple",
    focalX: pkgLimits.allowPhotoCrop ? Math.min(100, Math.max(0, Number(item.focalX ?? 50))) : 50,
    focalY: pkgLimits.allowPhotoCrop ? Math.min(100, Math.max(0, Number(item.focalY ?? 50))) : 50,
    zoom: pkgLimits.allowPhotoCrop ? Math.min(2.5, Math.max(1, Number(item.zoom ?? 1))) : 1,
    order: idx,
  }));

  const serializeSlot = (slot, allowed) =>
    allowed && slot?.url
      ? {
          url: String(slot.url || "").trim().slice(0, 600),
          focalX: pkgLimits.allowPhotoCrop ? Math.min(100, Math.max(0, Number(slot.focalX ?? 50))) : 50,
          focalY: pkgLimits.allowPhotoCrop ? Math.min(100, Math.max(0, Number(slot.focalY ?? 50))) : 50,
          zoom: pkgLimits.allowPhotoCrop ? Math.min(2.5, Math.max(1, Number(slot.zoom ?? 1))) : 1,
        }
      : { url: "", focalX: 50, focalY: 50, zoom: 1 };

  const cleanLabels = {};
  for (const key of Object.keys(EMPTY_CUSTOM_LABELS)) {
    const maxLen = key === "coupleSeparator" ? 16 : key === "sealBrandLabel" ? 24 : 120;
    cleanLabels[key] = String(content.customLabels?.[key] || "").trim().slice(0, maxLen);
  }

  const dp = draft?.designPreferences || content.designStyle || {};
  const hexOk = (v) => (/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(String(v || "").trim()) ? String(v).trim() : "");
  const cleanDesignStyle = {
    primaryWine: hexOk(dp.primaryWine),
    accentGold: hexOk(dp.accentGold),
    surfaceBg: hexOk(dp.surfaceBg),
    inkText: hexOk(dp.inkText),
    headingFont: String(dp.headingFont || "").trim().slice(0, 60),
    bodyFont: String(dp.bodyFont || "").trim().slice(0, 60),
    fontSizeScale: ["sm", "md", "lg"].includes(dp.fontSizeScale) ? dp.fontSizeScale : "md",
    textAlign: ["auto", "center", "left"].includes(dp.textAlign) ? dp.textAlign : "auto",
    showCornerOrnaments: dp.showCornerOrnaments !== false,
    showTexture: dp.showTexture !== false,
    dividerStyle: ["ornament", "hairline", "minimal"].includes(dp.dividerStyle)
      ? dp.dividerStyle
      : "ornament",
    borderStyle: ["classic", "double", "none"].includes(dp.borderStyle) ? dp.borderStyle : "classic",
    backdropOpacity: Math.min(95, Math.max(0, Number(dp.backdropOpacity ?? 55))),
  };

  const strictContent = {
    brideName: String(content.brideName || "").slice(0, 100),
    groomName: String(content.groomName || "").slice(0, 100),
    ...(String(content.brideBio || "").trim() ? { brideBio: String(content.brideBio).slice(0, 320) } : {}),
    ...(String(content.groomBio || "").trim() ? { groomBio: String(content.groomBio).slice(0, 320) } : {}),
    monogramInitials: String(content.monogramInitials || "").slice(0, 16),
    headerBlessing: String(content.headerBlessing || "").slice(0, 200),
    weddingDate: String(content.weddingDate || "").slice(0, 40),
    weddingTime,
    weddingEndTime,
    timeZone,
    coverImageUrl: String(content.coverImageUrl || "").slice(0, 600),
    coverPhotoCrop: pkgLimits.allowPhotoCrop
      ? {
          focalX: Math.min(100, Math.max(0, Number(content.coverPhotoCrop?.focalX ?? 50))),
          focalY: Math.min(100, Math.max(0, Number(content.coverPhotoCrop?.focalY ?? 50))),
          zoom: Math.min(2.5, Math.max(1, Number(content.coverPhotoCrop?.zoom ?? 1))),
        }
      : { focalX: 50, focalY: 50, zoom: 1 },
    backgroundPhoto: serializeSlot(content.backgroundPhoto, true),
    bridePhoto: serializeSlot(content.bridePhoto, Boolean(pkgLimits.allowPortraitPhotos)),
    groomPhoto: serializeSlot(content.groomPhoto, Boolean(pkgLimits.allowPortraitPhotos)),
    venuePhoto: serializeSlot(content.venuePhoto, Boolean(pkgLimits.allowVenuePhoto)),
    coverHeadline: String(content.coverHeadline || "").slice(0, 160),
    coverTagline: String(content.coverTagline || "").trim().slice(0, 60),
    sealCtaLabel: String(content.sealCtaLabel || "").trim().slice(0, 36),
    formalInviteLabel: String(content.formalInviteLabel || "").trim().slice(0, 60),
    openingAnimationEnabled: Boolean(content.openingAnimationEnabled ?? true),
    loveStory: pkgLimits.allowLoveStory
      ? {
          title: String(content.loveStory?.title || "Our Love Story").slice(0, 140),
          narrative: String(content.loveStory?.narrative || "").slice(0, 2000),
        }
      : { title: "Our Love Story", narrative: "" },
    familyDetails: {
      brideParents: String(content.familyDetails?.brideParents || "").slice(0, 250),
      brideFamilyNote: String(content.familyDetails?.brideFamilyNote || "").slice(0, 500),
      groomParents: String(content.familyDetails?.groomParents || "").slice(0, 250),
      groomFamilyNote: String(content.familyDetails?.groomFamilyNote || "").slice(0, 500),
    },
    hostNames: String(content.hostNames || "").slice(0, 220),
    events: safeEvents,
    primaryVenue: {
      venueName: String(content.primaryVenue?.venueName || "").slice(0, 180),
      manualAddress: String(content.primaryVenue?.manualAddress || "").slice(0, 450),
      landmark: String(content.primaryVenue?.landmark || "").slice(0, 160),
      ...(String(content.primaryVenue?.mapUrl || "").trim()
        ? { mapUrl: String(content.primaryVenue.mapUrl).trim().slice(0, 600) }
        : {}),
    },
    venueInstructions,
    rsvpDetails: {
      contactName: String(content.rsvpDetails?.contactName || "").slice(0, 100),
      contactPhone: String(content.rsvpDetails?.contactPhone || "").slice(0, 40),
      contactEmail: String(content.rsvpDetails?.contactEmail || "").slice(0, 120),
      deadline: String(content.rsvpDetails?.deadline || "").slice(0, 60),
      note: String(content.rsvpDetails?.note || "").slice(0, 300),
    },
    gallery: safeGallery,
    personalMessage: String(content.personalMessage || "").slice(0, 1200),
    ...(String(content.dressCodeNote || "").trim()
      ? { dressCodeNote: String(content.dressCodeNote).slice(0, 240) }
      : {}),
    ...(String(content.specialNotes || "").trim()
      ? { specialNotes: String(content.specialNotes).slice(0, 500) }
      : {}),
    ...(String(content.thankYouNote || "").trim()
      ? { thankYouNote: String(content.thankYouNote).slice(0, 320) }
      : {}),
    customLabels: cleanLabels,
    designStyle: cleanDesignStyle,
    music: {
      enabled: Boolean(pkgLimits.allowMusic && content.music?.enabled),
      trackKey: String(content.music?.trackKey || "shehnai-soft").slice(0, 60),
    },
    rsvpEnabled: Boolean(pkgLimits.allowRsvp && content.rsvpEnabled),
    guestWishesEnabled: Boolean(pkgLimits.allowGuestWishes && content.guestWishesEnabled),
  };

  const payload = {
    templateSlug: draft.templateSlug,
    selectedPackageCode: draft.selectedPackageCode,
    content: strictContent,
  };

  if (pkgLimits.allowCustomSlug && draft.desiredSlug?.trim()) {
    payload.slug = draft.desiredSlug.trim().toLowerCase();
  }

  return payload;
}

/**
 * Validates current step fields cleanly before advancing or saving.
 */
export function validateBuilderStep(stepIndex, draft, t = null) {
  const c = draft?.content || {};
  const errors = [];
  const msg = (key, fallback) =>
    typeof t === "function" ? t(key, { defaultValue: fallback }) : fallback;

  if (stepIndex === 0) {
    if (!String(c.brideName || "").trim()) {
      errors.push(msg("builder.validation.brideNameRequired", "Please enter the bride's name."));
    }
    if (!String(c.groomName || "").trim()) {
      errors.push(msg("builder.validation.groomNameRequired", "Please enter the groom's name."));
    }
    if (String(c.coverTagline || "").trim().length > 60) {
      errors.push(
        msg(
          "builder.validation.coverTaglineMax",
          "Cover top heading must be 60 characters or fewer."
        )
      );
    }
    if (String(c.sealCtaLabel || "").trim().length > 36) {
      errors.push(
        msg(
          "builder.validation.sealCtaLabelMax",
          "3D seal button label must be 36 characters or fewer."
        )
      );
    }
    if (String(c.formalInviteLabel || "").trim().length > 60) {
      errors.push(
        msg(
          "builder.validation.formalInviteLabelMax",
          "Formal invitation heading must be 60 characters or fewer."
        )
      );
    }
  }
  if (stepIndex === 1) {
    if (!String(c.weddingDate || "").trim()) {
      errors.push(msg("builder.validation.weddingDateRequired", "Please select a wedding date."));
    }
  }
  if (stepIndex === 2) {
    if (!Array.isArray(c.events) || c.events.length === 0) {
      errors.push(msg("builder.validation.ceremonyRequired", "Add at least one wedding ceremony."));
    } else if (c.events.some((e) => !String(e.title || "").trim())) {
      errors.push(
        msg(
          "builder.validation.ceremonyTitleRequired",
          "Please enter a title for each ceremony card."
        )
      );
    }
  }
  if (stepIndex === 3) {
    if (!String(c.primaryVenue?.venueName || "").trim()) {
      errors.push(
        msg("builder.validation.venueNameRequired", "Please enter the main venue name.")
      );
    }
    if (!String(c.primaryVenue?.manualAddress || "").trim()) {
      errors.push(
        msg(
          "builder.validation.venueAddressRequired",
          "Please enter the full manual venue address."
        )
      );
    }
  }

  return errors;
}

export function loadLocalBuilderDraft(
  templateSlug,
  userId = null,
  storage = typeof window !== "undefined" ? window.localStorage : null
) {
  if (!storage) return null;
  const expectedOwner = normalizeDraftOwnerId(userId);
  try {
    const raw = storage.getItem(getBuilderStorageKey(templateSlug, expectedOwner));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.version !== BUILDER_STORAGE_VERSION || !parsed?.content) {
      return null;
    }

    const storedOwner = normalizeDraftOwnerId(parsed.ownerId);
    if (storedOwner !== expectedOwner) {
      return null;
    }

    // Never allow unauthenticated guest storage to carry an account draftId
    if (!expectedOwner) {
      return {
        ...parsed,
        ownerId: null,
        draftId: null,
      };
    }

    return parsed;
  } catch {
    return null;
  }
}

export function saveLocalBuilderDraft(
  draft,
  userId = null,
  storage = typeof window !== "undefined" ? window.localStorage : null
) {
  if (!storage || !draft?.templateSlug) return false;
  const targetOwner = normalizeDraftOwnerId(userId);
  const draftOwner = normalizeDraftOwnerId(draft.ownerId);

  // Refuse to overwrite or carry across a draft stamped with another user's identity
  if (draftOwner && targetOwner && draftOwner !== targetOwner) {
    return false;
  }

  try {
    const safeToStore = {
      ...draft,
      ownerId: targetOwner,
      draftId: targetOwner ? draft.draftId || null : null,
      savedAt: new Date().toISOString(),
    };
    storage.setItem(
      getBuilderStorageKey(draft.templateSlug, targetOwner),
      JSON.stringify(safeToStore)
    );
    return true;
  } catch {
    return false;
  }
}

export function clearLocalBuilderDraft(
  templateSlug,
  userId = null,
  storage = typeof window !== "undefined" ? window.localStorage : null
) {
  if (!storage || !templateSlug) return false;
  try {
    storage.removeItem(getBuilderStorageKey(templateSlug, userId));
    return true;
  } catch {
    return false;
  }
}

/**
 * Clears unauthenticated/legacy draft references on logout while preserving
 * user-scoped drafts under each user's own storage namespace.
 */
export function detachAccountDraftsOnLogout(
  storage = typeof window !== "undefined" ? window.localStorage : null
) {
  if (!storage) return;
  try {
    const prefix = `${BUILDER_STORAGE_PREFIX}:`;
    const toRemove = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (!key || !key.startsWith(prefix)) continue;
      const suffix = key.slice(prefix.length);
      // Remove legacy unscoped keys (no "<ownerScope>:" segment) and guest keys
      if (!suffix.includes(":") || suffix.startsWith("guest:")) {
        toRemove.push(key);
      }
    }
    toRemove.forEach((key) => storage.removeItem(key));
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.removeItem(BUILDER_GUEST_HANDOFF_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}
