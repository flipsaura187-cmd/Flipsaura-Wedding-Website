"use client";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown } from "lucide-react";
import { getVenueServiceGroups } from "@/lib/venueUtils";

/**
 * Collapsible accordion displaying all included event services & equipment setups.
 * All categories remain collapsed by default and expand individually when clicked.
 */
export default function VenueServicesAccordion({ venue }) {
  const { t } = useTranslation("listings");
  const [expandedKeys, setExpandedKeys] = useState({});

  const configuredGroups = useMemo(() => getVenueServiceGroups(venue), [venue]);

  if (configuredGroups.length === 0) return null;

  const totalConfiguredCount = configuredGroups.reduce(
    (acc, g) => acc + g.items.length,
    0
  );

  const allExpanded =
    configuredGroups.length > 0 &&
    configuredGroups.every((g) => Boolean(expandedKeys[g.key]));

  const toggleGroup = (key) => {
    setExpandedKeys((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const toggleAll = () => {
    if (allExpanded) {
      setExpandedKeys({});
      return;
    }
    const next = {};
    configuredGroups.forEach((g) => {
      next[g.key] = true;
    });
    setExpandedKeys(next);
  };

  return (
    <section className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-100/90 shadow-md shadow-brand-500/5 hover:shadow-lg transition-shadow space-y-3.5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2.5 border-b border-brand-100 pb-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-lg sm:text-xl shrink-0">🎪</span>
            <h3 className="font-serif text-base sm:text-lg font-bold text-ink truncate">
              {t("venueDetail.catalogue.title")}
            </h3>
          </div>
          <p className="text-[11px] sm:text-xs text-muted mt-0.5 line-clamp-1">
            {t("venueOverview.clickToViewServices")}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
            ✓ {t("venueDetail.catalogue.setupsConfigured", { count: totalConfiguredCount })}
          </span>
          {configuredGroups.length > 1 && (
            <button
              type="button"
              onClick={toggleAll}
              className="px-2.5 py-1 rounded-lg border border-brand-200 bg-brand-50/50 hover:bg-brand-100/70 text-[11px] font-semibold text-brand-800 transition cursor-pointer"
            >
              {allExpanded ? t("venueOverview.collapseAll") : t("venueOverview.expandAll")}
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Category Accordions */}
      <div className="space-y-2">
        {configuredGroups.map((group) => {
          const isOpen = Boolean(expandedKeys[group.key]);

          return (
            <div
              key={group.key}
              className={`rounded-xl border transition-all overflow-hidden ${
                isOpen
                  ? "border-brand-300 bg-brand-50/20 shadow-sm shadow-brand-500/10"
                  : "border-brand-100 bg-surface/60 shadow-2xs hover:shadow-sm hover:border-brand-200"
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleGroup(group.key)}
                className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="w-8 h-8 rounded-lg bg-white border border-brand-100 shadow-2xs flex items-center justify-center text-base shrink-0">
                    {group.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-xs sm:text-sm text-ink truncate">
                      {group.name}
                    </h4>
                    <p className="text-[11px] text-muted truncate">
                      {group.description || t("venueOverview.customServicesDesc")}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100/80 text-emerald-900 border border-emerald-200 tabular-nums">
                    {t("venueDetail.catalogue.includedCount", { count: group.items.length })}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-brand-700 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </button>

              {isOpen && (
                <div className="px-3.5 pb-3.5 pt-1 border-t border-brand-100/80 bg-white/80">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-2 max-h-60 overflow-y-auto pr-1 scrollbar-thin">
                    {group.items.map((sub) => (
                      <div
                        key={sub}
                        title={sub}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-brand-100 text-xs font-medium text-ink shadow-2xs min-w-0"
                      >
                        <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-[10px] shrink-0">
                          ✓
                        </span>
                        <span className="truncate">{sub}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
