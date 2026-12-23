import { CATALOGUE_GROUPS } from "@/constants/catalogue";

export const SPACE_META = {
  Indoor: {
    icon: "🏛️",
    label: "Indoor Space",
    desc: "Fully air-conditioned banquet hall ideal for main wedding ceremonies & dining.",
    image: "/images/categories/venues.webp",
  },
  Outdoor: {
    icon: "🌿",
    label: "Outdoor Space",
    desc: "Open-air lush lawn perfect for grand receptions, stage, and buffet stalls.",
    image: "/images/categories/home-setup.webp",
  },
  Poolside: {
    icon: "🏊",
    label: "Poolside",
    desc: "Vibrant poolside setting suitable for haldi, cocktail & mehendi celebrations.",
    image: "/images/categories/hotels.webp",
  },
  Terrace: {
    icon: "🌇",
    label: "Terrace / Rooftop",
    desc: "Panoramic rooftop setting ideal for evening receptions & cocktail nights.",
    image: "/images/categories/planning-decor.webp",
  },
  Courtyard: {
    icon: "🏕️",
    label: "Courtyard / Open Area",
    desc: "Spacious courtyard setup for traditional rituals, pheras, and family gatherings.",
    image: "/images/categories/home-setup.webp",
  },
};

/**
 * Computes consistent venue guest capacities and merged space breakdown across
 * listing cards, filters, overviews, and detail pages.
 */
export function getVenueCapacityStats(venue) {
  if (!venue || typeof venue !== "object") {
    return {
      guestCapacity: 0,
      seating: 0,
      floating: 0,
      rooms: 0,
      allSpaces: [],
      spacesWithCapacity: [],
    };
  }

  const spacesArr = Array.isArray(venue.spaceTypes) ? venue.spaceTypes.filter(Boolean) : [];
  const spaceAreas =
    venue.spaceAreas && typeof venue.spaceAreas === "object" && !Array.isArray(venue.spaceAreas)
      ? venue.spaceAreas
      : {};

  const mergedKeys = Array.from(
    new Set([
      ...spacesArr.map((s) => String(s).trim()),
      ...Object.keys(spaceAreas).map((k) => String(k).trim()),
    ])
  ).filter(Boolean);

  const allSpaces = mergedKeys.map((spKey) => {
    const det = spaceAreas[spKey] || {};
    const meta = SPACE_META[spKey] || {
      icon: "🏛️",
      label: `${spKey} Space`,
      desc: "Dedicated customizable event hall / celebration area.",
      image: "/images/categories/venues.webp",
    };
    const areaName = String(det.name || "").trim();
    const s = Math.max(0, Number(det.seating) || 0);
    const f = Math.max(0, Number(det.floating) || 0);
    const explicitImg =
      det.image || det.photo || (Array.isArray(det.photos) ? det.photos[0] : "") || "";
    return {
      spaceId: spKey,
      icon: meta.icon,
      typeLabel: meta.label,
      desc: meta.desc,
      image: explicitImg,
      fallbackImage: meta.image || "/images/categories/venues.webp",
      areaName: areaName || spKey,
      hasCustomAreaName: Boolean(areaName && areaName !== spKey),
      seating: s,
      floating: f,
    };
  });

  const maxAreaSeating = allSpaces.reduce((acc, a) => Math.max(acc, a.seating), 0);
  const maxAreaFloating = allSpaces.reduce((acc, a) => Math.max(acc, a.floating), 0);
  const maxAreaCap = Math.max(maxAreaSeating, maxAreaFloating);

  const rawGuest = Math.max(0, Number(venue.guestCapacity) || Number(venue.capacity) || 0);
  const rawSeating = Math.max(0, Number(venue.seatingCapacity) || 0);
  const rawFloating = Math.max(0, Number(venue.floatingCapacity) || 0);

  const seating = rawSeating > 0 ? rawSeating : maxAreaSeating;
  const floating = rawFloating > 0 ? rawFloating : maxAreaFloating;
  const guestCapacity =
    rawGuest > 0 ? rawGuest : Math.max(seating, floating, maxAreaCap);
  const rooms = Math.max(0, Number(venue.roomCount) || 0);

  return {
    guestCapacity,
    seating,
    floating,
    rooms,
    allSpaces,
    spacesWithCapacity: allSpaces.filter((a) => a.seating > 0 || a.floating > 0),
  };
}

/**
 * Resolves all included service categories for a venue without dropping custom groups or items.
 */
export function getVenueServiceGroups(venue) {
  if (!venue || typeof venue !== "object") return [];

  const allSubs = Array.isArray(venue.subcategories)
    ? Array.from(new Set(venue.subcategories.map((s) => String(s || "").trim()).filter(Boolean)))
    : [];
  const mainCats = Array.isArray(venue.mainCategories)
    ? Array.from(new Set(venue.mainCategories.map((c) => String(c || "").trim()).filter(Boolean)))
    : [];
  const customMap =
    venue.customSubcategoriesMap && typeof venue.customSubcategoriesMap === "object"
      ? venue.customSubcategoriesMap
      : {};

  const matchedSubs = new Set();
  const knownGroupNames = new Set(CATALOGUE_GROUPS.map((g) => g.name));

  const groups = CATALOGUE_GROUPS.map((group) => {
    const customItems = Array.isArray(customMap[group.name])
      ? customMap[group.name].map((s) => String(s || "").trim()).filter(Boolean)
      : [];
    const allowedSet = new Set([...group.subcategories, ...customItems]);
    const selectedInGroup = allSubs.filter((sub) => allowedSet.has(sub));
    selectedInGroup.forEach((sub) => matchedSubs.add(sub));

    const isCatIncluded = mainCats.includes(group.name) || selectedInGroup.length > 0;
    if (!isCatIncluded || selectedInGroup.length === 0) return null;

    return {
      key: group.key,
      name: group.name,
      icon: group.icon,
      description: group.description,
      items: selectedInGroup,
    };
  }).filter(Boolean);

  // Preserve any custom category keys added beyond master CATALOGUE_GROUPS
  Object.keys(customMap).forEach((catName) => {
    if (knownGroupNames.has(catName)) return;
    const rawItems = Array.isArray(customMap[catName])
      ? customMap[catName].map((s) => String(s || "").trim()).filter(Boolean)
      : [];
    const selectedForCat = allSubs.filter((sub) => rawItems.includes(sub));
    const items = selectedForCat.length > 0 ? selectedForCat : rawItems;
    items.forEach((sub) => matchedSubs.add(sub));
    if (items.length > 0) {
      groups.push({
        key: `custom-${catName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        name: catName,
        icon: "✨",
        description: "",
        items: Array.from(new Set(items)),
      });
    }
  });

  // Preserve any standalone subcategories that were not mapped into a known group
  const unmatchedSubs = allSubs.filter((sub) => !matchedSubs.has(sub));
  if (unmatchedSubs.length > 0) {
    groups.push({
      key: "additional-vendor-services",
      name: mainCats.find((c) => !knownGroupNames.has(c)) || "Additional Services",
      icon: "✨",
      description: "",
      items: unmatchedSubs,
    });
  }

  return groups;
}
