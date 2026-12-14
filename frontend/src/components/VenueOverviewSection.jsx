"use client";
import React from "react";
import { useTranslation } from "react-i18next";
import { getVenueCapacityStats } from "@/lib/venueUtils";

export default function VenueOverviewSection({ item }) {
  const { t } = useTranslation("listings");
  if (!item) return null;

  const {
    guestCapacity: effectiveGuestCap,
    seating,
    floating,
    rooms,
    allSpaces: areaCards,
  } = getVenueCapacityStats(item);

  const rental = item.rentalPrice || item.price || 0;
  const vegPlate = item.pricePerPlateVeg || 0;
  const nonVegPlate = item.pricePerPlateNonVeg || 0;
  const features = Array.isArray(item.venueFeatures) && item.venueFeatures.length > 0
    ? item.venueFeatures
    : Array.isArray(item.facilities)
    ? item.facilities.map((f) => (typeof f === "string" ? f : f?.name)).filter(Boolean)
    : [];

  return (
    <div className="space-y-6 pt-4">
      {/* Category and Badges */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200 text-xs font-bold uppercase tracking-wider">
          <span>🏛️</span> {item.venueType || t("venueOverview.venueFallback")}
        </span>

        {item.featured && (
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold uppercase tracking-wider">
            ★ {t("common.featuredProperty")}
          </span>
        )}

        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold">
          ✓ {t("venueOverview.verifiedPartner")}
        </span>
      </div>

      {/* Key Metrics Grid: Capacity, Rooms, Spaces */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-brand-50/50 p-3.5 rounded-2xl border border-brand-100 text-center sm:text-left">
          <span className="text-xl mb-1 block">👥</span>
          <span className="text-[11px] text-muted font-medium block">{t("venueOverview.guestCapacity")}</span>
          <span className="text-base sm:text-lg font-bold text-ink">
            {effectiveGuestCap > 0 ? t("venueOverview.guestsCount", { count: effectiveGuestCap }) : t("venueOverview.flexible")}
          </span>
          {(seating > 0 || floating > 0) && (
            <span className="text-[11px] text-muted block mt-0.5 font-medium">
              {[
                seating > 0 ? t("venueOverview.seatingCount", { count: seating }) : "",
                floating > 0 ? t("venueOverview.floatingCount", { count: floating }) : "",
              ]
                .filter(Boolean)
                .join(" • ")}
            </span>
          )}
        </div>

        <div className="bg-indigo-50/50 p-3.5 rounded-2xl border border-indigo-100 text-center sm:text-left">
          <span className="text-xl mb-1 block">🛏️</span>
          <span className="text-[11px] text-muted font-medium block">{t("venueOverview.stayRooms")}</span>
          <span className="text-base sm:text-lg font-bold text-indigo-950">
            {rooms > 0 ? t("venueOverview.roomsCount", { count: rooms }) : t("venueOverview.availableOnRequest")}
          </span>
          <span className="text-[10px] text-indigo-700 block mt-0.5">{t("venueOverview.acBridalStay")}</span>
        </div>

        <div className="bg-purple-50/50 p-3.5 rounded-2xl border border-purple-100 text-center sm:text-left">
          <span className="text-xl mb-1 block">🏛️</span>
          <span className="text-[11px] text-muted font-medium block">{t("venueOverview.spacesAvailable")}</span>
          <span className="text-xs sm:text-sm font-bold text-purple-950 truncate block mt-0.5">
            {areaCards.length > 0 ? areaCards.map((a) => a.areaName || a.spaceId).join(", ") : t("venueOverview.indoorBanquet")}
          </span>
          <span className="text-[10px] text-purple-700 block mt-0.5">{t("venueOverview.indoorOutdoor")}</span>
        </div>
      </div>

      {/* Pricing Breakdown Card */}
      <div className="bg-white p-5 rounded-3xl border border-brand-100 shadow-xs space-y-3">
        <h3 className="font-serif font-bold text-base text-ink flex items-center gap-2">
          <span>💰</span> {t("venueOverview.pricingTitle")}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {rental > 0 && (
            <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200">
              <span className="text-[10px] font-bold text-amber-900 uppercase tracking-wider block">
                {t("venueOverview.venueRentalCost")}
              </span>
              <span className="text-xl font-bold text-amber-950 mt-1 block">
                ₹{rental.toLocaleString("en-IN")}
                <span className="text-xs text-muted font-normal"> {t("common.perDay")}</span>
              </span>
              <span className="text-[10px] text-amber-800 mt-1 block">
                {t("venueOverview.venueRentalNote")}
              </span>
            </div>
          )}

          {vegPlate > 0 && (
            <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200">
              <span className="text-[10px] font-bold text-emerald-900 uppercase tracking-wider block">
                {t("venueOverview.vegFoodPerPlate")}
              </span>
              <span className="text-xl font-bold text-emerald-950 mt-1 block">
                ₹{vegPlate}
                <span className="text-xs text-muted font-normal"> {t("common.perPlate")}</span>
              </span>
              <span className="text-[10px] text-emerald-800 mt-1 block">
                {t("venueOverview.vegFoodNote")}
              </span>
            </div>
          )}

          {nonVegPlate > 0 && (
            <div className="p-3.5 rounded-2xl bg-rose-50/60 border border-rose-200">
              <span className="text-[10px] font-bold text-rose-900 uppercase tracking-wider block">
                {t("venueOverview.nonVegFoodPerPlate")}
              </span>
              <span className="text-xl font-bold text-rose-950 mt-1 block">
                ₹{nonVegPlate}
                <span className="text-xs text-muted font-normal"> {t("common.perPlate")}</span>
              </span>
              <span className="text-[10px] text-rose-800 mt-1 block">
                {t("venueOverview.nonVegFoodNote")}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Areas Available — per-space breakdown */}
      {areaCards.length > 0 && (
        <div className="bg-white p-5 rounded-3xl border border-brand-100 shadow-xs space-y-3">
          <h3 className="font-serif font-bold text-base text-ink flex items-center gap-2">
            <span>📐</span> {t("venueOverview.areasAvailable", { count: areaCards.length })}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {areaCards.map((area) => (
              <div
                key={area.spaceId}
                className="flex items-start gap-3 p-3.5 rounded-2xl bg-brand-50/40 border border-brand-100"
              >
                <div className="flex flex-col items-center gap-1 w-16 shrink-0">
                  <span className="text-2xl">{area.icon}</span>
                  <span className="text-[9px] font-bold text-brand-700 uppercase tracking-wider text-center leading-tight">
                    {area.spaceId}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-ink leading-tight truncate">
                    {area.areaName}
                  </div>
                  {(area.seating > 0 || area.floating > 0) ? (
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      {area.seating > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-white text-ink px-2 py-0.5 rounded-md border border-brand-200">
                          🪑 {t("venueOverview.seatingCount", { count: area.seating })}
                        </span>
                      )}
                      {area.floating > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-white text-brand-800 px-2 py-0.5 rounded-md border border-brand-200">
                          👥 {t("venueOverview.floatingCount", { count: area.floating })}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="text-[11px] text-muted mt-1">{t("venueOverview.capacityFlexible")}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Features & Policies */}
      {features.length > 0 && (
        <div className="bg-white p-5 rounded-3xl border border-brand-100 shadow-xs space-y-3">
          <h3 className="font-serif font-bold text-base text-ink flex items-center gap-2">
            <span>✨</span> {t("venueOverview.facilitiesTitle")}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {features.map((feat) => (
              <div
                key={feat}
                className="flex items-center gap-2 p-2.5 rounded-xl bg-surface border border-brand-50 text-xs font-medium text-ink"
              >
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                  ✓
                </span>
                <span>{feat}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

