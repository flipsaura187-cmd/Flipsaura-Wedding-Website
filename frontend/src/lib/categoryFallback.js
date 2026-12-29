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
