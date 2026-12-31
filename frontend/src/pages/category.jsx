"use client";
import { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import Link from "@/compat/Link";
import { useParams, useRouter, useSearchParams } from "@/compat/navigation";
import { useDispatch, useSelector } from "react-redux";
import ItemCard from "@/components/ItemCard";
import Pagination from "@/components/Pagination";
import HotelNearMeBar from "@/components/HotelNearMeBar";
import VenueListingView from "@/components/venue/VenueListingView";
import HomeSetupListingView from "@/components/homesetup/HomeSetupListingView";
import VehiclesPage from "@/pages/vehicles";
import { getPublicShowcaseInvitations } from "@/api/invitations";
import { CANONICAL_ORIGIN, usePageMeta } from "@/lib/usePageMeta";
import { BIHAR_DISTRICTS, SERVICE_BY_SLUG } from "@/lib/biharSeoData";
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

export default function CategoryPage() {
  const { slug } = useParams();
  if (slug === "venues") {
    return <VenueListingView key={slug} />;
  }
  if (slug === "home-setup-pandal-tent-dj" || slug === "home-setup") {
    return <HomeSetupListingView key={slug} />;
  }
  if (
    slug === "transport-car-bus-auto" ||
    slug === "transport" ||
    slug === "transportation" ||
    slug === "vehicles"
  ) {
    return <VehiclesPage key={slug} />;
  }
  return <StandardCategoryPage key={slug} slug={slug} />;
}

function StandardCategoryPage({ slug }) {
  const { t } = useTranslation("listings");
  const router = useRouter();
  const sp = useSearchParams();
  const dispatch = useDispatch();

  const [page, setPage] = useState(parseInt(sp.get("page") || "1", 10));
  const [cateringSubFilter, setCateringSubFilter] = useState("all");
  const [showcaseInvites, setShowcaseInvites] = useState([]);

  useEffect(() => {
    if (slug !== "invites-gifts") {
      setShowcaseInvites([]);
      return;
    }
    getPublicShowcaseInvitations()
      .then((list) => setShowcaseInvites(Array.isArray(list) ? list : []))
      .catch(() => setShowcaseInvites([]));
  }, [slug]); // "all" | "starters" | "thali"
  const isCateringSlug =
    String(slug || "").toLowerCase().includes("catering") ||
    String(slug || "").toLowerCase().includes("food");
  const isHotelsCategory = slug === "hotels" || slug === "hotels-resorts";
  const nearMeAutoTrigger = isHotelsCategory && sp.get("nearMe") === "1";
  const [manualCitySignal, setManualCitySignal] = useState(0);
  const [filters, setFilters] = useState({
    q: sp.get("q") || "",
    district: sp.get("district") || sp.get("city") || "",
    nearCity: isHotelsCategory ? (sp.get("nearCity") || "") : "",
    nearLocality: isHotelsCategory ? (sp.get("nearLocality") || "") : "",
    minPrice: sp.get("minPrice") || "",
    maxPrice: sp.get("maxPrice") || "",
    sort: sp.get("sort") || "newest",
  });

  const queryParams = useMemo(() => {
    const p = { page: String(page), limit: "20" };
    if (filters.q?.trim()) p.q = filters.q.trim();
    if (filters.district?.trim()) p.district = filters.district.trim();
    if (isHotelsCategory && filters.nearCity?.trim()) p.nearCity = filters.nearCity.trim();
    if (isHotelsCategory && filters.nearLocality?.trim()) p.nearLocality = filters.nearLocality.trim();
    if (filters.minPrice !== "") p.minPrice = filters.minPrice;
    if (filters.maxPrice !== "") p.maxPrice = filters.maxPrice;
    if (filters.sort && filters.sort !== "newest") p.sort = filters.sort;
    return p;
  }, [page, filters, isHotelsCategory]);

  // Scroll smoothly to top on page change so user sees start of next page
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [page]);

  // ── Redux selectors (instant from store, 0ms) ──────────────────────────
  const cachedData = useSelector(selectCategoryItems(slug, queryParams));
  const isLoadingFromRedux = useSelector(selectCategoryLoading(slug, queryParams));
  const categoryError = useSelector(selectCategoryError(slug, queryParams));
  const filterMetaFromRedux = useSelector(selectFilterMeta(slug));

  const items = cachedData?.items || [];
  const totalPages = cachedData?.totalPages || 1;
  const totalCount = cachedData?.total ?? items.length;
  const warningMessage = cachedData?.warning || "";
  const nearMeMeta = cachedData?.nearMeMeta || null;
  const loading = !cachedData && isLoadingFromRedux;

  const filterMeta = filterMetaFromRedux || {
    pricingUnit: { unit: "per booking", label: "₹ / booking", short: "booking" },
    priceBounds: { min: 0, max: 100000 },
    states: [],
  };

  // ── Dispatch fetches (thunks handle cache-hit skip internally) ─────────
  useEffect(() => {
    dispatch(fetchCategoryItems({ slug, params: queryParams }));
  }, [dispatch, slug, JSON.stringify(queryParams)]);

  useEffect(() => {
    dispatch(fetchFilterMeta(slug));
  }, [dispatch, slug]);

  // Derive districts for Bihar with dynamic counts
  const biharDistricts = useMemo(() => {
    const biharState = filterMeta.states?.find(
      (s) => s.name?.toLowerCase() === "bihar"
    );
    const apiDistricts = biharState?.districts || [];
    const countMap = new Map();
    for (const d of apiDistricts) {
      if (d.name) countMap.set(d.name.toLowerCase(), d.count || 0);
    }

    return ALL_BIHAR_DISTRICTS.map((name) => {
      const count = countMap.get(name.toLowerCase()) || 0;
      return {
        name,
        count,
        hasItems: count > 0,
      };
    }).sort((a, b) => {
      if (a.hasItems && !b.hasItems) return -1;
      if (!a.hasItems && b.hasItems) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [filterMeta.states]);

  const { availableDistricts, unavailableDistricts } = useMemo(() => {
    return {
      availableDistricts: biharDistricts.filter((d) => d.hasItems),
      unavailableDistricts: biharDistricts.filter((d) => !d.hasItems),
    };
  }, [biharDistricts]);

  const updateFilter = (patch) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    setPage(1);

    const nextParams = new URLSearchParams();
    if (next.q?.trim()) nextParams.set("q", next.q.trim());
    if (next.district?.trim()) nextParams.set("district", next.district.trim());
    if (isHotelsCategory && next.nearCity?.trim()) nextParams.set("nearCity", next.nearCity.trim());
    if (isHotelsCategory && next.nearLocality?.trim()) nextParams.set("nearLocality", next.nearLocality.trim());
    if (next.minPrice !== "") nextParams.set("minPrice", next.minPrice);
    if (next.maxPrice !== "") nextParams.set("maxPrice", next.maxPrice);
    if (next.sort && next.sort !== "newest") nextParams.set("sort", next.sort);

    const queryStr = nextParams.toString();
    router.replace(`/categories/${slug}${queryStr ? `?${queryStr}` : ""}`);
  };

  const resetFilters = () => {
    setFilters({
      q: "",
      district: "",
      nearCity: "",
      nearLocality: "",
      minPrice: "",
      maxPrice: "",
      sort: "newest",
    });
    setPage(1);
    router.replace(`/categories/${slug}`);
  };

  const removeFilter = (key) => {
    updateFilter({ [key]: key === "sort" ? "newest" : "" });
  };

  const hasActiveFilters = Boolean(
    filters.q ||
    filters.district ||
    filters.nearCity ||
    filters.nearLocality ||
    filters.minPrice ||
    filters.maxPrice ||
    (filters.sort && filters.sort !== "newest")
  );

  const formattedCategoryTitle = useMemo(() => {
    const s = String(slug || "").toLowerCase();
    if (s === "hotels" || s === "hotels-resorts") return t("category.titles.hotels");
    if (s === "venues" || s === "venues-resorts") return t("category.titles.venues");
    if (s.includes("home-setup")) return t("category.titles.homeSetup");
    if (s.includes("virtual")) return t("category.titles.virtual");
    if (s.includes("planning") || s.includes("decor")) return t("category.titles.planning");
    if (s.includes("photo")) return t("category.titles.photo");
    if (s.includes("makeup") || s.includes("grooming")) return t("category.titles.makeup");
    if (s.includes("mehndi") || s.includes("mehandi")) return t("category.titles.mehndi");
    if (s.includes("singer")) return t("category.titles.musicSingers");
    if (s.includes("music")) return t("category.titles.music");
    if (s.includes("pandit") || s.includes("priest")) return t("category.titles.pandit");
    if (s.includes("catering") || s.includes("food")) return t("category.titles.catering");
    if (s.includes("invite") || s.includes("gift")) return t("category.titles.invite");
    if (s.includes("transport") || s.includes("vehicle")) return t("category.titles.transport");
    if (s.includes("orchestra") || s.includes("band")) return t("category.titles.orchestra");
    return String(slug).replace(/-/g, " ");
  }, [slug, t]);

  const priceInvalid =
    filters.minPrice !== "" &&
    filters.maxPrice !== "" &&
    Number(filters.minPrice) > Number(filters.maxPrice);

  const unitLabel = filterMeta.pricingUnit?.label || "₹";
  const unitShort = filterMeta.pricingUnit?.short || "unit";

  const categoryCanonical = `${CANONICAL_ORIGIN}/categories/${encodeURIComponent(slug || "")}`;
  usePageMeta({
    title: `${formattedCategoryTitle} in Patna & Bihar | Beplanr`,
    description: `Compare and book verified ${formattedCategoryTitle.toLowerCase()} across Patna, Gaya, Muzaffarpur, Bhagalpur and all Bihar districts on Beplanr.`,
    canonical: categoryCanonical,
    jsonLdId: "category-schema",
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${CANONICAL_ORIGIN}/` },
            { "@type": "ListItem", position: 2, name: formattedCategoryTitle, item: categoryCanonical },
          ],
        },
        {
          "@type": "CollectionPage",
          name: `${formattedCategoryTitle} in Patna & Bihar`,
          url: categoryCanonical,
        },
      ],
    },
  });

  return (
    <section className="py-6 sm:py-8 md:py-12 bg-white min-h-[70vh] w-full">
      <div className="w-full px-2.5 sm:px-6 lg:px-10 xl:px-12">
        <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-xs text-muted">
          <Link href="/" className="hover:text-brand-600 transition-colors">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-medium text-ink capitalize">{formattedCategoryTitle}</span>
        </nav>

        {/* Category Header */}
        <div className="mb-5 sm:mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-brand-600 mb-1 block">
              {t("category.eyebrow")}
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl md:text-4xl font-bold text-ink capitalize leading-tight">
              {formattedCategoryTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] sm:text-xs font-medium bg-brand-50 text-brand-700 px-3 py-1 rounded-full border border-brand-200">
              {t("category.pricing")} <b>{unitLabel}</b>
            </span>
            <span className="text-[11px] sm:text-xs text-muted font-medium bg-surface px-2.5 py-1 rounded-full border border-line">
              {totalCount === 1
                ? t("category.listingSingle", { count: totalCount })
                : t("category.listingPlural", { count: totalCount })}
            </span>
          </div>
        </div>

        {/* Digital Wedding Invitation Spotlight Banner inside Invites & Gifts */}
        {slug === "invites-gifts" && (
          <div className="mb-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-amber-900/15 bg-gradient-to-r from-ivory via-champagne/80 to-white p-5 shadow-sm">
              <div>
                <span className="inline-block rounded-full bg-wine/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-wine">
                  {t("category.digitalInviteBanner.badge")}
                </span>
                <h2 className="mt-1.5 font-serif text-lg sm:text-xl font-bold text-espresso">
                  {t("category.digitalInviteBanner.title")}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-muted max-w-2xl">
                  {t("category.digitalInviteBanner.description")}
                </p>
              </div>
              <Link
                href="/invites"
                className="inline-flex shrink-0 items-center justify-center rounded-xl bg-wine px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-ivory shadow-sm hover:opacity-95 transition-opacity"
              >
                {t("category.digitalInviteBanner.cta")} &rarr;
              </Link>
            </div>

            {showcaseInvites.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {showcaseInvites.slice(0, 6).map((card) => {
                  const couple = `${card.content?.groomName || "Groom"} & ${card.content?.brideName || "Bride"}`;
                  const img = card.content?.coverImageUrl || card.previewImage;
                  return (
                    <div
                      key={card.id}
                      className="bg-white rounded-2xl border border-brand-100 overflow-hidden shadow-xs flex flex-col justify-between"
                    >
                      <div className="flex items-center gap-3 p-3.5">
                        {img ? (
                          <img
                            src={img}
                            alt={couple}
                            className="w-16 h-16 rounded-xl object-cover border border-brand-100 shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center text-2xl shrink-0">
                            💌
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-serif font-bold text-sm sm:text-base text-ink truncate">
                            {couple}
                          </div>
                          <div className="text-xs text-muted truncate">
                            {card.templateName || card.templateSlug}
                          </div>
                          <div className="text-[11px] text-ink/70 truncate">
                            {card.content?.weddingDate || ""}
                            {card.content?.primaryVenue?.venueName
                              ? ` • ${card.content.primaryVenue.venueName}`
                              : ""}
                          </div>
                        </div>
                      </div>
                      <div className="px-3.5 pb-3.5 flex gap-2">
                        <Link
                          href={`/i/${encodeURIComponent(card.slug)}`}
                          className="flex-1 text-center py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 transition"
                        >
                          View Digital Card &rarr;
                        </Link>
                        <Link
                          href={`/invites/builder/${encodeURIComponent(card.templateSlug)}?package=${encodeURIComponent(card.packageTier || "basic")}`}
                          className="px-3 py-2 rounded-xl border border-brand-200 text-xs font-semibold text-ink hover:bg-brand-50 transition"
                        >
                          Customize
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 2 Catering Subcategories Switcher (Starters & Thali) */}
        {isCateringSlug && (
          <div className="flex flex-wrap items-center gap-2 mb-4">
            {[
              { id: "all", label: "🍽️ All Catering", badge: "All" },
              { id: "starters", label: "🍢 Starters & Appetizers", badge: "Starters" },
              { id: "thali", label: "🍛 Thali & Full Plate", badge: "Thali" },
            ].map((tab) => {
              const active = cateringSubFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCateringSubFilter(tab.id)}
                  className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold transition cursor-pointer border ${active
                    ? "bg-orange-600 text-white border-orange-600 shadow-sm"
                    : "bg-white text-ink/80 border-orange-200 hover:bg-orange-50"
                    }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Hotels Near Me Geolocation & City Discovery (Hotels Only) */}
        {isHotelsCategory && (
          <HotelNearMeBar
            activeCity={filters.nearCity}
            activeLocality={filters.nearLocality}
            nearMeMeta={nearMeMeta}
            totalCount={totalCount}
            loading={loading}
            availableDistricts={biharDistricts}
            autoTrigger={nearMeAutoTrigger}
            manualOpenSignal={manualCitySignal}
            onApplyNearMe={({ nearCity, nearLocality }) =>
              updateFilter({
                district: "",
                nearCity: nearCity || "",
                nearLocality: nearLocality || "",
              })
            }
            onClearNearMe={() =>
              updateFilter({
                nearCity: "",
                nearLocality: "",
              })
            }
          />
        )}

        {/* Responsive Filter Bar */}
        <form
          className="bg-brand-50/70 p-2.5 sm:p-4 rounded-2xl border border-brand-100 mb-5 sm:mb-6 shadow-xs relative"
          onSubmit={(e) => e.preventDefault()}
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:items-end gap-2 sm:gap-3">
            {/* Search by Name */}
            <div className="col-span-2 sm:col-span-3 lg:flex-1 lg:min-w-[180px] flex flex-col">
              <label className="text-[10px] sm:text-[11px] font-bold text-ink/70 uppercase tracking-wider mb-1 px-0.5 flex items-center gap-1 truncate">
                <span>🔍</span> {slug === "hotels" ? t("category.filters.searchHotel") : t("category.filters.searchName")}
              </label>
              <div className="relative">
                <input
                  type="text"
                  className="w-full px-2.5 sm:px-3 py-2 pr-7 rounded-xl border border-brand-200 bg-white text-ink text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 placeholder:text-muted/60 shadow-xs"
                  placeholder={slug === "hotels" ? t("category.filters.searchHotelPlaceholder") : t("category.filters.searchKeywordPlaceholder")}
                  value={filters.q}
                  onChange={(e) => updateFilter({ q: e.target.value })}
                />
                {filters.q && (
                  <button
                    type="button"
                    onClick={() => updateFilter({ q: "" })}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink text-xs p-0.5"
                    title={t("common.clearSearch")}
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* Bihar Districts Filter */}
            <div className="col-span-2 sm:col-span-1 lg:w-56 lg:shrink-0 flex flex-col">
              <label className="text-[10px] sm:text-[11px] font-bold text-ink/70 uppercase tracking-wider mb-1 px-0.5 flex items-center gap-1 truncate">
                <span>📍</span> {t("category.filters.districtLabel")}
              </label>
              <select
                className="w-full px-2.5 sm:px-3 py-2 rounded-xl border border-brand-200 bg-white text-ink text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer shadow-xs truncate"
                value={filters.district}
                onChange={(e) => updateFilter({ district: e.target.value })}
              >
                <option value="">{t("common.allBiharDistricts")}</option>
                {availableDistricts.length > 0 && (
                  <optgroup label={t("category.filters.availableLocations")}>
                    {availableDistricts.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.name} ({d.count})
                      </option>
                    ))}
                  </optgroup>
                )}
                {unavailableDistricts.length > 0 && (
                  <optgroup label={t("category.filters.otherDistricts")}>
                    {unavailableDistricts.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            {/* Min Price */}
            <div className="col-span-1 lg:w-36 lg:shrink-0 flex flex-col">
              <label className="text-[10px] sm:text-[11px] font-bold text-ink/70 uppercase tracking-wider mb-1 px-0.5">
                {t("category.filters.minPrice")}
              </label>
              <input
                type="number"
                min="0"
                step="100"
                className="w-full px-2.5 sm:px-3 py-2 rounded-xl border border-brand-200 bg-white text-ink text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 placeholder:text-muted/60 shadow-xs"
                placeholder={t("category.filters.minPricePlaceholder", { unit: unitShort })}
                value={filters.minPrice}
                onChange={(e) => updateFilter({ minPrice: e.target.value })}
              />
            </div>

            {/* Max Price */}
            <div className="col-span-1 lg:w-36 lg:shrink-0 flex flex-col">
              <label className="text-[10px] sm:text-[11px] font-bold text-ink/70 uppercase tracking-wider mb-1 px-0.5">
                {t("category.filters.maxPrice")}
              </label>
              <input
                type="number"
                min="0"
                step="100"
                className={`w-full px-2.5 sm:px-3 py-2 rounded-xl border bg-white text-ink text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 placeholder:text-muted/60 shadow-xs ${priceInvalid ? "border-amber-400 focus:ring-amber-400" : "border-brand-200"
                  }`}
                placeholder={t("category.filters.maxPricePlaceholder", { unit: unitShort })}
                value={filters.maxPrice}
                onChange={(e) => updateFilter({ maxPrice: e.target.value })}
              />
            </div>

            {/* Sort By */}
            <div className="col-span-2 sm:col-span-1 lg:w-44 lg:shrink-0 flex flex-col">
              <label className="text-[10px] sm:text-[11px] font-bold text-ink/70 uppercase tracking-wider mb-1 px-0.5">
                {t("common.sortBy")}
              </label>
              <select
                className="w-full px-2.5 sm:px-3 py-2 rounded-xl border border-brand-200 bg-white text-ink text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer shadow-xs"
                value={filters.sort}
                onChange={(e) => updateFilter({ sort: e.target.value })}
              >
                <option value="newest">{t("common.newestFirst")}</option>
                <option value="priceAsc">{t("common.priceLowToHigh")}</option>
                <option value="priceDesc">{t("common.priceHighToLow")}</option>
                <option value="rating">{t("common.topRated")}</option>
              </select>
            </div>

            {/* Reset Button (when active) */}
            {hasActiveFilters && (
              <div className="col-span-2 sm:col-span-3 lg:w-auto lg:shrink-0 flex items-center lg:pb-0.5">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="w-full lg:w-auto justify-center px-3.5 py-2 rounded-xl border border-brand-200 hover:bg-brand-100/60 bg-white text-ink text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shadow-xs flex items-center gap-1"
                >
                  <span>↺</span> {t("common.resetFilters")}
                </button>
              </div>
            )}
          </div>

          {/* Validation Warnings */}
          {(priceInvalid || warningMessage) && (
            <div className="mt-2.5 pt-2 border-t border-brand-100/70 flex items-center">
              {priceInvalid && (
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-1 rounded-lg border border-amber-200 inline-flex items-center gap-1">
                  ⚠️ {t("category.filters.priceInvalidWarning")}
                </span>
              )}
              {warningMessage && !priceInvalid && (
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-1 rounded-lg border border-amber-200 inline-flex items-center gap-1">
                  ⚠️ {warningMessage}
                </span>
              )}
            </div>
          )}
        </form>

        {/* Active Filter Badges */}
        {hasActiveFilters && (
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted mr-1">{t("category.filters.activeFilters")}</span>

            {filters.q && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200 text-xs font-medium">
                {t("category.filters.keywordBadge", { value: filters.q })}
                <button
                  type="button"
                  onClick={() => removeFilter("q")}
                  className="hover:text-red-600 ml-0.5 text-sm leading-none cursor-pointer"
                  title={t("common.removeSearch")}
                >
                  ×
                </button>
              </span>
            )}

            {filters.district && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200 text-xs font-medium">
                {t("category.filters.districtBadge", { value: filters.district })}
                <button
                  type="button"
                  onClick={() => removeFilter("district")}
                  className="hover:text-red-600 ml-0.5 text-sm leading-none cursor-pointer"
                  title={t("common.removeFilter")}
                >
                  ×
                </button>
              </span>
            )}

            {(filters.minPrice !== "" || filters.maxPrice !== "") && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200 text-xs font-medium">
                {t("category.filters.priceBadge")} {filters.minPrice ? `₹${Number(filters.minPrice).toLocaleString("en-IN")}` : "₹0"}
                {" – "}
                {filters.maxPrice ? `₹${Number(filters.maxPrice).toLocaleString("en-IN")}` : t("common.any")}
                {" "}({unitShort})
                <button
                  type="button"
                  onClick={() => {
                    removeFilter("minPrice");
                    removeFilter("maxPrice");
                  }}
                  className="hover:text-red-600 ml-0.5 text-sm leading-none cursor-pointer"
                  title={t("common.removeFilter")}
                >
                  ×
                </button>
              </span>
            )}

            {filters.sort && filters.sort !== "newest" && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200 text-xs font-medium">
                {t("category.filters.sortBadge")} {filters.sort === "priceAsc" ? t("category.filters.sortPriceAscShort") : filters.sort === "priceDesc" ? t("category.filters.sortPriceDescShort") : t("common.topRated")}
                <button
                  type="button"
                  onClick={() => removeFilter("sort")}
                  className="hover:text-red-600 ml-0.5 text-sm leading-none cursor-pointer"
                  title={t("common.removeFilter")}
                >
                  ×
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-brand-600 hover:text-brand-800 font-semibold underline underline-offset-2 ml-1 cursor-pointer"
            >
              {t("common.clearAll")}
            </button>
          </div>
        )}

        {/* Listings Grid or Empty State */}
        {loading ? (
          <div className="py-24 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-brand-200 border-t-brand-600 mb-3" />
            <p className="text-sm font-semibold text-brand-600 animate-pulse">
              {t("category.loading")}
            </p>
          </div>
        ) : categoryError && items.length === 0 ? (
          <div
            data-testid="category-error-state"
            className="p-10 md:p-14 text-center bg-rose-50/60 rounded-2xl border border-rose-200 max-w-2xl mx-auto my-6"
          >
            <div className="text-4xl mb-3">⚠️</div>
            <h3 className="font-serif text-xl font-bold text-ink mb-2">
              Unable to load listings right now
            </h3>
            <p className="text-sm text-muted mb-6">{categoryError}</p>
            <button
              type="button"
              onClick={() => dispatch(fetchCategoryItems({ slug, params: queryParams, force: true }))}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-md transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 md:p-14 text-center bg-brand-50/40 rounded-2xl border border-brand-100 max-w-2xl mx-auto my-6">
            <div className="text-4xl mb-3">{isHotelsCategory && (filters.nearCity || filters.nearLocality) ? "📍" : "🔍"}</div>
            <h3 className="font-serif text-xl font-bold text-ink mb-2">
              {isHotelsCategory && (filters.nearCity || filters.nearLocality)
                ? t("hotelsNearMe.emptyTitle", {
                    location: [filters.nearLocality, filters.nearCity].filter(Boolean).join(", "),
                  })
                : t("category.emptyTitle")}
            </h3>
            <p className="text-sm text-muted mb-6">
              {priceInvalid
                ? t("category.emptyPriceInvalid")
                : isHotelsCategory && (filters.nearCity || filters.nearLocality)
                  ? t("hotelsNearMe.emptyDesc")
                  : hasActiveFilters
                    ? t("category.emptyFiltered")
                    : t("category.emptyDefault")}
            </p>

            {hasActiveFilters && (
              <div className="flex flex-wrap items-center justify-center gap-3">
                {isHotelsCategory && (filters.nearCity || filters.nearLocality) && (
                  <button
                    type="button"
                    onClick={() => setManualCitySignal((s) => s + 1)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-brand-300 bg-white hover:bg-brand-50 text-brand-700 font-bold text-xs shadow-xs transition-colors cursor-pointer"
                  >
                    📍 {t("hotelsNearMe.tryAnotherCityBtn")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-md transition-colors cursor-pointer"
                >
                  {isHotelsCategory && (filters.nearCity || filters.nearLocality)
                    ? t("hotelsNearMe.viewAllHotelsBtn")
                    : t("common.resetAllFilters")}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-5 gap-2.5 sm:gap-6">
            {(isCateringSlug && cateringSubFilter !== "all"
              ? items.filter((it) => {
                const scList = Array.isArray(it.cateringSubcategories)
                  ? it.cateringSubcategories
                  : [];
                if (cateringSubFilter === "starters") {
                  return Boolean(it.startersConfig?.enabled) || scList.includes("Starters");
                }
                if (cateringSubFilter === "thali") {
                  return (
                    Boolean(it.thaliConfig?.enabled) ||
                    scList.includes("Thali") ||
                    Number(it.pricePerPlateVeg) > 0 ||
                    Number(it.pricePerPlateNonVeg) > 0
                  );
                }
                return true;
              })
              : items
            ).map((it, idx) => (
              <ItemCard key={it._id} item={it} priority={idx < 4} />
            ))}
          </div>
        )}

        {/* Pagination */}
        <Pagination page={page} totalPages={totalPages} onChange={setPage} />

        {/* Category SEO Context & 38 Bihar Districts Internal Links */}
        <div className="mt-10 rounded-2xl border border-brand-100 bg-brand-50/35 p-5 sm:p-6">
          <h2 className="font-serif text-lg sm:text-xl font-bold text-ink mb-2">
            Book Verified {formattedCategoryTitle} Across Patna &amp; All 38 Districts of Bihar
          </h2>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            Explore curated {formattedCategoryTitle.toLowerCase()} listings on Beplanr with transparent pricing, package comparisons, and district-wise coverage across Patna, Gaya, Muzaffarpur, Bhagalpur, Darbhanga, Aurangabad, and every district of Bihar.
          </p>
          <div className="mt-4 pt-3 border-t border-brand-100/80">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-700 mb-2.5">
              Browse {formattedCategoryTitle} by Bihar District
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {BIHAR_DISTRICTS.map((d) => {
                const targetHref = SERVICE_BY_SLUG[slug]
                  ? `/bihar/${d.slug}/${slug}`
                  : `/bihar/${d.slug}`;
                return (
                  <Link
                    key={d.slug}
                    href={targetHref}
                    className="px-2.5 py-1 rounded-full text-xs bg-white border border-brand-200/80 text-ink/85 hover:text-brand-700 hover:border-brand-400 transition-colors"
                  >
                    {d.name}
                  </Link>
                );
              })}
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


