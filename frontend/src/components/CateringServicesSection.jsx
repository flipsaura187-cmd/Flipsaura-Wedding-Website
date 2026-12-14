"use client";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Check, Sparkles, Users, UtensilsCrossed } from "lucide-react";

export default function CateringServicesSection({
  item,
  cateringOptions = [],
  selectedPkgKey,
  onSelectPackage,
}) {
  const { t } = useTranslation("listings");
  if (!item) return null;

  const sc = item.startersConfig || {};
  const tc = item.thaliConfig || {};
  const cp = item.cateringProfile || {};
  const subcatsBadgeList = Array.isArray(item.cateringSubcategories)
    ? item.cateringSubcategories
    : [];

  const hasStarters =
    Boolean(sc.enabled) ||
    subcatsBadgeList.includes("Starters") ||
    (sc.vegStarters?.length || 0) > 0 ||
    (sc.nonVegStarters?.length || 0) > 0;

  const hasVegThali =
    Boolean(tc.vegEnabled) ||
    Number(item.pricePerPlateVeg) > 0 ||
    (item.vegMenu?.length || 0) > 0;
  const hasNonVegThali =
    Boolean(tc.nonVegEnabled) ||
    Number(item.pricePerPlateNonVeg) > 0 ||
    (item.nonVegMenu?.length || 0) > 0;
  const hasFullPlate =
    Boolean(tc.fullPlateEnabled) ||
    Number(tc.fullPlatePrice) > 0 ||
    (tc.fullPlateMenu?.length || 0) > 0;

  const hasThali =
    Boolean(tc.enabled) ||
    subcatsBadgeList.includes("Thali") ||
    hasVegThali ||
    hasNonVegThali ||
    hasFullPlate;

  const highlightColumns = useMemo(
    () =>
      [
        { label: t("cateringSection.yearsInBusiness"), items: cp.yearsInBusiness ? [cp.yearsInBusiness] : [] },
        { label: t("cateringSection.occasion"), items: Array.isArray(cp.occasions) ? cp.occasions : [] },
        { label: t("cateringSection.banquetSetupType"), items: Array.isArray(cp.banquetTypes) ? cp.banquetTypes : [] },
        { label: t("cateringSection.catererSpecialties"), items: Array.isArray(cp.specialties) ? cp.specialties : [] },
        { label: t("cateringSection.cateringOfferings"), items: Array.isArray(cp.offerings) ? cp.offerings : [] },
        { label: t("cateringSection.amenities"), items: Array.isArray(cp.amenities) ? cp.amenities : [] },
        {
          label: t("cateringSection.seatingCapacity"),
          items: cp.seatingCapacityLabel
            ? [cp.seatingCapacityLabel]
            : Number(item.guestCapacity) > 0
            ? [t("cateringSection.minGuests", { count: item.guestCapacity })]
            : [],
        },
      ].filter((col) => col.items.length > 0),
    [cp, item.guestCapacity, t]
  );

  const optionByKey = useMemo(() => {
    const map = {};
    for (const opt of cateringOptions) {
      map[opt.key] = opt;
    }
    return map;
  }, [cateringOptions]);

  const selectOptionByKey = (key) => {
    if (optionByKey[key] && onSelectPackage) {
      onSelectPackage(optionByKey[key]);
    }
  };

  return (
    <div className="space-y-6">
      {/* Subcategory Pill Summary */}
      <div className="flex flex-wrap items-center gap-2">
        {hasStarters && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-orange-100 text-orange-900 border border-orange-200">
            <span>🍢</span> {t("cateringSection.startersAvailablePill")}
          </span>
        )}
        {hasThali && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
            <span>🍛</span> {t("cateringSection.thaliAvailablePill")}
          </span>
        )}
        {cp.yearsInBusiness && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            {cp.yearsInBusiness}
          </span>
        )}
      </div>

      {/* Justdial-Style Highlights From The Business (Zero Rating Prompt) */}
      {highlightColumns.length > 0 && (
        <section className="p-5 sm:p-6 rounded-2xl border border-brand-100 bg-white shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-brand-50 pb-3">
            <h3 className="font-serif text-lg sm:text-xl font-bold text-ink">
              {t("cateringSection.highlightsTitle")}
            </h3>
            {Number(item.guestCapacity) > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-orange-50 text-orange-800 border border-orange-200">
                <Users className="w-3.5 h-3.5" /> {t("cateringSection.minGuests", { count: item.guestCapacity })}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {highlightColumns.map((col) => (
              <div
                key={col.label}
                className="p-3.5 rounded-xl bg-surface border border-brand-100/80 space-y-2"
              >
                <div className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3" />
                  </span>
                  <span>{col.label}</span>
                </div>
                <ul className="space-y-1 pl-5 text-xs text-muted list-disc">
                  {col.items.map((val) => (
                    <li key={val} className="text-ink/85 font-medium">
                      {val}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SUBCATEGORY 1: STARTERS */}
      {hasStarters && (
        <section
          className={`p-5 sm:p-6 rounded-2xl border-2 transition-all space-y-4 ${
            selectedPkgKey === "starters"
              ? "border-orange-500 bg-orange-50/40 ring-2 ring-orange-200"
              : "border-orange-200 bg-orange-50/20"
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-orange-200/70">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-orange-700 block">
                {t("cateringSection.subcategory1")}
              </span>
              <h3 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
                <span>🍢</span> {t("cateringSection.startersMenuTitle")}
              </h3>
              {sc.notes && <p className="text-xs text-muted mt-1">{sc.notes}</p>}
            </div>

            {Number(sc.price) > 0 && (
              <button
                type="button"
                onClick={() => selectOptionByKey("starters")}
                className={`px-4 py-2.5 rounded-xl border text-left transition cursor-pointer shrink-0 ${
                  selectedPkgKey === "starters"
                    ? "bg-orange-600 text-white border-orange-600 shadow-sm"
                    : "bg-white text-ink border-orange-300 hover:border-orange-500"
                }`}
              >
                <div className="text-[10px] font-bold uppercase opacity-85">
                  {selectedPkgKey === "starters"
                    ? `✓ ${t("cateringSection.selectedPlanBadge")}`
                    : t("cateringSection.selectStarters")}
                </div>
                <div className="text-lg font-extrabold">
                  ₹{Number(sc.price).toLocaleString("en-IN")}{" "}
                  <span className="text-[11px] font-normal">{t("cateringSection.perGuest")}</span>
                </div>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {Array.isArray(sc.vegStarters) && sc.vegStarters.length > 0 && (
              <div className="p-4 rounded-xl bg-white border border-emerald-200 space-y-2">
                <div className="text-xs font-bold text-emerald-800">🥦 {t("cateringSection.vegStartersIncluded")}</div>
                <div className="flex flex-wrap gap-1.5">
                  {sc.vegStarters.map((dish) => (
                    <span
                      key={dish}
                      className="text-xs px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-100 font-medium"
                    >
                      ✓ {dish}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {Array.isArray(sc.nonVegStarters) && sc.nonVegStarters.length > 0 && (
              <div className="p-4 rounded-xl bg-white border border-rose-200 space-y-2">
                <div className="text-xs font-bold text-rose-800">🍗 {t("cateringSection.nonVegStartersIncluded")}</div>
                <div className="flex flex-wrap gap-1.5">
                  {sc.nonVegStarters.map((dish) => (
                    <span
                      key={dish}
                      className="text-xs px-2.5 py-1 rounded-lg bg-rose-50 text-rose-900 border border-rose-100 font-medium"
                    >
                      ✓ {dish}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* SUBCATEGORY 2: THALI (VEG / NON-VEG / FULL PLATE WITH MENU) */}
      {hasThali && (
        <section className="p-5 sm:p-6 rounded-2xl border border-emerald-200 bg-emerald-50/25 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-emerald-200/70">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 block">
                {t("cateringSection.subcategory2")}
              </span>
              <h3 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
                <span>🍛</span> {t("cateringSection.thaliOptionsTitle")}
              </h3>
            </div>
            <UtensilsCrossed className="w-5 h-5 text-emerald-700 shrink-0" />
          </div>

          <div className="grid grid-cols-1 gap-4">
            {/* Veg Thali */}
            {hasVegThali && (
              <div
                onClick={() => selectOptionByKey("veg_plate")}
                className={`p-4 sm:p-5 rounded-2xl border-2 bg-white transition-all cursor-pointer space-y-3 ${
                  selectedPkgKey === "veg_plate"
                    ? "border-emerald-600 ring-2 ring-emerald-200 shadow-sm"
                    : "border-emerald-200 hover:border-emerald-400"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                        🥦 {t("cateringSection.pureVegThali")}
                      </span>
                      {selectedPkgKey === "veg_plate" && (
                        <span className="text-[11px] font-bold text-emerald-700">✓ {t("cateringSection.selectedBadge")}</span>
                      )}
                    </div>
                    {item.vegMenuDescription && (
                      <p className="text-xs text-muted mt-1 m-0">{item.vegMenuDescription}</p>
                    )}
                  </div>
                  {Number(item.pricePerPlateVeg) > 0 && (
                    <div className="text-right">
                      <div className="text-2xl font-extrabold text-emerald-800">
                        ₹{Number(item.pricePerPlateVeg).toLocaleString("en-IN")}
                        <span className="text-xs font-normal text-muted"> {t("cateringSection.perPlate")}</span>
                      </div>
                    </div>
                  )}
                </div>

                {Array.isArray(item.vegMenu) && item.vegMenu.length > 0 && (
                  <div className="pt-2 border-t border-emerald-50 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      {t("cateringSection.includedVegThaliMenu", { count: item.vegMenu.length })}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {item.vegMenu.map((dish, idx) => (
                        <span
                          key={idx}
                          className="text-xs px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-100 font-medium"
                        >
                          ✓ {dish}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Non-Veg Thali */}
            {hasNonVegThali && (
              <div
                onClick={() => selectOptionByKey("nonveg_plate")}
                className={`p-4 sm:p-5 rounded-2xl border-2 bg-white transition-all cursor-pointer space-y-3 ${
                  selectedPkgKey === "nonveg_plate"
                    ? "border-rose-600 ring-2 ring-rose-200 shadow-sm"
                    : "border-rose-200 hover:border-rose-400"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
                        🍗 {t("cateringSection.nonVegThali")}
                      </span>
                      {selectedPkgKey === "nonveg_plate" && (
                        <span className="text-[11px] font-bold text-rose-700">✓ {t("cateringSection.selectedBadge")}</span>
                      )}
                    </div>
                    {item.nonVegMenuDescription && (
                      <p className="text-xs text-muted mt-1 m-0">{item.nonVegMenuDescription}</p>
                    )}
                  </div>
                  {Number(item.pricePerPlateNonVeg) > 0 && (
                    <div className="text-right">
                      <div className="text-2xl font-extrabold text-rose-800">
                        ₹{Number(item.pricePerPlateNonVeg).toLocaleString("en-IN")}
                        <span className="text-xs font-normal text-muted"> {t("cateringSection.perPlate")}</span>
                      </div>
                    </div>
                  )}
                </div>

                {Array.isArray(item.nonVegMenu) && item.nonVegMenu.length > 0 && (
                  <div className="pt-2 border-t border-rose-50 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      {t("cateringSection.includedNonVegThaliMenu", { count: item.nonVegMenu.length })}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {item.nonVegMenu.map((dish, idx) => (
                        <span
                          key={idx}
                          className="text-xs px-2.5 py-1 rounded-lg bg-rose-50 text-rose-900 border border-rose-100 font-medium"
                        >
                          ✓ {dish}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Full Plate / Royal Thali */}
            {hasFullPlate && (
              <div
                onClick={() => selectOptionByKey("full_plate")}
                className={`p-4 sm:p-5 rounded-2xl border-2 bg-white transition-all cursor-pointer space-y-3 ${
                  selectedPkgKey === "full_plate"
                    ? "border-amber-600 ring-2 ring-amber-200 shadow-sm"
                    : "border-amber-200 hover:border-amber-400"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                        👑 {tc.fullPlateLabel || t("cateringSection.fullFeastPlate")}
                      </span>
                      {selectedPkgKey === "full_plate" && (
                        <span className="text-[11px] font-bold text-amber-800">✓ {t("cateringSection.selectedBadge")}</span>
                      )}
                    </div>
                    {tc.fullPlateDescription && (
                      <p className="text-xs text-muted mt-1 m-0">{tc.fullPlateDescription}</p>
                    )}
                  </div>
                  {Number(tc.fullPlatePrice) > 0 && (
                    <div className="text-right">
                      <div className="text-2xl font-extrabold text-amber-900">
                        ₹{Number(tc.fullPlatePrice).toLocaleString("en-IN")}
                        <span className="text-xs font-normal text-muted"> {t("cateringSection.perFullPlate")}</span>
                      </div>
                    </div>
                  )}
                </div>

                {Array.isArray(tc.fullPlateMenu) && tc.fullPlateMenu.length > 0 && (
                  <div className="pt-2 border-t border-amber-50 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      {t("cateringSection.includedFullPlateMenu", { count: tc.fullPlateMenu.length })}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {tc.fullPlateMenu.map((dish, idx) => (
                        <span
                          key={idx}
                          className="text-xs px-2.5 py-1 rounded-lg bg-amber-50 text-amber-950 border border-amber-200 font-medium"
                        >
                          ✓ {dish}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
