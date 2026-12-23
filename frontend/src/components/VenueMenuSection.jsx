"use client";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

const DEFAULT_VISIBLE_DISHES = 6;

function parseMenuItems(raw) {
  if (Array.isArray(raw)) {
    return raw.map((s) => String(s || "").trim()).filter(Boolean);
  }
  if (typeof raw === "string") {
    return raw
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function MenuColumn({
  variant,
  title,
  platePrice,
  description,
  dishes,
  fallbackText,
  perPlateLabel,
  includedDishesLabel,
  showAllLabel,
  showLessLabel,
}) {
  const [expanded, setExpanded] = useState(false);
  const isVeg = variant === "veg";
  const hasMore = dishes.length > DEFAULT_VISIBLE_DISHES;
  const visibleDishes = expanded ? dishes : dishes.slice(0, DEFAULT_VISIBLE_DISHES);

  const wrapperCls = isVeg
    ? "from-emerald-50/70 to-white border-emerald-200/90"
    : "from-rose-50/70 to-white border-rose-200/90";
  const dotCls = isVeg ? "bg-emerald-600 ring-emerald-200" : "bg-rose-600 ring-rose-200";
  const headingCls = isVeg ? "text-emerald-950" : "text-rose-950";
  const badgeCls = isVeg
    ? "text-emerald-800 bg-emerald-100/80 border-emerald-200"
    : "text-rose-800 bg-rose-100/80 border-rose-200";
  const quoteCls = isVeg
    ? "text-emerald-900 border-emerald-100"
    : "text-rose-900 border-rose-100";
  const subLabelCls = isVeg ? "text-emerald-900/80" : "text-rose-900/80";
  const pillBorderCls = isVeg
    ? "border-emerald-100 text-emerald-950"
    : "border-rose-100 text-rose-950";
  const checkCls = isVeg
    ? "bg-emerald-100 text-emerald-700"
    : "bg-rose-100 text-rose-700";
  const toggleBtnCls = isVeg
    ? "text-emerald-700 hover:text-emerald-900"
    : "text-rose-700 hover:text-rose-900";

  return (
    <div className={`p-3.5 sm:p-4 rounded-2xl bg-gradient-to-br border shadow-sm hover:shadow-md transition-shadow space-y-2.5 min-w-0 ${wrapperCls}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2.5 h-2.5 rounded-full inline-block ring-2 shrink-0 ${dotCls}`} />
          <h4 className={`font-serif font-bold text-sm sm:text-base truncate ${headingCls}`}>
            {title}
          </h4>
        </div>
        {platePrice > 0 && (
          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 ${badgeCls}`}>
            ₹{platePrice.toLocaleString("en-IN")} {perPlateLabel}
          </span>
        )}
      </div>

      {description && (
        <p className={`text-xs bg-white/75 px-2.5 py-2 rounded-xl border italic line-clamp-2 ${quoteCls}`}>
          "{description}"
        </p>
      )}

      {dishes.length > 0 ? (
        <div className="space-y-1.5">
          <span className={`text-[10px] font-bold uppercase tracking-wider block ${subLabelCls}`}>
            {includedDishesLabel}
          </span>
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 gap-1.5 ${
              expanded ? "max-h-56 overflow-y-auto pr-1 scrollbar-thin" : ""
            }`}
          >
            {visibleDishes.map((dish, idx) => (
              <div
                key={`${dish}-${idx}`}
                title={dish}
                className={`flex items-center gap-1.5 p-1.5 rounded-lg bg-white border text-xs font-medium shadow-2xs min-w-0 ${pillBorderCls}`}
              >
                <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] shrink-0 font-bold ${checkCls}`}>
                  ✓
                </span>
                <span className="truncate">{dish}</span>
              </div>
            ))}
          </div>
          {hasMore && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className={`text-[11px] font-bold hover:underline pt-0.5 cursor-pointer ${toggleBtnCls}`}
            >
              {expanded ? showLessLabel : showAllLabel}
            </button>
          )}
        </div>
      ) : (
        <p className="text-xs text-muted italic">{fallbackText}</p>
      )}
    </div>
  );
}

/**
 * Clean, compact food & catering menu section handling both configured and empty dish sets.
 */
export default function VenueMenuSection({ venue }) {
  const { t } = useTranslation("listings");

  const { vegMenuList, nonVegMenuList, vegPlate, nonVegPlate, showVegCard, showNonVegCard } =
    useMemo(() => {
      if (!venue) {
        return {
          vegMenuList: [],
          nonVegMenuList: [],
          vegPlate: 0,
          nonVegPlate: 0,
          showVegCard: false,
          showNonVegCard: false,
        };
      }
      const vegList = parseMenuItems(venue.vegMenu);
      const nonVegList = parseMenuItems(venue.nonVegMenu);
      const vPlate = Number(venue.pricePerPlateVeg) || 0;
      const nvPlate = Number(venue.pricePerPlateNonVeg) || 0;
      const hasVeg = vPlate > 0 || vegList.length > 0 || Boolean(venue.vegMenuDescription);
      const hasNonVeg = nvPlate > 0 || nonVegList.length > 0 || Boolean(venue.nonVegMenuDescription);

      return {
        vegMenuList: vegList,
        nonVegMenuList: nonVegList,
        vegPlate: vPlate,
        nonVegPlate: nvPlate,
        showVegCard: hasVeg || !hasNonVeg,
        showNonVegCard: hasNonVeg || !hasVeg,
      };
    }, [venue]);

  if (!venue) return null;

  return (
    <div
      id="catering-menu"
      className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-100/90 shadow-md shadow-brand-500/5 hover:shadow-lg transition-shadow space-y-3 scroll-mt-24"
    >
      <div className="border-b border-brand-100 pb-2.5">
        <h3 className="font-serif text-base sm:text-lg font-bold text-ink flex items-center gap-2">
          <span>🍽️</span> {t("venueDetail.menu.title")}
        </h3>
        <p className="text-[11px] sm:text-xs text-muted mt-0.5 line-clamp-1">
          {t("venueDetail.menu.subtitle")}
        </p>
      </div>

      <div
        className={`grid grid-cols-1 ${
          showVegCard && showNonVegCard ? "md:grid-cols-2" : ""
        } gap-3.5`}
      >
        {showVegCard && (
          <MenuColumn
            variant="veg"
            title={t("venueDetail.menu.pureVegMenu")}
            platePrice={vegPlate}
            description={venue.vegMenuDescription}
            dishes={vegMenuList}
            fallbackText={t("venueDetail.menu.vegFallback")}
            perPlateLabel={t("common.perPlate")}
            includedDishesLabel={t("venueDetail.menu.includedDishes", { count: vegMenuList.length })}
            showAllLabel={t("venueOverview.showAllDishes", { count: vegMenuList.length })}
            showLessLabel={t("venueOverview.showFewer")}
          />
        )}

        {showNonVegCard && (
          <MenuColumn
            variant="nonveg"
            title={t("venueDetail.menu.nonVegMenu")}
            platePrice={nonVegPlate}
            description={venue.nonVegMenuDescription}
            dishes={nonVegMenuList}
            fallbackText={t("venueDetail.menu.nonVegFallback")}
            perPlateLabel={t("common.perPlate")}
            includedDishesLabel={t("venueDetail.menu.includedDishes", { count: nonVegMenuList.length })}
            showAllLabel={t("venueOverview.showAllDishes", { count: nonVegMenuList.length })}
            showLessLabel={t("venueOverview.showFewer")}
          />
        )}
      </div>
    </div>
  );
}
