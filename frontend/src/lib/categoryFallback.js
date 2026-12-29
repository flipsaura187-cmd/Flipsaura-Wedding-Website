const CATEGORY_FALLBACK_MAP = {
  hotels: "/images/categories/hotels.jpg",
  venues: "/images/categories/venues.jpg",
  "home-setup-pandal-tent-dj": "/images/categories/home-setup.jpg",
  "home-setup": "/images/categories/home-setup.jpg",
  "planning-decor": "/images/categories/planning-decor.jpg",
  "transport-car-bus-auto": "/images/categories/transport.jpg",
  transport: "/images/categories/transport.jpg",
  "pandit-priest": "/images/categories/pandit-priest.jpg",
  "photographer-videographer": "/images/categories/photography.jpg",
  photography: "/images/categories/photography.jpg",
  "food-catering": "/images/categories/food-catering.jpg",
  "makeup-grooming": "/images/categories/makeup-grooming.jpg",
  "mehndi-services": "/images/categories/mehndi.jpg",
  "music-dance": "/images/categories/music-dance.jpg",
  "orchestra-live-band": "/images/categories/orchestra.jpg",
  "virtual-planning": "/images/categories/virtual-planning.jpg",
  "invites-gifts": "/images/categories/invites-gifts.jpg",
};

/**
 * Returns a category-appropriate neutral fallback image path so broken or missing
 * listing thumbnails never display an unrelated category (e.g., a Venue inside Photography).
 */
export function getCategoryFallbackImage(categoryOrSlug, categoryName = "") {
  const slug = String(
    typeof categoryOrSlug === "object" && categoryOrSlug !== null
      ? categoryOrSlug.slug || ""
      : categoryOrSlug || ""
  )
    .trim()
    .toLowerCase();
  const name = String(
    (typeof categoryOrSlug === "object" && categoryOrSlug !== null
      ? categoryOrSlug.name || ""
      : "") ||
      categoryName ||
      ""
  )
    .trim()
    .toLowerCase();

  if (slug && CATEGORY_FALLBACK_MAP[slug]) {
    return CATEGORY_FALLBACK_MAP[slug];
  }

  const combined = `${slug} ${name}`;
  if (combined.includes("photograph") || combined.includes("videograph")) return "/images/categories/photography.jpg";
  if (combined.includes("makeup") || combined.includes("grooming")) return "/images/categories/makeup-grooming.jpg";
  if (combined.includes("mehndi") || combined.includes("mehandi")) return "/images/categories/mehndi.jpg";
  if (combined.includes("planning") && combined.includes("virtual")) return "/images/categories/virtual-planning.jpg";
  if (combined.includes("planning") || combined.includes("decor")) return "/images/categories/planning-decor.jpg";
  if (combined.includes("home setup") || combined.includes("home-setup") || combined.includes("pandal") || combined.includes("tent")) return "/images/categories/home-setup.jpg";
  if (combined.includes("catering") || combined.includes("food")) return "/images/categories/food-catering.jpg";
  if (combined.includes("pandit") || combined.includes("priest")) return "/images/categories/pandit-priest.jpg";
  if (combined.includes("transport") || combined.includes("vehicle") || combined.includes("car")) return "/images/categories/transport.jpg";
  if (combined.includes("orchestra") || combined.includes("band")) return "/images/categories/orchestra.jpg";
  if (combined.includes("music") || combined.includes("singer") || combined.includes("dance")) return "/images/categories/music-dance.jpg";
  if (combined.includes("invite") || combined.includes("gift")) return "/images/categories/invites-gifts.jpg";
  if (combined.includes("hotel")) return "/images/categories/hotels.jpg";
  return "/images/categories/venues.jpg";
}

/**
 * Returns true if the URL is a generic category stock photograph (not a vendor-specific portfolio photo).
 * Used to avoid displaying the same stock couple/mehndi photograph across multiple unrelated vendor cards.
 */
export function isGenericCategoryImage(url) {
  if (!url || typeof url !== "string") return true;
  const clean = url.trim().toLowerCase();
  if (!clean) return true;
  return (
    clean.startsWith("/images/categories/") ||
    /\/flipsaura\/categories\/category_/i.test(clean)
  );
}

/**
 * Returns true if the URL points to a known hotlink/ORB-blocked external host
 * (e.g. cdn0.weddingwire.in) that browsers reject with net::ERR_BLOCKED_BY_ORB.
 * Skipping these upfront avoids blank-card retry delays and failed network requests.
 */
export function isBlockedExternalImage(url) {
  if (!url || typeof url !== "string") return false;
  const clean = url.trim();
  if (!clean || clean.startsWith("/")) return false;
  try {
    const parsed = new URL(clean);
    const host = (parsed.hostname || "").toLowerCase();
    return /(^|\.)weddingwire\.(in|com)$/i.test(host);
  } catch {
    return /weddingwire\.(in|com)/i.test(clean);
  }
}

/**
 * Filters a listing's images array down to usable authentic vendor portfolio URLs,
 * immediately skipping generic category stock photos and known ORB-blocked external hosts.
 */
export function filterAuthenticVendorImages(images) {
  if (!Array.isArray(images)) return [];
  return images.filter(
    (u) =>
      typeof u === "string" &&
      u.trim() &&
      !isGenericCategoryImage(u) &&
      !isBlockedExternalImage(u)
  );
}

/**
 * Returns neutral category label & visual theme key for the category-specific vendor placeholder card.
 */
export function getCategoryPlaceholderMeta(categoryOrSlug, categoryName = "") {
  const slug = String(
    typeof categoryOrSlug === "object" && categoryOrSlug !== null
      ? categoryOrSlug.slug || ""
      : categoryOrSlug || ""
  )
    .trim()
    .toLowerCase();
  const name = String(
    (typeof categoryOrSlug === "object" && categoryOrSlug !== null
      ? categoryOrSlug.name || ""
      : "") ||
      categoryName ||
      ""
  )
    .trim();
  const combined = `${slug} ${name.toLowerCase()}`;

  if (combined.includes("photograph") || combined.includes("videograph")) {
    return { kind: "photography", label: name || "Photography & Videography" };
  }
  if (combined.includes("mehndi") || combined.includes("mehandi")) {
    return { kind: "mehndi", label: name || "Mehndi Services" };
  }
  if (combined.includes("makeup") || combined.includes("grooming")) {
    return { kind: "makeup", label: name || "Makeup & Grooming" };
  }
  if (combined.includes("planning") || combined.includes("decor")) {
    return { kind: "decor", label: name || "Planning & Decor" };
  }
  if (combined.includes("home setup") || combined.includes("home-setup") || combined.includes("pandal")) {
    return { kind: "homesetup", label: name || "Home Setup" };
  }
  if (combined.includes("catering") || combined.includes("food")) {
    return { kind: "catering", label: name || "Food & Catering" };
  }
  if (combined.includes("transport") || combined.includes("vehicle") || combined.includes("car")) {
    return { kind: "transport", label: name || "Wedding Transport" };
  }
  if (combined.includes("music") || combined.includes("orchestra") || combined.includes("singer")) {
    return { kind: "music", label: name || "Music & Live Band" };
  }
  if (combined.includes("pandit") || combined.includes("priest")) {
    return { kind: "pandit", label: name || "Pandit & Rituals" };
  }
  if (combined.includes("hotel")) {
    return { kind: "hotel", label: name || "Hotels & Stays" };
  }
  return { kind: "venue", label: name || "Wedding Service" };
}
