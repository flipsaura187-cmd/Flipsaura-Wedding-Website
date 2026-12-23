"use client";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { getVenueCapacityStats } from "@/lib/venueUtils";
import { getDiscountSummary } from "@/lib/pricingUtils";
import { cldUrl } from "@/lib/cloudinary";

const DEFAULT_VISIBLE_FACILITIES = 8;
const DEFAULT_VISIBLE_SPACES = 4;

function normalizeVenueFeatures(item) {
  if (!item) return [];
  if (Array.isArray(item.venueFeatures) && item.venueFeatures.length > 0) {
    return Array.from(new Set(item.venueFeatures.map((f) => String(f || "").trim()).filter(Boolean)));
  }
  if (Array.isArray(item.facilities)) {
    return Array.from(
      new Set(
        item.facilities
          .map((f) => (typeof f === "string" ? f : f?.name))
          .map((f) => String(f || "").trim())
          .filter(Boolean)
      )
    );
  }
  return [];
}

function resolveSpaceImage(area, venueImages, idx) {
  if (area.image) return area.image;
  if (Array.isArray(venueImages) && venueImages.length > 0) {
    return venueImages[idx % venueImages.length];
  }
  return area.fallbackImage || "/images/categories/venues.webp";
}

export function VenueFacilitiesCard({ item, className = "" }) {
  const { t } = useTranslation("listings");
  const [showAll, setShowAll] = useState(false);
  const features = normalizeVenueFeatures(item);
  if (features.length === 0) return null;

  const hasMore = features.length > DEFAULT_VISIBLE_FACILITIES;
  const visibleFeatures = showAll ? features : features.slice(0, DEFAULT_VISIBLE_FACILITIES);

  return (
    <div className={`bg-white p-4 sm:p-5 rounded-2xl border border-brand-100/90 shadow-md shadow-brand-500/5 hover:shadow-lg transition-shadow space-y-3 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-serif font-bold text-sm sm:text-base text-ink flex items-center gap-2 min-w-0">
          <span>✨</span>
          <span className="truncate">{t("venueOverview.facilitiesTitle")}</span>
        </h3>
        <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-100 text-[11px] font-bold shrink-0 tabular-nums">
          {features.length}
        </span>
      </div>

      <div
        className={`grid grid-cols-1 sm:grid-cols-2 gap-2 ${
          showAll && features.length > 14 ? "max-h-60 overflow-y-auto pr-1 scrollbar-thin" : ""
        }`}
      >
        {visibleFeatures.map((feat) => (
          <div
            key={feat}
            title={feat}
            className="flex items-center gap-2 p-2 rounded-xl bg-surface border border-brand-50 text-xs font-medium text-ink min-w-0"
          >
            <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold shrink-0">
              ✓
            </span>
            <span className="truncate">{feat}</span>
          </div>
        ))}
      </div>

      {hasMore && (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          className="text-xs font-bold text-brand-700 hover:text-brand-800 hover:underline cursor-pointer"
        >
          {showAll
            ? t("venueOverview.showFewer")
            : t("venueOverview.showAllFacilities", { count: features.length })}
        </button>
      )}
    </div>
  );
}

export default function VenueOverviewSection({ item, showFeatures = true }) {
  const { t } = useTranslation("listings");
  const [showAllSpaces, setShowAllSpaces] = useState(false);

  if (!item) return null;

  const {
    guestCapacity: effectiveGuestCap,
    seating,
    floating,
    rooms,
    allSpaces: areaCards,
  } = getVenueCapacityStats(item);

  const rental = Number(item.rentalPrice || item.price || 0) || 0;
  const vegPlate = Number(item.pricePerPlateVeg || 0) || 0;
  const nonVegPlate = Number(item.pricePerPlateNonVeg || 0) || 0;
  const discount = getDiscountSummary(item, rental);
  const venueImages = Array.isArray(item.images) ? item.images.filter(Boolean) : [];

  const hasMoreSpaces = areaCards.length > DEFAULT_VISIBLE_SPACES;
  const visibleSpaces = showAllSpaces ? areaCards : areaCards.slice(0, DEFAULT_VISIBLE_SPACES);

  return (
    <div className="space-y-4">
      {/* Key Metrics Grid: Capacity, Rooms, Spaces */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-brand-50/50 p-3.5 rounded-2xl border border-brand-100 shadow-sm hover:shadow-md transition-all text-center sm:text-left">
          <span className="text-xl mb-1 block">👥</span>
          <span className="text-[11px] text-muted font-medium block">{t("venueOverview.guestCapacity")}</span>
          <span className="text-base sm:text-lg font-bold text-ink">
            {effectiveGuestCap > 0 ? t("venueOverview.guestsCount", { count: effectiveGuestCap }) : t("venueOverview.flexible")}
          </span>
          {(seating > 0 || floating > 0) && (
            <span className="text-[11px] text-muted block mt-0.5 font-medium truncate">
              {[
                seating > 0 ? t("venueOverview.seatingCount", { count: seating }) : "",
                floating > 0 ? t("venueOverview.floatingCount", { count: floating }) : "",
              ]
                .filter(Boolean)
                .join(" • ")}
            </span>
          )}
        </div>

        <div className="bg-indigo-50/50 p-3.5 rounded-2xl border border-indigo-100 shadow-sm hover:shadow-md transition-all text-center sm:text-left">
          <span className="text-xl mb-1 block">🛏️</span>
          <span className="text-[11px] text-muted font-medium block">{t("venueOverview.stayRooms")}</span>
          <span className="text-base sm:text-lg font-bold text-indigo-950">
            {rooms > 0 ? t("venueOverview.roomsCount", { count: rooms }) : t("venueOverview.availableOnRequest")}
          </span>
          <span className="text-[10px] text-indigo-700 block mt-0.5">{t("venueOverview.acBridalStay")}</span>
        </div>

        <div className="bg-purple-50/50 p-3.5 rounded-2xl border border-purple-100 shadow-sm hover:shadow-md transition-all text-center sm:text-left">
          <span className="text-xl mb-1 block">🏛️</span>
          <span className="text-[11px] text-muted font-medium block">{t("venueOverview.spacesAvailable")}</span>
          <span
            title={areaCards.map((a) => a.areaName || a.spaceId).join(", ")}
            className="text-xs sm:text-sm font-bold text-purple-950 truncate block mt-0.5"
          >
            {areaCards.length > 0 ? areaCards.map((a) => a.areaName || a.spaceId).join(", ") : t("venueOverview.indoorBanquet")}
          </span>
          <span className="text-[10px] text-purple-700 block mt-0.5">{t("venueOverview.indoorOutdoor")}</span>
        </div>
      </div>

      {/* Pricing Breakdown Card */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-100/90 shadow-md shadow-brand-500/5 hover:shadow-lg transition-shadow space-y-3">
        <h3 className="font-serif font-bold text-sm sm:text-base text-ink flex items-center gap-2">
          <span>💰</span> {t("venueOverview.pricingTitle")}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200 shadow-xs hover:shadow-sm transition-shadow flex flex-col justify-between">
            <div>
              <span className="text-[10px] font-bold text-amber-900 uppercase tracking-wider block">
                {t("venueOverview.venueRentalCost")}
              </span>
              <div className="flex items-baseline flex-wrap gap-1.5 mt-1">
                <span className="text-xl font-bold text-amber-950">
                  {rental > 0 ? `₹${rental.toLocaleString("en-IN")}` : t("common.priceOnRequest")}
                </span>
                {rental > 0 && (
                  <span className="text-xs text-muted font-normal">{t("common.perDay")}</span>
                )}
              </div>
              {discount.hasDiscount && (
                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                  <span className="text-[11px] text-muted line-through">
                    ₹{discount.mrp.toLocaleString("en-IN")}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                    {discount.percent}% OFF
                  </span>
                </div>
              )}
            </div>
            <span className="text-[10px] text-amber-800 mt-1.5 block">
              {t("venueOverview.venueRentalNote")}
            </span>
          </div>

          {vegPlate > 0 && (
            <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 shadow-xs hover:shadow-sm transition-shadow flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-bold text-emerald-900 uppercase tracking-wider block">
                  {t("venueOverview.vegFoodPerPlate")}
                </span>
                <span className="text-xl font-bold text-emerald-950 mt-1 block">
                  ₹{vegPlate.toLocaleString("en-IN")}
                  <span className="text-xs text-muted font-normal"> {t("common.perPlate")}</span>
                </span>
              </div>
              <span className="text-[10px] text-emerald-800 mt-1.5 block">
                {t("venueOverview.vegFoodNote")}
              </span>
            </div>
          )}

          {nonVegPlate > 0 && (
            <div className="p-3.5 rounded-2xl bg-rose-50/60 border border-rose-200 shadow-xs hover:shadow-sm transition-shadow flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-bold text-rose-900 uppercase tracking-wider block">
                  {t("venueOverview.nonVegFoodPerPlate")}
                </span>
                <span className="text-xl font-bold text-rose-950 mt-1 block">
                  ₹{nonVegPlate.toLocaleString("en-IN")}
                  <span className="text-xs text-muted font-normal"> {t("common.perPlate")}</span>
                </span>
              </div>
              <span className="text-[10px] text-rose-800 mt-1.5 block">
                {t("venueOverview.nonVegFoodNote")}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Areas Available — image-based cards */}
      {areaCards.length > 0 && (
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-100/90 shadow-md shadow-brand-500/5 hover:shadow-lg transition-shadow space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif font-bold text-sm sm:text-base text-ink flex items-center gap-2">
              <span>📐</span> {t("venueOverview.areasAvailable", { count: areaCards.length })}
            </h3>
            {hasMoreSpaces && (
              <button
                type="button"
                onClick={() => setShowAllSpaces((prev) => !prev)}
                className="text-xs font-bold text-brand-700 hover:underline shrink-0 cursor-pointer"
              >
                {showAllSpaces
                  ? t("venueOverview.showFewer")
                  : t("venueOverview.showAllSpaces", { count: areaCards.length })}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visibleSpaces.map((area, idx) => {
              const rawImg = resolveSpaceImage(area, venueImages, idx);
              const imgSrc = rawImg.startsWith("http")
                ? cldUrl(rawImg, "f_auto,q_auto,w_500")
                : rawImg;

              return (
                <div
                  key={`${area.spaceId}-${idx}`}
                  className="group rounded-2xl overflow-hidden bg-brand-50/30 border border-brand-100 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col"
                >
                  <div className="relative h-24 w-full bg-slate-100 overflow-hidden shrink-0">
                    <img
                      src={imgSrc}
                      alt={area.areaName}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = area.fallbackImage || "/images/categories/venues.webp";
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/95 backdrop-blur-xs text-[10px] font-bold text-ink uppercase tracking-wider shadow-xs">
                      <span>{area.icon}</span>
                      <span className="truncate max-w-[120px]">{area.spaceId}</span>
                    </span>
                    <div className="absolute bottom-2 left-2.5 right-2.5">
                      <h4 className="text-sm font-bold text-white leading-tight truncate drop-shadow-xs">
                        {area.areaName}
                      </h4>
                    </div>
                  </div>

                  <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between bg-white">
                    <p className="text-[11px] text-muted line-clamp-1">{area.desc}</p>
                    {area.seating > 0 || area.floating > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {area.seating > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-brand-50/70 text-ink px-2 py-0.5 rounded-md border border-brand-200/80">
                            🪑 {t("venueOverview.seatingCount", { count: area.seating })}
                          </span>
                        )}
                        {area.floating > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-purple-50/70 text-purple-900 px-2 py-0.5 rounded-md border border-purple-200/80">
                            👥 {t("venueOverview.floatingCount", { count: area.floating })}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="text-[11px] text-muted font-medium">
                        {t("venueOverview.capacityFlexible")}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Features & Policies */}
      {showFeatures && <VenueFacilitiesCard item={item} />}
    </div>
  );
}
