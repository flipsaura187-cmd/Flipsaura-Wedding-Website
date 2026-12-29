import { dbConnect } from "../lib/db.js";
import Item from "../models/Item.js";
import Category from "../models/Category.js";
import User from "../models/User.js";
import Room from "../models/Room.js";
import Review from "../models/Review.js";
import { getCurrentUser } from "../middleware/auth.js";
import { autoLinkAdminServicesToVendor } from "./authController.js";
import { resolveCategorySlug } from "./categoryController.js";
import { normalizeHotelPaymentConfig } from "../lib/hotelPaymentPolicy.js";
import { getItemScheduleData, getMusicItemAvailabilityData, getTodayIsoDate } from "../lib/musicAvailability.js";
import { findHotelsNearLocation, reverseGeocodeCoordinates } from "../lib/hotelNearMe.js";
import { validateItemImagePayload } from "../lib/imageUrlValidation.js";
import {
  cacheGetJSON,
  cacheSetJSON,
  hashQuery,
  invalidateItemCache,
  invalidateRoomCache,
} from "../lib/redis.js";

const PHOTOGRAPHY_PACKAGE_KEYS = ["basic", "standard", "premium", "luxury"];
const PHOTOGRAPHY_PACKAGE_PRICE_FIELDS = PHOTOGRAPHY_PACKAGE_KEYS.map(
  (tier) => `photographyPackages.${tier}.price`
);

const EFFECTIVE_PRICE_FIELDS = [
  "price",
  "rentalPrice",
  "pricePerPlateVeg",
  "pricePerPlateNonVeg",
  ...PHOTOGRAPHY_PACKAGE_PRICE_FIELDS,
  "mehandiPackages.basic.price",
  "mehandiPackages.standard.price",
  "mehandiPackages.premium.price",
  "mehandiPackages.luxury.price",
];

function getPhotographyPackagePrices(item) {
  if (!item?.photographyPackages) return [];
  return PHOTOGRAPHY_PACKAGE_KEYS.map((tier) => Number(item.photographyPackages?.[tier]?.price) || 0).filter(
    (price) => price > 0
  );
}

async function findCategoriesByResolvedSlug(slug, rawSlug) {
  const normalizedRaw = String(rawSlug || "").toLowerCase().trim();
  const isUnifiedMusicSingers =
    slug === "orchestra-live-band" ||
    slug === "music-dance" ||
    normalizedRaw === "music-singers" ||
    normalizedRaw === "music-and-singers" ||
    normalizedRaw === "live-singers";

  const orConditions = [
    { slug },
    ...(rawSlug && rawSlug !== slug ? [{ slug: rawSlug }] : []),
  ];
  if (slug === "photographer-videographer") {
    orConditions.push(
      { slug: "photography" },
      { slug: "photography-video" },
      { name: /photograph/i }
    );
  }
  if (isUnifiedMusicSingers) {
    orConditions.push(
      { slug: "orchestra-live-band" },
      { slug: "music-dance" },
      { slug: "music-singers" },
      { name: /music|singer|orchestra|live band/i }
    );
  }
  return Category.find({ $or: orConditions }).lean();
}

function getEffectivePhotographyPrice(item) {
  const packagePrices = getPhotographyPackagePrices(item);
  if (packagePrices.length > 0) {
    return Math.min(...packagePrices);
  }
  const basePrice = Number(item?.price) || 0;
  return basePrice > 0 ? basePrice : 0;
}

function buildPriceRangeCondition(minPrice, maxPrice, categorySlug = "") {
  const hasMin = !Number.isNaN(minPrice);
  const hasMax = !Number.isNaN(maxPrice);
  if (!hasMin && !hasMax) return null;

  const cond = {};
  if (hasMin) cond.$gte = minPrice;
  if (hasMax) cond.$lte = maxPrice;
  const rangedCond = hasMin ? cond : { $gt: 0, ...cond };

  // For photographer-videographer listings, match configured package prices first and fall back to base price only when no positive package prices exist.
  if (categorySlug === "photographer-videographer") {
    return {
      $or: [
        ...PHOTOGRAPHY_PACKAGE_PRICE_FIELDS.map((field) => ({
          [field]: hasMin ? cond : { $gt: 0, ...cond },
        })),
        {
          $and: [
            {
              $nor: PHOTOGRAPHY_PACKAGE_PRICE_FIELDS.map((field) => ({
                [field]: { $gt: 0 },
              })),
            },
            { price: rangedCond },
          ],
        },
      ],
    };
  }

  return {
    $or: EFFECTIVE_PRICE_FIELDS.map((field) => ({
      [field]: rangedCond,
    })),
  };
}

async function reconcileItemReviewStats(items) {
  if (!Array.isArray(items) || items.length === 0) return items;
  const itemIds = items.map((it) => it?._id).filter(Boolean);
  if (itemIds.length === 0) return items;

  const stats = await Review.aggregate([
    { $match: { item: { $in: itemIds } } },
    {
      $group: {
        _id: "$item",
        count: { $sum: 1 },
        avg: { $avg: "$rating" },
      },
    },
  ]);

  const statsById = new Map(
    stats.map((row) => [
      String(row._id),
      {
        reviewsCount: row.count || 0,
        rating: row.count > 0 ? Math.round((row.avg || 0) * 10) / 10 : 0,
      },
    ])
  );

  return items.map((it) => {
    const actual = statsById.get(String(it._id)) || { reviewsCount: 0, rating: 0 };
    return {
      ...it,
      rating: actual.rating,
      reviewsCount: actual.reviewsCount,
    };
  });
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildDistrictRegex(district) {
  const trimmed = district.trim();
  const lower = trimmed.toLowerCase();
  if (lower === "aurangabad" || lower === "aurngabad") {
    return new RegExp("(aurangabad|aurngabad)", "i");
  }
  return new RegExp(escapeRegex(trimmed), "i");
}

export const CATEGORY_PRICING_UNITS = {
  hotels: { unit: "per room", label: "₹ / room", short: "room" },
  venues: { unit: "per day", label: "₹ / day", short: "day" },
  "home-setup-pandal-tent-dj": { unit: "per event", label: "₹ / event", short: "event" },
  "planning-decor": { unit: "per event", label: "₹ / event", short: "event" },
  "photographer-videographer": { unit: "per package", label: "₹ / package", short: "package" },
  "makeup-grooming": { unit: "per session", label: "₹ / session", short: "session" },
  "mehndi-services": { unit: "per person", label: "₹ / person", short: "person" },
  "music-dance": { unit: "per event", label: "₹ / event", short: "event" },
  "pandit-priest": { unit: "per ceremony", label: "₹ / ceremony", short: "ceremony" },
  "food-catering": { unit: "per plate", label: "₹ / plate", short: "plate" },
  "invites-gifts": { unit: "per piece", label: "₹ / piece", short: "piece" },
  "transport-car-bus-auto": { unit: "per day", label: "₹ / day", short: "day" },
  "virtual-planning": { unit: "per consultation", label: "₹ / consultation", short: "consultation" },
  "orchestra-live-band": { unit: "per event", label: "₹ / event", short: "event" },
};

export const INDIAN_STATES_DISTRICTS = {
  Bihar: [
    "Araria",
    "Arwal",
    "Aurangabad",
    "Banka",
    "Begusarai",
    "Bhagalpur",
    "Bhojpur",
    "Buxar",
    "Darbhanga",
    "Daudnagar",
    "Dehri on Sone",
    "East Champaran",
    "Gaya",
    "Gopalganj",
    "Jamui",
    "Jehanabad",
    "Kaimur",
    "Katihar",
    "Khagaria",
    "Kishanganj",
    "Lakhisarai",
    "Madhepura",
    "Madhubani",
    "Munger",
    "Muzaffarpur",
    "Nalanda",
    "Nawada",
    "Patna",
    "Purnia",
    "Rohtas",
    "Saharsa",
    "Samastipur",
    "Saran",
    "Sheikhpura",
    "Sheohar",
    "Sitamarhi",
    "Siwan",
    "Supaul",
    "Vaishali",
    "West Champaran",
  ],
  Jharkhand: [
    "Jamshedpur",
    "Ranchi",
    "Dhanbad",
    "Bokaro",
    "Deoghar",
    "Hazaribagh",
    "Giridih",
    "Ramgarh",
    "Dumka",
    "Chaibasa",
  ],
  Rajasthan: [
    "Jaipur",
    "Udaipur",
    "Jodhpur",
    "Kota",
    "Bikaner",
    "Ajmer",
    "Alwar",
    "Bhilwara",
    "Sikar",
    "Pali",
  ],
  "Uttar Pradesh": [
    "Varanasi",
    "Lucknow",
    "Noida",
    "Agra",
    "Kanpur",
    "Prayagraj",
    "Ghaziabad",
    "Gorakhpur",
    "Meerut",
    "Bareilly",
    "Aligarh",
    "Mathura",
    "Ayodhya",
  ],
  Delhi: [
    "Central Delhi",
    "New Delhi",
    "North Delhi",
    "South Delhi",
    "West Delhi",
    "East Delhi",
  ],
  "West Bengal": [
    "Kolkata",
    "Howrah",
    "Siliguri",
    "Durgapur",
    "Asansol",
    "Darjeeling",
  ],
  Maharashtra: [
    "Mumbai",
    "Pune",
    "Nagpur",
    "Nashik",
    "Thane",
    "Chhatrapati Sambhajinagar",
  ],
  Gujarat: ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Gandhinagar"],
  "Madhya Pradesh": ["Bhopal", "Indore", "Gwalior", "Jabalpur", "Ujjain"],
  Haryana: ["Gurugram", "Faridabad", "Panipat", "Ambala", "Karnal"],
  Punjab: ["Amritsar", "Ludhiana", "Jalandhar", "Patiala", "Mohali"],
  Karnataka: ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi", "Belagavi"],
  "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli"],
  Telangana: ["Hyderabad", "Warangal", "Nizamabad"],
  "Andhra Pradesh": ["Visakhapatnam", "Vijayawada", "Guntur", "Tirupati"],
  Odisha: ["Bhubaneswar", "Cuttack", "Rourkela", "Puri"],
  Uttarakhand: ["Dehradun", "Haridwar", "Rishikesh", "Nainital"],
  "Himachal Pradesh": ["Shimla", "Manali", "Dharamshala", "Kullu"],
  Goa: ["North Goa", "South Goa"],
  Assam: ["Guwahati", "Silchar", "Dibrugarh", "Jorhat"],
  Kerala: ["Kochi", "Thiruvananthapuram", "Kozhikode"],
};

export async function getItems(req, res) {
  const isPublicList = !req.query.isVendor;
  const cacheKey = isPublicList ? `items:list:${hashQuery(req.query)}` : null;

  if (isPublicList) {
    try {
      const cached = await cacheGetJSON(cacheKey);
      if (cached) {
        res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
        res.setHeader("X-Cache", "HIT");
        return res.json(cached);
      }
    } catch {
      // Fail open to DB
    }
  }

  await dbConnect();

  const page = Math.max(1, parseInt(req.query.page || "1", 10));
  const limit = Math.min(48, Math.max(1, parseInt(req.query.limit || "20", 10)));
  const skip = (page - 1) * limit;

  const q = { active: true };

  if (req.query.isVendor) {
    const user = await getCurrentUser(req);
    if (!user) {
      return res.status(401).json({ ok: false, error: "Unauthorized" });
    }

    const cleanPhone = (user.phone || "").replace(/\D/g, "").slice(-10);

    // If user has unlinked matching items by phone, auto-link & promote to vendor (fast read-only check when already linked)
    if (cleanPhone.length >= 10) {
      await autoLinkAdminServicesToVendor({ _id: user.id, phone: user.phone });
      q.$or = [
        { vendor: user.id },
        { contactPhone: new RegExp(cleanPhone + "$") },
      ];
    } else {
      q.vendor = user.id;
    }

    if (user.role !== "vendor" && user.role !== "admin" && (!cleanPhone || cleanPhone.length < 10)) {
      return res.status(403).json({ ok: false, error: "Forbidden - Vendor account required" });
    }

    delete q.active; // Allow vendor to see both active and draft listings
  }

  let resolvedCategorySlug = "";
  if (req.query.category) {
    const rawSlug = req.query.category;
    const slug = resolveCategorySlug(rawSlug);
    resolvedCategorySlug = slug;
    const cats = await findCategoriesByResolvedSlug(slug, rawSlug);
    if (cats.length === 0) {
      const emptyPayload = { ok: true, data: { items: [], total: 0, page, totalPages: 0 } };
      if (isPublicList) {
        await cacheSetJSON(cacheKey, emptyPayload, 120);
        res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
        res.setHeader("X-Cache", "MISS");
      }
      return res.json(emptyPayload);
    }
    q.category = cats.length === 1 ? cats[0]._id : { $in: cats.map((c) => c._id) };
  }

  const andConditions = [];

  // Main Category / Catalogue Group filter (e.g. Tent & Pandal, Furniture & Seating)
  const mainCategoryQuery = (req.query.mainCategory || req.query.catalogueGroup || "").trim();
  if (mainCategoryQuery && mainCategoryQuery !== "all") {
    andConditions.push({
      mainCategories: new RegExp(`^${escapeRegex(mainCategoryQuery)}$`, "i"),
    });
  }

  // Subcategory filter (e.g. Waterproof Tent, VIP Sofa)
  const subcategoryQuery = (req.query.subcategory || "").trim();
  if (subcategoryQuery && subcategoryQuery !== "all") {
    andConditions.push({
      subcategories: new RegExp(`^${escapeRegex(subcategoryQuery)}$`, "i"),
    });
  }

  if (req.query.q?.trim()) {
    const rawQ = req.query.q.trim();
    const escapedQ = escapeRegex(rawQ);
    andConditions.push({
      $or: [
        { title: new RegExp(escapedQ, "i") },
        { city: new RegExp(escapedQ, "i") },
        { state: new RegExp(escapedQ, "i") },
        { about: new RegExp(escapedQ, "i") },
        { description: new RegExp(escapedQ, "i") },
        { mainCategories: new RegExp(escapedQ, "i") },
        { subcategories: new RegExp(escapedQ, "i") },
      ],
    });
  }

  const stateQuery = (req.query.state || "").trim();
  if (stateQuery) {
    const escapedState = escapeRegex(stateQuery);
    andConditions.push({
      $or: [
        { state: new RegExp(escapedState, "i") },
        { city: new RegExp(escapedState, "i") },
      ],
    });
  }

  const districtQuery = (req.query.district || req.query.city || "").trim();
  if (districtQuery) {
    const districtRegex = buildDistrictRegex(districtQuery);
    andConditions.push({
      $or: [
        { city: districtRegex },
        { state: districtRegex },
        { locality: districtRegex },
      ],
    });
  }

  // Locality filter
  const localityQuery = (req.query.locality || "").trim();
  if (localityQuery) {
    andConditions.push({
      locality: new RegExp(escapeRegex(localityQuery), "i"),
    });
  }

  // Venue Type filter (e.g. Banquet Halls, Marriage Garden / Lawns, Wedding Resorts, Small Function / Party Halls)
  const venueTypeQuery = (req.query.venueType || "").trim();
  if (venueTypeQuery && venueTypeQuery !== "all") {
    const types = venueTypeQuery.split(",").map((t) => t.trim()).filter(Boolean);
    if (types.length > 0) {
      andConditions.push({
        $or: types.map((t) => ({ venueType: new RegExp(`^${escapeRegex(t)}$`, "i") })),
      });
    }
  }

  // Space Types filter (e.g. Indoor, Outdoor, Poolside, Terrace)
  const spaceQuery = (req.query.space || req.query.spaceTypes || "").trim();
  if (spaceQuery && spaceQuery !== "all") {
    const spaces = spaceQuery.split(",").map((s) => s.trim()).filter(Boolean);
    if (spaces.length > 0) {
      andConditions.push({
        spaceTypes: { $in: spaces.map((s) => new RegExp(escapeRegex(s), "i")) },
      });
    }
  }

  // Features filter (e.g. In-house Catering, Decoration, Parking, etc.)
  const featuresQuery = (req.query.features || req.query.venueFeatures || "").trim();
  if (featuresQuery && featuresQuery !== "all") {
    const featuresList = featuresQuery.split(",").map((f) => f.trim()).filter(Boolean);
    for (const feat of featuresList) {
      const fRegex = new RegExp(escapeRegex(feat), "i");
      andConditions.push({
        $or: [
          { venueFeatures: fRegex },
          { "facilities.name": fRegex },
        ],
      });
    }
  }

  // Guest Capacity / No. of Guests filter
  const minGuests = parseInt(req.query.minGuests || req.query.guests, 10);
  const maxGuests = parseInt(req.query.maxGuests, 10);
  if (!Number.isNaN(minGuests) && minGuests > 0) {
    andConditions.push({
      $or: [
        { guestCapacity: { $gte: minGuests } },
        { capacity: { $gte: minGuests } },
      ],
    });
  }
  if (!Number.isNaN(maxGuests) && maxGuests > 0) {
    andConditions.push({
      $or: [
        { guestCapacity: { $lte: maxGuests, $gt: 0 } },
        { capacity: { $lte: maxGuests, $gt: 0 } },
      ],
    });
  }

  // Room Count filter
  const minRooms = parseInt(req.query.minRooms || req.query.roomCount, 10);
  if (!Number.isNaN(minRooms) && minRooms > 0) {
    andConditions.push({
      roomCount: { $gte: minRooms },
    });
  }

  // Price per Plate filter (food budget)
  const maxPricePerPlate = parseInt(req.query.maxPricePerPlate || req.query.pricePerPlate, 10);
  const minPricePerPlate = parseInt(req.query.minPricePerPlate, 10);
  if (!Number.isNaN(maxPricePerPlate) && maxPricePerPlate > 0) {
    andConditions.push({
      $or: [
        { pricePerPlateVeg: { $gt: 0, $lte: maxPricePerPlate } },
        { pricePerPlateNonVeg: { $gt: 0, $lte: maxPricePerPlate } },
      ],
    });
  }
  if (!Number.isNaN(minPricePerPlate) && minPricePerPlate > 0) {
    andConditions.push({
      $or: [
        { pricePerPlateVeg: { $gte: minPricePerPlate } },
        { pricePerPlateNonVeg: { $gte: minPricePerPlate } },
      ],
    });
  }

  // Rental Cost filter
  const minRental = parseInt(req.query.minRental, 10);
  const maxRental = parseInt(req.query.maxRental || req.query.rentalCost, 10);
  if (!Number.isNaN(minRental) && minRental > 0) {
    andConditions.push({
      $or: [
        { rentalPrice: { $gte: minRental } },
        { price: { $gte: minRental } },
      ],
    });
  }
  if (!Number.isNaN(maxRental) && maxRental > 0) {
    andConditions.push({
      $or: [
        { rentalPrice: { $gt: 0, $lte: maxRental } },
        { price: { $gt: 0, $lte: maxRental } },
      ],
    });
  }

  // Rating filter
  const minRating = parseFloat(req.query.minRating || req.query.rating);
  if (!Number.isNaN(minRating) && minRating > 0) {
    andConditions.push({
      rating: { $gte: minRating },
    });
  }

  if (andConditions.length > 0) {
    q.$and = (q.$and || []).concat(andConditions);
  }

  let minPrice = req.query.minPrice !== undefined && req.query.minPrice !== ""
    ? parseInt(req.query.minPrice, 10)
    : NaN;
  let maxPrice = req.query.maxPrice !== undefined && req.query.maxPrice !== ""
    ? parseInt(req.query.maxPrice, 10)
    : NaN;

  if (!Number.isNaN(minPrice)) minPrice = Math.max(0, minPrice);
  if (!Number.isNaN(maxPrice)) maxPrice = Math.max(0, maxPrice);

  // Return clean empty result if minPrice exceeds maxPrice
  if (!Number.isNaN(minPrice) && !Number.isNaN(maxPrice) && minPrice > maxPrice) {
    return res.json({
      ok: true,
      data: {
        items: [],
        total: 0,
        page,
        totalPages: 0,
        warning: "Minimum price cannot be greater than maximum price.",
      },
    });
  }

  const priceCondition = buildPriceRangeCondition(minPrice, maxPrice, resolvedCategorySlug);
  if (priceCondition) {
    q.$and = (q.$and || []).concat([priceCondition]);
  }

  const sortMap = {
    newest: { createdAt: -1 },
    priceAsc: { price: 1 },
    priceDesc: { price: -1 },
    rating: { rating: -1 },
  };

  const sortKey = req.query.sort;
  const nearCity = String(req.query.nearCity || "").trim();
  const nearLocality = String(req.query.nearLocality || "").trim();
  const isHotelNearMe =
    (resolvedCategorySlug === "hotels" || resolvedCategorySlug === "hotels-resorts") &&
    (Boolean(nearCity) || Boolean(nearLocality));

  if (isHotelNearMe) {
    const nearResult = await findHotelsNearLocation({
      baseQuery: q,
      nearCity,
      nearLocality,
      sortKey,
      page,
      limit,
    });
    const reconciledNear = await reconcileItemReviewStats(nearResult.items || []);
    const nearPayload = {
      ok: true,
      data: {
        items: reconciledNear,
        total: nearResult.total,
        page: nearResult.page,
        totalPages: nearResult.totalPages,
        nearMeMeta: nearResult.nearMeMeta,
      },
    };
    if (isPublicList) {
      await cacheSetJSON(cacheKey, nearPayload, 120);
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      res.setHeader("X-Cache", "MISS");
    }
    return res.json(nearPayload);
  }

  const usePhotographyPackageSort =
    (resolvedCategorySlug === "photographer-videographer" ||
      resolvedCategorySlug === "orchestra-live-band" ||
      resolvedCategorySlug === "music-dance") &&
    (sortKey === "priceAsc" || sortKey === "priceDesc");

  const [rawItems, total] = await Promise.all([
    usePhotographyPackageSort
      ? Item.aggregate([
          { $match: q },
          {
            $addFields: {
              _pkgPrices: {
                $filter: {
                  input: PHOTOGRAPHY_PACKAGE_PRICE_FIELDS.map((f) => `$${f}`),
                  as: "p",
                  cond: { $gt: [{ $ifNull: ["$$p", 0] }, 0] },
                },
              },
            },
          },
          {
            $addFields: {
              effectiveStartingPrice: {
                $cond: [
                  { $gt: [{ $size: "$_pkgPrices" }, 0] },
                  { $min: "$_pkgPrices" },
                  { $ifNull: ["$price", 0] },
                ],
              },
            },
          },
          { $sort: { effectiveStartingPrice: sortKey === "priceAsc" ? 1 : -1, createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
          { $project: { _pkgPrices: 0 } },
        ]).then((docs) =>
          Item.populate(docs, [
            { path: "category", select: "name slug icon" },
            {
              path: "vendor",
              select:
                "name businessName vendorProfile.businessName vendorProfile.approved vendorProfile.verificationStatus",
            },
          ])
        )
      : Item.find(q)
          .populate("category", "name slug icon")
          .populate(
            "vendor",
            "name businessName vendorProfile.businessName vendorProfile.approved vendorProfile.verificationStatus"
          )
          .sort(sortMap[sortKey] || sortMap.newest)
          .skip(skip)
          .limit(limit)
          .lean(),
    Item.countDocuments(q),
  ]);

  const reconciled = await reconcileItemReviewStats(rawItems);
  const items = reconciled.map((it) => {
    const catSlug = (it.category?.slug || resolvedCategorySlug || "").toLowerCase();
    const catName = (it.category?.name || "").toLowerCase();
    const isMusicCat =
      catSlug === "music-dance" ||
      catSlug === "orchestra-live-band" ||
      catSlug.includes("music") ||
      catSlug.includes("singer") ||
      catSlug.includes("orchestra") ||
      catName.includes("music") ||
      catName.includes("singer") ||
      catName.includes("orchestra");

    let out = it;
    if (isMusicCat && isPublicList) {
      out = { ...it };
      delete out.contactPhone;
      delete out.contactEmail;
      delete out.contactPerson;
    }

    if (catSlug === "photographer-videographer" || getPhotographyPackagePrices(out).length > 0) {
      return {
        ...out,
        startingPrice: getEffectivePhotographyPrice(out),
      };
    }
    return out;
  });

  const payload = { ok: true, data: { items, total, page, totalPages: Math.ceil(total / limit) } };
  if (isPublicList) {
    await cacheSetJSON(cacheKey, payload, 120);
    res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    res.setHeader("X-Cache", "MISS");
  }

  return res.json(payload);
}

export async function reverseGeocodeLocation(req, res) {
  const lat = req.query.lat ?? req.query.latitude;
  const lng = req.query.lng ?? req.query.lon ?? req.query.longitude;
  const result = await reverseGeocodeCoordinates(lat, lng);
  if (!result.ok) {
    return res.status(result.status || 400).json({ ok: false, error: result.error });
  }
  res.setHeader("Cache-Control", "no-store");
  return res.json({ ok: true, data: result.data });
}

export async function getFilterOptions(req, res) {
  const cacheKey = `filter-options:${hashQuery(req.query)}`;
  try {
    const cached = await cacheGetJSON(cacheKey);
    if (cached) {
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      res.setHeader("X-Cache", "HIT");
      return res.json(cached);
    }
  } catch {
    // Fail open to DB
  }

  await dbConnect();

  let categoryDoc = null;
  const catQuery = {};
  const rawSlug = (req.query.category || "").trim();
  const slug = resolveCategorySlug(rawSlug);

  if (rawSlug) {
    const cats = await findCategoriesByResolvedSlug(slug, rawSlug);
    categoryDoc = cats.find((c) => c.slug === slug) || cats[0] || null;
    if (cats.length === 0) {
      const emptyMeta = {
        ok: true,
        data: {
          category: null,
          pricingUnit: CATEGORY_PRICING_UNITS[slug] || {
            unit: "per booking",
            label: "₹ / booking",
            short: "booking",
          },
          priceBounds: { min: 0, max: 0 },
          states: [],
          venueFilterMeta: null,
        },
      };
      await cacheSetJSON(cacheKey, emptyMeta, 180);
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      res.setHeader("X-Cache", "MISS");
      return res.json(emptyMeta);
    }
    catQuery.category = cats.length === 1 ? cats[0]._id : { $in: cats.map((c) => c._id) };
  }

  const baseMatch = { active: true, ...catQuery };

  const [facetResult] = await Item.aggregate([
    { $match: baseMatch },
    {
      $facet: {
        priceStats: [
          {
            $group: {
              _id: null,
              minPrice: { $min: { $cond: [{ $gt: ["$price", 0] }, "$price", "$$REMOVE"] } },
              maxPrice: { $max: "$price" },
              total: { $sum: 1 },
            },
          },
        ],
        ...(slug === "photographer-videographer"
          ? {
              photographyPriceStats: [
                {
                  $project: {
                    _prices: {
                      $filter: {
                        input: PHOTOGRAPHY_PACKAGE_PRICE_FIELDS.map((f) => `$${f}`),
                        as: "p",
                        cond: { $gt: [{ $ifNull: ["$$p", 0] }, 0] },
                      },
                    },
                    price: 1,
                  },
                },
                {
                  $project: {
                    effectiveMin: {
                      $cond: [
                        { $gt: [{ $size: "$_prices" }, 0] },
                        { $min: "$_prices" },
                        { $cond: [{ $gt: ["$price", 0] }, "$price", null] },
                      ],
                    },
                    effectiveMax: {
                      $cond: [
                        { $gt: [{ $size: "$_prices" }, 0] },
                        { $max: "$_prices" },
                        { $cond: [{ $gt: ["$price", 0] }, "$price", null] },
                      ],
                    },
                  },
                },
                {
                  $group: {
                    _id: null,
                    minPrice: { $min: "$effectiveMin" },
                    maxPrice: { $max: "$effectiveMax" },
                  },
                },
              ],
            }
          : {}),
        locationCounts: [
          {
            $group: {
              _id: {
                state: { $ifNull: ["$state", ""] },
                city: { $ifNull: ["$city", ""] },
              },
              count: { $sum: 1 },
            },
          },
        ],
      },
    },
  ]);

  const priceStats = facetResult?.priceStats || [];
  const photographyPriceStats = facetResult?.photographyPriceStats || [];
  const locationCounts = facetResult?.locationCounts || [];

  const computedMinPrice = photographyPriceStats[0]?.minPrice ?? 0;
  const computedMaxPrice = photographyPriceStats[0]?.maxPrice ?? 0;

  // Aggregate states and districts present in active items
  const stateCounts = {};
  const districtCountsByState = {};

  for (const loc of locationCounts) {
    const rowCount = loc.count || 0;
    let s = (loc._id?.state || "").trim();
    const c = (loc._id?.city || "").trim();

    if (!s && c) {
      for (const [st, dists] of Object.entries(INDIAN_STATES_DISTRICTS)) {
        if (
          c.toLowerCase().includes(st.toLowerCase()) ||
          dists.some(d => c.toLowerCase().includes(d.toLowerCase()))
        ) {
          s = st;
          break;
        }
      }
    }

    if (s) {
      stateCounts[s] = (stateCounts[s] || 0) + rowCount;
      if (!districtCountsByState[s]) districtCountsByState[s] = {};
    }

    if (s && c) {
      const knownDists = INDIAN_STATES_DISTRICTS[s] || [];
      let matchedDistrict = null;
      for (const d of knownDists) {
        if (
          c.toLowerCase().includes(d.toLowerCase()) ||
          (d === "Aurangabad" && c.toLowerCase().includes("aurngabad"))
        ) {
          matchedDistrict = d;
          districtCountsByState[s][d] = (districtCountsByState[s][d] || 0) + rowCount;
        }
      }
      if (!matchedDistrict) {
        c.split(",")
          .map((part) => part.trim())
          .filter(Boolean)
          .forEach((cleanCity) => {
            districtCountsByState[s][cleanCity] = (districtCountsByState[s][cleanCity] || 0) + rowCount;
          });
      }
    }
  }

  const statesList = [];
  const handledStates = new Set();

  // First, add states that have active items in the database
  for (const [st, count] of Object.entries(stateCounts)) {
    handledStates.add(st);
    const knownDists = INDIAN_STATES_DISTRICTS[st] || [];
    const activeDistsMap = districtCountsByState[st] || {};

    const districts = Array.from(
      new Set([...Object.keys(activeDistsMap), ...knownDists])
    ).map(distName => ({
      name: distName,
      count: activeDistsMap[distName] || 0,
      hasItems: Boolean(activeDistsMap[distName]),
    })).sort((a, b) => {
      if (a.hasItems && !b.hasItems) return -1;
      if (!a.hasItems && b.hasItems) return 1;
      return a.name.localeCompare(b.name);
    });

    statesList.push({
      name: st,
      hasItems: count > 0,
      count,
      districts,
    });
  }

  // Then add remaining standard Indian states
  for (const [st, dists] of Object.entries(INDIAN_STATES_DISTRICTS)) {
    if (!handledStates.has(st)) {
      statesList.push({
        name: st,
        hasItems: false,
        count: 0,
        districts: dists.map(d => ({ name: d, count: 0, hasItems: false })),
      });
    }
  }

  const pricingUnit = CATEGORY_PRICING_UNITS[slug] || {
    unit: "per booking",
    label: "₹ / booking",
    short: "booking",
  };

  const minPriceBound =
    slug === "photographer-videographer" ? computedMinPrice : priceStats[0]?.minPrice ?? 0;
  const maxPriceBound =
    slug === "photographer-videographer" ? computedMaxPrice : priceStats[0]?.maxPrice ?? 100000;

  let venueFilterMeta = null;
  if (slug === "venues") {
    const venueItems = await Item.find(
      baseMatch,
      "venueType spaceTypes venueFeatures locality guestCapacity roomCount pricePerPlateVeg pricePerPlateNonVeg rentalPrice"
    ).lean();

    const venueTypesMap = new Map();
    const spaceTypesMap = new Map();
    const featuresMap = new Map();
    const localitiesSet = new Set();
    let maxGuestCapacity = 0;
    let maxRooms = 0;
    let maxPlatePrice = 0;
    let maxRentalPrice = 0;

    for (const v of venueItems) {
      if (v.venueType) {
        venueTypesMap.set(v.venueType, (venueTypesMap.get(v.venueType) || 0) + 1);
      }
      if (v.locality) {
        localitiesSet.add(v.locality.trim());
      }
      if (Array.isArray(v.spaceTypes)) {
        for (const s of v.spaceTypes) {
          if (s) spaceTypesMap.set(s, (spaceTypesMap.get(s) || 0) + 1);
        }
      }
      if (Array.isArray(v.venueFeatures)) {
        for (const f of v.venueFeatures) {
          if (f) featuresMap.set(f, (featuresMap.get(f) || 0) + 1);
        }
      }
      if (v.guestCapacity > maxGuestCapacity) maxGuestCapacity = v.guestCapacity;
      if (v.roomCount > maxRooms) maxRooms = v.roomCount;
      if (v.pricePerPlateVeg > maxPlatePrice) maxPlatePrice = v.pricePerPlateVeg;
      if (v.pricePerPlateNonVeg > maxPlatePrice) maxPlatePrice = v.pricePerPlateNonVeg;
      if (v.rentalPrice > maxRentalPrice) maxRentalPrice = v.rentalPrice;
    }

    venueFilterMeta = {
      venueTypes: Array.from(venueTypesMap.entries()).map(([name, count]) => ({ name, count })),
      spaceTypes: Array.from(spaceTypesMap.entries()).map(([name, count]) => ({ name, count })),
      features: Array.from(featuresMap.entries()).map(([name, count]) => ({ name, count })),
      localities: Array.from(localitiesSet).sort(),
      maxGuestCapacity: Math.max(1000, maxGuestCapacity),
      maxRooms: Math.max(50, maxRooms),
      maxPlatePrice: Math.max(2000, maxPlatePrice),
      maxRentalPrice: Math.max(200000, maxRentalPrice),
    };
  }

  const payload = {
    ok: true,
    data: {
      category: categoryDoc
        ? { _id: categoryDoc._id, name: categoryDoc.name, slug: categoryDoc.slug }
        : null,
      pricingUnit,
      priceBounds: {
        min: minPriceBound,
        max: maxPriceBound,
      },
      states: statesList,
      venueFilterMeta,
    },
  };

  await cacheSetJSON(cacheKey, payload, 180);
  res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
  res.setHeader("X-Cache", "MISS");

  return res.json(payload);
}

export async function createItem(req, res) {
  if (!["admin", "vendor"].includes(req.user.role)) {
    return res.status(403).json({ ok: false, error: "Forbidden" });
  }

  await dbConnect();

  if (req.user.role === "vendor") {
    const dbUser = await User.findById(req.user.id).lean();
    const cleanPhone = (dbUser?.phone || "").replace(/\D/g, "").slice(-10);
    const hasLinkedItems = cleanPhone.length >= 10
      ? await Item.exists({ contactPhone: new RegExp(cleanPhone + "$"), source: { $ne: "vendor" } })
      : false;
    const isApproved = Boolean(
      (dbUser?.vendorProfile?.approved &&
      dbUser?.vendorProfile?.verificationStatus === "approved") ||
      hasLinkedItems
    );
    if (!isApproved) {
      return res.status(403).json({
        ok: false,
        error: "Vendor account is not approved yet. All vendor features are locked until admin verification and approval.",
      });
    }
  }

  const { title, category, price } = req.body;
  if (!title || !category || price == null) {
    return res.status(400).json({ ok: false, error: "title, category, price required" });
  }

  const imageValidation = validateItemImagePayload(req.body);
  if (!imageValidation.ok) {
    return res.status(400).json({
      ok: false,
      error: imageValidation.error,
      blockedUrls: imageValidation.blockedUrls,
    });
  }

  const itemData = { ...req.body };
  delete itemData.rooms;
  if (itemData.hotelPaymentConfig !== undefined) {
    itemData.hotelPaymentConfig = normalizeHotelPaymentConfig(itemData.hotelPaymentConfig || {});
  }

  const item = await Item.create({
    ...itemData,
    vendor: req.user.role === "vendor" ? req.user.id : (req.body.vendor || req.user.id),
  });

  if (Array.isArray(req.body.rooms) && req.body.rooms.length > 0) {
    const roomsToInsert = req.body.rooms
      .filter((r) => r && r.name && r.name.trim())
      .map((r) => ({
        hotel: item._id,
        vendor: item.vendor,
        name: r.name.trim(),
        roomType: r.roomType || "Deluxe Room",
        pricePerNight: Math.max(0, Number(r.pricePerNight) || 0),
        availableRooms: Math.max(0, Number(r.availableRooms) || 1),
        maxGuests: Math.max(1, Number(r.maxGuests) || 2),
        bedType: r.bedType || "Double Bed",
        numberOfBeds: Math.max(1, Number(r.numberOfBeds) || 1),
        facilities: Array.isArray(r.facilities) ? r.facilities : [],
        description: r.description || "",
        images: Array.isArray(r.images) ? r.images : [],
        active: r.active !== undefined ? Boolean(r.active) : true,
      }));

    if (roomsToInsert.length > 0) {
      await Room.insertMany(roomsToInsert);
      await invalidateRoomCache(null, item._id);
    }
  }

  await invalidateItemCache(item._id);
  return res.json({ ok: true, data: { item } });
}

export async function getItem(req, res) {
  const viewer = await getCurrentUser(req);
  const cacheKey = `item:detail:${req.params.id}`;
  if (!viewer) {
    try {
      const cached = await cacheGetJSON(cacheKey);
      if (cached) {
        res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
        res.setHeader("X-Cache", "HIT");
        return res.json(cached);
      }
    } catch {
      // Fail open to DB
    }
  }

  await dbConnect();
  const item = await Item.findById(req.params.id)
    .populate("category")
    .populate({
      path: "vendor",
      select:
        "name email phone vendorProfile.businessName vendorProfile.ownerName vendorProfile.city vendorProfile.state vendorProfile.profilePhoto vendorProfile.facilities vendorProfile.categories vendorProfile.servicesList vendorProfile.approved vendorProfile.verificationStatus vendorProfile.source",
      populate: [
        {
          path: "vendorProfile.facilities.category",
          select: "name slug",
        },
        {
          path: "vendorProfile.servicesList.category",
          select: "name slug",
        },
      ],
    })
    .lean();

  if (!item) return res.status(404).json({ ok: false, error: "Not found" });

  const itemCatId = String(item.category?._id || item.category || "");
  const itemCatSlug = (item.category?.slug || "").toLowerCase().trim();
  const itemCatName = (item.category?.name || "").toLowerCase().trim();

  // Resolve dynamic facilities:
  // If item has explicit facilities configured, use them.
  // Otherwise, match vendor's facilities for this item's category!
  let resolvedFacilities = [];
  if (Array.isArray(item.facilities) && item.facilities.length > 0) {
    resolvedFacilities = item.facilities;
  } else if (item.vendor?.vendorProfile?.facilities?.length) {
    resolvedFacilities = item.vendor.vendorProfile.facilities.filter((f) => {
      const fCatId = String(f.category?._id || f.category || "");
      const fCatSlug = (f.category?.slug || "").toLowerCase().trim();
      const fCatName = (f.categoryName || f.category?.name || "").toLowerCase().trim();

      // If facility has no specific category or matches this category
      if (!fCatId && !fCatName && !fCatSlug) return true;
      if (itemCatId && fCatId === itemCatId) return true;
      if (itemCatSlug && fCatSlug === itemCatSlug) return true;
      if (itemCatName && fCatName && (itemCatName === fCatName || itemCatName.includes(fCatName) || fCatName.includes(itemCatName))) return true;
      return false;
    });
  }

  // Resolve category-specific service details (pricing model, experience, coverage, inclusions)
  let resolvedCategoryService = null;
  if (Array.isArray(item.vendor?.vendorProfile?.servicesList)) {
    resolvedCategoryService = item.vendor.vendorProfile.servicesList.find((s) => {
      const sCatId = String(s.category?._id || s.category || "");
      const sCatName = (s.categoryName || s.category?.name || "").toLowerCase().trim();
      const sCatSlug = (s.category?.slug || "").toLowerCase().trim();

      if (itemCatId && sCatId === itemCatId) return true;
      if (itemCatSlug && sCatSlug === itemCatSlug) return true;
      if (itemCatName && sCatName && (itemCatName === sCatName || itemCatName.includes(sCatName) || sCatName.includes(itemCatName))) return true;
      return false;
    }) || null;
  }

  // Fetch active rooms for this hotel item and reconcile live review stats
  const [rooms, [reconciledItem]] = await Promise.all([
    Room.find({ hotel: item._id, active: true })
      .sort({ pricePerNight: 1, createdAt: -1 })
      .lean(),
    reconcileItemReviewStats([item]),
  ]);

  const itemPayload = {
    ...(reconciledItem || item),
    rooms: rooms || [],
    resolvedFacilities,
    resolvedCategoryService,
  };

  if (itemCatSlug === "photographer-videographer" || getPhotographyPackagePrices(itemPayload).length > 0) {
    itemPayload.startingPrice = getEffectivePhotographyPrice(itemPayload);
  }

  const universalAvail = await getItemScheduleData(itemPayload);
  if (universalAvail?.ok && universalAvail.supported) {
    itemPayload.scheduleAvailability = {
      supported: true,
      busyDates: universalAvail.busyDates,
      bookedDates: universalAvail.bookedDates,
      unavailableDates: universalAvail.unavailableDates,
      today: getTodayIsoDate(),
    };
  }

  const isMusicSingerCat =
    itemCatSlug === "music-dance" ||
    itemCatSlug === "orchestra-live-band" ||
    itemCatSlug.includes("music") ||
    itemCatSlug.includes("singer") ||
    itemCatSlug.includes("orchestra") ||
    itemCatName.includes("music") ||
    itemCatName.includes("singer") ||
    itemCatName.includes("orchestra");

  const viewerIsOwnerOrAdmin = Boolean(
    viewer &&
      (String(viewer.role || "").toLowerCase() === "admin" ||
        String(item.vendor?._id || item.vendor || "") === String(viewer.id))
  );

  // For Music & Singer listings, always sanitize direct phone/email contact fields for public/customer viewers
  if (isMusicSingerCat) {
    const availData = await getMusicItemAvailabilityData(itemPayload);
    if (availData?.ok && availData.supported) {
      itemPayload.unavailableDates = availData.busyDates;
      itemPayload.bookedDates = availData.bookedDates;
      itemPayload.musicAvailability = {
        supported: true,
        busyDates: availData.busyDates,
        bookedDates: availData.bookedDates,
        unavailableDates: availData.unavailableDates,
        today: getTodayIsoDate(),
      };
    }

    const publicCopy = { ...itemPayload };
    delete publicCopy.contactPhone;
    delete publicCopy.contactEmail;
    delete publicCopy.contactPerson;
    if (publicCopy.vendor && typeof publicCopy.vendor === "object") {
      publicCopy.vendor = { ...publicCopy.vendor };
      delete publicCopy.vendor.phone;
      delete publicCopy.vendor.email;
    }

    await cacheSetJSON(cacheKey, { ok: true, data: { item: publicCopy } }, 120);

    if (!viewerIsOwnerOrAdmin) {
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      res.setHeader("X-Cache", "MISS");
      return res.json({ ok: true, data: { item: publicCopy } });
    }

    return res.json({ ok: true, data: { item: itemPayload } });
  }

  const payload = {
    ok: true,
    data: {
      item: itemPayload,
    },
  };

  await cacheSetJSON(cacheKey, payload, 120);
  res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
  res.setHeader("X-Cache", "MISS");

  return res.json(payload);
}

export async function updateItem(req, res) {
  if (!req.user) return res.status(401).json({ ok: false, error: "Unauthorized" });

  await dbConnect();

  if (req.user.role === "vendor") {
    const dbUser = await User.findById(req.user.id).lean();
    const cleanPhone = (dbUser?.phone || "").replace(/\D/g, "").slice(-10);
    const hasLinkedItems = cleanPhone.length >= 10
      ? await Item.exists({ contactPhone: new RegExp(cleanPhone + "$"), source: { $ne: "vendor" } })
      : false;
    const isApproved = Boolean(
      (dbUser?.vendorProfile?.approved &&
      dbUser?.vendorProfile?.verificationStatus === "approved") ||
      hasLinkedItems
    );
    if (!isApproved) {
      return res.status(403).json({
        ok: false,
        error: "Vendor account is not approved yet. All vendor features are locked until admin verification and approval.",
      });
    }
  }

  const item = await Item.findById(req.params.id);
  if (!item) return res.status(404).json({ ok: false, error: "Not found" });

  const userPhone = (req.user.phone || "").replace(/\D/g, "").slice(-10);
  const itemPhone = (item.contactPhone || "").replace(/\D/g, "").slice(-10);
  const isOwner = req.user.role === "admin" || String(item.vendor) === req.user.id || (userPhone.length >= 10 && itemPhone === userPhone);
  if (!isOwner) {
    return res.status(403).json({ ok: false, error: "Forbidden" });
  }

  const imageValidation = validateItemImagePayload(req.body);
  if (!imageValidation.ok) {
    return res.status(400).json({
      ok: false,
      error: imageValidation.error,
      blockedUrls: imageValidation.blockedUrls,
    });
  }

  const updateData = { ...req.body };
  delete updateData.rooms;
  if (updateData.hotelPaymentConfig !== undefined) {
    updateData.hotelPaymentConfig = normalizeHotelPaymentConfig(updateData.hotelPaymentConfig || {});
  }

  Object.assign(item, updateData);
  for (const field of [
    "customSubcategoriesMap",
    "photographyPackages",
    "specifications",
    "mainCategories",
    "subcategories",
    "videos",
    "hotelPaymentConfig",
  ]) {
    if (Object.prototype.hasOwnProperty.call(updateData, field)) {
      item.markModified(field);
    }
  }
  await item.save();

  if (Array.isArray(req.body.rooms)) {
    for (const r of req.body.rooms) {
      if (!r || !r.name?.trim()) continue;
      const roomPayload = {
        hotel: item._id,
        vendor: item.vendor,
        name: r.name.trim(),
        roomType: r.roomType || "Deluxe Room",
        pricePerNight: Math.max(0, Number(r.pricePerNight) || 0),
        availableRooms: Math.max(0, Number(r.availableRooms) || 1),
        maxGuests: Math.max(1, Number(r.maxGuests) || 2),
        bedType: r.bedType || "Double Bed",
        numberOfBeds: Math.max(1, Number(r.numberOfBeds) || 1),
        facilities: Array.isArray(r.facilities) ? r.facilities : [],
        description: r.description || "",
        images: Array.isArray(r.images) ? r.images : [],
        active: r.active !== undefined ? Boolean(r.active) : true,
      };

      if (r._id) {
        await Room.findByIdAndUpdate(r._id, roomPayload);
      } else {
        await Room.create(roomPayload);
      }
    }
    await invalidateRoomCache(null, item._id);
  }

  await invalidateItemCache(item._id);
  return res.json({ ok: true, data: { item } });
}

export async function deleteItem(req, res) {
  if (!req.user) return res.status(401).json({ ok: false, error: "Unauthorized" });

  await dbConnect();

  if (req.user.role === "vendor") {
    const dbUser = await User.findById(req.user.id).lean();
    const cleanPhone = (dbUser?.phone || "").replace(/\D/g, "").slice(-10);
    const hasLinkedItems = cleanPhone.length >= 10
      ? await Item.exists({ contactPhone: new RegExp(cleanPhone + "$"), source: { $ne: "vendor" } })
      : false;
    const isApproved = Boolean(
      (dbUser?.vendorProfile?.approved &&
      dbUser?.vendorProfile?.verificationStatus === "approved") ||
      hasLinkedItems
    );
    if (!isApproved) {
      return res.status(403).json({
        ok: false,
        error: "Vendor account is not approved yet. All vendor features are locked until admin verification and approval.",
      });
    }
  }

  const item = await Item.findById(req.params.id);
  if (!item) return res.status(404).json({ ok: false, error: "Not found" });

  const userPhone = (req.user.phone || "").replace(/\D/g, "").slice(-10);
  const itemPhone = (item.contactPhone || "").replace(/\D/g, "").slice(-10);
  const isOwner = req.user.role === "admin" || String(item.vendor) === req.user.id || (userPhone.length >= 10 && itemPhone === userPhone);
  if (!isOwner) {
    return res.status(403).json({ ok: false, error: "Forbidden" });
  }

  await Room.deleteMany({ hotel: item._id });
  await item.deleteOne();
  await invalidateRoomCache(null, item._id);
  await invalidateItemCache(item._id);
  return res.json({ ok: true, data: { deleted: true } });
}

function getEffectiveItemTariff(item) {
  if (!item) return 0;
  const direct = Number(item.rentalPrice) || Number(item.price) || 0;
  if (direct > 0) return direct;

  const pkgBags = [item.photographyPackages, item.mehandiPackages].filter(Boolean);
  const pkgPrices = [];
  for (const bag of pkgBags) {
    for (const k of ["basic", "standard", "premium", "luxury"]) {
      const p = Number(bag?.[k]?.price) || 0;
      if (p > 0) pkgPrices.push(p);
    }
  }
  if (pkgPrices.length > 0) return Math.min(...pkgPrices);
  return (
    Number(item.pricePerPlateVeg) ||
    Number(item.pricePerPlateNonVeg) ||
    Number(item.thaliConfig?.fullPlatePrice) ||
    Number(item.startersConfig?.price) ||
    0
  );
}

/**
 * Update MRP, Discount %, Discount Amount & Selling Price for a vendor/admin item.
 * Supports both:
 *  - keeping selling price fixed and adjusting MRP from discount
 *  - keeping MRP fixed and adjusting selling price from discount
 */
export async function updateItemPricing(req, res) {
  if (!req.user) return res.status(401).json({ ok: false, error: "Unauthorized" });

  await dbConnect();

  if (req.user.role === "vendor") {
    const dbUser = await User.findById(req.user.id).lean();
    const cleanPhone = (dbUser?.phone || "").replace(/\D/g, "").slice(-10);
    const hasLinkedItems =
      cleanPhone.length >= 10
        ? await Item.exists({ contactPhone: new RegExp(cleanPhone + "$") })
        : false;
    const isApproved = Boolean(
      (dbUser?.vendorProfile?.approved &&
        dbUser?.vendorProfile?.verificationStatus === "approved") ||
        hasLinkedItems
    );
    if (!isApproved) {
      return res.status(403).json({
        ok: false,
        error:
          "Vendor account is not approved yet. All vendor features are locked until admin verification and approval.",
      });
    }
  }

  const item = await Item.findById(req.params.id).populate("category", "name slug");
  if (!item) return res.status(404).json({ ok: false, error: "Listing not found." });

  const userPhone = (req.user.phone || "").replace(/\D/g, "").slice(-10);
  const itemPhone = (item.contactPhone || "").replace(/\D/g, "").slice(-10);
  const isOwner =
    req.user.role === "admin" ||
    String(item.vendor) === String(req.user.id) ||
    (userPhone.length >= 10 && itemPhone === userPhone);

  if (!isOwner) {
    return res.status(403).json({ ok: false, error: "Forbidden" });
  }

  const prevEffective = getEffectiveItemTariff(item);
  const rawMrp = Number(req.body?.mrp);
  const rawSelling = Number(req.body?.sellingPrice);
  const rawPct = Number(req.body?.discountPercent);
  const rawAmt = Number(req.body?.discountAmount);
  const mode = String(req.body?.mode || "from_discount_update_mrp");

  if (
    [rawMrp, rawSelling, rawPct, rawAmt].some(
      (v) => Number.isNaN(v) && v !== undefined && String(v) !== "NaN"
    )
  ) {
    return res.status(400).json({ ok: false, error: "Invalid numeric pricing values." });
  }

  let nextSelling = Number.isFinite(rawSelling) && rawSelling >= 0 ? Math.round(rawSelling) : prevEffective;
  let nextPct = Number.isFinite(rawPct) ? Math.min(95, Math.max(0, rawPct)) : 0;
  let nextMrp = Number.isFinite(rawMrp) && rawMrp >= 0 ? Math.round(rawMrp) : 0;

  if (mode === "from_mrp_update_selling") {
    if (nextMrp <= 0) {
      nextMrp = nextSelling;
    }
    if (Number.isFinite(rawPct) && rawPct > 0) {
      nextSelling = Math.max(0, Math.round(nextMrp * (1 - nextPct / 100)));
    } else if (Number.isFinite(rawAmt) && rawAmt > 0 && rawMrp > 0) {
      nextSelling = Math.max(0, Math.round(nextMrp - rawAmt));
    } else if (nextSelling > nextMrp) {
      nextMrp = nextSelling;
    }
  } else {
    // Default: adjust MRP according to discount & selling price
    if (nextSelling > 0 && nextPct > 0 && (!Number.isFinite(rawMrp) || rawMrp <= 0)) {
      nextMrp = Math.round(nextSelling / (1 - nextPct / 100));
    } else if (nextSelling > 0 && Number.isFinite(rawAmt) && rawAmt > 0 && (!Number.isFinite(rawMrp) || rawMrp <= 0)) {
      nextMrp = Math.round(nextSelling + rawAmt);
    } else if (nextMrp > 0 && nextMrp < nextSelling) {
      nextMrp = nextSelling;
    }
  }

  const clearDiscount = nextPct <= 0 && (nextMrp <= 0 || nextMrp <= nextSelling);
  const finalSelling = Math.max(0, Math.round(nextSelling));
  const finalMrp = clearDiscount ? 0 : Math.max(finalSelling, Math.round(nextMrp));
  const finalSavings = clearDiscount ? 0 : Math.max(0, finalMrp - finalSelling);
  const finalPct =
    clearDiscount || finalMrp <= 0
      ? 0
      : Math.min(95, Math.max(0, Math.round((finalSavings / finalMrp) * 100)));

  item.mrp = finalMrp;
  item.discountPercent = finalPct;
  item.discountAmount = finalSavings;
  item.price = finalSelling;

  const catSlug = String(item.category?.slug || "").toLowerCase();
  const isVenue = catSlug.includes("venue") || Boolean(item.venueType);
  if (isVenue || Number(item.rentalPrice) > 0) {
    item.rentalPrice = finalSelling;
  }

  // Scale package prices cleanly whenever effective selling price changes across multi-tier items
  if (
    prevEffective > 0 &&
    finalSelling > 0 &&
    finalSelling !== prevEffective
  ) {
    const ratio = finalSelling / prevEffective;
    for (const bagKey of ["photographyPackages", "mehandiPackages"]) {
      const bag = item[bagKey];
      if (!bag) continue;
      let updatedBag = false;
      for (const tierKey of ["basic", "standard", "premium", "luxury"]) {
        if (bag[tierKey] && Number(bag[tierKey].price) > 0) {
          bag[tierKey].price = Math.max(1, Math.round(Number(bag[tierKey].price) * ratio));
          updatedBag = true;
        }
      }
      if (updatedBag) {
        item.markModified(bagKey);
      }
    }
  }

  await item.save();
  await invalidateItemCache(item._id);
  return res.json({ ok: true, data: { item } });
}
