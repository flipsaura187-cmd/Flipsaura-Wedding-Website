import Item from "../models/Item.js";
import User from "../models/User.js";

const COMMON_STOP_WORDS = new Set([
  "road",
  "street",
  "lane",
  "marg",
  "nagar",
  "colony",
  "sector",
  "phase",
  "block",
  "area",
  "near",
  "opposite",
  "opp",
  "behind",
  "india",
  "bihar",
  "jharkhand",
  "district",
  "division",
  "city",
  "town",
]);

const CITY_SPELLING_ALIASES = {
  aurangabad: ["aurangabad", "aurngabad"],
  aurngabad: ["aurangabad", "aurngabad"],
  bengaluru: ["bengaluru", "bangalore"],
  bangalore: ["bengaluru", "bangalore"],
  gurugram: ["gurugram", "gurgaon"],
  gurgaon: ["gurugram", "gurgaon"],
  varanasi: ["varanasi", "banaras", "kashi"],
  banaras: ["varanasi", "banaras", "kashi"],
  prayagraj: ["prayagraj", "allahabad"],
  allahabad: ["prayagraj", "allahabad"],
  kolkata: ["kolkata", "calcutta"],
  mumbai: ["mumbai", "bombay"],
};

function escapeRegex(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function cleanLocationTerm(raw) {
  return String(raw || "")
    .replace(/\b(district|division|tehsil|tahsil|taluka|subdistrict|municipal corporation)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function buildFlexibleCityRegex(cityName) {
  const clean = cleanLocationTerm(cityName);
  if (!clean) return null;
  const lower = clean.toLowerCase();
  const variants = CITY_SPELLING_ALIASES[lower] || [clean];
  const pattern = variants.map((v) => escapeRegex(v)).join("|");
  return new RegExp(`(${pattern})`, "i");
}

function extractMeaningfulTokens(phrase) {
  const clean = cleanLocationTerm(phrase);
  if (!clean) return [];
  return clean
    .split(/[\s,;/|-]+/)
    .map((tok) => tok.trim())
    .filter((tok) => tok.length >= 3 && !COMMON_STOP_WORDS.has(tok.toLowerCase()));
}

/**
 * Reverse geocode coordinates into { city, locality, state } using Nominatim
 * with BigDataCloud fallback so browser clients avoid CORS/User-Agent blocks.
 */
export async function reverseGeocodeCoordinates(lat, lng) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLng) || numLat < -90 || numLat > 90 || numLng < -180 || numLng > 180) {
    return { ok: false, status: 400, error: "Valid latitude and longitude are required." };
  }

  // 1. Try OpenStreetMap Nominatim with explicit User-Agent
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      numLat
    )}&lon=${encodeURIComponent(numLng)}&addressdetails=1&zoom=16`;
    const resp = await fetch(nomUrl, {
      headers: {
        "User-Agent": "Beplanr/1.0 (https://beplanr.com; support@beplanr.com)",
        "Accept-Language": "en",
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (resp.ok) {
      const data = await resp.json();
      const addr = data?.address || {};
      const rawCity =
        addr.city ||
        addr.town ||
        addr.municipality ||
        addr.state_district ||
        addr.county ||
        "";
      const city = cleanLocationTerm(rawCity);
      const rawLocality =
        addr.suburb ||
        addr.neighbourhood ||
        addr.quarter ||
        addr.city_district ||
        addr.residential ||
        addr.village ||
        addr.hamlet ||
        addr.road ||
        "";
      let locality = cleanLocationTerm(rawLocality);
      if (locality && city && locality.toLowerCase() === city.toLowerCase()) {
        locality = "";
      }
      const state = cleanLocationTerm(addr.state || "");
      if (city || locality) {
        return {
          ok: true,
          data: {
            city,
            locality,
            state,
            source: "nominatim",
          },
        };
      }
    }
  } catch {
    // Fall through to BigDataCloud
  }

  // 2. Fallback: BigDataCloud free client reverse geocoding
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
      numLat
    )}&longitude=${encodeURIComponent(numLng)}&localityLanguage=en`;
    const resp = await fetch(bdcUrl, { signal: controller.signal });
    clearTimeout(timer);

    if (resp.ok) {
      const data = await resp.json();
      const city = cleanLocationTerm(data?.city || data?.principalSubdivision || "");
      let locality = cleanLocationTerm(data?.locality || "");
      if (locality && city && locality.toLowerCase() === city.toLowerCase()) {
        locality = "";
      }
      const state = cleanLocationTerm(data?.principalSubdivision || "");
      if (city || locality) {
        return {
          ok: true,
          data: {
            city,
            locality,
            state,
            source: "bigdatacloud",
          },
        };
      }
    }
  } catch {
    // Fall through
  }

  return {
    ok: false,
    status: 502,
    error: "Unable to detect city from coordinates right now. Please select or enter your city manually.",
  };
}

/**
 * Find active hotels matching city and/or locality against Item and Vendor profile
 * address, city, locality, and serviceLocation fields without requiring vendor lat/lng.
 * Prioritizes hotels matching the same locality first, falling back cleanly to same city.
 */
export async function findHotelsNearLocation({
  baseQuery = {},
  nearCity = "",
  nearLocality = "",
  sortKey = "newest",
  page = 1,
  limit = 20,
}) {
  const cleanCity = cleanLocationTerm(nearCity);
  const cleanLocality = cleanLocationTerm(nearLocality);

  if (!cleanCity && !cleanLocality) {
    return { ok: false, error: "City or locality is required for near-me discovery." };
  }

  const cityRegex = buildFlexibleCityRegex(cleanCity);
  const localityPhraseRegex = cleanLocality ? new RegExp(escapeRegex(cleanLocality), "i") : null;
  const localityTokens = extractMeaningfulTokens(cleanLocality);
  const localityTokenRegexes = localityTokens.map((t) => new RegExp(escapeRegex(t), "i"));

  // Match vendor profiles that contain the city or locality
  const vendorOr = [];
  if (cityRegex) {
    vendorOr.push(
      { "vendorProfile.city": cityRegex },
      { "vendorProfile.address": cityRegex },
      { "vendorProfile.serviceLocation": cityRegex }
    );
  }
  if (localityPhraseRegex) {
    vendorOr.push(
      { "vendorProfile.address": localityPhraseRegex },
      { "vendorProfile.serviceLocation": localityPhraseRegex }
    );
  }

  let matchingVendorIds = [];
  if (vendorOr.length > 0) {
    const matchedVendors = await User.find({ $or: vendorOr }).select("_id").lean();
    matchingVendorIds = matchedVendors.map((v) => v._id);
  }

  const locationOr = [];
  if (cityRegex) {
    locationOr.push(
      { city: cityRegex },
      { locality: cityRegex },
      { address: cityRegex },
      { title: cityRegex }
    );
  }
  if (localityPhraseRegex) {
    locationOr.push(
      { locality: localityPhraseRegex },
      { address: localityPhraseRegex },
      { title: localityPhraseRegex }
    );
  }
  for (const tokRe of localityTokenRegexes) {
    locationOr.push({ locality: tokRe }, { address: tokRe });
  }
  if (matchingVendorIds.length > 0) {
    locationOr.push({ vendor: { $in: matchingVendorIds } });
  }

  const finalQuery = { ...baseQuery };
  if (locationOr.length > 0) {
    finalQuery.$and = (finalQuery.$and || []).concat([{ $or: locationOr }]);
  }

  const candidates = await Item.find(finalQuery)
    .populate("category", "name slug icon")
    .populate(
      "vendor",
      "name businessName vendorProfile.businessName vendorProfile.city vendorProfile.address vendorProfile.serviceLocation vendorProfile.state vendorProfile.approved vendorProfile.verificationStatus"
    )
    .sort({ createdAt: -1 })
    .lean();

  const scored = [];
  for (const item of candidates) {
    const vp = item.vendor?.vendorProfile || {};
    const itemCityHaystack = [item.city, item.locality, item.address, item.title].filter(Boolean).join(" ");
    const vendorCityHaystack = [vp.city, vp.address, vp.serviceLocation].filter(Boolean).join(" ");
    const fullLocalityHaystack = [
      item.locality,
      item.address,
      item.title,
      vp.address,
      vp.serviceLocation,
    ]
      .filter(Boolean)
      .join(" ");

    const matchedCity = Boolean(
      cityRegex && (cityRegex.test(itemCityHaystack) || cityRegex.test(vendorCityHaystack))
    );
    const matchedLocalityExact = Boolean(
      localityPhraseRegex && localityPhraseRegex.test(fullLocalityHaystack)
    );
    const matchedLocalityTokenCount = localityTokenRegexes.reduce(
      (acc, re) => (re.test(fullLocalityHaystack) ? acc + 1 : acc),
      0
    );
    const matchedLocality = matchedLocalityExact || matchedLocalityTokenCount > 0;

    if (!matchedCity && !matchedLocality) continue;
    // When a city was explicitly provided alongside locality, ensure hotel is at least in that city (unless no city match was needed)
    if (cleanCity && !matchedCity && !matchedLocalityExact) continue;

    let priorityScore = 0;
    if (matchedLocalityExact) priorityScore += 200;
    else if (matchedLocalityTokenCount > 0) priorityScore += 100 + matchedLocalityTokenCount * 10;
    if (matchedCity) priorityScore += 50;

    scored.push({
      item: {
        ...item,
        nearMeMatch: {
          matchType: matchedLocality ? "locality" : "city",
          matchedLocality,
          matchedCity,
          city: cleanCity,
          locality: cleanLocality,
        },
      },
      priorityScore,
      matchedLocality,
      matchedCity,
    });
  }

  scored.sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) {
      return b.priorityScore - a.priorityScore;
    }
    if (sortKey === "priceAsc") {
      return (Number(a.item.price) || 0) - (Number(b.item.price) || 0);
    }
    if (sortKey === "priceDesc") {
      return (Number(b.item.price) || 0) - (Number(a.item.price) || 0);
    }
    if (sortKey === "rating") {
      return (Number(b.item.rating) || 0) - (Number(a.item.rating) || 0);
    }
    return new Date(b.item.createdAt || 0).getTime() - new Date(a.item.createdAt || 0).getTime();
  });

  const localityMatchesCount = scored.filter((s) => s.matchedLocality).length;
  const cityMatchesCount = scored.filter((s) => s.matchedCity).length;
  const total = scored.length;
  const safeLimit = Math.max(1, limit);
  const safePage = Math.max(1, page);
  const skip = (safePage - 1) * safeLimit;
  const pagedItems = scored.slice(skip, skip + safeLimit).map((s) => s.item);

  return {
    ok: true,
    items: pagedItems,
    total,
    page: safePage,
    totalPages: Math.ceil(total / safeLimit),
    nearMeMeta: {
      city: cleanCity,
      locality: cleanLocality,
      localityMatchesCount,
      cityMatchesCount,
      cityFallbackUsed: Boolean(cleanLocality && localityMatchesCount === 0 && total > 0),
    },
  };
}
