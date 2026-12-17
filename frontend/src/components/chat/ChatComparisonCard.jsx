import React from "react";
import { useTranslation } from "react-i18next";
import { Award, BadgeCheck, ExternalLink, GitCompareArrows, MessageSquarePlus, Star } from "lucide-react";
import Link from "@/compat/Link";

export default function ChatComparisonCard({
  comparison,
  onOpenEnquiry,
  onVendorClick,
}) {
  const { t } = useTranslation("common");
  if (!comparison || !Array.isArray(comparison.vendors) || comparison.vendors.length < 2) {
    return null;
  }

  return (
    <div
      data-testid="chat-comparison-card"
      className="rounded-xl border border-brand-200 bg-white p-3 space-y-2.5 shadow-xs"
    >
      <div className="flex items-center gap-1.5">
        <GitCompareArrows className="w-4 h-4 text-wine shrink-0" />
        <h4 className="font-serif font-bold text-xs sm:text-sm text-ink">
          {t("aiChat.comparedTitle")}
        </h4>
      </div>

      {comparison.fitExplanation && (
        <div className="rounded-lg bg-brand-50/80 border border-brand-200 px-2.5 py-2 text-[11px] text-ink">
          <div className="inline-flex items-center gap-1 font-bold text-wine mb-0.5">
            <Award className="w-3.5 h-3.5" />
            <span>{t("aiChat.bestMatchLabel")}</span>
          </div>
          <p className="leading-relaxed">{comparison.fitExplanation}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2">
        {comparison.vendors.map((v) => {
          const isBest = v.id === comparison.bestFitVendorId;
          return (
            <div
              key={`${v.source}-${v.id}`}
              className={`rounded-lg border p-2.5 space-y-1.5 ${
                isBest ? "border-wine/50 bg-brand-50/30" : "border-stone-200 bg-surface/60"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="font-serif font-bold text-xs text-ink">{v.name}</span>
                    {v.verified && (
                      <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    )}
                    {isBest && (
                      <span className="rounded-full bg-wine text-white px-1.5 py-0.2 text-[9px] font-semibold">
                        {t("aiChat.vendorCard.topFitBadge")}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-muted">{v.locationLabel}</p>
                </div>

                <span className="text-xs font-bold text-brand-700 shrink-0">
                  {v.priceRangeLabel}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink/80">
                <span className="inline-flex items-center gap-0.5">
                  <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                  {v.reviewsCount > 0 && v.rating > 0
                    ? `${Number(v.rating).toFixed(1)} (${v.reviewsCount})`
                    : t("aiChat.vendorCard.newListing")}
                </span>
                <span>• {t("aiChat.vendorCard.portfolioCountLabel", { count: v.portfolioCount || 0 })}</span>
                <span>• {v.availabilityNote}</span>
              </div>

              {Array.isArray(v.servicesOffered) && v.servicesOffered.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {v.servicesOffered.slice(0, 4).map((srv) => (
                    <span
                      key={srv}
                      className="rounded-md bg-white border border-stone-200 px-1.5 py-0.5 text-[10px] text-muted"
                    >
                      {srv}
                    </span>
                  ))}
                </div>
              )}

              <div className="pt-1 flex flex-wrap gap-1.5">
                <Link
                  href={v.profileUrl || "/venues"}
                  onClick={() => onVendorClick?.(v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-ink hover:text-wine transition-colors"
                >
                  <span>{t("aiChat.vendorCard.viewProfile")}</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
                {v.source === "item" && (
                  <button
                    type="button"
                    onClick={() => onOpenEnquiry?.(v)}
                    className="inline-flex items-center gap-1 rounded-lg bg-wine px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-brand-700 transition-colors"
                  >
                    <MessageSquarePlus className="w-3 h-3" />
                    <span>{t("aiChat.vendorCard.sendEnquiry")}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
