import mongoose from "mongoose";
import Item from "../models/Item.js";
import Category from "../models/Category.js";
import Review from "../models/Review.js";
import HomeSetupService from "../models/HomeSetupService.js";
import Vehicle from "../models/Vehicle.js";
import { CATEGORY_PRICING_UNITS, INDIAN_STATES_DISTRICTS } from "../controllers/itemController.js";
import { resolveCategorySlug } from "../controllers/categoryController.js";
import { stripSensitiveVendorFields } from "./aiPromptGuard.js";

function buildDistrictRegex(district) {
  const trimmed = String(district || "").trim();
  const lower = trimmed.toLowerCase();
  if (lower === "aurangabad" || lower === "aurngabad") {
    return new RegExp("(aurangabad|aurngabad)", "i");
  }
  return new RegExp(trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}

const PACKAGE_KEYS = ["basic", "standard", "premium", "luxury"];

export const CATEGORY_SYNONYM_MAP = [
  {
    slug: "photographer-videographer",
    label: "Photographer & Videographer",
    terms: [
      "photographer", "photographers", "photography", "videographer", "videographers", "videography",
      "wedding content creator", "content creator", "candid", "pre-wedding",
      "prewedding", "cinematography", "drone", "camera", "photo", "photos", "tasveer", "फोटोग्राफर",
      "फोटोग्राफी", "वीडियोग्राफर", "कैमरा",
    ],
  },
  {
    slug: "makeup-grooming",
    label: "Makeup & Grooming",
    terms: [
      "makeup", "mua", "bridal makeup", "grooming", "parlour", "salon", "stylist", "shringar",
      "dulhan makeup", "मेकअप", "ब्राइडल मेकअप", "ब्यूटी पार्लर", "श्रृंगार",
    ],
  },
  {
    slug: "venues",
    label: "Venues & Banquet Halls",
    terms: [
      "venue", "venues", "banquet", "banquet hall", "lawn", "marriage garden", "resort",
      "palace", "mandap", "vivah bhawan", "community hall", "party hall", "jagah", "वेन्यू",
      "बैंक्वेट", "मैरिज हॉल", "विवाह भवन", "लॉन", "रिसॉर्ट",
    ],
  },
  {
    slug: "food-catering",
    label: "Food & Catering",
    terms: [
      "catering", "caterer", "caterers", "food", "khana", "halwai", "thali", "buffet",
      "plate", "veg", "non-veg", "bhoj", "कैटरिंग", "कैटरर", "खाना", "हलवाई", "थाली", "भोज",
    ],
  },
  {
    slug: "planning-decor",
    label: "Planning & Decor",
    terms: [
      "decor", "decoration", "decorator", "decorators", "planner", "planning", "stage",
      "floral", "flower", "sajawat", "theme decor", "डेकोरेशन", "सजावट", "वेडिंग प्लानर", "फूल",
    ],
  },
  {
    slug: "home-setup-pandal-tent-dj",
    label: "Home Setup, Pandal, Tent & DJ",
    terms: [
      "tent", "pandal", "shamiyana", "dj", "sound", "lighting", "furniture", "sofa",
      "generator", "home setup", "ghar setup", "तंबू", "पंडाल", "शामियाना", "डीजे", "टेंट", "लाइट",
    ],
  },
  {
    slug: "mehndi-services",
    label: "Mehndi Services",
    terms: ["mehndi", "mehandi", "henna", "bridal mehndi", "मेहंदी", "मेंहदी", "हिना"],
  },
  {
    slug: "music-dance",
    label: "Music, Singer & Orchestra",
    terms: [
      "music", "singer", "singers", "live band", "orchestra", "sangeet", "choreographer", "choreographers",
      "dancers", "band baja", "shehnai", "dhol", "संगीत", "गायक", "बैंड", "शहनाई", "ढोल", "ऑर्केस्ट्रा",
    ],
  },
  {
    slug: "pandit-priest",
    label: "Pandit & Priest Services",
    terms: ["pandit", "pandits", "priest", "priests", "acharya", "puja", "purohit", "पंडित", "पुजारी", "आचार्य", "पूजा"],
  },
  {
    slug: "hotels",
    label: "Hotels & Guest Stay",
    terms: ["hotel", "hotels", "room", "rooms", "stay", "accommodation", "kamra", "होटल", "कमरा"],
  },
  {
    slug: "transport-car-bus-auto",
    label: "Transport & Wedding Vehicles",
    terms: [
      "transport", "car", "bus", "vehicle", "vehicles", "gaadi", "gadi", "cab", "suv",
      "vintage car", "baraat", "dolis", "गाड़ी", "कार", "बस", "बारात", "वाहन",
    ],
  },
  {
    slug: "invites-gifts",
    label: "Invites & Gifts",
    terms: [
      "invite", "invites", "invitation", "card", "shagun", "gift", "hamper", "nimantran",
      "निमंत्रण", "शादी कार्ड", "गिफ्ट",
    ],
  },
  {
    slug: "virtual-planning",
    label: "Virtual Planning Consultation",
    terms: ["virtual", "online consultation", "video consultation", "ऑनलाइन प्लानिंग"],
  },
];

const KNOWN_LOCATIONS = (() => {
  const list = [];
  for (const [state, districts] of Object.entries(INDIAN_STATES_DISTRICTS || {})) {
    list.push({ name: state, type: "state", state });
    for (const d of districts || []) {
      list.push({ name: d, type: "city", state });
    }
  }
  return list;
})();

const HINDI_LOCATION_ALIASES = {
  "पटना": "Patna",
  "गया": "Gaya",
  "लखनऊ": "Lucknow",
  "वाराणसी": "Varanasi",
  "बनारस": "Varanasi",
  "banaras": "Varanasi",
  "दिल्ली": "New Delhi",
  "delhi": "New Delhi",
  "जयपुर": "Jaipur",
  "उदयपुर": "Udaipur",
  "रांची": "Ranchi",
  "राँची": "Ranchi",
  "मुजफ्फरपुर": "Muzaffarpur",
  "भागलपुर": "Bhagalpur",
  "दरभंगा": "Darbhanga",
  "दाउदनगर": "Daudnagar",
  "औरंगाबाद": "Aurangabad",
  "कानपुर": "Kanpur",
  "प्रयागराज": "Prayagraj",
  "नोएडा": "Noida",
  "कोलकाता": "Kolkata",
  "मुंबई": "Mumbai",
  "पुणे": "Pune",
};

function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function normalizeSearchText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function detectCategoriesFromQuery(text) {
  const norm = normalizeSearchText(text);
  if (!norm) return [];
  const matches = [];
  for (const entry of CATEGORY_SYNONYM_MAP) {
    for (const term of entry.terms) {
      const re = /[^\x00-\x7F]/.test(term)
        ? new RegExp(escapeRegex(term), "i")
        : new RegExp(`\\b${escapeRegex(term)}\\b`, "i");
      if (re.test(norm)) {
        matches.push(entry.slug);
        break;
      }
    }
  }
  return Array.from(new Set(matches));
}

export function detectLocationFromQuery(text) {
  const norm = normalizeSearchText(text);
  if (!norm) return { city: "", district: "", state: "", locality: "" };

  for (const [alias, canonical] of Object.entries(HINDI_LOCATION_ALIASES)) {
    if (norm.includes(alias.toLowerCase())) {
      return { city: canonical, district: canonical, state: "", locality: "" };
    }
  }

  for (const loc of KNOWN_LOCATIONS) {
    if (loc.type === "city") {
      const re = new RegExp(`\\b${escapeRegex(loc.name.toLowerCase())}\\b`, "i");
      if (re.test(norm)) {
        return { city: loc.name, district: loc.name, state: loc.state, locality: "" };
      }
    }
  }

  for (const loc of KNOWN_LOCATIONS) {
    if (loc.type === "state") {
      const re = new RegExp(`\\b${escapeRegex(loc.name.toLowerCase())}\\b`, "i");
      if (re.test(norm)) {
        return { city: "", district: "", state: loc.name, locality: "" };
      }
    }
  }

  // Fallback locality / unknown city pattern: "in <Place>" or "<Place> mein/me"
  const inMatch = String(text || "").match(
    /(?:\bin\s+|\bnear\s+|\bat\s+)([a-zA-Z\u0900-\u097F][a-zA-Z\u0900-\u097F\s-]{2,28})(?=\s+(?:under|below|within|for|with|on|budget|mein|me|ke|ka)\b|$|[,.!?])/i
  );
  if (inMatch?.[1]) {
    const candidate = inMatch[1].trim();
    if (!/^(my|our|the|this|wedding|birthday|event|budget|patna|india)$/i.test(candidate)) {
      return { city: candidate, district: candidate, state: "", locality: "" };
    }
  }

  const meinMatch = String(text || "").match(
    /\b([a-zA-Z\u0900-\u097F][a-zA-Z\u0900-\u097F\s-]{2,26})\s+(?:mein|me|ke\s+paas|में|के\s+पास)\b/i
  );
  if (meinMatch?.[1]) {
    const candidate = meinMatch[1].trim();
    const isEnglishVerbBeforeMe = /^(show|tell|give|help|send|find|suggest|recommend|plan|let|get|book|guide|assist|call|contact|update|remind|for|with|about)$/i.test(candidate);
    if (!isEnglishVerbBeforeMe && !/^(my|our|the|this|wedding|birthday|shaadi|shadi|event|budget|kam|sasta|india)$/i.test(candidate)) {
      return { city: candidate, district: candidate, state: "", locality: "" };
    }
  }

  return { city: "", district: "", state: "", locality: "" };
}

/**
 * Extracts effective price, range, and pricing unit across polymorphic BEPLANR Item fields.
 */
export function extractEffectiveItemPricing(item, categorySlug = "") {
  const unitInfo = CATEGORY_PRICING_UNITS[categorySlug] || { unit: "per booking", short: "booking" };
  const pkgValues = [];
  for (const bag of [item?.photographyPackages, item?.mehandiPackages]) {
    if (!bag) continue;
    for (const key of PACKAGE_KEYS) {
      const p = Number(bag?.[key]?.price) || 0;
      if (p > 0) pkgValues.push(p);
    }
  }
  if (pkgValues.length > 0) {
    const min = Math.min(...pkgValues);
    const max = Math.max(...pkgValues);
    return {
      startingPrice: min,
      maxPackagePrice: max,
      priceRangeLabel:
        min === max
          ? `₹${min.toLocaleString("en-IN")}`
          : `₹${min.toLocaleString("en-IN")} – ₹${max.toLocaleString("en-IN")}`,
      priceUnit: unitInfo.unit,
      isPriceOnRequest: false,
    };
  }

  const candidates = [
    { val: Number(item?.rentalPrice) || 0, unit: "per day" },
    { val: Number(item?.pricePerPlateVeg) || 0, unit: "per veg plate" },
    { val: Number(item?.pricePerPlateNonVeg) || 0, unit: "per non-veg plate" },
    { val: Number(item?.thaliConfig?.fullPlatePrice) || 0, unit: "per plate" },
    { val: Number(item?.startersConfig?.price) || 0, unit: "per starter" },
    { val: Number(item?.price) || 0, unit: unitInfo.unit },
  ].filter((c) => c.val > 0);

  if (candidates.length === 0) {
    return {
      startingPrice: 0,
      maxPackagePrice: 0,
      priceRangeLabel: "Price on Request",
      priceUnit: unitInfo.unit,
      isPriceOnRequest: true,
    };
  }

  const primary = candidates[0];
  return {
    startingPrice: primary.val,
    maxPackagePrice: Math.max(...candidates.map((c) => c.val)),
    priceRangeLabel: `₹${primary.val.toLocaleString("en-IN")} ${primary.unit}`,
    priceUnit: primary.unit,
    isPriceOnRequest: false,
  };
}

function buildAvailabilitySummary(doc, eventDate = "") {
  const unavailableDates = Array.isArray(doc?.unavailableDates) ? doc.unavailableDates : [];
  const bookedDates = Array.isArray(doc?.bookedDates) ? doc.bookedDates : [];
  const cleanDate = String(eventDate || "").trim();

  if (doc?.availabilityStatus && doc.availabilityStatus !== "available") {
    return {
      status: "unavailable",
      note: "Currently marked unavailable by provider",
      verifiedAvailable: false,
    };
  }

  if (cleanDate && (unavailableDates.includes(cleanDate) || bookedDates.includes(cleanDate))) {
    return {
      status: "unavailable_for_date",
      note: `Marked unavailable/booked on ${cleanDate}`,
      verifiedAvailable: false,
    };
  }

  if (unavailableDates.length > 0 || bookedDates.length > 0 || doc?.availabilityStatus === "available") {
    return {
      status: "schedule_open",
      note: cleanDate
        ? `No conflict on ${cleanDate} in calendar (confirm final booking with vendor)`
        : "Schedule active (confirm exact date with vendor)",
      verifiedAvailable: true,
    };
  }

  return {
    status: "unverified",
    note: "Availability unverified — send enquiry to confirm date",
    verifiedAvailable: false,
  };
}

export function normalizeVendorCardFromItem(item, { eventDate = "" } = {}) {
  const catSlug = String(item?.category?.slug || "").trim();
  const catName = String(item?.category?.name || catSlug || "Wedding Service").trim();
  const pricing = extractEffectiveItemPricing(item, catSlug);
  const vendorUser = item?.vendor && typeof item.vendor === "object" ? item.vendor : null;
  const vendorApproved = Boolean(
    vendorUser?.vendorProfile?.approved ||
      vendorUser?.vendorProfile?.verificationStatus === "approved"
  );
  const isVenue = catSlug === "venues" || Boolean(item?.venueType);
  const isHotel = catSlug === "hotels";
  const imageUrl =
    (Array.isArray(item?.images) && item.images[0]) ||
    item?.albums?.[0]?.coverImage ||
    "/images/categories/venues.webp";
  const portfolioCount =
    (Array.isArray(item?.images) ? item.images.length : 0) +
    (Array.isArray(item?.albums) ? item.albums.length : 0) +
    (Array.isArray(item?.videos) ? item.videos.length : 0) +
    (Array.isArray(vendorUser?.vendorProfile?.portfolio)
      ? vendorUser.vendorProfile.portfolio.length
      : 0);

  const avail = buildAvailabilitySummary(item, eventDate);
  const shortDesc = String(item?.about || item?.description || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);

  return stripSensitiveVendorFields({
    id: String(item._id),
    source: "item",
    name: String(item.title || vendorUser?.vendorProfile?.businessName || "BEPLANR Vendor").trim(),
    businessName: String(vendorUser?.vendorProfile?.businessName || item.title || "").trim(),
    categoryName: catName,
    categorySlug: catSlug,
    image: imageUrl,
    city: String(item.city || "").trim(),
    locality: String(item.locality || "").trim(),
    state: String(item.state || "").trim(),
    locationLabel: [item.locality, item.city, item.state].filter(Boolean).join(", ") || "India",
    startingPrice: pricing.startingPrice,
    maxPackagePrice: pricing.maxPackagePrice,
    priceRangeLabel: pricing.priceRangeLabel,
    priceUnit: pricing.priceUnit,
    isPriceOnRequest: pricing.isPriceOnRequest,
    mrp: Number(item.mrp) || 0,
    discountPercent: Number(item.discountPercent) || 0,
    rating: Number(item.rating) || 0,
    reviewsCount: Number(item.reviewsCount) || 0,
    guestCapacity: Number(item.guestCapacity || item.capacity || 0),
    roomCount: Number(item.roomCount || 0),
    verified: vendorApproved,
    featured: Boolean(item.featured),
    portfolioCount,
    hasPortfolio: portfolioCount > 0,
    shortDescription: shortDesc,
    servicesOffered: [
      ...(Array.isArray(item.mainCategories) ? item.mainCategories : []),
      ...(Array.isArray(item.subcategories) ? item.subcategories : []),
      ...(Array.isArray(item.venueFeatures) ? item.venueFeatures.slice(0, 4) : []),
    ].slice(0, 6),
    availabilityStatus: avail.status,
    availabilityNote: avail.note,
    verifiedAvailable: avail.verifiedAvailable,
    profileUrl: isVenue ? `/venue_details/${item._id}` : `/product/${item._id}`,
    supportsEnquiry: true,
    supportsDirectBooking: Boolean(!isHotel && pricing.startingPrice > 0),
  });
}

export function normalizeVendorCardFromHomeSetup(service) {
  const vendorUser = service?.vendor && typeof service.vendor === "object" ? service.vendor : null;
  const approved = Boolean(
    vendorUser?.vendorProfile?.approved &&
      vendorUser?.vendorProfile?.verificationStatus === "approved"
  );
  const price = Number(service?.startingPrice) || 0;
  const cityList = Array.isArray(service?.serviceLocations) ? service.serviceLocations : [];
  const primaryCity = cityList[0] || vendorUser?.vendorProfile?.city || "";
  const imageUrl =
    (Array.isArray(service?.images) && service.images[0]) ||
    service?.profile?.categoryCovers?.[service.mainCategory] ||
    "/images/categories/venues.webp";

  return stripSensitiveVendorFields({
    id: String(service._id),
    source: "home_setup",
    name: String(service.name || vendorUser?.vendorProfile?.businessName || "Home Setup Service").trim(),
    businessName: String(vendorUser?.vendorProfile?.businessName || vendorUser?.name || "").trim(),
    categoryName: `${service.mainCategory || "Home Setup"} · ${service.subcategory || "Package"}`,
    categorySlug: "home-setup-pandal-tent-dj",
    image: imageUrl,
    city: primaryCity,
    locality: "",
    state: vendorUser?.vendorProfile?.state || "",
    locationLabel: cityList.length > 0 ? cityList.slice(0, 3).join(", ") : primaryCity || "India",
    startingPrice: price,
    maxPackagePrice: price,
    priceRangeLabel:
      price > 0
        ? `₹${price.toLocaleString("en-IN")} (${String(service.pricingModel || "per_event").replace("_", " ")})`
        : "Custom Quotation",
    priceUnit: String(service.pricingModel || "per_event").replace("_", " "),
    isPriceOnRequest: price <= 0,
    mrp: 0,
    discountPercent: 0,
    rating: 0,
    reviewsCount: 0,
    guestCapacity: 0,
    roomCount: 0,
    verified: approved,
    featured: false,
    portfolioCount: Array.isArray(service?.images) ? service.images.length : 0,
    hasPortfolio: Array.isArray(service?.images) && service.images.length > 0,
    shortDescription: String(service.shortDescription || service.description || "").slice(0, 180),
    servicesOffered: [service.mainCategory, service.subcategory].filter(Boolean),
    availabilityStatus: service?.isAvailable ? "schedule_open" : "unavailable",
    availabilityNote: service?.isAvailable
      ? "Marked available — confirm event date with vendor"
      : "Currently unavailable",
    verifiedAvailable: Boolean(service?.isAvailable),
    profileUrl: "/categories/home-setup-pandal-tent-dj",
    supportsEnquiry: false,
    supportsDirectBooking: false,
  });
}

export function normalizeVendorCardFromVehicle(vehicle, { eventDate = "" } = {}) {
  const perDay = Number(vehicle?.rentalPricing?.pricePerDay) || 0;
  const baseTrip =
    Number(vehicle?.transportPricing?.baseTripPrice) ||
    Number(vehicle?.normalPricing?.baseTripPrice) ||
    0;
  const price = perDay > 0 ? perDay : baseTrip;
  const unit = perDay > 0 ? "per day" : baseTrip > 0 ? "base trip" : "on request";
  const avail = buildAvailabilitySummary(vehicle, eventDate);

  return stripSensitiveVendorFields({
    id: String(vehicle._id),
    source: "vehicle",
    name: `${vehicle.brand || ""} ${vehicle.model || ""} (${vehicle.name || vehicle.vehicleType || "Vehicle"})`
      .replace(/\s+/g, " ")
      .trim(),
    businessName: String(vehicle.name || vehicle.brand || "").trim(),
    categoryName: `Transport · ${vehicle.vehicleType || "Wedding Vehicle"}`,
    categorySlug: "transport-car-bus-auto",
    image:
      (Array.isArray(vehicle?.images) && vehicle.images[0]) || "/images/categories/venues.webp",
    city: String(vehicle.city || "").trim(),
    locality: String(vehicle.pickupLocation || "").trim(),
    state: "",
    locationLabel:
      [vehicle.pickupLocation, vehicle.city].filter(Boolean).join(", ") || "India",
    startingPrice: price,
    maxPackagePrice: price,
    priceRangeLabel: price > 0 ? `₹${price.toLocaleString("en-IN")} ${unit}` : "Quote on Request",
    priceUnit: unit,
    isPriceOnRequest: price <= 0,
    mrp: 0,
    discountPercent: 0,
    rating: 0,
    reviewsCount: 0,
    guestCapacity: Number(vehicle.seatingCapacity) || 0,
    roomCount: 0,
    verified: vehicle?.verificationStatus === "verified",
    featured: Boolean(vehicle?.featured),
    portfolioCount: Array.isArray(vehicle?.images) ? vehicle.images.length : 0,
    hasPortfolio: Array.isArray(vehicle?.images) && vehicle.images.length > 0,
    shortDescription: String(vehicle.description || "").slice(0, 180),
    servicesOffered: Array.isArray(vehicle.supportedServices) ? vehicle.supportedServices : [],
    availabilityStatus: avail.status,
    availabilityNote: avail.note,
    verifiedAvailable: avail.verifiedAvailable,
    profileUrl: `/vehicles/${vehicle._id}`,
    supportsEnquiry: false,
    supportsDirectBooking: Boolean(price > 0),
  });
}

/**
 * Deterministic scoring across rating, reviews, location relevance, budget fit, portfolio, and verification.
 */
export function scoreAndRankVendors(vendors = [], criteria = {}) {
  const targetCity = normalizeSearchText(criteria.city || criteria.district || "");
  const targetLocality = normalizeSearchText(criteria.locality || "");
  const maxPrice = Number(criteria.maxPrice) || 0;
  const sortBy = criteria.sortBy || "relevance";
  const wantAffordable = Boolean(criteria.wantAffordable);
  const wantBest = Boolean(criteria.wantBest);

  const scored = vendors.map((v) => {
    let score = 0;
    const matchReasons = [];

    const vCity = normalizeSearchText(v.city);
    const vLocality = normalizeSearchText(v.locality);
    const vLocLabel = normalizeSearchText(v.locationLabel);

    if (targetLocality && (vLocality.includes(targetLocality) || vLocLabel.includes(targetLocality))) {
      score += 32;
      matchReasons.push(`Located in ${v.locality || criteria.locality}`);
    } else if (targetCity && (vCity.includes(targetCity) || vLocLabel.includes(targetCity))) {
      score += 24;
      matchReasons.push(`Serves ${v.city || criteria.city}`);
    }

    if (v.rating > 0) {
      const reviewConfidence = Math.min(1, (v.reviewsCount || 0) / 5);
      score += v.rating * 5 * (0.5 + 0.5 * reviewConfidence);
      if (v.rating >= 4) {
        matchReasons.push(`Rated ${v.rating.toFixed(1)}★ (${v.reviewsCount} reviews)`);
      }
    }

    if (maxPrice > 0 && v.startingPrice > 0) {
      if (v.startingPrice <= maxPrice) {
        score += 18;
        matchReasons.push(`Within budget (from ₹${v.startingPrice.toLocaleString("en-IN")})`);
      } else {
        score -= 22;
      }
    } else if (v.startingPrice > 0) {
      score += 4;
    }

    if (v.verified) {
      score += 8;
      matchReasons.push("Verified BEPLANR provider");
    }
    if (v.hasPortfolio) {
      score += Math.min(6, v.portfolioCount);
    }
    if (v.featured) score += 3;
    if (v.availabilityStatus === "unavailable" || v.availabilityStatus === "unavailable_for_date") {
      score -= 30;
    }
    if (wantAffordable && v.startingPrice > 0) {
      score += Math.max(0, 12 - Math.floor(v.startingPrice / 15000));
    }
    if (wantBest && v.rating > 0) {
      score += v.rating * 4;
    }

    return {
      ...v,
      relevanceScore: Math.round(score * 10) / 10,
      matchReasons,
    };
  });

  scored.sort((a, b) => {
    if (sortBy === "rating") {
      return b.rating - a.rating || b.reviewsCount - a.reviewsCount || b.relevanceScore - a.relevanceScore;
    }
    if (sortBy === "priceAsc") {
      const pa = a.startingPrice > 0 ? a.startingPrice : Number.MAX_SAFE_INTEGER;
      const pb = b.startingPrice > 0 ? b.startingPrice : Number.MAX_SAFE_INTEGER;
      return pa - pb || b.rating - a.rating;
    }
    if (sortBy === "priceDesc") {
      return b.startingPrice - a.startingPrice || b.rating - a.rating;
    }
    return b.relevanceScore - a.relevanceScore || b.rating - a.rating;
  });

  return scored;
}

async function resolveCategoryObjectIds(categorySlugOrInput) {
  if (!categorySlugOrInput) return [];
  const resolved = resolveCategorySlug(categorySlugOrInput);
  const orConditions = [{ slug: resolved }, { slug: categorySlugOrInput }];
  if (resolved === "photographer-videographer") {
    orConditions.push({ slug: "photography" }, { slug: "photography-video" }, { name: /photograph/i });
  }
  if (resolved === "music-dance" || resolved === "orchestra-live-band") {
    orConditions.push({ slug: "music-singers" }, { name: /music|singer|orchestra/i });
  }
  if (resolved === "food-catering") {
    orConditions.push({ name: /cater|food/i });
  }
  const cats = await Category.find({ $or: orConditions }).select("_id slug name").lean();
  return cats;
}

/**
 * Searches across real BEPLANR MongoDB collections (Item, HomeSetupService, Vehicle) with Review reconciliation.
 */
export async function searchUnifiedVendors(params = {}) {
  const {
    query = "",
    city = "",
    district = "",
    locality = "",
    category = "",
    minPrice,
    maxPrice,
    minGuests = 0,
    minRating = 0,
    eventDate = "",
    verifiedOnly = false,
    sortBy = "relevance",
    limit = 8,
  } = params;

  const detectedCats = category ? [resolveCategorySlug(category)] : detectCategoriesFromQuery(query);
  const wantAffordable =
    /\b(affordable|cheap|budget|low\s*cost|sasta|saste|kam\s*budget)\b/i.test(query) ||
    /(?:सस्ता|सस्ते|कम\s*बजट)/.test(query);
  const wantBest =
    /\b(best|top|highest\s*rated|famous|popular|number\s*one|shreshth)\b/i.test(query) ||
    /(?:अच्छा|बेस्ट|टॉप)/.test(query);
  const effectiveSort =
    sortBy && sortBy !== "relevance"
      ? sortBy
      : wantBest
      ? "rating"
      : wantAffordable
      ? "priceAsc"
      : "relevance";

  const locRegex = (city || district) ? buildDistrictRegex(city || district) : null;
  const localityRegex = locality ? new RegExp(escapeRegex(locality), "i") : null;

  const itemQuery = { active: true };
  const andConds = [];

  if (detectedCats.length > 0) {
    const catDocs = (
      await Promise.all(detectedCats.map((slug) => resolveCategoryObjectIds(slug)))
    ).flat();
    const catIds = Array.from(new Set(catDocs.map((c) => String(c._id)))).map(
      (id) => new mongoose.Types.ObjectId(id)
    );
    if (catIds.length > 0) {
      itemQuery.category = catIds.length === 1 ? catIds[0] : { $in: catIds };
    } else if (!detectedCats.includes("home-setup-pandal-tent-dj") && !detectedCats.includes("transport-car-bus-auto")) {
      itemQuery.category = { $in: [] };
    }
  }

  if (locRegex) {
    andConds.push({
      $or: [{ city: locRegex }, { state: locRegex }, { locality: locRegex }],
    });
  }
  if (localityRegex) {
    andConds.push({ $or: [{ locality: localityRegex }, { address: localityRegex }] });
  }
  if (Number(minGuests) > 0) {
    andConds.push({
      $or: [{ guestCapacity: { $gte: Number(minGuests) } }, { capacity: { $gte: Number(minGuests) } }],
    });
  }
  if (Number(minRating) > 0) {
    andConds.push({ rating: { $gte: Number(minRating) } });
  }
  if (query && detectedCats.length === 0 && !city && !district && !locality) {
    const qRe = new RegExp(escapeRegex(query.trim().slice(0, 60)), "i");
    andConds.push({
      $or: [
        { title: qRe },
        { city: qRe },
        { locality: qRe },
        { about: qRe },
        { mainCategories: qRe },
        { subcategories: qRe },
      ],
    });
  }
  if (andConds.length > 0) {
    itemQuery.$and = andConds;
  }

  const shouldQueryItems =
    detectedCats.length === 0 ||
    detectedCats.some((c) => c !== "transport-car-bus-auto");
  const shouldQueryHomeSetup =
    detectedCats.includes("home-setup-pandal-tent-dj") ||
    /\b(tent|pandal|shamiyana|dj|sound|lighting|chair|sofa|home setup|पंडाल|टेंट)\b/i.test(query);
  const shouldQueryVehicles =
    detectedCats.includes("transport-car-bus-auto") ||
    /\b(car|bus|vehicle|gaadi|cab|suv|baraat|गाड़ी|कार|बस)\b/i.test(query);

  const [rawItems, rawHomeSetup, rawVehicles] = await Promise.all([
    shouldQueryItems
      ? Item.find(itemQuery)
          .select(
            "title slug category vendor about description images albums videos price mrp discountPercent rentalPrice pricePerPlateVeg pricePerPlateNonVeg thaliConfig startersConfig photographyPackages mehandiPackages city state locality venueType guestCapacity capacity roomCount mainCategories subcategories venueFeatures rating reviewsCount unavailableDates bookedDates featured active"
          )
          .populate("category", "name slug icon")
          .populate(
            "vendor",
            "name vendorProfile.businessName vendorProfile.approved vendorProfile.verificationStatus vendorProfile.city vendorProfile.state vendorProfile.portfolio"
          )
          .limit(36)
          .lean()
      : [],
    shouldQueryHomeSetup
      ? HomeSetupService.find({
          status: "published",
          isAvailable: true,
          active: true,
          ...(locRegex ? { serviceLocations: locRegex } : {}),
        })
          .populate(
            "vendor",
            "name vendorProfile.businessName vendorProfile.approved vendorProfile.verificationStatus vendorProfile.city vendorProfile.state"
          )
          .populate("profile", "categoryCovers")
          .limit(20)
          .lean()
      : [],
    shouldQueryVehicles
      ? Vehicle.find({
          active: true,
          availabilityStatus: "available",
          ...(locRegex
            ? { $or: [{ city: locRegex }, { serviceArea: locRegex }, { serviceAreas: locRegex }, { pickupLocation: locRegex }] }
            : {}),
        })
          .select(
            "name brand model vehicleType supportedServices seatingCapacity fuelType transmission images description features city pickupLocation serviceArea serviceAreas rentalPricing transportPricing normalPricing availabilityStatus unavailableDates bookedDates verificationStatus featured active"
          )
          .limit(20)
          .lean()
      : [],
  ]);

  // Reconcile actual Review ratings/counts on fetched Items
  let itemsWithReviews = rawItems;
  if (rawItems.length > 0) {
    const itemIds = rawItems.map((it) => it._id);
    const stats = await Review.aggregate([
      { $match: { item: { $in: itemIds } } },
      { $group: { _id: "$item", count: { $sum: 1 }, avg: { $avg: "$rating" } } },
    ]);
    const statsMap = new Map(
      stats.map((row) => [
        String(row._id),
        {
          reviewsCount: row.count || 0,
          rating: row.count > 0 ? Math.round((row.avg || 0) * 10) / 10 : 0,
        },
      ])
    );
    itemsWithReviews = rawItems.map((it) => {
      const actual = statsMap.get(String(it._id)) || { reviewsCount: 0, rating: 0 };
      return { ...it, rating: actual.rating, reviewsCount: actual.reviewsCount };
    });
  }

  let normalized = [
    ...itemsWithReviews.map((it) => normalizeVendorCardFromItem(it, { eventDate })),
    ...rawHomeSetup
      .filter((s) => s.vendor?.vendorProfile?.approved)
      .map((s) => normalizeVendorCardFromHomeSetup(s)),
    ...rawVehicles.map((v) => normalizeVendorCardFromVehicle(v, { eventDate })),
  ];

  // Enforce budget/min-price/rating/verified filters uniformly across all 3 data sources
  if (verifiedOnly) {
    normalized = normalized.filter((v) => v.verified);
  }
  if (Number(minRating) > 0) {
    normalized = normalized.filter((v) => v.rating >= Number(minRating));
  }
  if (Number(minPrice) > 0) {
    normalized = normalized.filter((v) => v.startingPrice >= Number(minPrice));
  }
  if (Number(maxPrice) > 0) {
    normalized = normalized.filter((v) => v.startingPrice > 0 && v.startingPrice <= Number(maxPrice));
  }

  const ranked = scoreAndRankVendors(normalized, {
    city: city || district,
    locality,
    maxPrice,
    sortBy: effectiveSort,
    wantAffordable,
    wantBest,
  });

  return {
    vendors: ranked.slice(0, limit),
    totalMatched: ranked.length,
    appliedFilters: {
      categories: detectedCats,
      city: city || district || "",
      locality: locality || "",
      maxPrice: Number(maxPrice) || 0,
      minPrice: Number(minPrice) || 0,
      minGuests: Number(minGuests) || 0,
      eventDate: eventDate || "",
      sortBy: effectiveSort,
    },
  };
}

/**
 * Fetches 2-4 verified vendor records side-by-side for factual comparison.
 */
export async function compareVendorsByIds(vendorRefs = [], { eventDate = "" } = {}) {
  const normalizedRefs = vendorRefs.map((ref) => {
    if (typeof ref === "string") {
      if (ref.includes(":")) {
        const [source, id] = ref.split(":");
        return { source, id };
      }
      return { source: "item", id: ref };
    }
    return { source: ref.source || "item", id: ref.id };
  });

  const validRefs = normalizedRefs.filter((r) => mongoose.Types.ObjectId.isValid(r.id));
  if (validRefs.length === 0) return [];

  const itemIds = validRefs.filter((r) => r.source === "item").map((r) => new mongoose.Types.ObjectId(r.id));
  const homeIds = validRefs.filter((r) => r.source === "home_setup").map((r) => new mongoose.Types.ObjectId(r.id));
  const vehicleIds = validRefs.filter((r) => r.source === "vehicle").map((r) => new mongoose.Types.ObjectId(r.id));

  const [items, homeServices, vehicles] = await Promise.all([
    itemIds.length > 0
      ? Item.find({ _id: { $in: itemIds }, active: true })
          .select(
            "title slug category vendor about description images albums videos price mrp discountPercent rentalPrice pricePerPlateVeg pricePerPlateNonVeg thaliConfig startersConfig photographyPackages mehandiPackages city state locality venueType guestCapacity capacity roomCount mainCategories subcategories venueFeatures unavailableDates bookedDates featured"
          )
          .populate("category", "name slug")
          .populate(
            "vendor",
            "name vendorProfile.businessName vendorProfile.approved vendorProfile.verificationStatus vendorProfile.city vendorProfile.state vendorProfile.portfolio"
          )
          .lean()
      : [],
    homeIds.length > 0
      ? HomeSetupService.find({ _id: { $in: homeIds }, active: true })
          .populate("vendor", "name vendorProfile.businessName vendorProfile.approved vendorProfile.verificationStatus vendorProfile.city vendorProfile.state")
          .populate("profile", "categoryCovers")
          .lean()
      : [],
    vehicleIds.length > 0
      ? Vehicle.find({ _id: { $in: vehicleIds }, active: true })
          .select(
            "name brand model vehicleType supportedServices seatingCapacity images description features city pickupLocation rentalPricing transportPricing normalPricing availabilityStatus unavailableDates bookedDates verificationStatus featured"
          )
          .lean()
      : [],
  ]);

  let reconciledItems = items;
  if (items.length > 0) {
    const stats = await Review.aggregate([
      { $match: { item: { $in: items.map((i) => i._id) } } },
      { $group: { _id: "$item", count: { $sum: 1 }, avg: { $avg: "$rating" } } },
    ]);
    const statsMap = new Map(
      stats.map((row) => [
        String(row._id),
        {
          reviewsCount: row.count || 0,
          rating: row.count > 0 ? Math.round((row.avg || 0) * 10) / 10 : 0,
        },
      ])
    );
    reconciledItems = items.map((it) => ({
      ...it,
      ...(statsMap.get(String(it._id)) || { reviewsCount: 0, rating: 0 }),
    }));
  }

  return [
    ...reconciledItems.map((it) => normalizeVendorCardFromItem(it, { eventDate })),
    ...homeServices.map((s) => normalizeVendorCardFromHomeSetup(s)),
    ...vehicles.map((v) => normalizeVendorCardFromVehicle(v, { eventDate })),
  ];
}
