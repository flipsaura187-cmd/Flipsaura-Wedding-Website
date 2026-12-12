import { useMemo, useState } from "react";
import {
  AlertCircle,
  Eye,
  Filter,
  Info,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import TemplateArtwork from "./TemplateArtwork";

const ANIMATION_BADGES = {
  classic: { labelKey: "invites.gallery.classicSilk", tone: "bg-champagne text-espresso border-amber-800/15" },
  envelope: { labelKey: "invites.gallery.waxSealEnvelope", tone: "bg-rose-50 text-wine border-rose-200" },
  gates: { labelKey: "invites.gallery.royalGates", tone: "bg-espresso text-amber-100 border-amber-400/30" },
};

const TIER_FILTERS = [
  { value: "all", labelKey: "invites.gallery.allTiers" },
  { value: "basic", labelKey: "invites.gallery.basicTier" },
  { value: "premium", labelKey: "invites.gallery.premiumTier" },
  { value: "luxury", labelKey: "invites.gallery.luxuryTier" },
];

function getTierBadgeKey(minPackageCode) {
  if (minPackageCode === "luxury") return "invites.gallery.luxuryFrom";
  if (minPackageCode === "premium") return "invites.gallery.premiumFrom";
  return "invites.gallery.basicFrom";
}

/**
 * Filterable, searchable editorial template showcase gallery wired to backend
 * template metadata, with explicit status messaging when backend API is offline.
 */
export default function TemplateGallerySection({
  templates = [],
  loading = false,
  error = "",
  isOfflinePreview = false,
  selectedPackageFilter = "all",
  onPackageFilterChange,
  onRetry,
  onPreviewTemplate,
  onCustomizeTemplate,
}) {
  const { t } = useTranslation();
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const categoryOptions = useMemo(() => {
    const unique = new Set();
    templates.forEach((tpl) => {
      if (tpl?.category) unique.add(tpl.category);
    });
    return ["all", ...Array.from(unique)];
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return templates.filter((tpl) => {
      if (selectedCategory !== "all" && tpl.category !== selectedCategory) {
        return false;
      }

      if (
        selectedPackageFilter !== "all" &&
        !tpl.supportedPackages?.includes(selectedPackageFilter)
      ) {
        return false;
      }

      if (query) {
        const haystack = [
          tpl.name,
          tpl.category,
          tpl.description,
          tpl.animationStyle,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });
  }, [templates, selectedCategory, selectedPackageFilter, searchQuery]);

  const resetFilters = () => {
    setSelectedCategory("all");
    setSearchQuery("");
    onPackageFilterChange?.("all");
  };

  return (
    <section
      id="template-gallery"
      className="py-14 sm:py-20 bg-alabaster border-y border-amber-900/10"
      aria-labelledby="gallery-heading"
    >
      <div className="mx-auto max-w-container px-4 sm:px-6">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-wine">
              {t("invites.gallery.eyebrow")}
            </p>
            <h2
              id="gallery-heading"
              className="mt-1.5 font-editorial text-3xl sm:text-4xl font-semibold text-espresso"
            >
              {t("invites.gallery.title")}
            </h2>
            <p className="mt-2 max-w-xl text-sm text-muted">
              {t("invites.gallery.description")}
            </p>
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-72">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("invites.gallery.searchPlaceholder")}
              aria-label={t("invites.gallery.searchLabel")}
              className="w-full rounded-xl border border-amber-900/15 bg-white pl-10 pr-4 py-2.5 text-sm text-espresso placeholder:text-muted/75 focus:outline-none focus:ring-2 focus:ring-wine/30"
            />
          </div>
        </div>

        {/* Explicit Offline Catalog Notice (never silently fakes live backend success) */}
        {isOfflinePreview && !loading && (
          <div
            role="status"
            data-testid="gallery-offline-notice"
            className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs text-amber-950"
          >
            <div className="flex items-start sm:items-center gap-2.5">
              <Info className="w-4 h-4 shrink-0 text-amber-700 mt-0.5 sm:mt-0" aria-hidden="true" />
              <span>
                <strong>{t("invites.gallery.offlineLabel")}:</strong>{" "}
                {t("invites.gallery.offlineNotice", {
                  endpoint: "/api/invitations/templates",
                  error: error || t("invites.gallery.offlineFallback"),
                  count: 6,
                })}
              </span>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex shrink-0 items-center gap-1.5 self-start sm:self-center rounded-xl border border-amber-800/25 bg-white px-3.5 py-1.5 font-semibold text-amber-950 hover:bg-amber-100/60 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("invites.gallery.retryLiveApi")}</span>
            </button>
          </div>
        )}

        {/* Category Tabs & Plan Tier Filter Bar */}
        <div className="mt-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Dynamic Category Pills */}
          <div
            className="flex flex-wrap items-center gap-2"
            role="tablist"
            aria-label={t("invites.gallery.filterByStyle")}
          >
            {categoryOptions.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? "bg-wine text-ivory shadow-sm"
                      : "bg-champagne/70 text-espresso hover:bg-champagne border border-amber-900/10"
                  }`}
                >
                  {cat === "all" ? t("invites.gallery.allStyles") : cat}
                </button>
              );
            })}
          </div>

          {/* Package Tier Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-muted mr-1">
              <Filter className="w-3.5 h-3.5" aria-hidden="true" />
              {t("invites.gallery.tier")}
            </span>
            {TIER_FILTERS.map((tier) => {
              const active = selectedPackageFilter === tier.value;
              return (
                <button
                  key={tier.value}
                  type="button"
                  onClick={() => onPackageFilterChange?.(tier.value)}
                  aria-pressed={active}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold border transition-colors ${
                    active
                      ? "border-wine bg-rose-50 text-wine"
                      : "border-amber-900/10 bg-white text-espresso/80 hover:bg-champagne/40"
                  }`}
                >
                  {t(tier.labelKey)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hard Error State (only when no preview data could be rendered at all) */}
        {error && !isOfflinePreview && !loading && (
          <div
            role="alert"
            className="mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50/90 p-5 text-sm text-rose-900"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 text-wine mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold">{t("invites.gallery.unableToLoad")}</p>
                <p className="mt-0.5 text-xs text-rose-800">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-xl bg-wine px-4 py-2 text-xs font-semibold text-ivory hover:opacity-95"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("invites.gallery.retry")}</span>
            </button>
          </div>
        )}

        {/* Loading Skeletons */}
        {loading && (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-amber-900/10 bg-white p-4 animate-pulse"
              >
                <div className="h-64 rounded-xl bg-champagne/70" />
                <div className="mt-4 h-4 w-2/3 rounded bg-champagne/80" />
                <div className="mt-2 h-3 w-full rounded bg-champagne/60" />
                <div className="mt-4 flex gap-2">
                  <div className="h-9 flex-1 rounded-xl bg-champagne/70" />
                  <div className="h-9 flex-1 rounded-xl bg-champagne/70" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State (e.g. search/filter zero match or live empty DB) */}
        {!loading && (isOfflinePreview || !error) && filteredTemplates.length === 0 && (
          <div className="mt-10 rounded-2xl border border-amber-900/10 bg-white px-6 py-12 text-center shadow-sm">
            <Sparkles className="mx-auto w-8 h-8 text-gold" aria-hidden="true" />
            <h3 className="mt-3 font-serif text-xl font-semibold text-espresso">
              {t("invites.gallery.noMatchingTemplates")}
            </h3>
            <p className="mt-1.5 text-sm text-muted">
              {t("invites.gallery.emptyDescription")}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-wine px-5 py-2.5 text-xs font-semibold text-ivory hover:opacity-95"
            >
              {t("invites.gallery.resetFilters")}
            </button>
          </div>
        )}

        {/* Responsive Template Cards Grid */}
        {!loading && filteredTemplates.length > 0 && (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTemplates.map((template) => {
              const animMeta =
                ANIMATION_BADGES[template.animationStyle] ||
                ANIMATION_BADGES.classic;

              return (
                <article
                  key={template.slug || template.templateId}
                  data-testid="template-gallery-card"
                  className="group flex flex-col overflow-hidden rounded-2xl border border-amber-900/12 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
                >
                  {/* Layered Dual-Card Stationery Stage */}
                  <div
                    className="relative p-5 sm:p-6 bg-ivory cursor-pointer overflow-hidden"
                    onClick={() => onPreviewTemplate?.(template)}
                  >
                    <div
                      aria-hidden="true"
                      className="absolute right-6 top-6 bottom-5 left-10 rounded-2xl border border-amber-800/15 bg-champagne/70 rotate-3 transition-transform duration-300 group-hover:rotate-6"
                    />

                    <div className="relative z-10 overflow-hidden rounded-2xl border border-amber-900/15 shadow-md transition-transform duration-300 group-hover:-rotate-1">
                      <TemplateArtwork
                        template={template}
                        variant="card"
                        className="h-60 w-full"
                      />
                    </div>

                    <div className="absolute top-3 left-3 z-20 flex flex-wrap gap-1.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider shadow-sm ${animMeta.tone}`}
                      >
                        {t(animMeta.labelKey)}
                      </span>
                    </div>
                  </div>

                  {/* Card Details & Actions */}
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-serif text-xl font-bold text-espresso leading-snug">
                          {template.name}
                        </h3>
                        <span className="shrink-0 rounded-full bg-champagne px-2.5 py-0.5 text-[11px] font-semibold text-wine">
                          {template.category}
                        </span>
                      </div>

                      <p className="mt-2 text-xs sm:text-sm text-muted line-clamp-2 leading-relaxed">
                        {template.description}
                      </p>

                      <p className="mt-3 text-[11px] font-semibold text-wine/90">
                        {t(getTierBadgeKey(template.minPackageCode))}
                      </p>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => onPreviewTemplate?.(template)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-900/20 bg-ivory px-3 py-2.5 text-xs font-semibold text-espresso hover:bg-champagne/70 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
                        <span>{t("invites.gallery.livePreview")}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onCustomizeTemplate?.(template)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-wine px-3 py-2.5 text-xs font-semibold text-ivory shadow-sm hover:opacity-95 transition-opacity"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
                        <span>{t("invites.gallery.customize")}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
