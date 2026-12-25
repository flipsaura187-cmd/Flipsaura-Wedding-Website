import { buildCoupleMonogram } from "@/api/invitations";
import { formatCleanTimeRange, isTemplate7Or8 } from "../eventTimeUtils";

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
];

export const APPROVED_PALETTE_ACCENTS = [
  { id: "royal-wine", label: "Royal Wine & Gold", primaryWine: "#7F1734", accentGold: "#C89D54" },
  { id: "crimson-sanskar", label: "Crimson & Marigold", primaryWine: "#8B1E3F", accentGold: "#D4AF7A" },
  { id: "plum-zari", label: "Deep Plum & Antique", primaryWine: "#5E162B", accentGold: "#B89352" },
  { id: "emerald-starlight", label: "Velvet Burgundy & Champagne", primaryWine: "#6D1432", accentGold: "#D7B26E" },
];

export const TIMEZONE_OPTIONS = [
  "Asia/Kolkata (IST)",
  "UTC+00:00 (GMT)",
  "America/New_York (EST)",
  "Europe/London (BST)",
  "Asia/Dubai (GST)",
  "Asia/Singapore (SGT)",
];

export const EVENT_TYPE_OPTIONS = [
  "Haldi",
  "Mehendi",
  "Sangeet",
  "Wedding",
  "Reception",
  "Custom",
];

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
  const isTimeOptional = isTemplate7Or8(template);

  return {
    version: BUILDER_STORAGE_VERSION,
    ownerId: null,
    draftId: null,
    templateSlug: template?.slug || "ivory-blossom-classic",
    selectedPackageCode: chosenPkg,
    desiredSlug: "",
    weddingEndTime: isTimeOptional ? "" : "10:30 PM",
    timeZone: "Asia/Kolkata (IST)",
    venueInstructions: "",
    designPreferences: {
      primaryWine: template?.designConfig?.palette?.primaryWine || "#7F1734",
      accentGold: template?.designConfig?.palette?.accentGold || "#C89D54",
      headingFont: template?.designConfig?.typography?.headingFont || "Playfair Display",
      ...(template?.slug === "royal-plum-velvet-envelope" ||
      template?.layoutKey === "plum-velvet-envelope" ||
      template?.slug === "burgundy-blossom-atelier" ||
      template?.layoutKey === "burgundy-blossom-3d"
        ? {
            showDressCode: true,
            showHospitality: true,
            familyDisplayOrder: "groom-first",
          }
        : {}),
    },
    content: {
      brideName: bride,
      groomName: groom,
      brideBio: sample.brideBio || "",
      groomBio: sample.groomBio || "",
      monogramInitials: sample.monogramInitials || buildCoupleMonogram(groom, bride),
      headerBlessing: sample.headerBlessing || "Together with our families",
      weddingDate: sample.weddingDate || "2026-12-14",
      weddingTime: isTimeOptional ? "" : sample.weddingTime || "7:30 PM",
      coverImageUrl: sample.coverImageUrl || "",
      coverPhotoCrop: { focalX: 50, focalY: 50, zoom: 1 },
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
      events:
        Array.isArray(sample?.events) && sample.events.length > 0
          ? sample.events
          : [
              {
                id: "evt_wedding",
                type: "Wedding",
                title: "Wedding Ceremony & Varmala",
                date: sample.weddingDate || "2026-12-14",
                time: isTimeOptional ? "" : sample.weddingTime || "7:30 PM",
                venueName: defaultVenueName,
                manualAddress: defaultAddress,
                dressCode: "Traditional Festive",
              },
              {
                id: "evt_reception",
                type: "Reception",
                title: "Dinner Reception",
                date: sample.weddingDate || "2026-12-14",
                time: isTimeOptional ? "" : "9:30 PM",
                venueName: defaultVenueName,
                manualAddress: defaultAddress,
                dressCode: "Classic Evening Wear",
              },
            ],
      primaryVenue: {
        venueName: defaultVenueName,
        manualAddress: defaultAddress,
        landmark: sample?.primaryVenue?.landmark || "",
        mapUrl: sample?.primaryVenue?.mapUrl || "",
      },
      gallery: Array.isArray(sample?.gallery) ? sample.gallery : [],
      personalMessage:
        sample?.personalMessage ||
        "Your gracious presence and blessings mean everything to us as we begin our new chapter.",
      dressCodeNote: sample?.dressCodeNote || "",
      specialNotes: sample?.specialNotes || "",
      thankYouNote: sample?.thankYouNote || "",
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
 * Serializes local builder state into strict Phase 3 backend InvitationContentInputSchema format,
 * automatically enforcing configured package limits before calling POST/PATCH.
 */
export function serializeDraftForBackend(draft, pkgLimits = {}) {
  const maxEvents = Number(pkgLimits.maxEvents ?? 2);
  const maxGallery = Number(pkgLimits.maxGalleryPhotos ?? 4);
  const content = draft?.content || {};
  const isTimeOptional = isTemplate7Or8(draft?.templateSlug);

  const timeRange = isTimeOptional
    ? formatCleanTimeRange(content.weddingTime, draft?.weddingEndTime).slice(0, 40)
    : [content.weddingTime, draft?.weddingEndTime]
        .filter(Boolean)
        .join(" - ")
        .slice(0, 40);

  const safeEvents = (content.events || []).slice(0, maxEvents).map((ev, idx) => {
    const rawType = String(ev.type || "").trim();
    const isKnownType = EVENT_TYPE_OPTIONS.includes(rawType);
    const resolvedType = isKnownType ? rawType : "Custom";
    const rawTitle = String(ev.title || "").trim();
    const fallbackCustomTitle =
      !isKnownType && rawType && rawType.toLowerCase() !== "custom" ? rawType : "";

    return {
      id: String(ev.id || `evt_${idx + 1}`).slice(0, 64),
      type: resolvedType,
      title: (rawTitle || fallbackCustomTitle).slice(0, 120),
      date: String(ev.date || "").slice(0, 40),
      time: (isTimeOptional ? formatCleanTimeRange(ev.time, ev.endTime) : String(ev.time || "")).slice(0, 40),
      venueName: String(ev.venueName || "").slice(0, 180),
      manualAddress: String(ev.manualAddress || "").slice(0, 400),
      dressCode: String(ev.dressCode || "").slice(0, 120),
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

  const strictContent = {
    brideName: String(content.brideName || "").slice(0, 100),
    groomName: String(content.groomName || "").slice(0, 100),
    ...(String(content.brideBio || "").trim() ? { brideBio: String(content.brideBio).slice(0, 320) } : {}),
    ...(String(content.groomBio || "").trim() ? { groomBio: String(content.groomBio).slice(0, 320) } : {}),
    monogramInitials: String(content.monogramInitials || "").slice(0, 16),
    headerBlessing: String(content.headerBlessing || "").slice(0, 200),
    weddingDate: String(content.weddingDate || "").slice(0, 40),
    weddingTime: timeRange,
    coverImageUrl: String(content.coverImageUrl || "").slice(0, 600),
    coverPhotoCrop: pkgLimits.allowPhotoCrop
      ? {
          focalX: Math.min(100, Math.max(0, Number(content.coverPhotoCrop?.focalX ?? 50))),
          focalY: Math.min(100, Math.max(0, Number(content.coverPhotoCrop?.focalY ?? 50))),
          zoom: Math.min(2.5, Math.max(1, Number(content.coverPhotoCrop?.zoom ?? 1))),
        }
      : { focalX: 50, focalY: 50, zoom: 1 },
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
    events: safeEvents,
    primaryVenue: {
      venueName: String(content.primaryVenue?.venueName || "").slice(0, 180),
      manualAddress: String(content.primaryVenue?.manualAddress || "").slice(0, 450),
      landmark: String(content.primaryVenue?.landmark || "").slice(0, 160),
      ...(String(content.primaryVenue?.mapUrl || "").trim()
        ? { mapUrl: String(content.primaryVenue.mapUrl).trim().slice(0, 600) }
        : {}),
    },
    gallery: safeGallery,
    personalMessage: String(content.personalMessage || "").slice(0, 1200),
    ...(String(content.dressCodeNote || "").trim()
      ? { dressCodeNote: String(content.dressCodeNote).slice(0, 240) }
      : draft.templateSlug === "royal-plum-velvet-envelope" ||
        draft.templateSlug === "burgundy-blossom-atelier"
      ? { dressCodeNote: "" }
      : {}),
    ...(String(content.specialNotes || "").trim()
      ? { specialNotes: String(content.specialNotes).slice(0, 500) }
      : draft.templateSlug === "royal-plum-velvet-envelope" ||
        draft.templateSlug === "burgundy-blossom-atelier"
      ? { specialNotes: "" }
      : {}),
    ...(String(content.thankYouNote || "").trim()
      ? { thankYouNote: String(content.thankYouNote).slice(0, 320) }
      : {}),
    music: {
      enabled: Boolean(pkgLimits.allowMusic && content.music?.enabled),
      trackKey: String(content.music?.trackKey || "shehnai-soft").slice(0, 60),
    },
    rsvpEnabled: Boolean(pkgLimits.allowRsvp && content.rsvpEnabled),
    guestWishesEnabled: Boolean(pkgLimits.allowGuestWishes && content.guestWishesEnabled),
  };

  const isPlumVelvetTemplate =
    draft?.templateSlug === "royal-plum-velvet-envelope" ||
    draft?.templateSlug === "burgundy-blossom-atelier";
  const rawPrefs = draft?.designPreferences;
  const designPreferences =
    rawPrefs && typeof rawPrefs === "object"
      ? {
          ...(typeof rawPrefs.primaryWine === "string" && rawPrefs.primaryWine.trim()
            ? { primaryWine: rawPrefs.primaryWine.trim() }
            : {}),
          ...(typeof rawPrefs.accentGold === "string" && rawPrefs.accentGold.trim()
            ? { accentGold: rawPrefs.accentGold.trim() }
            : {}),
          ...(typeof rawPrefs.headingFont === "string" && rawPrefs.headingFont.trim()
            ? { headingFont: rawPrefs.headingFont.trim() }
            : {}),
          ...(isPlumVelvetTemplate && typeof rawPrefs.showDressCode === "boolean"
            ? { showDressCode: rawPrefs.showDressCode }
            : {}),
          ...(isPlumVelvetTemplate && typeof rawPrefs.showHospitality === "boolean"
            ? { showHospitality: rawPrefs.showHospitality }
            : {}),
          ...(isPlumVelvetTemplate &&
          (rawPrefs.familyDisplayOrder === "bride-first" ||
            rawPrefs.familyDisplayOrder === "groom-first")
            ? { familyDisplayOrder: rawPrefs.familyDisplayOrder }
            : {}),
          ...(isPlumVelvetTemplate &&
          (rawPrefs.colorTheme === "burgundy-gold" ||
            rawPrefs.colorTheme === "cream-blush-botanical")
            ? { colorTheme: rawPrefs.colorTheme }
            : {}),
        }
      : null;

  const payload = {
    templateSlug: draft.templateSlug,
    selectedPackageCode: draft.selectedPackageCode,
    content: strictContent,
    ...(designPreferences && Object.keys(designPreferences).length > 0
      ? { designPreferences }
      : {}),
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
