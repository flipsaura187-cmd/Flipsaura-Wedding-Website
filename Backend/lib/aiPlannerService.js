import AiKnowledgeEntry from "../models/AiKnowledgeEntry.js";
import { CATEGORY_SYNONYM_MAP, detectCategoriesFromQuery, detectLocationFromQuery, normalizeSearchText } from "./aiSearchService.js";

export const VERIFIED_BEPLANR_FAQS = [
  {
    slug: "beplanr-services-overview",
    category: "services",
    title: {
      en: "Services Available on BEPLANR",
      hi: "BEPLANR पर उपलब्ध Services",
    },
    question: {
      en: "What services does BEPLANR offer?",
      hi: "BEPLANR कौन-कौन सी Wedding और Event Services देता है?",
    },
    answer: {
      en: "BEPLANR connects customers with wedding and celebration vendors across North India—including Venues, Hotels, Catering, Photographers & Videographers, Makeup & Grooming, Mehndi Artists, Planning & Decor, Home Setup (Tent, Pandal, DJ & Lighting), Music & Orchestra, Pandit/Priest services, Wedding Vehicles, and Digital Wedding Invitations (Basic ₹299, Premium ₹499, Luxury ₹699).",
      hi: "BEPLANR पर आप Weddings और Celebrations के लिए Venues, Hotels, Food & Catering, Photographers, Makeup & Grooming, Mehndi Artists, Planning & Decor, Home Setup (Tent, Pandal, DJ), Music & Orchestra, Pandit Ji, Wedding Vehicles और Digital Wedding Invitations (₹299, ₹499, ₹699) खोज और बुक कर सकते हैं।",
      hinglish:
        "BEPLANR par aapko Venues, Hotels, Catering, Photographers, Makeup Artists, Mehndi, Planning & Decor, Home Setup (Tent, Pandal, DJ), Music & Orchestra, Pandit Ji, Wedding Vehicles aur Digital Wedding Invitations (₹299, ₹499, ₹699) sab ek jagah mil jaate hain.",
    },
    keywords: ["services", "what is beplanr", "beplanr kya hai", "offer", "categories", "platform", "kya milta hai"],
    relatedRoutes: [
      { label: "Explore Venues", path: "/venues" },
      { label: "Digital Invitations", path: "/invites" },
    ],
    verifiedSource: "BEPLANR Marketplace & Category Catalog",
    priority: 10,
  },
  {
    slug: "how-beplanr-works-booking-enquiry",
    category: "booking_process",
    title: {
      en: "How Enquiries and Bookings Work on BEPLANR",
      hi: "BEPLANR पर Enquiry और Booking कैसे होती है",
    },
    question: {
      en: "How do I enquire or book a vendor on BEPLANR?",
      hi: "BEPLANR पर Vendor Enquiry या Booking कैसे करें?",
    },
    answer: {
      en: "Browse or search vendors by city and category, open the vendor profile (/venue_details/:id, /product/:id, or /vehicles/:id) to review pricing, packages, portfolio, and customer reviews. For direct-priced listings you can add to cart and check out when signed in; for venues, hotels, or Price-on-Request listings, submit a booking enquiry with your event date and guest count so availability and final pricing can be confirmed.",
      hi: "अपनी City और Category चुनकर Vendor Profile देखें (Pricing, Packages, Portfolio और Reviews के साथ)। जिन Services का Price तय है उन्हें Login के बाद Cart में जोड़कर Book कर सकते हैं, जबकि Venues, Hotels और Price-on-Request Services के लिए Event Date व Guest Count के साथ Enquiry भेजकर Availability और Final Rate कन्फर्म किया जाता है।",
      hinglish:
        "Apni city aur service ke hisaab se vendor profile kholein, price, portfolio aur reviews dekhein. Fixed-price listings ko login ke baad seedha cart mein add karke book kar sakte hain, aur Venues, Hotels ya Price-on-Request services ke liye date aur guest count ke saath Send Enquiry bhejkar availability aur final quote confirm kar sakte hain.",
    },
    keywords: ["how it works", "book", "booking", "enquiry", "kaise book", "kaise kare", "process", "payment"],
    relatedRoutes: [
      { label: "Browse Venues", path: "/venues" },
      { label: "My Cart", path: "/cart" },
    ],
    verifiedSource: "Booking & Enquiry Flow",
    priority: 9,
  },
  {
    slug: "vendor-registration-onboarding",
    category: "vendor_registration",
    title: {
      en: "Vendor Registration & Onboarding",
      hi: "Vendor Registration कैसे करें",
    },
    question: {
      en: "How can a vendor register on BEPLANR?",
      hi: "Vendor BEPLANR पर अपना Business कैसे Register करें?",
    },
    answer: {
      en: "Business owners and individual service providers can register an account, complete the Vendor Onboarding form at /vendor/onboarding (business details, service categories, service cities, and pricing), upload KYC verification documents, and submit their profile for admin review.",
      hi: "Service Providers अकाउंट बनाकर /vendor/onboarding पर अपना Business Profile, Service Categories, Cities और Pricing भर सकते हैं, KYC Documents अपलोड कर सकते हैं और Admin Review के लिए Submit कर सकते हैं।",
      hinglish:
        "Vendors BEPLANR par account banakar /vendor/onboarding par apna business profile, category, service cities aur pricing bhar sakte hain, KYC documents upload karke Admin verification ke liye submit kar sakte hain.",
    },
    keywords: ["vendor register", "registration", "onboarding", "partner", "join as vendor", "business list"],
    relatedRoutes: [{ label: "Vendor Onboarding", path: "/vendor/onboarding" }],
    verifiedSource: "Vendor Onboarding Controller",
    priority: 8,
  },
  {
    slug: "vendor-verification-policy",
    category: "verification",
    title: {
      en: "Vendor Verification & KYC Review",
      hi: "Vendor Verification और KYC प्रक्रिया",
    },
    question: {
      en: "How does BEPLANR verify vendors?",
      hi: "BEPLANR Vendors को Verify कैसे करता है?",
    },
    answer: {
      en: "Vendors submit business details, KYC documents (such as PAN, Aadhaar, GST, or business registration), and bank details through /vendor/onboarding, which are reviewed by BEPLANR administrators before marking a profile as approved. Verified vendor status and real customer reviews are shown transparently on vendor cards without hiding unverified listings unless filtered.",
      hi: "Vendors /vendor/onboarding के ज़रिए Business Details, KYC Documents (जैसे PAN, Aadhaar, GST आदि) और Bank Details सबमिट करते हैं, जिन्हें BEPLANR Admin टीम जाँचने के बाद Approve करती है।",
      hinglish:
        "Vendors apni business details, KYC documents aur bank details /vendor/onboarding par submit karte hain. Admin team documents review karke profile ko approve/verify karti hai.",
    },
    keywords: ["verification", "verified", "kyc", "trust", "fake", "genuine", "approve", "admin check"],
    relatedRoutes: [{ label: "About BEPLANR", path: "/about" }],
    verifiedSource: "User VendorProfile & Admin Review Flow",
    priority: 8,
  },
  {
    slug: "platform-policies-contact-support",
    category: "policies",
    title: {
      en: "Policies, Cancellations & Support",
      hi: "Policies, Cancellation और Support जानकारी",
    },
    question: {
      en: "Where can I check BEPLANR policies or contact support?",
      hi: "BEPLANR की Policies और Support जानकारी कहाँ मिलेगी?",
    },
    answer: {
      en: "You can review Terms of Service (/terms-of-service), Privacy Policy (/privacy-policy), Refund & Cancellation Policy (/refund-cancellation-policy), and Shipping Policy (/shipping-policy) anytime. For direct support, contact info.flipsaura@gmail.com or +91 7016973928 via /contact.",
      hi: "आप Terms (/terms-of-service), Privacy Policy (/privacy-policy), Refund & Cancellation (/refund-cancellation-policy) और Shipping Policy (/shipping-policy) देख सकते हैं। सहायता के लिए info.flipsaura@gmail.com या +91 7016973928 पर /contact के ज़रिए संपर्क करें।",
      hinglish:
        "Aap Terms (/terms-of-service), Privacy Policy (/privacy-policy), aur Refund & Cancellation Policy (/refund-cancellation-policy) dekh sakte hain. Direct support ke liye /contact par jayein ya info.flipsaura@gmail.com / +91 7016973928 par sampark karein.",
    },
    keywords: ["policy", "policies", "refund", "cancel", "cancellation", "privacy", "terms", "support", "contact", "helpline", "phone", "email"],
    relatedRoutes: [
      { label: "Contact Support", path: "/contact" },
      { label: "Refund Policy", path: "/refund-cancellation-policy" },
    ],
    verifiedSource: "Footer & Legal Policy Pages",
    priority: 7,
  },
  {
    slug: "digital-invitations-plans",
    category: "invitations",
    title: {
      en: "Digital Wedding Invitations",
      hi: "Digital Wedding Invitations (₹299 / ₹499 / ₹699)",
    },
    question: {
      en: "How do BEPLANR Digital Wedding Invitations work?",
      hi: "BEPLANR Digital Wedding Invitation कैसे बनाएं?",
    },
    answer: {
      en: "BEPLANR offers Digital Wedding Invitations at /invites across 3 plans: Basic (₹299), Premium (₹499), and Luxury (₹699, including 3D Royal Plum Velvet envelope, RSVP, guest wishes, gallery, music, and high-res PNG/PDF/QR export). You can preview and customize before paying via Razorpay.",
      hi: "BEPLANR /invites पर 3 Plans में Digital Wedding Invitations उपलब्ध हैं: Basic (₹299), Premium (₹499) और Luxury (₹699 — जिसमें 3D Royal Plum Velvet envelope, RSVP, Wishes, Music और PNG/PDF/QR शामिल हैं)।",
      hinglish:
        "BEPLANR /invites par aap Basic (₹299), Premium (₹499) aur Luxury (₹699 — 3D Royal Plum Velvet envelope, RSVP, music aur PNG/PDF download ke saath) Digital Wedding Invitation bana sakte hain.",
    },
    keywords: ["invitation", "invites", "digital card", "wedding card", "plum", "299", "499", "699", "e-invite"],
    relatedRoutes: [{ label: "Browse Invitation Templates", path: "/invites" }],
    verifiedSource: "Invitation Catalog & Packages",
    priority: 7,
  },
];

const HINGLISH_HINT_WORDS =
  /\b(chahiye|chaahiye|karna|karo|karen|shaadi|shadi|mein|sasta|saste|accha|achha|batao|dikhao|kitna|kitne|kaun|kahaan|kahan|log|mehman|gaadi|khana|paisa|paise|hajar|lakh|wala|wale|ke\s+liye|ke\s+paas|hai|hain|plz|bhai|yaar)\b/i;

export function detectUserLanguage(text) {
  const s = String(text || "");
  if (/[\u0900-\u097F]/.test(s)) return "hi";
  if (HINGLISH_HINT_WORDS.test(s)) return "hinglish";
  return "en";
}

function hasUnicodeOrAsciiTerm(text, asciiPattern, unicodeTerms = []) {
  if (asciiPattern && asciiPattern.test(text)) return true;
  const lower = String(text || "").toLowerCase();
  return unicodeTerms.some((term) => lower.includes(term));
}

function parseBudgetFromText(text) {
  const raw = String(text || "");
  const norm = raw.toLowerCase().replace(/,/g, "");

  const croreMatch = norm.match(/(\d+(?:\.\d+)?)\s*(?:(?:cr|crore|crores)\b|करोड़(?=$|[\s,।.?!/()-]))/i);
  if (croreMatch) return Math.round(parseFloat(croreMatch[1]) * 10000000);

  const lakhMatch = norm.match(/(\d+(?:\.\d+)?)\s*(?:(?:lakh|lakhs|lac|lacs|l)\b|लाख(?=$|[\s,।.?!/()-]))/i);
  if (lakhMatch) return Math.round(parseFloat(lakhMatch[1]) * 100000);

  const kMatch = norm.match(/(\d+(?:\.\d+)?)\s*(?:(?:k|hajar|hazaar|thousand)\b|(?:हज़ार|हजार)(?=$|[\s,।.?!/()-]))/i);
  if (kMatch) return Math.round(parseFloat(kMatch[1]) * 1000);

  const explicitCurrency = norm.match(
    /(?:₹|rs\.?|inr|budget|under|below|within|max|around|approx|tak|mein)\s*(?:of|is|at|:)?\s*(\d{4,9})\b/i
  );
  if (explicitCurrency) return parseInt(explicitCurrency[1], 10);

  const amountFollowedByBudget = norm.match(/\b(\d{4,9})\s*(?:rupees|rs|inr|budget|mein|tak|under)\b/i);
  if (amountFollowedByBudget) return parseInt(amountFollowedByBudget[1], 10);

  return 0;
}

function parseGuestCountFromText(text) {
  const norm = String(text || "").toLowerCase().replace(/,/g, "");
  const m1 = norm.match(
    /(\d{1,5})\s*(?:(?:guests?|people|pax|persons?|log|logo|barati|baraati|mehman)\b|(?:मेहमानों|मेहमान|लोगों|लोग|बारातियों|अतिथियों|अतिथि)(?=$|[\s,।.?!/()-]))/i
  );
  if (m1) return parseInt(m1[1], 10);
  const m2 = norm.match(/\b(?:guests?|crowd|gathering)\s*(?:of|around|:)?\s*(\d{1,5})\b/i);
  if (m2) return parseInt(m2[1], 10);
  return 0;
}

function parseEventDateFromText(text) {
  const raw = String(text || "");
  const iso = raw.match(/\b(202\d-\d{2}-\d{2})\b/);
  if (iso) return iso[1];
  const dmy = raw.match(/\b(\d{1,2}[/-]\d{1,2}[/-]202\d)\b/);
  if (dmy) return dmy[1];
  const monthNamed = raw.match(
    /\b(\d{1,2}\s+(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|september|oct|october|nov|november|dec|december)(?:\s+202\d)?)\b/i
  );
  if (monthNamed) return monthNamed[1];
  return "";
}

function detectEventTypeFromText(text) {
  const s = normalizeSearchText(text);
  if (
    hasUnicodeOrAsciiTerm(
      s,
      /\b(wedding|shaadi|shadi|vivah|marriage|nikah|baraat|haldi|mehendi|mehndi|sangeet|reception)\b/i,
      ["शादी", "विवाह", "निकाह"]
    )
  ) {
    return "Wedding";
  }
  if (hasUnicodeOrAsciiTerm(s, /\b(engagement|ring\s*ceremony|sagai|roka)\b/i, ["सगाई", "रोका"])) {
    return "Engagement";
  }
  if (hasUnicodeOrAsciiTerm(s, /\b(birthday|bday|janamdin)\b/i, ["जन्मदिन"])) {
    return "Birthday";
  }
  if (hasUnicodeOrAsciiTerm(s, /\b(anniversary|salgirah)\b/i, ["सालगिरह"])) {
    return "Anniversary";
  }
  if (hasUnicodeOrAsciiTerm(s, /\b(corporate|conference|seminar|office\s*party|annual\s*day)\b/i, ["कॉर्पोरेट"])) {
    return "Corporate Event";
  }
  if (hasUnicodeOrAsciiTerm(s, /\b(party|celebration|function|event)\b/i, ["समारोह", "पार्टी"])) {
    return "Celebration";
  }
  return "";
}

function extractPreferences(text) {
  const prefs = [];
  if (hasUnicodeOrAsciiTerm(text, /\b(affordable|budget|cheap|sasta)\b/i, ["कम बजट", "सस्ता"])) prefs.push("affordable");
  if (hasUnicodeOrAsciiTerm(text, /\b(luxury|premium|royal|grand)\b/i, ["शाही", "लग्ज़री"])) prefs.push("luxury");
  if (hasUnicodeOrAsciiTerm(text, /\b(outdoor|lawn|garden|open\s*air)\b/i, ["लॉन"])) prefs.push("outdoor");
  if (hasUnicodeOrAsciiTerm(text, /\b(indoor|banquet|ac\s*hall)\b/i, ["बैंक्वेट"])) prefs.push("indoor");
  if (hasUnicodeOrAsciiTerm(text, /\b(pure\s*veg|veg\s*only|vegetarian)\b/i, ["शाकाहारी"])) prefs.push("veg");
  if (/\b(candid|cinematic|drone)\b/i.test(text)) prefs.push("candid");
  return prefs;
}

/**
 * Extracts new event/search constraints and merges cleanly with active conversation memory.
 * Explicit new values (including customer corrections like changing city/budget) override prior values.
 */
export function extractPlanningRequirements(text, existingContext = {}, explicitUpdates = {}) {
  const loc = detectLocationFromQuery(text);
  const detectedCats = detectCategoriesFromQuery(text);
  const budget = parseBudgetFromText(text);
  const guests = parseGuestCountFromText(text);
  const dateStr = parseEventDateFromText(text);
  const evtType = detectEventTypeFromText(text);
  const newPrefs = extractPreferences(text);

  const mergedPrefs = Array.from(
    new Set([
      ...(Array.isArray(existingContext.preferences) ? existingContext.preferences : []),
      ...(Array.isArray(explicitUpdates.preferences) ? explicitUpdates.preferences : []),
      ...newPrefs,
    ])
  ).slice(0, 10);

  const categories =
    Array.isArray(explicitUpdates.categories) && explicitUpdates.categories.length > 0
      ? explicitUpdates.categories
      : detectedCats.length > 0
      ? detectedCats
      : Array.isArray(existingContext.categories)
      ? existingContext.categories
      : [];

  return {
    eventType: explicitUpdates.eventType || evtType || existingContext.eventType || "",
    city: explicitUpdates.city || loc.city || existingContext.city || "",
    district: explicitUpdates.district || loc.district || existingContext.district || "",
    locality: explicitUpdates.locality || loc.locality || existingContext.locality || "",
    state: loc.state || existingContext.state || "",
    eventDate: explicitUpdates.eventDate || dateStr || existingContext.eventDate || "",
    guestCount:
      Number(explicitUpdates.guestCount) > 0
        ? Number(explicitUpdates.guestCount)
        : guests > 0
        ? guests
        : Number(existingContext.guestCount) || 0,
    budgetInr:
      Number(explicitUpdates.budgetInr) > 0
        ? Number(explicitUpdates.budgetInr)
        : budget > 0
        ? budget
        : Number(existingContext.budgetInr) || 0,
    categories,
    preferences: mergedPrefs,
    shortlistedVendorIds: Array.isArray(existingContext.shortlistedVendorIds)
      ? existingContext.shortlistedVendorIds
      : [],
    askedMissingFields: Array.isArray(existingContext.askedMissingFields)
      ? existingContext.askedMissingFields
      : [],
  };
}

export function classifyAssistantIntent(text, { matchedFaq = null, context = {} } = {}) {
  const s = normalizeSearchText(text);
  const catsNow = detectCategoriesFromQuery(text);

  if (hasUnicodeOrAsciiTerm(s, /\b(compare|comparison|vs\.?|versus|difference\s+between|tulna)\b/i, ["तुलना"])) {
    return "comparison";
  }

  if (matchedFaq && catsNow.length === 0 && !hasUnicodeOrAsciiTerm(s, /\b(find|search|chahiye|best|top|affordable|suggest|show|list)\b/i, ["चाहिए", "दिखाओ"])) {
    return "platform_faq";
  }

  if (catsNow.length > 0 || hasUnicodeOrAsciiTerm(s, /\b(vendor|vendors|best|top|affordable|near|find|search|suggest|dikhao|chahiye)\b/i, ["चाहिए", "दिखाओ"])) {
    return "vendor_search";
  }

  if (hasUnicodeOrAsciiTerm(s, /\b(budget|breakdown|cost|expense|kharch|estimate|lakhs?|under|kitna\s+paisa)\b/i, ["बजट", "खर्च", "लाख"])) {
    return "budget_plan";
  }

  if (hasUnicodeOrAsciiTerm(s, /\b(plan|checklist|organize|arrange|planning)\b/i, ["तैयारी", "चेकलिस्ट", "प्लान"]) || Boolean(detectEventTypeFromText(text))) {
    return "event_planning";
  }

  if (matchedFaq) {
    return "platform_faq";
  }

  if (context.city || context.budgetInr || context.eventType) {
    return "event_planning";
  }

  return "general_help";
}

const EVENT_BUDGET_TEMPLATES = {
  Wedding: [
    { categorySlug: "venues", label: "Venues & Banquet", share: 0.30 },
    { categorySlug: "food-catering", label: "Food & Catering", share: 0.28 },
    { categorySlug: "planning-decor", label: "Planning & Decor", share: 0.14 },
    { categorySlug: "photographer-videographer", label: "Photography & Video", share: 0.10 },
    { categorySlug: "makeup-grooming", label: "Makeup & Mehndi", share: 0.06 },
    { categorySlug: "home-setup-pandal-tent-dj", label: "Tent, Pandal & DJ", share: 0.07 },
    { categorySlug: "transport-car-bus-auto", label: "Vehicles & Invites Buffer", share: 0.05 },
  ],
  Engagement: [
    { categorySlug: "venues", label: "Venue / Party Hall", share: 0.32 },
    { categorySlug: "food-catering", label: "Catering & Snacks", share: 0.32 },
    { categorySlug: "planning-decor", label: "Ring Stage & Floral Decor", share: 0.16 },
    { categorySlug: "photographer-videographer", label: "Photography", share: 0.12 },
    { categorySlug: "makeup-grooming", label: "Makeup & Styling", share: 0.08 },
  ],
  Birthday: [
    { categorySlug: "venues", label: "Party Hall / Venue", share: 0.30 },
    { categorySlug: "food-catering", label: "Catering & Refreshments", share: 0.35 },
    { categorySlug: "planning-decor", label: "Theme Balloon & Stage Decor", share: 0.18 },
    { categorySlug: "photographer-videographer", label: "Photography", share: 0.10 },
    { categorySlug: "music-dance", label: "DJ & Entertainment", share: 0.07 },
  ],
  Anniversary: [
    { categorySlug: "venues", label: "Venue / Dinner Space", share: 0.32 },
    { categorySlug: "food-catering", label: "Dinner & Catering", share: 0.34 },
    { categorySlug: "planning-decor", label: "Floral & Candle Decor", share: 0.16 },
    { categorySlug: "photographer-videographer", label: "Photography", share: 0.12 },
    { categorySlug: "music-dance", label: "Live Music / Acoustic", share: 0.06 },
  ],
  "Corporate Event": [
    { categorySlug: "venues", label: "Conference Venue / Hotel", share: 0.35 },
    { categorySlug: "food-catering", label: "Corporate Catering", share: 0.33 },
    { categorySlug: "home-setup-pandal-tent-dj", label: "AV, Stage & Sound Setup", share: 0.17 },
    { categorySlug: "photographer-videographer", label: "Event Coverage", share: 0.09 },
    { categorySlug: "transport-car-bus-auto", label: "Guest Transport", share: 0.06 },
  ],
};

export function buildBudgetBreakdown({
  eventType = "Wedding",
  budgetInr = 0,
  guestCount = 0,
  actualVendorsByCategory = {},
}) {
  const normalizedBudget = Number(budgetInr) || 0;
  const template = EVENT_BUDGET_TEMPLATES[eventType] || EVENT_BUDGET_TEMPLATES.Wedding;

  const categories = template.map((row) => {
    const estimatedInr = normalizedBudget > 0 ? Math.round(normalizedBudget * row.share) : 0;
    const perGuestEst =
      row.categorySlug === "food-catering" && normalizedBudget > 0 && guestCount > 0
        ? Math.round(estimatedInr / guestCount)
        : 0;
    const matched = Array.isArray(actualVendorsByCategory[row.categorySlug])
      ? actualVendorsByCategory[row.categorySlug].slice(0, 2).map((v) => ({
          id: v.id,
          name: v.name,
          actualStartingPrice: v.startingPrice,
          priceRangeLabel: v.priceRangeLabel,
          profileUrl: v.profileUrl,
        }))
      : [];

    return {
      categorySlug: row.categorySlug,
      label: row.label,
      sharePercent: Math.round(row.share * 100),
      estimatedAllocationInr: estimatedInr,
      isEstimated: true,
      estimatedPerGuestInr: perGuestEst,
      actualVendorMatches: matched,
    };
  });

  return {
    eventType: eventType || "Wedding",
    totalBudgetInr: normalizedBudget,
    guestCount: Number(guestCount) || 0,
    isEstimated: true,
    disclaimer:
      "Category allocations are planning estimates only. Actual vendor prices and availability must be verified via vendor quote or enquiry.",
    categories,
  };
}

const EVENT_CHECKLISTS = {
  Wedding: [
    { step: "Shortlist & Book Venue / Lawn", categorySlug: "venues", exploreRoute: "/venues", timing: "4–6 months before" },
    { step: "Lock Food & Catering Menu / Per-Plate Quote", categorySlug: "food-catering", exploreRoute: "/categories/food-catering", timing: "3–5 months before" },
    { step: "Book Photographer & Videographer", categorySlug: "photographer-videographer", exploreRoute: "/categories/photographer-videographer", timing: "3–5 months before" },
    { step: "Plan Mandap, Stage & Floral Decor", categorySlug: "planning-decor", exploreRoute: "/categories/planning-decor", timing: "2–4 months before" },
    { step: "Book Bridal Makeup & Mehndi Artists", categorySlug: "makeup-grooming", exploreRoute: "/categories/makeup-grooming", timing: "2–3 months before" },
    { step: "Arrange Home Setup (Tent, Pandal, Lighting & DJ)", categorySlug: "home-setup-pandal-tent-dj", exploreRoute: "/categories/home-setup-pandal-tent-dj", timing: "1–2 months before" },
    { step: "Confirm Pandit Ji, Baraat Vehicles & Guest Hotels", categorySlug: "transport-car-bus-auto", exploreRoute: "/vehicles", timing: "1–2 months before" },
    { step: "Create & Share Digital Wedding Invitation", categorySlug: "invites-gifts", exploreRoute: "/invites", timing: "3–6 weeks before" },
  ],
  Engagement: [
    { step: "Book Engagement Hall / Banquet", categorySlug: "venues", exploreRoute: "/venues", timing: "2–3 months before" },
    { step: "Finalize Catering & Snacks", categorySlug: "food-catering", exploreRoute: "/categories/food-catering", timing: "1–2 months before" },
    { step: "Book Ring Ceremony Decor & Photographer", categorySlug: "photographer-videographer", exploreRoute: "/categories/photographer-videographer", timing: "1–2 months before" },
    { step: "Book Makeup & Grooming", categorySlug: "makeup-grooming", exploreRoute: "/categories/makeup-grooming", timing: "1 month before" },
  ],
  Birthday: [
    { step: "Choose Party Venue or Home Setup", categorySlug: "venues", exploreRoute: "/venues", timing: "3–4 weeks before" },
    { step: "Arrange Theme Decor & Music / DJ", categorySlug: "planning-decor", exploreRoute: "/categories/planning-decor", timing: "2–3 weeks before" },
    { step: "Finalize Food & Catering", categorySlug: "food-catering", exploreRoute: "/categories/food-catering", timing: "2 weeks before" },
    { step: "Book Event Photographer", categorySlug: "photographer-videographer", exploreRoute: "/categories/photographer-videographer", timing: "1–2 weeks before" },
  ],
  Anniversary: [
    { step: "Select Celebration Venue / Restaurant", categorySlug: "venues", exploreRoute: "/venues", timing: "1–2 months before" },
    { step: "Plan Floral Decor & Live Music", categorySlug: "planning-decor", exploreRoute: "/categories/planning-decor", timing: "3–4 weeks before" },
    { step: "Book Dinner Catering & Photographer", categorySlug: "food-catering", exploreRoute: "/categories/food-catering", timing: "2–3 weeks before" },
  ],
  "Corporate Event": [
    { step: "Book Conference Venue / Hotel Rooms", categorySlug: "venues", exploreRoute: "/venues", timing: "1–3 months before" },
    { step: "Confirm Catering & Refreshments", categorySlug: "food-catering", exploreRoute: "/categories/food-catering", timing: "3–4 weeks before" },
    { step: "Set Up Stage, Sound & AV Equipment", categorySlug: "home-setup-pandal-tent-dj", exploreRoute: "/categories/home-setup-pandal-tent-dj", timing: "2–3 weeks before" },
    { step: "Arrange Guest Vehicles & Event Photography", categorySlug: "transport-car-bus-auto", exploreRoute: "/vehicles", timing: "2 weeks before" },
  ],
};

export function buildEventChecklist({ eventType = "Wedding", city = "", selectedCategories = [] }) {
  const baseList = EVENT_CHECKLISTS[eventType] || EVENT_CHECKLISTS.Wedding;
  return baseList.map((item, idx) => ({
    stepNumber: idx + 1,
    title: item.step,
    categorySlug: item.categorySlug,
    exploreRoute: city
      ? `${item.exploreRoute}${item.exploreRoute.includes("?") ? "&" : "?"}city=${encodeURIComponent(city)}`
      : item.exploreRoute,
    recommendedTiming: item.timing,
    selectedByUser: selectedCategories.includes(item.categorySlug),
  }));
}

export function buildVendorComparisonMatrix(vendors = [], criteria = {}) {
  const rows = vendors.map((v) => ({
    id: v.id,
    source: v.source,
    name: v.name,
    categoryName: v.categoryName,
    locationLabel: v.locationLabel,
    verified: Boolean(v.verified),
    priceRangeLabel: v.priceRangeLabel,
    startingPrice: v.startingPrice,
    rating: v.rating,
    reviewsCount: v.reviewsCount,
    portfolioCount: v.portfolioCount,
    servicesOffered: v.servicesOffered || [],
    availabilityStatus: v.availabilityStatus,
    availabilityNote: v.availabilityNote,
    profileUrl: v.profileUrl,
    matchReasons: v.matchReasons || [],
  }));

  let bestFitVendorId = "";
  let fitExplanation = "";
  if (rows.length > 0) {
    const budget = Number(criteria.budgetInr) || 0;
    const ranked = [...rows].sort((a, b) => {
      const aBudgetBonus = budget > 0 && a.startingPrice > 0 && a.startingPrice <= budget ? 15 : 0;
      const bBudgetBonus = budget > 0 && b.startingPrice > 0 && b.startingPrice <= budget ? 15 : 0;
      const aScore = a.rating * 10 + (a.verified ? 6 : 0) + a.portfolioCount + aBudgetBonus;
      const bScore = b.rating * 10 + (b.verified ? 6 : 0) + b.portfolioCount + bBudgetBonus;
      return bScore - aScore;
    });
    const best = ranked[0];
    bestFitVendorId = best.id;
    const reasons = [];
    if (best.rating > 0) reasons.push(`${best.rating.toFixed(1)}★ (${best.reviewsCount} reviews)`);
    if (best.verified) reasons.push("verified profile");
    if (budget > 0 && best.startingPrice > 0 && best.startingPrice <= budget) {
      reasons.push(`starts at ${best.priceRangeLabel} within your budget`);
    } else if (!best.isPriceOnRequest && best.startingPrice > 0) {
      reasons.push(`listed from ${best.priceRangeLabel}`);
    }
    if (best.portfolioCount > 0) reasons.push(`${best.portfolioCount} portfolio items`);
    fitExplanation = `${best.name} stands out based on ${reasons.join(", ") || "profile completeness"}. Final availability and exact quote depend on vendor confirmation.`;
  }

  return {
    vendors: rows,
    bestFitVendorId,
    fitExplanation,
  };
}

/**
 * Computes only genuinely missing questions and avoids repeating questions already asked.
 */
export function detectMissingQuestions({ intent, context = {}, language = "en" }) {
  const asked = new Set(context.askedMissingFields || []);
  const questions = [];
  const quickReplies = [];

  const pushQ = (field, en, hi, hinglish, suggestions = []) => {
    if (asked.has(field) || questions.length >= 2) return;
    questions.push({
      field,
      question: language === "hi" ? hi : language === "hinglish" ? hinglish : en,
    });
    for (const s of suggestions) {
      if (quickReplies.length < 5) quickReplies.push(s);
    }
  };

  if (intent === "vendor_search" || intent === "budget_plan" || intent === "event_planning") {
    if (!context.city && !context.district) {
      pushQ(
        "city",
        "Which city or district is your event in?",
        "आपका Event किस City या District में है?",
        "Aapka event kis city ya district mein hai?",
        ["Patna", "Gaya", "Lucknow", "Varanasi"]
      );
    }
    if (intent === "vendor_search" && (!context.categories || context.categories.length === 0)) {
      pushQ(
        "categories",
        "Which service category are you looking for (Venue, Catering, Photographer, Makeup, Decor, or Tent)?",
        "आपको कौन सी Service चाहिए (Venue, Catering, Photographer, Makeup, Decor या Tent)?",
        "Aapko kaun si service chahiye (Venue, Catering, Photographer, Makeup, Decor ya Tent)?",
        ["Photographers", "Venues", "Catering", "Makeup"]
      );
    }
    if ((intent === "budget_plan" || intent === "event_planning") && !context.eventType) {
      pushQ(
        "eventType",
        "What type of celebration is this (Wedding, Engagement, Birthday, Anniversary, or Corporate)?",
        "यह किस तरह का Event है (Wedding, Engagement, Birthday, Anniversary या Corporate)?",
        "Yeh kis type ka event hai (Wedding, Engagement, Birthday, Anniversary ya Corporate)?",
        ["Wedding", "Engagement", "Birthday", "Corporate Event"]
      );
    }
    if (!context.budgetInr && (intent === "budget_plan" || intent === "event_planning")) {
      pushQ(
        "budgetInr",
        "What is your approximate total budget?",
        "आपका अनुमानित Total Budget कितना है?",
        "Aapka approximate total budget kitna hai?",
        ["₹3 Lakh", "₹5 Lakh", "₹10 Lakh", "₹20 Lakh"]
      );
    }
    if (!context.guestCount && (intent === "budget_plan" || intent === "event_planning")) {
      pushQ(
        "guestCount",
        "Approximately how many guests are expected?",
        "लगभग कितने Guests आने की उम्मीद है?",
        "Approximately kitne guests honge?",
        ["100 guests", "250 guests", "500 guests"]
      );
    }
    if (!context.eventDate && context.city && (context.categories?.length > 0 || context.budgetInr > 0)) {
      pushQ(
        "eventDate",
        "Do you have a tentative event date so we can check calendar conflicts?",
        "क्या आपके पास कोई संभावित Event Date है ताकि हम Availability देख सकें?",
        "Kya koi tentative event date fix hai taaki availability check kar sakein?",
        []
      );
    }
  }

  return { questions, quickReplies };
}

/**
 * Queries Admin-managed AiKnowledgeEntry first, falling back cleanly to verified static BEPLANR FAQs.
 */
export async function matchKnowledgeBase(queryText, { dbAvailable = true } = {}) {
  const norm = normalizeSearchText(queryText);
  if (!norm) return null;

  let entries = VERIFIED_BEPLANR_FAQS;
  if (dbAvailable) {
    try {
      const dbEntries = await AiKnowledgeEntry.find({ active: true })
        .sort({ priority: -1 })
        .lean();
      if (Array.isArray(dbEntries) && dbEntries.length > 0) {
        entries = dbEntries;
      }
    } catch {
      // Safe fallback to static verified FAQs
    }
  }

  let bestEntry = null;
  let bestScore = 0;

  for (const entry of entries) {
    let score = 0;
    for (const kw of entry.keywords || []) {
      const cleanKw = String(kw || "").toLowerCase().trim();
      if (cleanKw && norm.includes(cleanKw)) {
        score += cleanKw.includes(" ") ? 6 : 3;
      }
    }
    const titleEn = normalizeSearchText(entry.title?.en || "");
    const qEn = normalizeSearchText(entry.question?.en || "");
    for (const word of norm.split(" ")) {
      if (word.length >= 4 && (titleEn.includes(word) || qEn.includes(word))) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  return bestScore >= 3 ? bestEntry : null;
}

export function formatCategoryLabel(slug) {
  const found = CATEGORY_SYNONYM_MAP.find((c) => c.slug === slug);
  return found ? found.label : slug;
}
