export const SPACE_META = {
  Indoor: {
    icon: "🏛️",
    label: "Indoor Space",
    desc: "Fully air-conditioned banquet hall ideal for main wedding ceremonies & dining.",
  },
  Outdoor: {
    icon: "🌿",
    label: "Outdoor Space",
    desc: "Open-air lush lawn perfect for grand receptions, stage, and buffet stalls.",
  },
  Poolside: {
    icon: "🏊",
    label: "Poolside",
    desc: "Vibrant poolside setting suitable for haldi, cocktail & mehendi celebrations.",
  },
  Terrace: {
    icon: "🌇",
    label: "Terrace / Rooftop",
    desc: "Panoramic rooftop setting ideal for evening receptions & cocktail nights.",
  },
  Courtyard: {
    icon: "🏕️",
    label: "Courtyard / Open Area",
    desc: "Spacious courtyard setup for traditional rituals, pheras, and family gatherings.",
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
    };
    const areaName = String(det.name || "").trim();
    const s = Math.max(0, Number(det.seating) || 0);
    const f = Math.max(0, Number(det.floating) || 0);
    return {
      spaceId: spKey,
      icon: meta.icon,
      typeLabel: meta.label,
      desc: meta.desc,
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
