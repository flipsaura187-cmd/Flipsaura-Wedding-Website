"use client";
import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import Link from "@/compat/Link";
import { useRouter, useSearchParams } from "@/compat/navigation";
import Pagination from "@/components/Pagination";
import AddToCartButton from "@/components/AddToCartButton";
import WishlistButton from "@/components/WishlistButton";
import { useDispatch, useSelector } from "react-redux";
import { cldUrl } from "@/lib/cloudinary";
import { getVenueCapacityStats } from "@/lib/venueUtils";
import { getDiscountSummary } from "@/lib/pricingUtils";
import { CANONICAL_ORIGIN, usePageMeta } from "@/lib/usePageMeta";
import { BIHAR_DISTRICTS } from "@/lib/biharSeoData";
import {
  fetchCategoryItems,
  fetchFilterMeta,
  selectCategoryError,
  selectCategoryItems,
  selectCategoryLoading,
  selectFilterMeta,
} from "@/store/listingsSlice";

const ALL_BIHAR_DISTRICTS = [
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
];

export const VENUE_CATEGORY_TABS = [
  { id: "all", label: "All Venues", icon: "🏛️" },
  { id: "Banquet Halls", label: "Banquet Halls", icon: "🏢" },
  { id: "Marriage Garden / Lawns", label: "Marriage Garden / Lawns", icon: "🌿" },
  { id: "Wedding Resorts", label: "Wedding Resorts", icon: "🏰" },
  { id: "Small Function / Party Halls", label: "Party Halls", icon: "🎉" },
  { id: "Meeting Halls", label: "Meeting Halls", icon: "🤝" },
];

export const SPACE_FILTER_OPTIONS = [
  { id: "Indoor", label: "Indoor (Banquet Hall)", icon: "🏛️" },
  { id: "Outdoor", label: "Outdoor (Lawn / Garden)", icon: "🌿" },
  { id: "Poolside", label: "Poolside", icon: "🏊" },
  { id: "Terrace", label: "Terrace / Rooftop", icon: "🌇" },
  { id: "Courtyard", label: "Courtyard", icon: "🏕️" },
];

export const FEATURE_FILTER_OPTIONS = [
  "In-House Catering Available",
  "Outside Catering Allowed",
  "Central Air Conditioning (AC)",
  "24/7 Power Backup Generator",
  "Valet Parking Available",
  "Bridal Dressing Room Available",
  "DJ & Sound System Allowed",
  "Hawan & Fire Rituals Permitted",
  "Baraat Allowed with Band",
  "Overnight Wedding Allowed",
];

export default function VenueListingView() {
  const { t } = useTranslation("listings");
  const router = useRouter();
  const sp = useSearchParams();
  const dispatch = useDispatch();

  const [page, setPage] = useState(parseInt(sp.get("page") || "1", 10));

  // Mobile filters drawer open/close
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  usePageMeta({
    title: "Wedding Venues, Banquet Halls & Marriage Lawns in Patna & Bihar | Beplanr",
    description:
      "Compare verified wedding venues, AC banquet halls, marriage gardens, and resorts across Patna, Gaya, Muzaffarpur, Darbhanga, and all 38 Bihar districts on Beplanr.",
    canonical: `${CANONICAL_ORIGIN}/categories/venues`,
    ogImage: `${CANONICAL_ORIGIN}/images/categories/venues.jpg`,
    jsonLdId: "venues-category-schema",
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${CANONICAL_ORIGIN}/` },
            { "@type": "ListItem", position: 2, name: "Wedding Venues & Banquets", item: `${CANONICAL_ORIGIN}/categories/venues` },
          ],
        },
        {
          "@type": "CollectionPage",
          name: "Wedding Venues, Banquet Halls & Marriage Lawns in Patna & Bihar",
          url: `${CANONICAL_ORIGIN}/categories/venues`,
        },
      ],
    },
  });

  // Filter State (Matching all 9 User Requirements)
  const [filters, setFilters] = useState({
    q: sp.get("q") || "",
    district: sp.get("district") || sp.get("city") || "",
    locality: sp.get("locality") || "",
    minGuests: sp.get("minGuests") || "",
    maxGuests: sp.get("maxGuests") || "",
    minRooms: sp.get("minRooms") || "",
    maxPricePerPlate: sp.get("maxPricePerPlate") || "",
    minRental: sp.get("minRental") || "",
    maxRental: sp.get("maxRental") || "",
    venueType: sp.get("venueType") || "all",
    space: sp.get("space") || "",
    minRating: sp.get("minRating") || "",
    features: sp.get("features") ? sp.get("features").split(",") : [],
    sort: sp.get("sort") || "newest",
  });

  const venueQueryParams = useMemo(() => {
    const p = { page: String(page) };
    if (filters.q?.trim()) p.q = filters.q.trim();
    if (filters.district?.trim()) p.district = filters.district.trim();
    if (filters.locality?.trim()) p.locality = filters.locality.trim();
    if (filters.minGuests) p.minGuests = filters.minGuests;
    if (filters.maxGuests) p.maxGuests = filters.maxGuests;
    if (filters.minRooms) p.minRooms = filters.minRooms;
    if (filters.maxPricePerPlate) p.maxPricePerPlate = filters.maxPricePerPlate;
    if (filters.minRental) p.minRental = filters.minRental;
    if (filters.maxRental) p.maxRental = filters.maxRental;
    if (filters.venueType && filters.venueType !== "all") p.venueType = filters.venueType;
    if (filters.space) p.space = filters.space;
    if (filters.minRating) p.minRating = filters.minRating;
    if (Array.isArray(filters.features) && filters.features.length > 0) {
      p.features = filters.features.join(",");
    }
    if (filters.sort && filters.sort !== "newest") p.sort = filters.sort;
    return p;
  }, [page, filters]);

  // ── Redux selectors (instant from store, 0ms on revisit) ──────────────
  const cachedData = useSelector(selectCategoryItems("venues", venueQueryParams));
  const isLoadingFromRedux = useSelector(selectCategoryLoading("venues", venueQueryParams));
  const venueError = useSelector(selectCategoryError("venues", venueQueryParams));
  const filterMetaFromRedux = useSelector(selectFilterMeta("venues"));

  const venues = cachedData?.items || [];
  const totalCount = cachedData?.total ?? venues.length;
  const totalPages = cachedData?.totalPages || 1;
  const loading = !cachedData && isLoadingFromRedux;
  const filterMeta = filterMetaFromRedux?.venueFilterMeta || filterMetaFromRedux || null;

  // ── Dispatch fetches (thunks handle cache-hit skip internally) ─────────
  useEffect(() => {
    dispatch(fetchCategoryItems({ slug: "venues", params: venueQueryParams }));
  }, [dispatch, JSON.stringify(venueQueryParams)]);

  useEffect(() => {
    dispatch(fetchFilterMeta("venues"));
  }, [dispatch]);

  // Update filter & sync URL (run router.replace outside state updater to avoid BrowserRouter warning)
  const updateFilter = (patch) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    setPage(1);

    const nextParams = new URLSearchParams();
    if (next.q?.trim()) nextParams.set("q", next.q.trim());
    if (next.district?.trim()) nextParams.set("district", next.district.trim());
    if (next.locality?.trim()) nextParams.set("locality", next.locality.trim());
    if (next.minGuests) nextParams.set("minGuests", next.minGuests);
    if (next.maxGuests) nextParams.set("maxGuests", next.maxGuests);
    if (next.minRooms) nextParams.set("minRooms", next.minRooms);
    if (next.maxPricePerPlate) nextParams.set("maxPricePerPlate", next.maxPricePerPlate);
    if (next.minRental) nextParams.set("minRental", next.minRental);
    if (next.maxRental) nextParams.set("maxRental", next.maxRental);
    if (next.venueType && next.venueType !== "all") nextParams.set("venueType", next.venueType);
    if (next.space) nextParams.set("space", next.space);
    if (next.minRating) nextParams.set("minRating", next.minRating);
    if (Array.isArray(next.features) && next.features.length > 0) {
      nextParams.set("features", next.features.join(","));
    }
    if (next.sort && next.sort !== "newest") nextParams.set("sort", next.sort);

    const queryStr = nextParams.toString();
    router.replace(`/categories/venues${queryStr ? `?${queryStr}` : ""}`);
  };

  const resetAllFilters = () => {
    setFilters({
      q: "",
      district: "",
      locality: "",
      minGuests: "",
      maxGuests: "",
      minRooms: "",
      maxPricePerPlate: "",
      minRental: "",
      maxRental: "",
      venueType: "all",
      space: "",
      minRating: "",
      features: [],
      sort: "newest",
    });
    setPage(1);
    router.replace("/categories/venues");
  };

  const toggleFeature = (feat) => {
    const list = Array.isArray(filters.features) ? [...filters.features] : [];
    const idx = list.indexOf(feat);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(feat);
    }
    updateFilter({ features: list });
  };

  const hasActiveFilters = Boolean(
    filters.q ||
    filters.district ||
    filters.locality ||
    filters.minGuests ||
    filters.maxGuests ||
    filters.minRooms ||
    filters.maxPricePerPlate ||
    filters.minRental ||
    filters.maxRental ||
    (filters.venueType && filters.venueType !== "all") ||
    filters.space ||
    filters.minRating ||
    (filters.features && filters.features.length > 0) ||
    (filters.sort && filters.sort !== "newest")
  );

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.q) count++;
    if (filters.district) count++;
    if (filters.locality) count++;
    if (filters.minGuests || filters.maxGuests) count++;
    if (filters.minRooms) count++;
    if (filters.maxPricePerPlate) count++;
    if (filters.minRental || filters.maxRental) count++;
    if (filters.venueType && filters.venueType !== "all") count++;
    if (filters.space) count++;
    if (filters.minRating) count++;
    if (filters.features?.length) count += filters.features.length;
    return count;
  }, [filters]);

  return (
    <section className="py-4 sm:py-10 bg-slate-50 min-h-screen w-full">
      <div className="w-full px-2.5 sm:px-6 lg:px-10 xl:px-12">
        {/* Hero Header */}
        <div className="mb-3.5 sm:mb-6 flex flex-col md:flex-row md:items-end md:justify-between gap-2.5 sm:gap-4 bg-white p-3.5 sm:p-8 rounded-2xl sm:rounded-3xl border border-brand-100 shadow-xs">
          <div>
            <div className="flex items-center justify-between sm:justify-start gap-2 mb-1 sm:mb-1.5 flex-wrap">
              <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider sm:tracking-widest text-brand-600 bg-brand-50 px-2.5 py-0.5 rounded-full border border-brand-200 whitespace-nowrap">
                {t("venueList.curatedBadge")}
              </span>
              <span className="text-[11px] sm:text-xs text-muted font-medium whitespace-nowrap">
                • {totalCount === 1
                    ? t("venueList.venuesAvailableSingle", { count: totalCount })
                    : t("venueList.venuesAvailablePlural", { count: totalCount })}
              </span>
            </div>
            <h1 className="font-serif text-xl sm:text-4xl font-bold text-ink leading-tight">
              {t("venueList.title")}
            </h1>
            <p className="hidden sm:block text-xs sm:text-sm text-muted mt-1.5 max-w-2xl">
              {t("venueList.subtitle")}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Mobile Filter Toggle Button */}
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 text-white font-bold text-xs shadow-md shadow-brand-600/20"
            >
              <span>⚡ {t("venueList.filtersBtn")}</span>
              {activeFilterCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-white text-brand-700 text-[10px] font-bold flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border border-brand-200 text-ink/80 hover:bg-brand-50 text-xs font-bold transition-colors cursor-pointer"
              >
                {t("venueList.resetFiltersBtn")}
              </button>
            )}
          </div>
        </div>

        {/* Category Tabs: Banquet, Lawn, Resort, Party Halls */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2.5 sm:overflow-x-auto pb-1 sm:pb-3 mb-3.5 sm:mb-6 scrollbar-none">
          {VENUE_CATEGORY_TABS.map((tab) => {
            const isActive = filters.venueType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => updateFilter({ venueType: tab.id })}
                className={`px-2.5 py-1.5 sm:px-5 sm:py-2.5 rounded-xl sm:rounded-2xl text-[11px] sm:text-sm font-bold whitespace-nowrap transition-all duration-200 flex items-center gap-1.5 sm:gap-2 cursor-pointer ${
                  isActive
                    ? "bg-brand-600 text-white shadow-md shadow-brand-600/20 sm:scale-[1.02]"
                    : "bg-white text-ink/80 border border-brand-100 hover:bg-brand-50/60 hover:text-brand-700"
                }`}
              >
                <span className="text-xs sm:text-base">{tab.icon}</span>
                <span>{t(`venueList.tabs.${tab.id}`, { defaultValue: tab.label })}</span>
              </button>
            );
          })}
        </div>

        {/* Active Filter Badges */}
        {hasActiveFilters && (
          <div className="mb-6 flex flex-wrap items-center gap-2 bg-white p-3 rounded-2xl border border-brand-100 shadow-2xs">
            <span className="text-xs font-bold text-brand-900 mr-1 flex items-center gap-1">
              <span>⚡</span> {t("venueList.activeFilters", { count: activeFilterCount })}
            </span>

            {filters.q && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200 text-xs font-medium">
                {t("venueList.chipKeyword", { val: filters.q })}
                <button type="button" onClick={() => updateFilter({ q: "" })} className="hover:text-red-600 ml-0.5">
                  ×
                </button>
              </span>
            )}

            {filters.district && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200 text-xs font-medium">
                {t("venueList.chipCity", { val: filters.district })}
                <button type="button" onClick={() => updateFilter({ district: "" })} className="hover:text-red-600 ml-0.5">
                  ×
                </button>
              </span>
            )}

            {filters.locality && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200 text-xs font-medium">
                {t("venueList.chipLocality", { val: filters.locality })}
                <button type="button" onClick={() => updateFilter({ locality: "" })} className="hover:text-red-600 ml-0.5">
                  ×
                </button>
              </span>
            )}

            {(filters.minGuests || filters.maxGuests) && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200 text-xs font-medium">
                👥 {t("venueList.chipGuests", { min: filters.minGuests || "0", max: filters.maxGuests || t("venueList.anyLabel") })}
                <button
                  type="button"
                  onClick={() => updateFilter({ minGuests: "", maxGuests: "" })}
                  className="hover:text-red-600 ml-0.5"
                >
                  ×
                </button>
              </span>
            )}

            {filters.minRooms && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200 text-xs font-medium">
                🛏️ {t("venueList.chipRooms", { min: filters.minRooms })}
                <button type="button" onClick={() => updateFilter({ minRooms: "" })} className="hover:text-red-600 ml-0.5">
                  ×
                </button>
              </span>
            )}

            {filters.maxPricePerPlate && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-medium">
                🍽️ {t("venueList.chipPlate", { max: Number(filters.maxPricePerPlate).toLocaleString("en-IN") })}
                <button type="button" onClick={() => updateFilter({ maxPricePerPlate: "" })} className="hover:text-red-600 ml-0.5">
                  ×
                </button>
              </span>
            )}

            {(filters.minRental || filters.maxRental) && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-medium">
                💰 {t("venueList.chipRent", {
                  min: filters.minRental ? `₹${Number(filters.minRental).toLocaleString("en-IN")}` : "₹0",
                  max: filters.maxRental ? `₹${Number(filters.maxRental).toLocaleString("en-IN")}` : t("venueList.anyLabel"),
                })}
                <button
                  type="button"
                  onClick={() => updateFilter({ minRental: "", maxRental: "" })}
                  className="hover:text-red-600 ml-0.5"
                >
                  ×
                </button>
              </span>
            )}

            {filters.venueType && filters.venueType !== "all" && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-medium">
                {t("venueList.chipType", { val: t(`venueList.tabs.${filters.venueType}`, { defaultValue: filters.venueType }) })}
                <button type="button" onClick={() => updateFilter({ venueType: "all" })} className="hover:text-red-600 ml-0.5">
                  ×
                </button>
              </span>
            )}

            {filters.space && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-800 border border-purple-200 text-xs font-medium">
                {t("venueList.chipSpace", { val: t(`venueList.spaces.${filters.space}`, { defaultValue: filters.space }) })}
                <button type="button" onClick={() => updateFilter({ space: "" })} className="hover:text-red-600 ml-0.5">
                  ×
                </button>
              </span>
            )}

            {filters.minRating && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-medium">
                ★ {t("venueList.chipRating", { min: filters.minRating })}
                <button type="button" onClick={() => updateFilter({ minRating: "" })} className="hover:text-red-600 ml-0.5">
                  ×
                </button>
              </span>
            )}

            {Array.isArray(filters.features) &&
              filters.features.map((f) => (
                <span
                  key={f}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200 text-xs font-medium"
                >
                  ✓ {t(`venueList.features.${f}`, { defaultValue: f })}
                  <button type="button" onClick={() => toggleFeature(f)} className="hover:text-red-600 ml-0.5">
                    ×
                  </button>
                </span>
              ))}

            <button
              type="button"
              onClick={resetAllFilters}
              className="text-xs text-brand-600 hover:text-brand-800 font-bold underline ml-2 cursor-pointer"
            >
              {t("venueList.clearAllBtn")}
            </button>
          </div>
        )}

        {/* Main Content Layout: Filters Sidebar + Venues Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
          {/* DESKTOP FILTERS SIDEBAR */}
          <aside className="hidden lg:block lg:col-span-1 bg-white p-5 rounded-3xl border border-brand-100 shadow-xs space-y-6 sticky top-24 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-brand-100">
              <h2 className="font-serif font-bold text-base text-ink flex items-center gap-1.5">
                <span>⚡</span> {t("venueList.narrowDown")}
              </h2>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs text-brand-600 hover:text-brand-800 font-bold"
                >
                  {t("venueList.resetShort")}
                </button>
              )}
            </div>

            {/* 1. City / Locality Filter */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-ink uppercase tracking-wider">
                📍 {t("venueList.cityLocalityLabel")}
              </label>
              <select
                value={filters.district}
                onChange={(e) => updateFilter({ district: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-brand-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white"
              >
                <option value="">{t("venueList.allDistricts")}</option>
                {ALL_BIHAR_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={filters.locality}
                onChange={(e) => updateFilter({ locality: e.target.value })}
                placeholder={t("venueList.localityPlaceholder")}
                className="w-full px-3 py-2 rounded-xl border border-brand-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            {/* 2. No. of Guests (Capacity) */}
            <div className="space-y-2 pt-3 border-t border-brand-50">
              <label className="block text-xs font-bold text-ink uppercase tracking-wider">
                👥 {t("venueList.guestsCountLabel")}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => updateFilter({ minGuests: "50", maxGuests: "200" })}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                    filters.minGuests === "50" && filters.maxGuests === "200"
                      ? "bg-brand-600 text-white border-brand-600 shadow-xs"
                      : "bg-surface text-ink border-brand-100 hover:border-brand-300"
                  }`}
                >
                  50 - 200
                </button>
                <button
                  type="button"
                  onClick={() => updateFilter({ minGuests: "200", maxGuests: "500" })}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                    filters.minGuests === "200" && filters.maxGuests === "500"
                      ? "bg-brand-600 text-white border-brand-600 shadow-xs"
                      : "bg-surface text-ink border-brand-100 hover:border-brand-300"
                  }`}
                >
                  200 - 500
                </button>
                <button
                  type="button"
                  onClick={() => updateFilter({ minGuests: "500", maxGuests: "1000" })}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                    filters.minGuests === "500" && filters.maxGuests === "1000"
                      ? "bg-brand-600 text-white border-brand-600 shadow-xs"
                      : "bg-surface text-ink border-brand-100 hover:border-brand-300"
                  }`}
                >
                  500 - 1000
                </button>
                <button
                  type="button"
                  onClick={() => updateFilter({ minGuests: "1000", maxGuests: "" })}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                    filters.minGuests === "1000" && !filters.maxGuests
                      ? "bg-brand-600 text-white border-brand-600 shadow-xs"
                      : "bg-surface text-ink border-brand-100 hover:border-brand-300"
                  }`}
                >
                  1000+
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="number"
                  min="0"
                  value={filters.minGuests}
                  onChange={(e) => updateFilter({ minGuests: e.target.value })}
                  placeholder={t("venueList.minGuestsPlaceholder")}
                  className="w-1/2 px-2.5 py-1.5 rounded-lg border border-brand-200 text-xs"
                />
                <span className="text-xs text-muted">-</span>
                <input
                  type="number"
                  min="0"
                  value={filters.maxGuests}
                  onChange={(e) => updateFilter({ maxGuests: e.target.value })}
                  placeholder={t("venueList.maxGuestsPlaceholder")}
                  className="w-1/2 px-2.5 py-1.5 rounded-lg border border-brand-200 text-xs"
                />
              </div>
            </div>

            {/* 3. Room Count Filter */}
            <div className="space-y-2 pt-3 border-t border-brand-50">
              <label className="block text-xs font-bold text-ink uppercase tracking-wider">
                🛏️ {t("venueList.roomCountLabel")}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: t("venueList.anyLabel"), val: "" },
                  { label: "5+", val: "5" },
                  { label: "10+", val: "10" },
                  { label: "20+", val: "20" },
                  { label: "30+", val: "30" },
                ].map((rm) => (
                  <button
                    key={rm.val || "any"}
                    type="button"
                    onClick={() => updateFilter({ minRooms: rm.val })}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                      filters.minRooms === rm.val
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                        : "bg-surface text-ink border-brand-100 hover:border-brand-300"
                    }`}
                  >
                    {rm.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 4. Price per Plate (Food Budget) */}
            <div className="space-y-2 pt-3 border-t border-brand-50">
              <label className="block text-xs font-bold text-ink uppercase tracking-wider">
                🍽️ {t("venueList.pricePerPlateLabel")}
              </label>
              <div className="space-y-1.5">
                {[
                  { key: "p600", max: "600" },
                  { key: "p850", max: "850" },
                  { key: "p1200", max: "1200" },
                  { key: "p1800", max: "1800" },
                ].map((p) => (
                  <label key={p.max} className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                    <input
                      type="radio"
                      name="maxPricePerPlate"
                      checked={filters.maxPricePerPlate === p.max}
                      onChange={() => updateFilter({ maxPricePerPlate: p.max })}
                      className="text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>{t(`venueList.plateOptions.${p.key}`)}</span>
                  </label>
                ))}
                {filters.maxPricePerPlate && (
                  <button
                    type="button"
                    onClick={() => updateFilter({ maxPricePerPlate: "" })}
                    className="text-[11px] text-emerald-700 underline font-semibold mt-1"
                  >
                    {t("venueList.clearFoodBudget")}
                  </button>
                )}
              </div>
            </div>

            {/* 5. Rental Cost Budget */}
            <div className="space-y-2 pt-3 border-t border-brand-50">
              <label className="block text-xs font-bold text-ink uppercase tracking-wider">
                💰 {t("venueList.rentalCostLabel")}
              </label>
              <div className="space-y-1.5">
                {[
                  { key: "r1", max: "50000" },
                  { key: "r2", min: "50000", max: "100000" },
                  { key: "r3", min: "100000", max: "200000" },
                  { key: "r4", min: "200000", max: "" },
                ].map((r, idx) => {
                  const isMatch =
                    (r.min ? filters.minRental === r.min : !filters.minRental) &&
                    (r.max ? filters.maxRental === r.max : !filters.maxRental);
                  return (
                    <label key={idx} className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                      <input
                        type="radio"
                        name="rentalRange"
                        checked={isMatch}
                        onChange={() => updateFilter({ minRental: r.min || "", maxRental: r.max || "" })}
                        className="text-amber-600 focus:ring-amber-500"
                      />
                      <span>{t(`venueList.rentalOptions.${r.key}`)}</span>
                    </label>
                  );
                })}
                {(filters.minRental || filters.maxRental) && (
                  <button
                    type="button"
                    onClick={() => updateFilter({ minRental: "", maxRental: "" })}
                    className="text-[11px] text-amber-700 underline font-semibold mt-1"
                  >
                    {t("venueList.clearRentalBudget")}
                  </button>
                )}
              </div>
            </div>

            {/* 6. Space Filter */}
            <div className="space-y-2 pt-3 border-t border-brand-50">
              <label className="block text-xs font-bold text-ink uppercase tracking-wider">
                🏛️ {t("venueList.spaceTypeLabel")}
              </label>
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                  <input
                    type="radio"
                    name="spaceRadio"
                    checked={!filters.space}
                    onChange={() => updateFilter({ space: "" })}
                    className="text-brand-600"
                  />
                  <span>{t("venueList.allSpaces")}</span>
                </label>
                {SPACE_FILTER_OPTIONS.map((sp) => (
                  <label key={sp.id} className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                    <input
                      type="radio"
                      name="spaceRadio"
                      checked={filters.space === sp.id}
                      onChange={() => updateFilter({ space: sp.id })}
                      className="text-brand-600"
                    />
                    <span>
                      {sp.icon} {t(`venueList.spaces.${sp.id}`, { defaultValue: sp.label })}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* 8. Features & Facilities Filter */}
            <div className="space-y-2 pt-3 border-t border-brand-50">
              <label className="block text-xs font-bold text-ink uppercase tracking-wider">
                ✨ {t("venueList.featuresTitle")}
              </label>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {FEATURE_FILTER_OPTIONS.map((feat) => {
                  const isChecked = filters.features.includes(feat);
                  return (
                    <label key={feat} className="flex items-start gap-2 text-xs text-ink cursor-pointer leading-snug">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleFeature(feat)}
                        className="rounded text-brand-600 focus:ring-brand-500 mt-0.5"
                      />
                      <span>{t(`venueList.features.${feat}`, { defaultValue: feat })}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* VENUES LISTINGS AREA */}
          <div className="lg:col-span-3 space-y-5">
            {/* Search Bar & Sorting Bar */}
            <div className="bg-white p-2.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-brand-100 shadow-xs grid grid-cols-2 sm:flex sm:flex-row items-center justify-between gap-2 sm:gap-3">
              <div className="relative w-full sm:w-80">
                <span className="absolute left-2.5 sm:left-3.5 top-1/2 -translate-y-1/2 text-muted text-xs sm:text-sm">🔍</span>
                <input
                  type="text"
                  value={filters.q}
                  onChange={(e) => updateFilter({ q: e.target.value })}
                  placeholder={t("venueList.searchPlaceholder")}
                  className="w-full pl-8 sm:pl-9 pr-6 sm:pr-7 py-2 rounded-xl border border-brand-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                {filters.q && (
                  <button
                    type="button"
                    onClick={() => updateFilter({ q: "" })}
                    className="absolute right-2 sm:right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink text-xs"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <span className="hidden sm:inline text-xs text-muted font-medium whitespace-nowrap">{t("venueList.sortByLabel")}</span>
                <select
                  value={filters.sort}
                  onChange={(e) => updateFilter({ sort: e.target.value })}
                  className="w-full sm:w-auto px-2.5 sm:px-3 py-2 rounded-xl border border-brand-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white"
                >
                  <option value="newest">{t("venueList.sortNewest")}</option>
                  <option value="priceAsc">{t("venueList.sortPriceAsc")}</option>
                  <option value="priceDesc">{t("venueList.sortPriceDesc")}</option>
                  <option value="rating">{t("venueList.sortRating")}</option>
                </select>
              </div>
            </div>

            {/* Venues Grid / Cards */}
            {loading ? (
              <div className="py-28 text-center bg-white rounded-3xl border border-brand-100 shadow-xs">
                <div className="w-10 h-10 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm font-semibold text-brand-600 animate-pulse">
                  {t("venueList.loading")}
                </p>
              </div>
            ) : venueError && venues.length === 0 ? (
              <div
                data-testid="venues-error-state"
                className="py-16 text-center bg-rose-50/60 rounded-3xl border border-rose-200 p-8 shadow-xs"
              >
                <div className="text-4xl mb-3">⚠️</div>
                <h3 className="font-serif text-xl font-bold text-ink mb-2">
                  Unable to load venues right now
                </h3>
                <p className="text-xs sm:text-sm text-muted max-w-md mx-auto mb-6">
                  {venueError}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    dispatch(
                      fetchCategoryItems({
                        slug: "venues",
                        params: venueQueryParams,
                        force: true,
                      })
                    )
                  }
                  className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-md transition-colors cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : venues.length === 0 ? (
              <div className="py-20 text-center bg-white rounded-3xl border border-brand-100 p-8 shadow-xs">
                <div className="text-5xl mb-3">🔍</div>
                <h3 className="font-serif text-xl font-bold text-ink mb-2">{t("venueList.emptyTitle")}</h3>
                <p className="text-xs sm:text-sm text-muted max-w-md mx-auto mb-6">
                  {hasActiveFilters
                    ? t("venueList.emptyFiltered")
                    : t("venueList.emptyDefault")}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-md transition-colors cursor-pointer"
                  >
                    {t("venueList.resetAllBtn")}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-5">
                {venues.map((venue) => {
                  const coverImage = venue.images?.[0]
                    ? cldUrl(venue.images[0], "f_auto,q_auto,w_600")
                    : "/images/categories/venues.webp";
                  const {
                    guestCapacity: effectiveGuestCap,
                    seating: seatingCap,
                    floating: floatingCap,
                    allSpaces,
                  } = getVenueCapacityStats(venue);
                  const rental = venue.rentalPrice || venue.price || 0;
                  const discount = getDiscountSummary(venue, rental > 0 ? rental : venue.pricePerPlateVeg || 0);

                  return (
                    <div
                      key={venue._id}
                      className="group bg-white rounded-2xl sm:rounded-3xl overflow-hidden border border-brand-100 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between"
                    >
                      {/* Photo Section */}
                      <Link href={`/venue_details/${venue._id}`} className="block relative aspect-[4/3] sm:aspect-[16/10] bg-slate-100 overflow-hidden">
                        <img
                          src={coverImage}
                          alt={venue.title}
                          width={600}
                          height={375}
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = "/images/categories/venues.webp";
                          }}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />

                        {venue.featured && (
                          <span className="absolute top-2 left-2 sm:top-3 sm:left-3 bg-gradient-to-r from-brand-600 to-brand-500 text-white text-[9px] sm:text-[10px] font-bold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full shadow-md uppercase tracking-wider">
                            ★ {t("venueList.featuredBadge")}
                          </span>
                        )}
                        {discount.hasDiscount && (
                          <span
                            className={`absolute ${
                              venue.featured ? "top-8 sm:top-11" : "top-2 sm:top-3"
                            } left-2 sm:left-3 bg-emerald-600 text-white text-[9px] sm:text-[10px] font-bold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full shadow-md`}
                          >
                            {discount.percent}% OFF · Save ₹{discount.savings.toLocaleString("en-IN")}
                          </span>
                        )}

                        <div className="absolute top-2 right-2 sm:top-3 sm:right-3 z-10">
                          <WishlistButton itemId={venue._id} variant="icon" />
                        </div>

                        <span className="absolute bottom-2 left-2 sm:bottom-3 sm:left-3 bg-ink/80 backdrop-blur-xs text-white text-[9px] sm:text-[10px] font-bold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md shadow-xs max-w-[85%] truncate">
                          {venue.venueType || t("venueList.defaultVenueType")}
                        </span>
                      </Link>

                      {/* Content Section */}
                      <div className="p-2.5 sm:p-5 flex-1 flex flex-col justify-between gap-2 sm:gap-3">
                        <div>
                          <Link href={`/venue_details/${venue._id}`}>
                            <h3 className="font-serif font-bold text-[13px] sm:text-lg text-ink line-clamp-1 group-hover:text-brand-600 transition-colors">
                              {venue.title}
                            </h3>
                          </Link>

                          <div className="text-[11px] sm:text-xs text-muted flex items-center gap-1 mt-0.5 sm:mt-1 truncate">
                            <span>📍</span>
                            <span className="font-medium text-ink/80 truncate">
                              {venue.locality ? `${venue.locality}, ` : ""}
                              {venue.city}, {venue.state || "Bihar"}
                            </span>
                          </div>

                          {/* Compact guest badge on mobile */}
                          {effectiveGuestCap > 0 && (
                            <div className="sm:hidden mt-1.5 text-[10px] font-semibold text-brand-800 bg-brand-50 inline-flex flex-wrap items-center gap-1 px-1.5 py-0.5 rounded border border-brand-100">
                              <span>👥 {t("venueList.guestsShort", { count: effectiveGuestCap })}</span>
                              {allSpaces.length > 0 && (
                                <span className="text-muted">· {allSpaces.map((s) => s.areaName).join(", ")}</span>
                              )}
                            </div>
                          )}

                          {/* Quick Specs: Guests, Rooms, Spaces (sm+) */}
                          <div className="hidden sm:flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-brand-50">
                            {effectiveGuestCap > 0 && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold bg-brand-50 text-brand-800 px-2 py-0.5 rounded-md border border-brand-100">
                                <span>👥</span> {t("venueList.upToGuests", { count: effectiveGuestCap })}
                              </span>
                            )}

                            {(seatingCap > 0 || floatingCap > 0) && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-amber-50 text-amber-900 px-2 py-0.5 rounded-md border border-amber-200">
                                <span>🪑</span>
                                {[
                                  seatingCap > 0 ? t("venueList.seatShort", { count: seatingCap }) : "",
                                  floatingCap > 0 ? t("venueList.floatShort", { count: floatingCap }) : "",
                                ]
                                  .filter(Boolean)
                                  .join(" / ")}
                              </span>
                            )}

                            {venue.roomCount > 0 && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold bg-indigo-50 text-indigo-800 px-2 py-0.5 rounded-md border border-indigo-100">
                                <span>🛏️</span> {t("venueList.stayRooms", { count: venue.roomCount })}
                              </span>
                            )}

                            {allSpaces.slice(0, 4).map((sp) => {
                              const capSuffix =
                                sp.seating > 0 || sp.floating > 0
                                  ? `: ${[
                                      sp.seating > 0 ? t("venueList.seatShort", { count: sp.seating }) : "",
                                      sp.floating > 0 ? t("venueList.floatShort", { count: sp.floating }) : "",
                                    ]
                                      .filter(Boolean)
                                      .join(" / ")}`
                                  : "";
                              return (
                                <span
                                  key={sp.spaceId}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium bg-surface text-ink/80 px-2 py-0.5 rounded-md border border-brand-100"
                                  title={`${sp.areaName}${capSuffix}`}
                                >
                                  <span>{sp.icon}</span> {sp.areaName}{capSuffix}
                                </span>
                              );
                            })}
                          </div>

                          {/* Highlight Features (sm+) */}
                          {Array.isArray(venue.venueFeatures) && venue.venueFeatures.length > 0 && (
                            <div className="hidden sm:flex flex-wrap gap-1 mt-2.5">
                              {venue.venueFeatures.slice(0, 3).map((feat) => (
                                <span key={feat} className="text-[10px] text-muted bg-brand-50/50 px-2 py-0.5 rounded-md">
                                  ✓ {feat}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Catalogue Services & Setups Badges (sm+) */}
                          {Array.isArray(venue.mainCategories) && venue.mainCategories.length > 0 && (
                            <div className="hidden sm:flex flex-wrap items-center gap-1.5 mt-2">
                              {venue.mainCategories.slice(0, 3).map((cat) => (
                                <span
                                  key={cat}
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-md"
                                >
                                  <span>🎪</span> {cat}
                                </span>
                              ))}
                              {venue.mainCategories.length > 3 && (
                                <span className="text-[10px] text-muted font-medium">
                                  {t("venueList.moreCount", { count: venue.mainCategories.length - 3 })}
                                </span>
                              )}
                            </div>
                          )}

                          {Array.isArray(venue.subcategories) && venue.subcategories.length > 0 && (
                            <div className="hidden sm:flex text-[11px] text-brand-700 font-semibold mt-1 items-center gap-1">
                              <span>✨</span>
                              <span>{t("venueList.setupsIncluded", { count: venue.subcategories.length })}</span>
                            </div>
                          )}
                        </div>

                        {/* Pricing and Action Buttons */}
                        <div className="pt-2 sm:pt-3 border-t border-brand-50 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2">
                          <div className="leading-tight">
                            {rental > 0 ? (
                              <>
                                <span className="hidden sm:block text-[10px] text-muted font-medium">{t("venueList.rentalTariff")}</span>
                                <span className="text-xs sm:text-base font-bold text-brand-700">
                                  ₹{rental.toLocaleString("en-IN")}
                                  <span className="text-[10px] text-muted font-normal"> {t("venueList.perDayUnit")}</span>
                                </span>
                              </>
                            ) : venue.pricePerPlateVeg > 0 ? (
                              <>
                                <span className="hidden sm:block text-[10px] text-emerald-700 font-medium">{t("venueList.foodPerPlate")}</span>
                                <span className="text-xs sm:text-sm font-bold text-emerald-800">
                                  ₹{venue.pricePerPlateVeg}
                                  <span className="text-[10px] text-muted font-normal"> {t("venueList.perPlateUnit")}</span>
                                </span>
                              </>
                            ) : (
                              <span className="text-[11px] sm:text-xs font-semibold text-brand-600 bg-brand-50 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full">
                                {t("venueList.priceOnRequest")}
                              </span>
                            )}
                            {discount.hasDiscount && (
                              <div className="mt-1 flex items-center flex-wrap gap-1.5">
                                <span className="text-[11px] text-muted line-through">
                                  ₹{discount.mrp.toLocaleString("en-IN")}
                                </span>
                                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                  Save ₹{discount.savings.toLocaleString("en-IN")} ({discount.percent}% OFF)
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap justify-end">
                            {(rental > 0 || venue.pricePerPlateVeg > 0) && (
                              <AddToCartButton
                                item={venue}
                                packageKey={rental > 0 ? "rental" : "veg_plate"}
                                price={rental > 0 ? rental : venue.pricePerPlateVeg}
                                variant="card"
                              />
                            )}
                            {venue.contactPhone && (
                              <a
                                href={`https://wa.me/${venue.contactPhone.replace(/[^\d]/g, "")}?text=${encodeURIComponent(
                                  `Hello, I saw ${venue.title} on Beplanr and would like to inquire about wedding availability and pricing.`
                                )}`}
                                target="_blank"
                                rel="noreferrer"
                                className="hidden sm:flex w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 items-center justify-center text-sm hover:bg-emerald-100 transition-colors"
                                title={t("venueList.chatWhatsappTitle")}
                              >
                                💬
                              </a>
                            )}
                            <Link
                              href={`/venue_details/${venue._id}`}
                              className="w-full sm:w-auto text-center px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-[11px] sm:text-xs shadow-xs transition-colors"
                            >
                              <span className="sm:hidden">{t("venueList.viewShortBtn")}</span>
                              <span className="hidden sm:inline">{t("venueList.viewDetailsBtn")}</span>
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination */}
            <Pagination page={page} totalPages={totalPages} onChange={setPage} />
          </div>
        </div>
      </div>

      {/* MOBILE FILTER DRAWER */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-ink/60 backdrop-blur-xs lg:hidden">
          <div className="w-full max-w-sm bg-white h-full overflow-y-auto p-5 flex flex-col justify-between shadow-2xl animate-in slide-in-from-right duration-200">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-brand-100 mb-4">
                <div className="flex items-center gap-2">
                  <span className="text-lg">⚡</span>
                  <h3 className="font-serif font-bold text-lg text-ink">{t("venueList.mobileFiltersTitle")}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 text-ink flex items-center justify-center text-sm font-bold"
                >
                  ✕
                </button>
              </div>

              {/* Mobile Filter Controls */}
              <div className="space-y-5">
                {/* City */}
                <div>
                  <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1">
                    📍 {t("venueList.cityDistrictLabel")}
                  </label>
                  <select
                    value={filters.district}
                    onChange={(e) => updateFilter({ district: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-brand-200 text-xs bg-white"
                  >
                    <option value="">{t("venueList.allDistricts")}</option>
                    {ALL_BIHAR_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Guests */}
                <div>
                  <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1">
                    👥 {t("venueList.guestsLabel")}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={filters.minGuests}
                      onChange={(e) => updateFilter({ minGuests: e.target.value })}
                      placeholder={t("venueList.minGuestsPlaceholder")}
                      className="w-1/2 px-3 py-2 rounded-xl border border-brand-200 text-xs"
                    />
                    <input
                      type="number"
                      value={filters.maxGuests}
                      onChange={(e) => updateFilter({ maxGuests: e.target.value })}
                      placeholder={t("venueList.maxGuestsPlaceholder")}
                      className="w-1/2 px-3 py-2 rounded-xl border border-brand-200 text-xs"
                    />
                  </div>
                </div>

                {/* Rooms */}
                <div>
                  <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1">
                    🛏️ {t("venueList.roomsShortLabel")}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {["", "5", "10", "20", "30"].map((rm) => (
                      <button
                        key={rm}
                        type="button"
                        onClick={() => updateFilter({ minRooms: rm })}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                          filters.minRooms === rm ? "bg-indigo-600 text-white" : "bg-slate-50 text-ink"
                        }`}
                      >
                        {rm ? `${rm}+` : t("venueList.anyLabel")}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Spaces */}
                <div>
                  <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1">
                    🏛️ {t("venueList.spaceShortLabel")}
                  </label>
                  <div className="space-y-1.5">
                    {SPACE_FILTER_OPTIONS.map((sp) => (
                      <label key={sp.id} className="flex items-center gap-2 text-xs text-ink">
                        <input
                          type="radio"
                          name="mobileSpace"
                          checked={filters.space === sp.id}
                          onChange={() => updateFilter({ space: sp.id })}
                          className="text-brand-600"
                        />
                        <span>
                          {sp.icon} {t(`venueList.spaces.${sp.id}`, { defaultValue: sp.label })}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-brand-100 flex gap-2">
              <button
                type="button"
                onClick={resetAllFilters}
                className="w-1/2 py-2.5 rounded-xl border border-brand-200 text-xs font-bold text-ink"
              >
                {t("venueList.resetShort")}
              </button>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="w-1/2 py-2.5 rounded-xl bg-brand-600 text-white text-xs font-bold shadow-md"
              >
                {t("venueList.applyFiltersBtn")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bihar 38-District Internal Links for Wedding Venues */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        <div className="rounded-2xl border border-brand-100 bg-brand-50/35 p-5 sm:p-6">
          <h2 className="font-serif text-lg sm:text-xl font-bold text-ink mb-2">
            Book Verified Wedding Venues, Banquet Halls &amp; Resorts Across All 38 Districts of Bihar
          </h2>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            Explore verified marriage halls, AC banquet spaces, outdoor lawns, and resorts with transparent guest capacity and pricing across Patna, Gaya, Muzaffarpur, Bhagalpur, Darbhanga, Purnia, and every district of Bihar.
          </p>
          <div className="mt-4 pt-3 border-t border-brand-100/80">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-700 mb-2.5">
              Browse Wedding Venues by Bihar District
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {BIHAR_DISTRICTS.map((d) => (
                <Link
                  key={d.slug}
                  href={`/bihar/${d.slug}/venues`}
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
        </div>
      </div>
    </section>
  );
}

