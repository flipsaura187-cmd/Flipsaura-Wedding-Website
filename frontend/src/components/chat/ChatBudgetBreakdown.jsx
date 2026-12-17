import React from "react";
import { useTranslation } from "react-i18next";
import { Calculator, ExternalLink } from "lucide-react";
import Link from "@/compat/Link";

export default function ChatBudgetBreakdown({ budgetBreakdown, onVendorClick }) {
  const { t } = useTranslation("common");
  if (!budgetBreakdown || !Array.isArray(budgetBreakdown.categories)) return null;

  return (
    <div
      data-testid="chat-budget-breakdown"
      className="rounded-xl border border-amber-200/80 bg-white p-3 space-y-2.5 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <Calculator className="w-4 h-4 text-wine shrink-0" />
          <h4 className="font-serif font-bold text-xs sm:text-sm text-ink">
            {t("aiChat.budgetTitle")}
          </h4>
        </div>
        <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-800">
          {t("aiChat.estimateTag")}
        </span>
      </div>

      {budgetBreakdown.totalBudgetInr > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink bg-surface rounded-lg px-2.5 py-1.5 border border-brand-50">
          <span>
            {t("aiChat.memoryEvent")}: <strong>{budgetBreakdown.eventType}</strong>
          </span>
          <span>•</span>
          <span>
            {t("aiChat.memoryBudget")}:{" "}
            <strong className="text-wine">
              ₹{Number(budgetBreakdown.totalBudgetInr).toLocaleString("en-IN")}
            </strong>
          </span>
          {budgetBreakdown.guestCount > 0 && (
            <>
              <span>•</span>
              <span>
                {t("aiChat.memoryGuests")}: <strong>{budgetBreakdown.guestCount}</strong>
              </span>
            </>
          )}
        </div>
      )}

      <div className="space-y-2">
        {budgetBreakdown.categories.map((row) => (
          <div
            key={row.categorySlug}
            className="rounded-lg border border-stone-100 bg-surface/70 px-2.5 py-2"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-ink">
                {row.label}{" "}
                <span className="text-[10px] font-normal text-muted">({row.sharePercent}%)</span>
              </span>
              <span className="font-bold text-wine">
                {row.estimatedAllocationInr > 0
                  ? `~₹${Number(row.estimatedAllocationInr).toLocaleString("en-IN")}`
                  : `${row.sharePercent}%`}
              </span>
            </div>

            {Array.isArray(row.actualVendorMatches) && row.actualVendorMatches.length > 0 && (
              <div className="mt-1.5 pt-1.5 border-t border-stone-200/70 space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                  {t("aiChat.actualMatchesLabel")}
                </p>
                {row.actualVendorMatches.map((m) => (
                  <Link
                    key={m.id}
                    href={m.profileUrl || "/venues"}
                    onClick={() => onVendorClick?.({ id: m.id, source: "item", categorySlug: row.categorySlug })}
                    className="flex items-center justify-between gap-2 text-[11px] text-ink hover:text-wine transition-colors"
                  >
                    <span className="inline-flex items-center gap-1 truncate font-medium">
                      <span className="truncate">{m.name}</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                    </span>
                    <span className="font-semibold text-emerald-700 shrink-0">
                      {m.priceRangeLabel}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {budgetBreakdown.disclaimer && (
        <p className="text-[10px] text-muted leading-snug italic">
          {budgetBreakdown.disclaimer}
        </p>
      )}
    </div>
  );
}
