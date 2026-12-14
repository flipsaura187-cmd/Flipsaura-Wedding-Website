"use client";
import { useEffect, useState, useMemo } from "react";
import Link from "@/compat/Link";
import { useParams, useRouter, useSearchParams } from "@/compat/navigation";
import { useDispatch, useSelector } from "react-redux";
import ItemCard from "@/components/ItemCard";
import Pagination from "@/components/Pagination";
import VenueListingView from "@/components/venue/VenueListingView";
import HomeSetupListingView from "@/components/homesetup/HomeSetupListingView";
import VehiclesPage from "@/pages/vehicles";
import {
  fetchCategoryItems,
  fetchFilterMeta,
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
  const router = useRouter();
  const sp = useSearchParams();
  const dispatch = useDispatch();

  const [page, setPage] = useState(parseInt(sp.get("page") || "1", 10));
  const [cateringSubFilter, setCateringSubFilter] = useState("all"); // "all" | "starters" | "thali"
  const isCateringSlug =
    String(slug || "").toLowerCase().includes("catering") ||
    String(slug || "").toLowerCase().includes("food");
  const [filters, setFilters] = useState({
    q: sp.get("q") || "",
    district: sp.get("district") || sp.get("city") || "",
    minPrice: sp.get("minPrice") || "",
    maxPrice: sp.get("maxPrice") || "",
    sort: sp.get("sort") || "newest",
  });

  const queryParams = useMemo(() => {
    const p = { page: String(page), limit: "20" };
    if (filters.q?.trim()) p.q = filters.q.trim();
    if (filters.district?.trim()) p.district = filters.district.trim();
    if (filters.minPrice !== "") p.minPrice = filters.minPrice;
    if (filters.maxPrice !== "") p.maxPrice = filters.maxPrice;
    if (filters.sort && filters.sort !== "newest") p.sort = filters.sort;
    return p;
  }, [page, filters]);

  // Scroll smoothly to top on page change so user sees start of next page
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [page]);

  // ── Redux selectors (instant from store, 0ms) ──────────────────────────
  const cachedData = useSelector(selectCategoryItems(slug, queryParams));
  const isLoadingFromRedux = useSelector(selectCategoryLoading(slug, queryParams));
  const filterMetaFromRedux = useSelector(selectFilterMeta(slug));

  const items = cachedData?.items || [];
  const totalPages = cachedData?.totalPages || 1;
  const totalCount = cachedData?.total ?? items.length;
  const warningMessage = cachedData?.warning || "";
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
    filters.minPrice ||
    filters.maxPrice ||
    (filters.sort && filters.sort !== "newest")
  );

  const formattedCategoryTitle = useMemo(() => {
    const s = String(slug || "").toLowerCase();
    if (s === "hotels" || s === "hotels-resorts") return "Hotels & Stays";
    if (s === "venues" || s === "venues-resorts") return "Wedding Venues & Resorts";
    if (s.includes("home-setup")) return "Home Setup – Pandal, Tent & DJ";
    if (s.includes("virtual")) return "Virtual Planning";
    if (s.includes("planning") || s.includes("decor")) return "Planning & Decor";
    if (s.includes("photo")) return "Photographer & Videographer";
    if (s.includes("makeup") || s.includes("grooming")) return "Makeup & Grooming";
    if (s.includes("mehndi") || s.includes("mehandi")) return "Mehndi Services";
    if (s.includes("music")) return "Music & Dance";
    if (s.includes("pandit") || s.includes("priest")) return "Pandit & Vedic Priests";
    if (s.includes("catering") || s.includes("food")) return "Food & Catering";
    if (s.includes("invite") || s.includes("gift")) return "Invites & Gifts";
    if (s.includes("transport") || s.includes("vehicle")) return "Transport – Car, Bus & Auto";
    if (s.includes("orchestra") || s.includes("band")) return "Orchestra & Live Band";
    return String(slug).replace(/-/g, " ");
  }, [slug]);

  const priceInvalid =
    filters.minPrice !== "" &&
    filters.maxPrice !== "" &&
    Number(filters.minPrice) > Number(filters.maxPrice);

  const unitLabel = filterMeta.pricingUnit?.label || "₹";
  const unitShort = filterMeta.pricingUnit?.short || "unit";

  return (
    <section className="py-6 sm:py-8 md:py-12 bg-white min-h-[70vh] w-full">
      <div className="w-full px-2.5 sm:px-6 lg:px-10 xl:px-12">
        {/* Category Header */}
        <div className="mb-5 sm:mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-brand-600 mb-1 block">
              Wedding Category
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl md:text-4xl font-bold text-ink capitalize leading-tight">
              {formattedCategoryTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] sm:text-xs font-medium bg-brand-50 text-brand-700 px-3 py-1 rounded-full border border-brand-200">
              Pricing: <b>{unitLabel}</b>
            </span>
            <span className="text-[11px] sm:text-xs text-muted font-medium bg-surface px-2.5 py-1 rounded-full border border-line">
              {totalCount} {totalCount === 1 ? "listing" : "listings"} available
            </span>
          </div>
        </div>

        {/* Digital Wedding Invitation Spotlight Banner inside Invites & Gifts */}
        {slug === "invites-gifts" && (
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-amber-900/15 bg-gradient-to-r from-ivory via-champagne/80 to-white p-5 shadow-sm">
            <div>
              <span className="inline-block rounded-full bg-wine/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-wine">
                New • Self-Service Digital Builder
              </span>
              <h2 className="mt-1.5 font-serif text-lg sm:text-xl font-bold text-espresso">
                Looking for Animated Digital Wedding Invitations?
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-muted max-w-2xl">
                Explore interactive wax-seal envelopes &amp; 3D palace gate invitations.
                Customize free and publish cleanly from &#8377;299 — alongside our printed card vendors below.
              </p>
            </div>
            <Link
              href="/invites"
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-wine px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-ivory shadow-sm hover:opacity-95 transition-opacity"
            >
              Explore Digital Invites &rarr;
            </Link>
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
                  className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold transition cursor-pointer border ${
                    active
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

        {/* Responsive Filter Bar */}
        <form
          className="bg-brand-50/70 p-2.5 sm:p-4 rounded-2xl border border-brand-100 mb-5 sm:mb-6 shadow-xs relative"
          onSubmit={(e) => e.preventDefault()}
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:items-end gap-2 sm:gap-3">
            {/* Search by Name */}
            <div className="col-span-2 sm:col-span-3 lg:flex-1 lg:min-w-[180px] flex flex-col">
              <label className="text-[10px] sm:text-[11px] font-bold text-ink/70 uppercase tracking-wider mb-1 px-0.5 flex items-center gap-1 truncate">
                <span>🔍</span> {slug === "hotels" ? "Search Hotel" : "Search Name"}
              </label>
              <div className="relative">
                <input
                  type="text"
                  className="w-full px-2.5 sm:px-3 py-2 pr-7 rounded-xl border border-brand-200 bg-white text-ink text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 placeholder:text-muted/60 shadow-xs"
                  placeholder={slug === "hotels" ? "Sky View, Imperial..." : "Search keyword..."}
                  value={filters.q}
                  onChange={(e) => updateFilter({ q: e.target.value })}
                />
                {filters.q && (
                  <button
                    type="button"
                    onClick={() => updateFilter({ q: "" })}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink text-xs p-0.5"
                    title="Clear search"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* Bihar Districts Filter */}
            <div className="col-span-2 sm:col-span-1 lg:w-56 lg:shrink-0 flex flex-col">
              <label className="text-[10px] sm:text-[11px] font-bold text-ink/70 uppercase tracking-wider mb-1 px-0.5 flex items-center gap-1 truncate">
                <span>📍</span> District (Bihar)
              </label>
              <select
                className="w-full px-2.5 sm:px-3 py-2 rounded-xl border border-brand-200 bg-white text-ink text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer shadow-xs truncate"
                value={filters.district}
                onChange={(e) => updateFilter({ district: e.target.value })}
              >
                <option value="">All Bihar Districts</option>
                {availableDistricts.length > 0 && (
                  <optgroup label="Available Locations">
                    {availableDistricts.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.name} ({d.count})
                      </option>
                    ))}
                  </optgroup>
                )}
                {unavailableDistricts.length > 0 && (
                  <optgroup label="Other Districts (No listings yet)">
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
                Min Price
              </label>
              <input
                type="number"
                min="0"
                step="100"
                className="w-full px-2.5 sm:px-3 py-2 rounded-xl border border-brand-200 bg-white text-ink text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 placeholder:text-muted/60 shadow-xs"
                placeholder={`Min ₹ (${unitShort})`}
                value={filters.minPrice}
                onChange={(e) => updateFilter({ minPrice: e.target.value })}
              />
            </div>

            {/* Max Price */}
            <div className="col-span-1 lg:w-36 lg:shrink-0 flex flex-col">
              <label className="text-[10px] sm:text-[11px] font-bold text-ink/70 uppercase tracking-wider mb-1 px-0.5">
                Max Price
              </label>
              <input
                type="number"
                min="0"
                step="100"
                className={`w-full px-2.5 sm:px-3 py-2 rounded-xl border bg-white text-ink text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 placeholder:text-muted/60 shadow-xs ${
                  priceInvalid ? "border-amber-400 focus:ring-amber-400" : "border-brand-200"
                }`}
                placeholder={`Max ₹ (${unitShort})`}
                value={filters.maxPrice}
                onChange={(e) => updateFilter({ maxPrice: e.target.value })}
              />
            </div>

            {/* Sort By */}
            <div className="col-span-2 sm:col-span-1 lg:w-44 lg:shrink-0 flex flex-col">
              <label className="text-[10px] sm:text-[11px] font-bold text-ink/70 uppercase tracking-wider mb-1 px-0.5">
                Sort By
              </label>
              <select
                className="w-full px-2.5 sm:px-3 py-2 rounded-xl border border-brand-200 bg-white text-ink text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer shadow-xs"
                value={filters.sort}
                onChange={(e) => updateFilter({ sort: e.target.value })}
              >
                <option value="newest">Newest First</option>
                <option value="priceAsc">Price: Low to High</option>
                <option value="priceDesc">Price: High to Low</option>
                <option value="rating">Top Rated</option>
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
                  <span>↺</span> Reset Filters
                </button>
              </div>
            )}
          </div>

          {/* Validation Warnings */}
          {(priceInvalid || warningMessage) && (
            <div className="mt-2.5 pt-2 border-t border-brand-100/70 flex items-center">
              {priceInvalid && (
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-1 rounded-lg border border-amber-200 inline-flex items-center gap-1">
                  ⚠️ Minimum price cannot be greater than maximum price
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
            <span className="text-xs font-semibold text-muted mr-1">Active filters:</span>

            {filters.q && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200 text-xs font-medium">
                Keyword: "{filters.q}"
                <button
                  type="button"
                  onClick={() => removeFilter("q")}
                  className="hover:text-red-600 ml-0.5 text-sm leading-none cursor-pointer"
                  title="Remove search"
                >
                  ×
                </button>
              </span>
            )}

            {filters.district && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200 text-xs font-medium">
                District: {filters.district}
                <button
                  type="button"
                  onClick={() => removeFilter("district")}
                  className="hover:text-red-600 ml-0.5 text-sm leading-none cursor-pointer"
                  title="Remove filter"
                >
                  ×
                </button>
              </span>
            )}

            {(filters.minPrice !== "" || filters.maxPrice !== "") && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200 text-xs font-medium">
                Price: {filters.minPrice ? `₹${Number(filters.minPrice).toLocaleString("en-IN")}` : "₹0"}
                {" – "}
                {filters.maxPrice ? `₹${Number(filters.maxPrice).toLocaleString("en-IN")}` : "Any"}
                {" "}({unitShort})
                <button
                  type="button"
                  onClick={() => {
                    removeFilter("minPrice");
                    removeFilter("maxPrice");
                  }}
                  className="hover:text-red-600 ml-0.5 text-sm leading-none cursor-pointer"
                  title="Remove filter"
                >
                  ×
                </button>
              </span>
            )}

            {filters.sort && filters.sort !== "newest" && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200 text-xs font-medium">
                Sort: {filters.sort === "priceAsc" ? "Price Low-High" : filters.sort === "priceDesc" ? "Price High-Low" : "Top Rated"}
                <button
                  type="button"
                  onClick={() => removeFilter("sort")}
                  className="hover:text-red-600 ml-0.5 text-sm leading-none cursor-pointer"
                  title="Remove filter"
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
              Clear all
            </button>
          </div>
        )}

        {/* Listings Grid or Empty State */}
        {loading ? (
          <div className="py-24 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-brand-200 border-t-brand-600 mb-3" />
            <p className="text-sm font-semibold text-brand-600 animate-pulse">
              Finding matching listings…
            </p>
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 md:p-14 text-center bg-brand-50/40 rounded-2xl border border-brand-100 max-w-2xl mx-auto my-6">
            <div className="text-4xl mb-3">🔍</div>
            <h3 className="font-serif text-xl font-bold text-ink mb-2">
              No matching listings found
            </h3>
            <p className="text-sm text-muted mb-6">
              {priceInvalid
                ? "Your minimum price is greater than your maximum price. Please adjust your price bounds."
                : hasActiveFilters
                ? "No listings match your selected state, district, or price criteria in this category. Try broadening your filters."
                : "There are currently no active listings available in this category."}
            </p>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-md transition-colors cursor-pointer"
              >
                Reset All Filters
              </button>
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
            ).map((it) => (
              <ItemCard key={it._id} item={it} />
            ))}
          </div>
        )}

        {/* Pagination */}
        <Pagination page={page} totalPages={totalPages} onChange={setPage} />
      </div>
    </section>
  );
}


