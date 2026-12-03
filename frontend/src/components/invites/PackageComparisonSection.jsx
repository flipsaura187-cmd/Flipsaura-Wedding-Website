import React from "react";
import {
  AlertCircle,
  Check,
  Crown,
  Eye,
  Info,
  Lock,
  RefreshCw,
  Sparkles,
} from "lucide-react";

/**
 * Displays backend-authoritative Digital Wedding Invitation pricing packages:
 * Basic (₹299), Premium (₹599), and Luxury (₹599) with clear feature differentiation
 * and explicit transparency on free previews vs publishing / watermark removal.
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
            Design Free. Pay Only To Publish.
          </h2>
          <p className="mt-2.5 text-sm text-muted">
            Premium and Luxury share our signature &#8377;599 one-time publish price with
            distinct creative focus — Wax-Seal Story Suite vs 3D Gate &amp; RSVP Complete Suite.
          </p>
        </div>

        {/* 3-Card Package & Watermark Clarity Strip */}
        <div className="mt-7 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-amber-900/12 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-wine">
              <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Included Free Before Paying</span>
            </div>
            <p className="mt-1.5 text-xs text-muted leading-relaxed">
              Browse all templates, test opening animations, inspect desktop &amp; 390px mobile
              views, and customize your ceremony details before any payment.
            </p>
          </div>

          <div className="rounded-2xl border border-amber-900/12 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-wine">
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>What The Watermark Means</span>
            </div>
            <p className="mt-1.5 text-xs text-muted leading-relaxed">
              Unpaid previews display a subtle <strong className="text-espresso">BEPLANR PREVIEW</strong>{" "}
              overlay. Upgrading unlocks your clean guest link without any watermark.
            </p>
          </div>

          <div className="rounded-2xl border border-amber-900/12 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-wine">
              <Crown className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Premium vs Luxury at &#8377;599</span>
            </div>
            <p className="mt-1.5 text-xs text-muted leading-relaxed">
              <strong>Premium</strong> pairs Wax-Seal Envelopes with Love Story &amp; Music;{" "}
              <strong>Luxury</strong> adds 3D Royal Arch Gates, Guest RSVP, Wishes &amp; QR Export.
            </p>
          </div>
        </div>

        {/* Offline Preview Notice */}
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

        {/* Hard Error State */}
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

        {/* Loading Skeleton */}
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

        {/* Package Cards */}
        {!loading && packages.length > 0 && (
          <div
            className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch"
            data-testid="package-cards-grid"
          >
            {packages.map((pkg) => {
              const isLuxury = pkg.code === "luxury";
              const isPremium = pkg.code === "premium";

              return (
                <article
                  key={pkg.code}
                  data-testid={`package-card-${pkg.code}`}
                  className={`relative flex flex-col justify-between rounded-2xl border p-6 sm:p-7 transition-shadow ${
                    isLuxury
                      ? "border-amber-500/50 bg-espresso text-ivory shadow-xl"
                      : isPremium
                      ? "border-wine/35 bg-white text-espresso shadow-md"
                      : "border-amber-900/12 bg-white text-espresso shadow-sm"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
                          isLuxury
                            ? "bg-amber-300/20 text-amber-200 border border-amber-300/30"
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

                    <h3 className="mt-4 font-editorial text-3xl font-semibold">
                      {pkg.name}
                    </h3>

                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span className="font-serif text-4xl font-bold">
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
      </div>
    </section>
  );
}
