import {
  AlertCircle,
  Check,
  Crown,
  Eye,
  Info,
  Lock,
  Minus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useTranslation } from "react-i18next";

const DESIGN_COMPARISON_ROWS = [
  {
    feature: "visualArchitecture",
    basic: "refinedCotton",
    premium: "editorialSuite",
    luxury: "palaceFolio",
  },
  {
    feature: "openingExperience",
    basic: "linenUnveil",
    premium: "waxSealReveal",
    luxury: "sculpturalDoors",
  },
  {
    feature: "ceremonyPresentation",
    basic: "romanLedger",
    premium: "chapterRail",
    luxury: "royalChronicle",
  },
  {
    feature: "gallerySilhouette",
    basic: "cleanGrid",
    premium: "editorialMosaic",
    luxury: "archSilhouettes",
  },
  {
    feature: "countdownLoveStory",
    basic: false,
    premium: true,
    luxury: true,
  },
  {
    feature: "musicControls",
    basic: false,
    premium: true,
    luxury: true,
  },
  {
    feature: "customUrl",
    basic: false,
    premium: true,
    luxury: true,
  },
  {
    feature: "rsvpWishes",
    basic: false,
    premium: false,
    luxury: true,
  },
  {
    feature: "printableQr",
    basic: false,
    premium: false,
    luxury: true,
  },
];

function MatrixCellValue({ value, highlightLuxury = false, t }) {
  if (typeof value === "boolean") {
    return value ? (
      <span
        className={`inline-flex h-5 w-5 items-center justify-center rounded-full ${
          highlightLuxury ? "bg-amber-300/25 text-amber-800" : "bg-emerald-50 text-emerald-700"
        }`}
      >
        <Check className="w-3.5 h-3.5" aria-label={t("invites.packages.included")} />
      </span>
    ) : (
      <Minus className="w-4 h-4 mx-auto text-muted/45" aria-label={t("invites.packages.notIncluded")} />
    );
  }
  return <span className="text-xs font-medium">{t(`invites.packages.${value}`)}</span>;
}

/**
 * Displays backend-authoritative Digital Wedding Invitation pricing packages:
 * Basic (₹299), Premium (₹599), and Luxury (₹599) with crystal-clear design and feature differentiation.
 */
export default function PackageComparisonSection({
  packages = [],
  loading = false,
  error = "",
  isOfflinePreview = false,
  onRetry,
  onSelectPackage,
}) {
  const { t } = useTranslation();

  return (
    <section
      id="invitation-packages"
      className="py-14 sm:py-20 bg-ivory"
      aria-labelledby="packages-heading"
    >
      <div className="mx-auto max-w-container px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-wine">
            {t("invites.packages.eyebrow")}
          </p>
          <h2
            id="packages-heading"
            className="mt-1.5 font-editorial text-3xl sm:text-4xl font-semibold text-espresso"
          >
            {t("invites.packages.title")}
          </h2>
          <p className="mt-2.5 text-sm text-muted">
            {t("invites.packages.description")}
          </p>
        </div>

        {/* Clarity Strip */}
        <div className="mt-7 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-amber-900/12 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-wine">
              <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t("invites.packages.previewAllTiers")}</span>
            </div>
            <p className="mt-1.5 text-xs text-muted leading-relaxed">
              {t("invites.packages.previewAllTiersDescription")}
            </p>
          </div>

          <div className="rounded-2xl border border-amber-900/12 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-wine">
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t("invites.packages.watermarkRemoval")}</span>
            </div>
            <p className="mt-1.5 text-xs text-muted leading-relaxed">
              {t("invites.packages.watermarkDescription")}
            </p>
          </div>

          <div className="rounded-2xl border border-amber-900/12 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-wine">
              <Crown className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t("invites.packages.whyPremiumLuxury")}</span>
            </div>
            <p className="mt-1.5 text-xs text-muted leading-relaxed">
              {t("invites.packages.premiumLuxuryDescription")}
            </p>
          </div>
        </div>

        {isOfflinePreview && !loading && (
          <div
            role="status"
            data-testid="packages-offline-notice"
            className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs text-amber-950"
          >
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>
                <strong>{t("invites.packages.offlineLabel")}:</strong>{" "}
                {t("invites.packages.offlineNotice", {
                  endpoint: "/api/invitations/packages",
                })}
              </span>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-amber-800/25 bg-white px-3 py-1.5 font-semibold text-amber-950 hover:bg-amber-100/60"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>{t("invites.packages.retryLiveApi")}</span>
            </button>
          </div>
        )}

        {error && !isOfflinePreview && !loading && (
          <div
            role="alert"
            className="mt-8 mx-auto max-w-xl flex items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-wine" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 rounded-lg bg-wine px-3 py-1.5 font-semibold text-ivory"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              {t("invites.packages.retry")}
            </button>
          </div>
        )}

        {loading && (
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-96 rounded-2xl border border-amber-900/10 bg-white p-6 animate-pulse"
              />
            ))}
          </div>
        )}

        {/* 3 Distinct Package Cards */}
        {!loading && packages.length > 0 && (
          <div
            className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch"
            data-testid="package-cards-grid"
          >
            {packages.map((pkg) => {
              const isLuxury = pkg.code === "luxury";
              const isPremium = pkg.code === "premium";

              const tierVisualSubtitle = isLuxury
                ? t("invites.packages.luxuryVisualSubtitle")
                : isPremium
                ? t("invites.packages.premiumVisualSubtitle")
                : t("invites.packages.basicVisualSubtitle");

              return (
                <article
                  key={pkg.code}
                  data-testid={`package-card-${pkg.code}`}
                  className={`relative flex flex-col justify-between rounded-2xl border p-6 sm:p-7 transition-shadow ${
                    isLuxury
                      ? "border-amber-400/70 bg-gradient-to-b from-[#2A1726] to-[#170D17] text-ivory shadow-2xl ring-1 ring-amber-300/30"
                      : isPremium
                      ? "border-wine/40 bg-gradient-to-b from-champagne/40 to-white text-espresso shadow-lg"
                      : "border-amber-900/15 bg-white text-espresso shadow-sm"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
                          isLuxury
                            ? "bg-amber-300/20 text-amber-200 border border-amber-300/40"
                            : isPremium
                            ? "bg-rose-50 text-wine border border-rose-200"
                            : "bg-champagne text-espresso"
                        }`}
                      >
                        {isLuxury ? (
                          <Crown className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <Sparkles className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>{pkg.badgeText || pkg.name}</span>
                      </span>

                      <span
                        className={`text-[11px] font-medium ${
                          isLuxury ? "text-amber-100/75" : "text-muted"
                        }`}
                      >
                        {t("invites.packageFunctionLimit", {
                          count: pkg.limits?.maxEvents ?? 2,
                        })}
                      </span>
                    </div>

                    <p
                      className={`mt-4 text-[10px] font-bold uppercase tracking-[0.2em] ${
                        isLuxury ? "text-amber-300" : isPremium ? "text-wine" : "text-muted"
                      }`}
                    >
                      {tierVisualSubtitle}
                    </p>

                    <h3
                      className={`mt-1 font-editorial text-3xl font-semibold ${
                        isLuxury ? "text-ivory" : "text-espresso"
                      }`}
                    >
                      {pkg.name}
                    </h3>

                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span
                        className={`font-serif text-4xl font-bold ${
                          isLuxury ? "text-amber-200" : "text-espresso"
                        }`}
                      >
                        &#8377;{pkg.priceInr}
                      </span>
                      <span
                        className={`text-xs ${
                          isLuxury ? "text-amber-100/70" : "text-muted"
                        }`}
                      >
                        {t("invites.packages.oneTimePublishFee")}
                      </span>
                    </div>

                    <p
                      className={`mt-3 text-xs sm:text-sm leading-relaxed ${
                        isLuxury ? "text-ivory/85" : "text-muted"
                      }`}
                    >
                      {pkg.tagline}
                    </p>

                    <div
                      className={`mt-3 rounded-xl px-3 py-2 text-[11px] font-medium ${
                        isLuxury
                          ? "bg-amber-300/15 text-amber-100 border border-amber-300/25"
                          : isPremium
                          ? "bg-rose-50/80 text-wine border border-rose-200/70"
                          : "bg-champagne/60 text-espresso border border-amber-900/10"
                      }`}
                    >
                      {isLuxury
                        ? t("invites.packages.bestLuxury")
                        : isPremium
                        ? t("invites.packages.bestPremium")
                        : t("invites.packages.bestBasic")}
                    </div>

                    <ul className="mt-5 space-y-2.5 text-xs sm:text-sm">
                      {(pkg.featuresList || []).map((feature, index) => (
                        <li key={index} className="flex items-start gap-2.5">
                          <Check
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isLuxury ? "text-amber-300" : "text-wine"
                            }`}
                            aria-hidden="true"
                          />
                          <span className={isLuxury ? "text-ivory/90" : "text-espresso/90"}>
                            {feature}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectPackage?.(pkg.code)}
                    className={`mt-7 w-full rounded-xl py-3 px-4 text-xs font-semibold uppercase tracking-[0.14em] transition-all ${
                      isLuxury
                        ? "bg-amber-300 text-espresso hover:bg-amber-200"
                        : isPremium
                        ? "bg-wine text-ivory hover:opacity-95"
                        : "border border-amber-900/20 bg-champagne/60 text-espresso hover:bg-champagne"
                    }`}
                  >
                    {t("invites.filterTemplates", { name: pkg.name })}
                  </button>
                </article>
              );
            })}
          </div>
        )}

        {/* Side-by-Side Visual & Experience Comparison Matrix */}
        {!loading && (
          <div className="mt-10 overflow-hidden rounded-2xl border border-amber-900/15 bg-white shadow-sm">
            <div className="border-b border-amber-900/10 bg-champagne/45 px-5 py-3.5">
              <h3 className="font-editorial text-xl font-semibold text-espresso">
                {t("invites.packages.comparisonHeading")}
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead>
                  <tr className="border-b border-amber-900/10 text-[11px] uppercase tracking-wider text-muted">
                    <th className="px-5 py-3 font-semibold">{t("invites.packages.experienceLayer")}</th>
                    <th className="px-4 py-3 font-semibold text-center">{t("invites.packages.basic")}</th>
                    <th className="px-4 py-3 font-semibold text-center text-wine">{t("invites.packages.premium")}</th>
                    <th className="px-4 py-3 font-semibold text-center bg-espresso/5 text-espresso">
                      {t("invites.packages.luxury")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-900/10">
                  {DESIGN_COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature}>
                      <td className="px-5 py-3 font-semibold text-espresso">
                        {t(`invites.packages.${row.feature}`)}
                      </td>
                      <td className="px-4 py-3 text-center text-muted">
                        <MatrixCellValue value={row.basic} t={t} />
                      </td>
                      <td className="px-4 py-3 text-center text-espresso">
                        <MatrixCellValue value={row.premium} t={t} />
                      </td>
                      <td className="px-4 py-3 text-center bg-espresso/[0.03] text-espresso font-medium">
                        <MatrixCellValue value={row.luxury} highlightLuxury t={t} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
