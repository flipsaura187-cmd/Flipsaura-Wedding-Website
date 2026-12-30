"use client";
import { useState, useEffect, useMemo, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import Link from "@/compat/Link";
import { useRouter, useSearchParams } from "@/compat/navigation";
import Pagination from "@/components/Pagination";
import api from "@/api/axios";
import { cldUrl } from "@/lib/cloudinary";
import { CANONICAL_ORIGIN, usePageMeta } from "@/lib/usePageMeta";
import { BIHAR_DISTRICTS } from "@/lib/biharSeoData";
import {
  fetchCategoryItems,
  selectCategoryItems,
  selectCategoryLoading,
} from "@/store/listingsSlice";

const WHATSAPP_ADMIN_PHONE = import.meta.env.VITE_WHATSAPP_ADMIN_PHONE || "916202442499";

const HOME_SETUP_SLUG = "home-setup-pandal-tent-dj";

const ALL_BIHAR_DISTRICTS = [
  "Araria", "Arwal", "Aurangabad", "Banka", "Begusarai", "Bhagalpur",
  "Bhojpur", "Buxar", "Darbhanga", "Daudnagar", "Dehri on Sone",
  "East Champaran", "Gaya", "Gopalganj", "Jamui", "Jehanabad",
  "Kaimur", "Katihar", "Khagaria", "Kishanganj", "Lakhisarai",
  "Madhepura", "Madhubani", "Munger", "Muzaffarpur", "Nalanda",
  "Nawada", "Patna", "Purnia", "Rohtas", "Saharsa", "Samastipur",
  "Saran", "Sheikhpura", "Sheohar", "Sitamarhi", "Siwan", "Supaul",
  "Vaishali", "West Champaran",
];

export const HOME_SETUP_SUBCATEGORIES = [
  {
    id: "all",
    name: "All Services",
    icon: "🎪",
    description: "Browse all complete home wedding setups and event rentals.",
    items: [],
  },
  {
    id: "Tent & Pandal",
    name: "Tent & Pandal",
    icon: "⛺",
    description: "Waterproof tents, royal shamianas, German hangers, and luxury pandal setups.",
    items: [
      "Waterproof Tent",
      "German Hanger Tent",
      "Royal Shamiana",
      "Wedding Pandal",
      "VIP Pandal",
      "Canopy & Open-Air Tent",
      "Garden Tent Setup",
    ],
  },
  {
    id: "Furniture & Seating",
    name: "Furniture & Seating",
    icon: "🪑",
    description: "Banquet chairs, VIP sofas, dining arrangements, and lounge seating.",
    items: [
      "Plastic & Banquet Chairs",
      "VIP Sofa",
      "Bride & Groom Sofa",
      "Round Dining Tables",
      "Dining Chairs",
      "Guest Seating Arrangement",
      "VIP Lounge Setup",
    ],
  },
  {
    id: "Stage & Decoration",
    name: "Stage & Decoration",
    icon: "🌸",
    description: "Wedding stages, floral mandaps, LED backdrops, and red carpet entrance setups.",
    items: [
      "Wedding Stage",
      "Reception Stage",
      "Bride & Groom Stage",
      "LED Backdrop",
      "Floral Decoration",
      "Mandap Decoration",
      "Entrance Gate Decoration",
      "Theme-Based Decoration",
      "Red Carpet & Stage Flooring",
    ],
  },
  {
    id: "DJ & Sound System",
    name: "DJ & Sound System",
    icon: "🔊",
    description: "Professional DJs, line array sound systems, bass subwoofers, and live mics.",
    items: [
      "Professional DJ",
      "DJ Console",
      "DJ with Operator",
      "Line Array Sound System",
      "Bass & Subwoofer",
      "Professional Speakers",
      "Wireless Microphone",
      "Orchestra Sound System",
      "Anchor & Announcement Mic",
    ],
  },
  {
    id: "Lighting & Special Effects",
    name: "Lighting & Special Effects",
    icon: "💡",
    description: "LED par lights, moving heads, lasers, disco effects, and cold pyros.",
    items: [
      "LED Par Lights",
      "Moving Head Lights",
      "RGB Lights",
      "Serial Lights",
      "Focus Lights",
      "Laser & Disco Lights",
      "Follow Spot Lights",
      "Cold Pyro Effects",
    ],
  },
  {
    id: "Power & Generator",
    name: "Power & Generator",
    icon: "⚡",
    description: "Silent generators, uninterrupted power backups, electrical wiring, and on-site electricians.",
    items: [
      "Generator (5 KVA / 10 KVA / 25 KVA / 62.5 KVA)",
      "Silent Generator",
      "Power Backup",
      "Electrical Wiring",
      "Distribution Board",
      "Professional Electrician",
    ],
  },
  {
    id: "Additional Facilities",
    name: "Additional Facilities",
    icon: "🚪",
    description: "Green rooms, changing rooms, VIP areas, ACs, coolers, and parking arrangements.",
    items: [
      "Green Room",
      "Changing Room",
      "VIP Guest Area",
      "Portable Fans",
      "Air Coolers",
      "Air Conditioners",
      "Portable Washroom",
      "Waterproof Flooring",
      "Barricading",
      "Parking Arrangement",
    ],
  },
];

export default function HomeSetupListingView() {
  const { t } = useTranslation("listings");
  const router = useRouter();
  const sp = useSearchParams();
  const dispatch = useDispatch();

  const [page, setPage] = useState(parseInt(sp.get("page") || "1", 10));
  const [warningMessage, setWarningMessage] = useState("");

  // Subcategory tab state
  const [activeSubcat, setActiveSubcat] = useState(sp.get("subcat") || "all");
  const [selectedItemPill, setSelectedItemPill] = useState(sp.get("item") || "");

  // Filters state
  const [filters, setFilters] = useState({
    q: sp.get("q") || "",
    district: sp.get("district") || sp.get("city") || "",
    minPrice: sp.get("minPrice") || "",
    maxPrice: sp.get("maxPrice") || "",
    sort: sp.get("sort") || "newest",
  });
  const [v2Services, setV2Services] = useState([]);
  const [selectedV2Service, setSelectedV2Service] = useState(null);

  usePageMeta({
    title: "Home Setup, Wedding Pandal, Tent & DJ in Patna & Bihar | Beplanr",
    description:
      "Book verified wedding pandals, waterproof tents, German hangers, VIP seating, stage decor, lighting, and DJ sound for full ghar setups across Bihar on Beplanr.",
    canonical: `${CANONICAL_ORIGIN}/categories/home-setup-pandal-tent-dj`,
    ogImage: `${CANONICAL_ORIGIN}/images/categories/home-setup.jpg`,
    jsonLdId: "homesetup-category-schema",
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${CANONICAL_ORIGIN}/` },
            {
              "@type": "ListItem",
              position: 2,
              name: "Home Setup, Pandal, Tent & DJ",
              item: `${CANONICAL_ORIGIN}/categories/home-setup-pandal-tent-dj`,
            },
          ],
        },
        {
          "@type": "CollectionPage",
          name: "Home Setup, Wedding Pandal, Tent & DJ in Patna & Bihar",
          url: `${CANONICAL_ORIGIN}/categories/home-setup-pandal-tent-dj`,
        },
      ],
    },
  });

  // ── Build query params object for Redux cache key ──────────────────────────
  const queryParams = useMemo(() => {
    const p = { page: String(page) };
    if (activeSubcat && activeSubcat !== "all") p.mainCategory = activeSubcat;
    if (selectedItemPill) p.subcategory = selectedItemPill;
    if (filters.q?.trim()) p.q = filters.q.trim();
    if (filters.district?.trim()) p.district = filters.district.trim();
    if (filters.minPrice !== "") p.minPrice = filters.minPrice;
    if (filters.maxPrice !== "") p.maxPrice = filters.maxPrice;
    if (filters.sort) p.sort = filters.sort;
    return p;
  }, [page, activeSubcat, selectedItemPill, filters]);

  // ── Redux selectors (instant from cache, 0ms on revisit) ──────────────────
  const cachedData = useSelector(selectCategoryItems(HOME_SETUP_SLUG, queryParams));
  const isLoading = useSelector(selectCategoryLoading(HOME_SETUP_SLUG, queryParams));

  const legacyItems = cachedData?.items || [];
  const legacyTotal = cachedData?.total ?? 0;
  const totalPages = cachedData?.totalPages ?? 1;

  // ── Fetch legacy + V2 published Home Setup services ───────────────────────
  useEffect(() => {
    dispatch(fetchCategoryItems({ slug: HOME_SETUP_SLUG, params: queryParams }));
  }, [dispatch, queryParams]);

  useEffect(() => {
    let active = true;
    api
      .get("/api/home-setup-v2/services")
      .then((res) => {
        if (active && res.data?.ok) {
          setV2Services(Array.isArray(res.data.data?.services) ? res.data.data.services : []);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filteredV2Items = useMemo(() => {
    const qLower = filters.q?.trim().toLowerCase() || "";
    const distLower = filters.district?.trim().toLowerCase() || "";
    const minP = filters.minPrice !== "" ? Number(filters.minPrice) : null;
    const maxP = filters.maxPrice !== "" ? Number(filters.maxPrice) : null;

    return v2Services
      .filter((s) => {
        if (activeSubcat !== "all" && s.mainCategory !== activeSubcat) return false;
        if (selectedItemPill && s.subcategory !== selectedItemPill) return false;
        if (distLower) {
          const locs = Array.isArray(s.serviceLocations) ? s.serviceLocations : [];
          const vendorCity = (s.vendor?.city || "").toLowerCase();
          const hasDist =
            locs.some((l) => String(l).toLowerCase().includes(distLower)) ||
            vendorCity.includes(distLower);
          if (!hasDist) return false;
        }
        if (qLower) {
          const hay = `${s.name || ""} ${s.mainCategory || ""} ${s.subcategory || ""} ${s.shortDescription || ""} ${s.description || ""}`.toLowerCase();
          if (!hay.includes(qLower)) return false;
        }
        const price = Number(s.startingPrice) || 0;
        if (minP !== null && !Number.isNaN(minP) && price < minP) return false;
        if (maxP !== null && !Number.isNaN(maxP) && price > maxP) return false;
        return true;
      })
      .map((s) => {
        const rawImgs = Array.isArray(s.images) ? [...s.images] : [];
        const coverIdx = typeof s.coverImageIndex === "number" ? s.coverImageIndex : 0;
        if (coverIdx > 0 && coverIdx < rawImgs.length) {
          const [chosen] = rawImgs.splice(coverIdx, 1);
          rawImgs.unshift(chosen);
        }
        const orderedImages =
          rawImgs.length > 0
            ? rawImgs
            : s.categoryCoverImage
            ? [s.categoryCoverImage]
            : [];
        return {
          _id: s._id,
          isV2: true,
          v2Raw: s,
          title: s.name,
          about: s.shortDescription || s.description || "",
          description: s.description || s.shortDescription || "",
          images: orderedImages,
          price: Number(s.startingPrice) || 0,
          rentalPrice: Number(s.startingPrice) || 0,
          mainCategories: s.mainCategory ? [s.mainCategory] : [],
          subcategories: s.subcategory ? [s.subcategory] : [],
          city: Array.isArray(s.serviceLocations) && s.serviceLocations.length > 0 ? s.serviceLocations.join(", ") : s.vendor?.city || "Bihar",
          contactPhone: s.vendor?.phone || "",
          vendor: s.vendor,
          rating: 4.9,
        };
      });
  }, [v2Services, activeSubcat, selectedItemPill, filters]);

  const items = useMemo(() => {
    const merged = page === 1 ? [...legacyItems, ...filteredV2Items] : legacyItems;
    if (filters.sort === "priceAsc") {
      return [...merged].sort((a, b) => (Number(a.rentalPrice || a.price) || 0) - (Number(b.rentalPrice || b.price) || 0));
    }
    if (filters.sort === "priceDesc") {
      return [...merged].sort((a, b) => (Number(b.rentalPrice || b.price) || 0) - (Number(a.rentalPrice || a.price) || 0));
    }
    return merged;
  }, [legacyItems, filteredV2Items, page, filters.sort]);

  const totalCount = legacyTotal + filteredV2Items.length;

  // Show loading only when no cached data exists
  const loading = isLoading && items.length === 0;

  // Show warning from cached data
  useEffect(() => {
    if (cachedData?.warning) setWarningMessage(cachedData.warning);
    else setWarningMessage("");
  }, [cachedData]);

  const updateSubcatTab = (subcatId) => {
    setActiveSubcat(subcatId);
    setSelectedItemPill("");
    setPage(1);

    const nextParams = new URLSearchParams();
    if (subcatId !== "all") nextParams.set("subcat", subcatId);
    if (filters.q?.trim()) nextParams.set("q", filters.q.trim());
    if (filters.district?.trim()) nextParams.set("district", filters.district.trim());
    if (filters.minPrice !== "") nextParams.set("minPrice", filters.minPrice);
    if (filters.maxPrice !== "") nextParams.set("maxPrice", filters.maxPrice);
    if (filters.sort && filters.sort !== "newest") nextParams.set("sort", filters.sort);

    const queryStr = nextParams.toString();
    router.replace(`/categories/home-setup-pandal-tent-dj${queryStr ? `?${queryStr}` : ""}`);
  };

  const updateItemPill = (itemName) => {
    const nextVal = selectedItemPill === itemName ? "" : itemName;
    setSelectedItemPill(nextVal);
    setPage(1);

    const nextParams = new URLSearchParams();
    if (activeSubcat !== "all") nextParams.set("subcat", activeSubcat);
    if (nextVal) nextParams.set("item", nextVal);
    if (filters.q?.trim()) nextParams.set("q", filters.q.trim());
    if (filters.district?.trim()) nextParams.set("district", filters.district.trim());
    if (filters.minPrice !== "") nextParams.set("minPrice", filters.minPrice);
    if (filters.maxPrice !== "") nextParams.set("maxPrice", filters.maxPrice);
    if (filters.sort && filters.sort !== "newest") nextParams.set("sort", filters.sort);

    const queryStr = nextParams.toString();
    router.replace(`/categories/home-setup-pandal-tent-dj${queryStr ? `?${queryStr}` : ""}`);
  };

  const updateFilter = (patch) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    setPage(1);

    const nextParams = new URLSearchParams();
    if (activeSubcat !== "all") nextParams.set("subcat", activeSubcat);
    if (selectedItemPill) nextParams.set("item", selectedItemPill);
    if (next.q?.trim()) nextParams.set("q", next.q.trim());
    if (next.district?.trim()) nextParams.set("district", next.district.trim());
    if (next.minPrice !== "") nextParams.set("minPrice", next.minPrice);
    if (next.maxPrice !== "") nextParams.set("maxPrice", next.maxPrice);
    if (next.sort && next.sort !== "newest") nextParams.set("sort", next.sort);

    const queryStr = nextParams.toString();
    router.replace(`/categories/home-setup-pandal-tent-dj${queryStr ? `?${queryStr}` : ""}`);
  };

  const resetAllFilters = () => {
    setActiveSubcat("all");
    setSelectedItemPill("");
    setFilters({
      q: "",
      district: "",
      minPrice: "",
      maxPrice: "",
      sort: "newest",
    });
    setPage(1);
    router.replace(`/categories/home-setup-pandal-tent-dj`);
  };

  const currentSubcatData = useMemo(() => {
    return HOME_SETUP_SUBCATEGORIES.find((s) => s.id === activeSubcat) || HOME_SETUP_SUBCATEGORIES[0];
  }, [activeSubcat]);

  const hasActiveFilters = Boolean(
    activeSubcat !== "all" ||
    selectedItemPill ||
    filters.q ||
    filters.district ||
    filters.minPrice ||
    filters.maxPrice ||
    (filters.sort && filters.sort !== "newest")
  );

  return (
    <div className="bg-white min-h-screen">
      {/* Category Header Banner */}
      <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-amber-500/10 border-b border-amber-200/60 py-8 sm:py-12">
        <div className="w-full px-4 sm:px-6 lg:px-10 max-w-7xl mx-auto">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-xs text-muted mb-3 flex-wrap">
            <Link href="/" className="hover:text-amber-800 transition">{t("homeSetupList.home")}</Link>
            <span>/</span>
            <span className="text-amber-800 font-semibold">{t("homeSetupList.breadcrumbCurrent")}</span>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100/80 border border-amber-300 text-amber-900 text-xs font-bold uppercase tracking-wider mb-2">
                <span>🎪</span>
                <span>{t("homeSetupList.eyebrow")}</span>
              </div>
              <h1 className="font-serif text-2xl sm:text-3xl md:text-4xl font-bold text-ink">
                {t("homeSetupList.title")}
              </h1>
              <p className="text-muted text-xs sm:text-sm md:text-base mt-1.5 max-w-2xl leading-relaxed">
                {t("homeSetupList.subtitle")}
              </p>
            </div>

            <div className="shrink-0 flex items-center gap-3">
              <div className="bg-white px-4 py-2.5 rounded-2xl border border-amber-200 shadow-xs text-center">
                <span className="text-xl font-bold text-amber-900 block">{totalCount}</span>
                <span className="text-[11px] text-muted font-medium">{t("homeSetupList.availableSetups")}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Subcategory Navigation Bar (7 Catalogue Groups) */}
      <div className="sticky top-20 z-30 bg-white/95 backdrop-blur-md border-b border-line shadow-xs">
        <div className="w-full px-4 sm:px-6 lg:px-10 max-w-7xl mx-auto">
          <div className="flex items-center gap-2 overflow-x-auto py-3 scrollbar-none">
            {HOME_SETUP_SUBCATEGORIES.map((tab) => {
              const isActive = activeSubcat === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => updateSubcatTab(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap flex items-center gap-2 transition-all cursor-pointer shrink-0 border ${
                    isActive
                      ? "bg-amber-500 text-white border-amber-600 shadow-md shadow-amber-500/20"
                      : "bg-surface/80 hover:bg-amber-50 text-ink/80 border-line hover:border-amber-200"
                  }`}
                >
                  <span className="text-base">{tab.icon}</span>
                  <span>{t(`homeSetupList.subcategories.${tab.id}.name`, { defaultValue: tab.name })}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filter and Content Area */}
      <div className="w-full px-4 sm:px-6 lg:px-10 max-w-7xl mx-auto py-6 sm:py-8 space-y-6">
        {/* Quick Item Filter Chips for Selected Subcategory */}
        {currentSubcatData.items.length > 0 && (
          <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-100 space-y-2">
            <div className="flex items-center justify-between text-xs text-amber-900 font-bold uppercase tracking-wider">
              <span>
                {t("homeSetupList.includedEquipmentHeading", {
                  name: t(`homeSetupList.subcategories.${currentSubcatData.id}.name`, { defaultValue: currentSubcatData.name }),
                })}
              </span>
              {selectedItemPill && (
                <button
                  type="button"
                  onClick={() => setSelectedItemPill("")}
                  className="text-[11px] text-amber-800 hover:underline font-semibold"
                >
                  {t("homeSetupList.clearItemFilter")}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {currentSubcatData.items.map((itemName) => {
                const isSelected = selectedItemPill === itemName;
                return (
                  <button
                    key={itemName}
                    type="button"
                    onClick={() => updateItemPill(itemName)}
                    className={`text-xs px-3 py-1.5 rounded-lg border transition-all cursor-pointer font-medium flex items-center gap-1.5 ${
                      isSelected
                        ? "bg-amber-600 text-white border-amber-700 shadow-xs font-semibold"
                        : "bg-white text-ink/80 border-amber-200 hover:bg-amber-100/60"
                    }`}
                  >
                    <span>{isSelected ? "✓" : "+"}</span>
                    <span>{t(`homeSetupList.items.${itemName}`, { defaultValue: itemName })}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Search & Location Filter Bar */}
        <div className="bg-brand-50/60 p-3 sm:p-4 rounded-2xl border border-brand-100 grid grid-cols-2 md:flex md:flex-row gap-2.5 sm:gap-3 items-stretch md:items-center justify-between">
          <div className="col-span-2 md:flex-1 flex flex-col sm:flex-row gap-2.5 sm:gap-3">
            {/* Search Input */}
            <div className="flex-1 relative">
              <input
                type="text"
                placeholder={t("homeSetupList.searchPlaceholder")}
                value={filters.q}
                onChange={(e) => updateFilter({ q: e.target.value })}
                className="w-full pl-8 sm:pl-9 pr-3 py-2 rounded-xl border border-brand-200 bg-white text-ink text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-xs"
              />
              <span className="absolute left-2.5 sm:left-3 top-2.5 text-muted text-xs">🔍</span>
            </div>

            {/* District & Sort row on mobile */}
            <div className="grid grid-cols-2 sm:flex gap-2 sm:gap-2.5 shrink-0">
              <select
                value={filters.district}
                onChange={(e) => updateFilter({ district: e.target.value })}
                className="w-full sm:w-52 px-2.5 sm:px-3 py-2 rounded-xl border border-brand-200 bg-white text-ink text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer shadow-xs truncate"
              >
                <option value="">{t("homeSetupList.allDistricts")}</option>
                {ALL_BIHAR_DISTRICTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>

              <select
                value={filters.sort}
                onChange={(e) => updateFilter({ sort: e.target.value })}
                className="w-full sm:w-auto px-2.5 sm:px-3 py-2 rounded-xl border border-brand-200 bg-white text-ink text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer shadow-xs"
              >
                <option value="newest">{t("homeSetupList.sortNewest")}</option>
                <option value="priceAsc">{t("homeSetupList.sortPriceAsc")}</option>
                <option value="priceDesc">{t("homeSetupList.sortPriceDesc")}</option>
                <option value="rating">{t("homeSetupList.sortRating")}</option>
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="col-span-2 md:col-span-1 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={resetAllFilters}
                className="w-full md:w-auto px-3 py-2 rounded-xl bg-white hover:bg-gray-100 text-muted hover:text-ink text-xs font-semibold border border-line transition cursor-pointer shadow-xs"
              >
                {t("homeSetupList.resetShortBtn")}
              </button>
            </div>
          )}
        </div>

        {/* Warning banner */}
        {warningMessage && (
          <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs font-medium text-amber-800">
            ⚠️ {warningMessage}
          </div>
        )}

        {/* Active Filter Badges */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-muted mr-1">{t("homeSetupList.activeLabel")}</span>
            {activeSubcat !== "all" && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold">
                {t("homeSetupList.chipCategory", { val: t(`homeSetupList.subcategories.${activeSubcat}.name`, { defaultValue: activeSubcat }) })}
                <button type="button" onClick={() => updateSubcatTab("all")} className="hover:text-red-600">×</button>
              </span>
            )}
            {selectedItemPill && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold">
                {t("homeSetupList.chipEquipment", { val: t(`homeSetupList.items.${selectedItemPill}`, { defaultValue: selectedItemPill }) })}
                <button type="button" onClick={() => setSelectedItemPill("")} className="hover:text-red-600">×</button>
              </span>
            )}
            {filters.district && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold">
                {t("homeSetupList.chipDistrict", { val: filters.district })}
                <button type="button" onClick={() => updateFilter({ district: "" })} className="hover:text-red-600">×</button>
              </span>
            )}
            {filters.q && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold">
                "{filters.q}"
                <button type="button" onClick={() => updateFilter({ q: "" })} className="hover:text-red-600">×</button>
              </span>
            )}
          </div>
        )}

        {/* Listings Grid */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="rounded-2xl border border-line bg-surface/50 h-96 animate-pulse p-4 space-y-3">
                <div className="w-full h-48 bg-gray-200 rounded-xl" />
                <div className="w-3/4 h-5 bg-gray-200 rounded-md" />
                <div className="w-1/2 h-4 bg-gray-200 rounded-md" />
                <div className="w-full h-10 bg-gray-200 rounded-xl mt-4" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center border-2 border-dashed border-amber-200 rounded-2xl bg-amber-50/30 p-8 space-y-3">
            <span className="text-4xl">🎪</span>
            <h3 className="font-serif font-bold text-lg sm:text-xl text-ink">
              {t("homeSetupList.emptyTitle")}
            </h3>
            <p className="text-muted text-xs sm:text-sm max-w-md mx-auto">
              {t("homeSetupList.emptySubtitle")}
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-2 px-4 py-2 bg-amber-600 text-white rounded-xl text-xs font-bold hover:bg-amber-700 transition"
            >
              {t("homeSetupList.resetFiltersBtn")}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-6">
            {items.map((item) => {
              const activeCatPhoto =
                activeSubcat !== "all"
                  ? ((Array.isArray(item.categoryPhotosMap?.[activeSubcat]) && item.categoryPhotosMap[activeSubcat][0]) ||
                     (Array.isArray(item.categoryPhotos) && item.categoryPhotos.find((cp) => cp?.categoryName === activeSubcat)?.images?.[0]))
                  : null;

              const rawImage =
                activeCatPhoto ||
                item.images?.[0] ||
                "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226356/flipsaura/categories/category_home-setup-pandal-tent-dj.png";
              const displayImage = cldUrl(rawImage, "f_auto,q_auto,w_600");
              const priceVal = Number(item.rentalPrice || item.price) || 0;
              const mainCats = Array.isArray(item.mainCategories) ? item.mainCategories : [];
              const subcats = Array.isArray(item.subcategories) ? item.subcategories : [];
              const vendorPhone = item.contactPhone || item.vendor?.phone || "";

              return (
                <div
                  key={item._id}
                  className="rounded-2xl border border-brand-100 bg-white overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col group"
                >
                  {/* Card Image */}
                  {item.isV2 ? (
                    <button
                      type="button"
                      onClick={() => setSelectedV2Service(item.v2Raw)}
                      className="relative aspect-[16/10] block w-full overflow-hidden bg-gray-100 text-left cursor-pointer"
                    >
                      <img
                        src={displayImage}
                        alt={item.title}
                        width={600}
                        height={375}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                      <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500 text-white shadow-xs">
                          {t("homeSetupList.homeSetupBadge")}
                        </span>
                      </div>
                      <div className="absolute bottom-2.5 left-3 right-3 text-white">
                        <span className="text-xs font-semibold flex items-center gap-1 drop-shadow-sm">
                          <span>📍</span>
                          <span>{item.city || "Bihar"}</span>
                        </span>
                      </div>
                    </button>
                  ) : (
                    <Link href={`/product/${item._id}`} className="relative aspect-[16/10] block overflow-hidden bg-gray-100">
                      <img
                        src={displayImage}
                        alt={item.title}
                        width={600}
                        height={375}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />

                      {/* Verified & Featured Badges */}
                      <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500 text-white shadow-xs">
                          {t("homeSetupList.homeSetupBadge")}
                        </span>
                        {activeCatPhoto && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-600 text-white shadow-xs">
                            📸 {activeSubcat}
                          </span>
                        )}
                        {item.featured && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-600 text-white shadow-xs">
                            ⭐ {t("homeSetupList.featuredBadge")}
                          </span>
                        )}
                      </div>

                      {/* Rating badge */}
                      <div className="absolute top-3 right-3 px-2 py-0.5 rounded-lg bg-black/60 backdrop-blur-xs text-white text-[11px] font-bold flex items-center gap-1">
                        <span>★</span>
                        <span>{item.rating?.toFixed(1) || "4.8"}</span>
                      </div>

                      {/* Location at bottom of photo */}
                      <div className="absolute bottom-2.5 left-3 right-3 text-white">
                        <span className="text-xs font-semibold flex items-center gap-1 drop-shadow-sm">
                          <span>📍</span>
                          <span>{item.locality ? `${item.locality}, ${item.city}` : item.city || "Bihar"}</span>
                        </span>
                      </div>
                    </Link>
                  )}

                  {/* Card Body */}
                  <div className="p-2.5 sm:p-5 flex-1 flex flex-col justify-between space-y-2 sm:space-y-3.5">
                    <div>
                      {item.isV2 ? (
                        <button
                          type="button"
                          onClick={() => setSelectedV2Service(item.v2Raw)}
                          className="text-left w-full cursor-pointer"
                        >
                          <h3 className="font-serif font-bold text-[13px] sm:text-lg text-ink hover:text-amber-800 transition line-clamp-1">
                            {item.title}
                          </h3>
                        </button>
                      ) : (
                        <Link href={`/product/${item._id}`}>
                          <h3 className="font-serif font-bold text-[13px] sm:text-lg text-ink hover:text-amber-800 transition line-clamp-1">
                            {item.title}
                          </h3>
                        </Link>
                      )}

                      {item.about && (
                        <p className="hidden sm:block text-muted text-xs line-clamp-2 mt-1 leading-relaxed">
                          {item.about}
                        </p>
                      )}

                      {/* Main Category Service Tags */}
                      {mainCats.length > 0 && (
                        <div className="hidden sm:flex flex-wrap gap-1.5 mt-3">
                          {mainCats.slice(0, 4).map((catName, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-900"
                            >
                              <span>✓</span>
                              <span>{catName}</span>
                            </span>
                          ))}
                          {mainCats.length > 4 && (
                            <span className="text-[10px] font-semibold text-muted px-1 self-center">
                              {t("homeSetupList.moreCount", { count: mainCats.length - 4 })}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Specific Subcategory Equipment Chips */}
                      {subcats.length > 0 && (
                        <div className="mt-2.5 pt-2 border-t border-brand-50 flex flex-wrap gap-1">
                          {subcats.slice(0, 3).map((sub, sIdx) => (
                            <span
                              key={sIdx}
                              className="text-[10px] text-muted bg-surface px-2 py-0.5 rounded border border-line"
                            >
                              • {sub}
                            </span>
                          ))}
                          {subcats.length > 3 && (
                            <span className="text-[10px] text-muted self-center">
                              {t("homeSetupList.moreItemsCount", { count: subcats.length - 3 })}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Category Photos Count Pill */}
                      {(() => {
                        const catEntries = Object.entries(item.categoryPhotosMap || {}).filter(([_, imgs]) => Array.isArray(imgs) && imgs.length > 0);
                        if (catEntries.length > 0) {
                          const totalImgs = catEntries.reduce((sum, [_, imgs]) => sum + imgs.length, 0);
                          return (
                            <div className="mt-2.5 flex items-center gap-1.5 text-[10px] font-bold text-amber-900 bg-amber-50/90 border border-amber-200/90 px-2 py-1 rounded-lg">
                              <span>📸</span>
                              <span>{t("homeSetupList.realPhotosAcrossCats", { photos: totalImgs, categories: catEntries.length })}</span>
                            </div>
                          );
                        }
                        return null;
                      })()}
                    </div>

                    {/* Price & Actions Footer */}
                    <div className="pt-3 border-t border-line space-y-2.5">
                      <div className="flex items-baseline justify-between">
                        <div>
                          <span className="text-[10px] text-muted uppercase font-bold tracking-wider block">
                            {t("homeSetupList.setupPackagePrice")}
                          </span>
                          <span className="text-xl font-bold text-amber-900">
                            {priceVal > 0 ? `₹${priceVal.toLocaleString("en-IN")}` : t("homeSetupList.onRequest")}
                          </span>
                        </div>

                        <span className="text-[11px] text-muted font-medium bg-amber-50 text-amber-800 px-2.5 py-1 rounded-lg border border-amber-200">
                          {t("homeSetupList.completeSetupBadge")}
                        </span>
                      </div>

                      {/* Contact & View Buttons */}
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        {vendorPhone ? (
                          <a
                            href={`tel:${vendorPhone}`}
                            className="px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100/80 text-amber-900 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                          >
                            <span>📞</span>
                            <span>{t("homeSetupList.callBtn")}</span>
                          </a>
                        ) : (
                          <a
                            href="tel:9876543210"
                            className="px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100/80 text-amber-900 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                          >
                            <span>📞</span>
                            <span>{t("homeSetupList.enquireBtn")}</span>
                          </a>
                        )}

                        {item.isV2 ? (
                          <button
                            type="button"
                            onClick={() => setSelectedV2Service(item.v2Raw)}
                            className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer shadow-xs"
                          >
                            <span>{t("homeSetupList.viewSetupBtn")}</span>
                            <span>→</span>
                          </button>
                        ) : (
                          <Link
                            href={`/product/${item._id}`}
                            className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer shadow-xs"
                          >
                            <span>{t("homeSetupList.viewSetupBtn")}</span>
                            <span>→</span>
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="pt-6 flex justify-center">
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={(p) => {
                setPage(p);
                window.scrollTo({ top: 200, behavior: "smooth" });
              }}
            />
          </div>
        )}

        {/* V2 Home Setup Service Detail Modal */}
        {selectedV2Service && (
          <div
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setSelectedV2Service(null)}
          >
            <div
              className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-amber-200 p-6 space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                    {selectedV2Service.mainCategory} • {selectedV2Service.subcategory}
                  </span>
                  <h2 className="font-serif text-2xl font-bold text-ink mt-2">
                    {selectedV2Service.name}
                  </h2>
                  <p className="text-xs text-muted mt-1">
                    {t("homeSetupList.providedBy")}{" "}
                    <b className="text-ink">{selectedV2Service.vendor?.name || t("homeSetupList.verifiedPartner")}</b>
                    {selectedV2Service.serviceLocations?.length > 0 && ` • ${t("homeSetupList.locationsLabel")} ${selectedV2Service.serviceLocations.join(", ")}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedV2Service(null)}
                  className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-ink font-bold flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {selectedV2Service.images?.[0] && (
                <div className="relative w-full h-56 rounded-2xl overflow-hidden border border-amber-100">
                  <img
                    src={cldUrl(selectedV2Service.images[0], "f_auto,q_auto,w_800")}
                    alt={selectedV2Service.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <p className="text-sm text-ink/85 leading-relaxed">
                {selectedV2Service.description || selectedV2Service.shortDescription}
              </p>

              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-center justify-between flex-wrap gap-3">
                <div>
                  <span className="text-xs text-muted font-semibold block">{t("homeSetupList.startingPrice")}</span>
                  <span className="text-2xl font-bold text-amber-900">
                    {Number(selectedV2Service.startingPrice) > 0
                      ? `₹${Number(selectedV2Service.startingPrice).toLocaleString("en-IN")}`
                      : t("homeSetupList.customQuote")}
                  </span>
                  <span className="text-xs text-muted ml-1.5">
                    ({String(selectedV2Service.pricingModel || "per_event").replace(/_/g, " ")})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {selectedV2Service.vendor?.phone && (
                    <a
                      href={`tel:${selectedV2Service.vendor.phone}`}
                      className="px-4 py-2.5 rounded-xl border border-amber-300 bg-white text-amber-900 text-xs font-bold"
                    >
                      📞 {t("homeSetupList.callPartnerBtn")}
                    </a>
                  )}
                  <a
                    href={`https://wa.me/${WHATSAPP_ADMIN_PHONE.replace(/[^\d]/g, "")}?text=${encodeURIComponent(
                      `Hello Beplanr! I would like to book or inquire about ${selectedV2Service.name} (${selectedV2Service.mainCategory} - ${selectedV2Service.subcategory}).`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    💬 {t("homeSetupList.whatsappBookBtn")}
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bihar 38-District Internal Links for Home Setup & Pandal */}
        <section className="mt-10 rounded-2xl border border-brand-100 bg-brand-50/35 p-5 sm:p-6">
          <h2 className="font-serif text-lg sm:text-xl font-bold text-ink mb-2">
            Book Verified Home Setup, Pandal, Tent &amp; DJ Across All 38 Districts of Bihar
          </h2>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            Compare waterproof pandals, royal shamianas, German hangers, VIP furniture, lighting, and DJ setups for weddings across Patna, Gaya, Muzaffarpur, Darbhanga, Bhagalpur, Purnia, and every district of Bihar.
          </p>
          <div className="mt-4 pt-3 border-t border-brand-100/80">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-700 mb-2.5">
              Browse Home Setup &amp; Tent Services by Bihar District
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {BIHAR_DISTRICTS.map((d) => (
                <Link
                  key={d.slug}
                  href={`/bihar/${d.slug}/home-setup-pandal-tent-dj`}
                  className="px-2.5 py-1 rounded-full text-xs bg-white border border-brand-200/80 text-ink/85 hover:text-brand-700 hover:border-brand-400 transition-colors"
                >
                  {d.name}
                </Link>
              ))}
              <Link
                href="/bihar-wedding-services"
                className="px-2.5 py-1 rounded-full text-xs bg-brand-600 text-white hover:bg-brand-700 transition-colors"
              >
                All 38 Districts Directory →
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

