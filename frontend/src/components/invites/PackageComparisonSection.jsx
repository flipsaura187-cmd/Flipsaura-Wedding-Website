import React from "react";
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

const DESIGN_COMPARISON_ROWS = [
  {
    feature: "Visual Architecture",
    basic: "Refined cotton letterpress sheet",
    premium: "Editorial Vogue suite & textured backdrop",
    luxury: "Architectural palace / celestial heritage folio",
  },
  {
    feature: "Opening Experience",
    basic: "Linen stationery unveil",
    premium: "Textured envelope flap + wax seal",
    luxury: "3D sculptural double doors + drifting petals",
  },
  {
    feature: "Ceremony Presentation",
    basic: "Classical Roman-numeral ledger",
    premium: "Vertical gold chapter rail",
    luxury: "Royal Procession split-column chronicle",
  },
  {
    feature: "Gallery Silhouette",
    basic: "4 photos (clean grid)",
    premium: "10 photos (editorial mosaic)",
    luxury: "20 photos (arch salon silhouettes)",
  },
  {
    feature: "Bride, Groom & Venue Portraits",
    basic: false,
    premium: true,
    luxury: true,
  },
  {
    feature: "Photo Cropping & Focal Framing",
    basic: false,
    premium: true,
    luxury: true,
  },
  {
    feature: "Countdown & Love Story",
    basic: false,
    premium: true,
    luxury: true,
  },
  {
    feature: "Curated Music Library & Toggle",
    basic: false,
    premium: true,
    luxury: true,
  },
  {
    feature: "High-Res Keepsake Download",
    basic: false,
    premium: true,
    luxury: true,
  },
  {
    feature: "Custom /i/couple URL",
    basic: false,
    premium: true,
    luxury: true,
  },
  {
    feature: "Guest RSVP & Wishes Wall",
    basic: false,
    premium: false,
    luxury: true,
  },
  {
    feature: "Printable Keepsake QR",
    basic: false,
    premium: false,
    luxury: true,
  },
];

function MatrixCellValue({ value, highlightLuxury = false }) {
  if (typeof value === "boolean") {
    return value ? (
      <span
        className={`inline-flex h-5 w-5 items-center justify-center rounded-full ${
          highlightLuxury ? "bg-amber-300/25 text-amber-800" : "bg-emerald-50 text-emerald-700"
        }`}
      >
        <Check className="w-3.5 h-3.5" aria-label="Included" />
      </span>
    ) : (
      <Minus className="w-4 h-4 mx-auto text-muted/45" aria-label="Not included" />
    );
  }
  return <span className="text-xs font-medium">{value}</span>;
}

/**
 * Displays backend-authoritative Digital Wedding Invitation pricing packages:
 * Basic (₹299), Premium (₹499), and Luxury (₹699) with crystal-clear design and feature differentiation.
 */
export default function PackageComparisonSection({
  packages = [],
  loading = false,
  error = "",
  isOfflinePreview = false,
  onRetry,
  onSelectPackage,
}) {
  return (
    <section
      id="invitation-packages"
      className="py-14 sm:py-20 bg-ivory"
      aria-labelledby="packages-heading"
    >
      <div className="mx-auto max-w-container px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-wine">
            Transparent One-Time Publish Plans
          </p>
          <h2
            id="packages-heading"
            className="mt-1.5 font-editorial text-3xl sm:text-4xl font-semibold text-espresso"
          >
            Three Distinct Wedding Suites. Design Free, Pay To Publish.
          </h2>
          <p className="mt-2.5 text-sm text-muted">
            Every tier carries a distinct layout architecture, animation reveal, and guest experience —
            choose Essential Minimal (&#8377;299), Rich Editorial Story (&#8377;499), or Ultra-Premium Royal Heritage (&#8377;699).
          </p>
        </div>

        {/* Clarity Strip */}
        <div className="mt-7 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-amber-900/12 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-wine">
              <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Preview All 3 Tiers Live</span>
            </div>
            <p className="mt-1.5 text-xs text-muted leading-relaxed">
              Test Basic, Premium, and Luxury layouts inside any template preview on desktop and 390px mobile before spending a rupee.
            </p>
          </div>

          <div className="rounded-2xl border border-amber-900/12 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-wine">
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Watermark Removal</span>
            </div>
            <p className="mt-1.5 text-xs text-muted leading-relaxed">
              Unpaid previews display a subtle <strong className="text-espresso">BEPLANR PREVIEW</strong> overlay. Publishing permanently unlocks your clean guest link.
            </p>
          </div>

          <div className="rounded-2xl border border-amber-900/12 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-wine">
              <Crown className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Progressive Value Across All 3 Tiers</span>
            </div>
            <p className="mt-1.5 text-xs text-muted leading-relaxed">
              <strong>Premium (&#8377;499)</strong> adds custom portraits, venue photos, music &amp; download; <strong>Luxury (&#8377;699)</strong> unlocks 3D royal gates, RSVP, guest wishes, 20 photos &amp; QR passes.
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
                <strong>Offline Pricing Mirror:</strong> Live backend API (<code>/api/invitations/packages</code>) is unreachable. Displaying configured BEPLANR package limits.
              </span>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-amber-800/25 bg-white px-3 py-1.5 font-semibold text-amber-950 hover:bg-amber-100/60"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>Retry Live API</span>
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
              Retry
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
                ? "Architectural Portal • 3D Royal Gates"
                : isPremium
                ? "Double-Bezel Editorial • Timeline Rail"
                : "Minimal Hairline Stationery";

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
                        Up to {pkg.limits?.maxEvents ?? 2} functions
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
                        one-time publish fee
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
                        ? "Best for: Full royal 3D gate reveal, Guest RSVP, Wishes & Keepsake QR."
                        : isPremium
                        ? "Best for: Editorial Love Story, Wax-Seal envelope reveal & Ambient Music."
                        : "Best for: Clean, classic 2-function stationery with permanent share URL."}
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
                    Filter {pkg.name} Templates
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
                Design &amp; Feature Comparison Matrix
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead>
                  <tr className="border-b border-amber-900/10 text-[11px] uppercase tracking-wider text-muted">
                    <th className="px-5 py-3 font-semibold">Experience Layer</th>
                    <th className="px-4 py-3 font-semibold text-center">Basic (&#8377;299)</th>
                    <th className="px-4 py-3 font-semibold text-center text-wine">Premium (&#8377;499)</th>
                    <th className="px-4 py-3 font-semibold text-center bg-espresso/5 text-espresso">
                      Luxury (&#8377;699)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-900/10">
                  {DESIGN_COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature}>
                      <td className="px-5 py-3 font-semibold text-espresso">{row.feature}</td>
                      <td className="px-4 py-3 text-center text-muted">
                        <MatrixCellValue value={row.basic} />
                      </td>
                      <td className="px-4 py-3 text-center text-espresso">
                        <MatrixCellValue value={row.premium} />
                      </td>
                      <td className="px-4 py-3 text-center bg-espresso/[0.03] text-espresso font-medium">
                        <MatrixCellValue value={row.luxury} highlightLuxury />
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
