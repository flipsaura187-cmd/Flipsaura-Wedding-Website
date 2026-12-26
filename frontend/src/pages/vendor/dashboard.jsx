"use client";
import React, { useEffect, useState } from "react";
import Link from "@/compat/Link";
import { useDispatch, useSelector } from "react-redux";
import { useAuth } from "@/context/AuthContext";
import {
  fetchVendorData,
  hasFreshVendorKeys,
  selectVendorSlice,
} from "@/store/vendorSlice";
import { useTranslation } from "react-i18next";

const DASHBOARD_KEYS = ["stats", "profile", "items"];

export default function VendorDashboard() {
  const { t } = useTranslation("dashboard");
  const { user: authUser } = useAuth();
  const dispatch = useDispatch();
  const vendorState = useSelector(selectVendorSlice);
  const userId = authUser?.id || authUser?._id || null;

  const stats = vendorState.stats?.data || null;
  const profileData = vendorState.profile?.data || null;
  const vendorItems = vendorState.items?.data || [];

  const [loading, setLoading] = useState(
    () => !hasFreshVendorKeys(vendorState, DASHBOARD_KEYS)
  );

  useEffect(() => {
    if (hasFreshVendorKeys(vendorState, DASHBOARD_KEYS)) {
      setLoading(false);
      return;
    }
    dispatch(fetchVendorData({ keys: DASHBOARD_KEYS, userId })).finally(() =>
      setLoading(false)
    );
  }, [userId]);

  if (loading) {
    return (
      <div className="py-24 text-center">
        <div className="inline-block w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin mb-4" />
        <p className="text-muted text-base font-medium">{t("vendor.dashboard.loading")}</p>
      </div>
    );
  }

  const completion = profileData?.completion;
  const profile = profileData?.profile;
  const userPhone = profileData?.user?.phone || authUser?.phone || "";
  const cleanPhone = String(userPhone).replace(/\D/g, "").slice(-10);

  const isApproved = Boolean(
    stats?.isApproved ||
    (profile?.approved && profile?.verificationStatus === "approved")
  );

  const status = isApproved
    ? "approved"
    : profile?.verificationStatus || stats?.verificationStatus || "profile_incomplete";

  const hasHotelService = Boolean(
    profileData?.hasHotelService ||
    profile?.categories?.some((c) => c?.slug === "hotels" || (c?.name || "").toLowerCase().includes("hotel")) ||
    profile?.servicesList?.some((s) => (s?.categoryName || "").toLowerCase().includes("hotel")) ||
    vendorItems.some(
      (it) =>
        (it.category?.name || it.title || "").toLowerCase().includes("hotel") ||
        (it.category?.name || it.title || "").toLowerCase().includes("resort") ||
        it.roomCount > 0
    )
  );

  const displayBusinessName =
    profile?.businessName ||
    (vendorItems[0]?.title) ||
    authUser?.name ||
    t("vendor.dashboard.defaultVendorName");

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-line">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-serif text-2xl md:text-3xl font-bold text-wine tracking-tight">
              {displayBusinessName}
            </h1>
            {cleanPhone && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-200">
                <span>📱</span> +91 {cleanPhone}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm text-muted">
            {isApproved
              ? t("vendor.dashboard.subtitleApproved")
              : t("vendor.dashboard.subtitlePending")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold ${
              isApproved
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : status === "under_review"
                ? "bg-sky-50 text-sky-700 border border-sky-200"
                : status === "rejected"
                ? "bg-rose-50 text-rose-700 border border-rose-200"
                : "bg-amber-50 text-amber-700 border border-amber-200"
            }`}
          >
            <span>
              {isApproved ? "🟢" : status === "under_review" ? "🔵" : status === "rejected" ? "🔴" : "🟡"}
            </span>
            {isApproved
              ? t("vendor.dashboard.badgeVerified")
              : status === "under_review"
              ? t("common.underReview")
              : status === "rejected"
              ? t("vendor.dashboard.badgeActionRequired")
              : t("vendor.dashboard.badgeIncompleteProfile")}
          </span>
        </div>
      </div>

      {/* Auto-Linked Active Services Notification Banner */}
      {vendorItems.length > 0 && (
        <div className="p-3.5 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border border-emerald-200 text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 shadow-2xs">
          <div className="flex items-start gap-2.5 sm:gap-3">
            <span className="text-xl sm:text-2xl mt-0.5 shrink-0">🎉</span>
            <div>
              <h3 className="font-bold text-xs sm:text-base text-emerald-900 leading-snug">
                {t("vendor.dashboard.linkedBannerTitle", { count: vendorItems.length })}
              </h3>
              <p className="text-[11px] sm:text-sm text-emerald-800/90 mt-0.5">
                {t("vendor.dashboard.linkedBannerDesc", { phone: cleanPhone || t("vendor.dashboard.yourPhone") })}
              </p>
            </div>
          </div>
          <Link
            href="/vendor/items"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors shadow-2xs flex-shrink-0 w-full sm:w-auto text-center"
          >
            {t("vendor.dashboard.manageServicesBtn")}
          </Link>
        </div>
      )}

      {/* Active Stats Grid - Responsive 3-col on mobile & desktop to prevent vertical stacking */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 md:gap-5">
        <div className="bg-white p-3 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl border border-line shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div>
            <span className="text-[10px] sm:text-xs font-semibold text-muted uppercase tracking-wider block mb-0.5 sm:mb-1 truncate">
              {t("vendor.dashboard.kpiListedServices")}
            </span>
            <b className="text-lg sm:text-2xl md:text-3xl font-serif font-bold text-wine block">
              {vendorItems.length || stats?.items || 0}
            </b>
          </div>
          <p className="mt-1 sm:mt-2 text-[10px] sm:text-xs text-muted hidden sm:block">
            {t("vendor.dashboard.kpiListedServicesDesc")}
          </p>
        </div>

        <div className="bg-white p-3 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl border border-line shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div>
            <span className="text-[10px] sm:text-xs font-semibold text-muted uppercase tracking-wider block mb-0.5 sm:mb-1 truncate">
              {t("vendor.dashboard.kpiClientBookings")}
            </span>
            <b className="text-lg sm:text-2xl md:text-3xl font-serif font-bold text-wine block">
              {stats?.bookings || 0}
            </b>
          </div>
          <p className="mt-1 sm:mt-2 text-[10px] sm:text-xs text-muted hidden sm:block">
            {t("vendor.dashboard.kpiClientBookingsDesc")}
          </p>
        </div>

        <div className="bg-white p-3 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl border border-line shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div>
            <span className="text-[10px] sm:text-xs font-semibold text-muted uppercase tracking-wider block mb-0.5 sm:mb-1 truncate">
              {t("vendor.dashboard.kpiTotalRevenue")}
            </span>
            <b className="text-base sm:text-2xl md:text-3xl font-serif font-bold text-wine block truncate">
              ₹{(stats?.revenue || 0).toLocaleString("en-IN")}
            </b>
          </div>
          <p className="mt-1 sm:mt-2 text-[10px] sm:text-xs text-muted hidden sm:block">
            {t("vendor.dashboard.kpiTotalRevenueDesc")}
          </p>
        </div>
      </div>

      {/* ============================================================ */}
      {/* VENDOR'S SERVICES & VENUES SECTION (LINKED BY PHONE NUMBER) */}
      {/* ============================================================ */}
      <div className="bg-white rounded-2xl border border-line p-4 sm:p-6 md:p-8 shadow-xs space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-3 sm:pb-4 border-b border-line">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg sm:text-xl">🏪</span>
              <h2 className="font-serif text-lg sm:text-xl md:text-2xl font-bold text-wine">
                {t("vendor.dashboard.myServicesTitle")}
              </h2>
            </div>
            <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-muted">
              {cleanPhone
                ? t("vendor.dashboard.myServicesSubtitlePhone", { phone: cleanPhone })
                : t("vendor.dashboard.myServicesSubtitleDefault")}
            </p>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 flex-wrap">
            <span className="px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-200">
              {t("vendor.dashboard.servicesListedCount", { count: vendorItems.length })}
            </span>
            {isApproved ? (
              <>
                <Link
                  href="/vendor/items"
                  className="inline-flex items-center gap-1 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-white border border-line hover:border-brand-600 text-ink text-xs font-semibold transition-colors shadow-2xs"
                >
                  <span>📦</span> {t("common.manage")}
                </Link>
                <Link
                  href="/vendor/items?add=true"
                  className="inline-flex items-center gap-1 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition-colors shadow-2xs"
                >
                  <span className="text-sm font-bold leading-none">+</span> {t("vendor.layout.addService")}
                </Link>
              </>
            ) : (
              <Link
                href="/vendor/onboarding"
                title={t("vendor.layout.lockedUntilApproval")}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-gray-100 text-gray-500 border border-gray-200 text-xs font-semibold hover:bg-amber-50 hover:text-amber-900 hover:border-amber-200 transition-colors"
              >
                <span>🔒</span> {t("vendor.items.newItemLocked")}
              </Link>
            )}
          </div>
        </div>

        {vendorItems.length === 0 ? (
          <div className="py-12 px-4 text-center rounded-xl bg-surface/50 border border-dashed border-line">
            <div className="w-14 h-14 mx-auto rounded-full bg-brand-50 text-brand-600 flex items-center justify-center text-2xl mb-3">
              📦
            </div>
            <h3 className="font-semibold text-ink text-base mb-1">
              {t("vendor.dashboard.emptyServicesTitle")}
            </h3>
            <p className="text-muted text-xs sm:text-sm max-w-md mx-auto mb-5">
              {cleanPhone
                ? t("vendor.dashboard.emptyServicesDescPhone", { phone: cleanPhone })
                : t("vendor.dashboard.emptyServicesDescDefault")}
            </p>
            {isApproved ? (
              <Link
                href="/vendor/items?add=true"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-medium text-xs transition-colors shadow-2xs"
              >
                {t("vendor.dashboard.createServiceItemBtn")}
              </Link>
            ) : (
              <Link
                href="/vendor/onboarding"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-medium text-xs transition-colors shadow-2xs"
              >
                🔒 {t("vendor.layout.completeVerificationBtn")}
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
            {vendorItems.map((item) => {
              const categoryName = item.category?.name || t("vendor.dashboard.defaultCategory");
              const locationStr = [item.villageLocality || item.locality, item.city, item.state]
                .filter(Boolean)
                .join(", ") || item.city || t("vendor.dashboard.locationNotSpecified");
              const isHotel =
                item.roomCount > 0 ||
                categoryName.toLowerCase().includes("hotel") ||
                categoryName.toLowerCase().includes("resort") ||
                item.title?.toLowerCase().includes("hotel") ||
                item.title?.toLowerCase().includes("resort");

              return (
                <div
                  key={item._id}
                  className="group bg-white rounded-2xl border border-line hover:border-brand-300 hover:shadow-md transition-all flex flex-col justify-between overflow-hidden"
                >
                  <div>
                    {/* Thumbnail Image */}
                    <div className="relative h-44 sm:h-48 w-full bg-gray-100 overflow-hidden">
                      {item.images?.[0] ? (
                        <img
                          src={item.images[0]}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 bg-gray-50">
                          <span className="text-3xl">🏛️</span>
                          <span className="text-xs mt-1 font-medium">{t("vendor.dashboard.noImageUploaded")}</span>
                        </div>
                      )}

                      {/* Category Badge */}
                      <div className="absolute top-3 left-3">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/95 text-brand-800 shadow-sm backdrop-blur-xs">
                          {categoryName}
                        </span>
                      </div>

                      {/* Live Status Badge */}
                      <div className="absolute top-3 right-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-sm ${
                            item.active !== false && item.status !== "inactive"
                              ? "bg-emerald-500 text-white"
                              : "bg-gray-700 text-white"
                          }`}
                        >
                          {item.active !== false && item.status !== "inactive" ? t("vendor.dashboard.statusLive") : t("vendor.dashboard.statusDraft")}
                        </span>
                      </div>
                    </div>

                    {/* Details */}
                    <div className="p-3.5 sm:p-4 space-y-2 sm:space-y-2.5">
                      <div>
                        <h4 className="font-bold text-ink text-sm sm:text-base group-hover:text-brand-600 transition-colors line-clamp-1">
                          {item.title}
                        </h4>
                        <p className="text-xs text-muted flex items-center gap-1 mt-0.5 sm:mt-1">
                          <span>📍</span>
                          <span className="line-clamp-1">{locationStr}</span>
                        </p>
                      </div>

                      {/* Badges */}
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        {item.guestCapacity > 0 && (
                          <span className="bg-surface px-2 py-0.5 rounded-md text-ink/80 border border-line font-medium">
                            👥 {t("vendor.dashboard.upToGuests", { count: item.guestCapacity })}
                          </span>
                        )}
                        {item.roomCount > 0 && (
                          <span className="bg-surface px-2 py-0.5 rounded-md text-ink/80 border border-line font-medium">
                            🛏️ {t("vendor.dashboard.stayRoomsCount", { count: item.roomCount })}
                          </span>
                        )}
                        {item.contactPhone && (
                          <span className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-md border border-emerald-200 font-semibold">
                            📞 {item.contactPhone}
                          </span>
                        )}
                      </div>

                      {/* Pricing */}
                      <div className="pt-2 border-t border-line flex items-baseline justify-between">
                        <span className="text-xs text-muted">{t("vendor.dashboard.tariffPrice")}</span>
                        <span className="font-bold text-sm text-wine">
                          {item.price > 0 ? `₹${item.price.toLocaleString("en-IN")}` : t("vendor.dashboard.priceOnRequest")}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons Footer */}
                  <div className="p-2.5 sm:p-3 bg-surface/50 border-t border-line flex items-center gap-1.5 sm:gap-2">
                    <Link
                      href={`/venues/${item._id}`}
                      className="flex-1 py-1.5 sm:py-2 px-2.5 sm:px-3 rounded-xl bg-white border border-line hover:border-brand-600 text-ink hover:text-brand-600 text-[11px] sm:text-xs font-semibold text-center transition-colors shadow-2xs truncate"
                    >
                      {t("common.viewLive")}
                    </Link>
                    <Link
                      href="/vendor/items"
                      className="py-1.5 sm:py-2 px-3 sm:px-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-[11px] sm:text-xs font-semibold text-center transition-colors shadow-2xs shrink-0"
                    >
                      {t("common.manage")} ✏️
                    </Link>
                    {isHotel && (
                      <Link
                        href="/vendor/rooms"
                        className="py-1.5 sm:py-2 px-2.5 sm:px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-[11px] sm:text-xs font-semibold text-center transition-colors shadow-2xs shrink-0"
                        title={t("vendor.dashboard.manageStayRoomsTitle")}
                      >
                        {t("vendor.dashboard.roomsShort")} 🛏️
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Action Cards */}
      <div>
        <h3 className="font-serif text-lg md:text-xl font-bold text-ink mb-4">
          {t("vendor.dashboard.quickActionsTitle")}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-white p-6 rounded-2xl border border-line shadow-2xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center text-xl mb-3">
                📦
              </div>
              <h4 className="font-semibold text-ink text-base mb-1.5">{t("vendor.dashboard.quickManageServicesTitle")}</h4>
              <p className="text-xs md:text-sm text-muted mb-4">
                {t("vendor.dashboard.quickManageServicesDesc")}
              </p>
            </div>
            {isApproved ? (
              <Link
                href="/vendor/items"
                className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-medium text-xs transition-colors shadow-2xs"
              >
                {t("vendor.dashboard.openMyItemsBtn")}
              </Link>
            ) : (
              <Link
                href="/vendor/onboarding"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gray-100 text-gray-500 border border-gray-200 font-medium text-xs hover:bg-amber-50 hover:text-amber-900 hover:border-amber-200 transition-colors"
              >
                <span>🔒</span> {t("vendor.layout.completeVerificationBtn")}
              </Link>
            )}
          </div>

          {hasHotelService && (
            <div className="bg-white p-6 rounded-2xl border border-line shadow-2xs flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center text-xl mb-3">
                  🛏️
                </div>
                <h4 className="font-semibold text-ink text-base mb-1.5">{t("vendor.dashboard.quickManageRoomsTitle")}</h4>
                <p className="text-xs md:text-sm text-muted mb-4">
                  {t("vendor.dashboard.quickManageRoomsDesc")}
                </p>
              </div>
              {isApproved ? (
                <Link
                  href="/vendor/rooms"
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-medium text-xs transition-colors shadow-2xs"
                >
                  {t("vendor.dashboard.manageRoomsBtn")}
                </Link>
              ) : (
                <Link
                  href="/vendor/onboarding"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gray-100 text-gray-500 border border-gray-200 font-medium text-xs hover:bg-amber-50 hover:text-amber-900 hover:border-amber-200 transition-colors"
                >
                  <span>🔒</span> {t("vendor.layout.completeVerificationBtn")}
                </Link>
              )}
            </div>
          )}

          <div className="bg-white p-6 rounded-2xl border border-line shadow-2xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center text-xl mb-3">
                📅
              </div>
              <h4 className="font-semibold text-ink text-base mb-1.5">{t("vendor.dashboard.quickBookingsTitle")}</h4>
              <p className="text-xs md:text-sm text-muted mb-4">
                {t("vendor.dashboard.quickBookingsDesc")}
              </p>
            </div>
            {isApproved ? (
              <Link
                href="/vendor/bookings"
                className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-medium text-xs transition-colors shadow-2xs"
              >
                {t("vendor.dashboard.viewBookingsBtn")}
              </Link>
            ) : (
              <Link
                href="/vendor/onboarding"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gray-100 text-gray-500 border border-gray-200 font-medium text-xs hover:bg-amber-50 hover:text-amber-900 hover:border-amber-200 transition-colors"
              >
                <span>🔒</span> {t("vendor.layout.completeVerificationBtn")}
              </Link>
            )}
          </div>

          <div className="bg-white p-6 rounded-2xl border border-line shadow-2xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center text-xl mb-3">
                🚗
              </div>
              <h4 className="font-semibold text-ink text-base mb-1.5">{t("vendor.dashboard.quickVehiclesTitle")}</h4>
              <p className="text-xs md:text-sm text-muted mb-4">
                {t("vendor.dashboard.quickVehiclesDesc")}
              </p>
            </div>
            {isApproved ? (
              <Link
                href="/vendor/vehicles"
                className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-medium text-xs transition-colors shadow-2xs"
              >
                {t("vendor.dashboard.manageFleetBtn")}
              </Link>
            ) : (
              <Link
                href="/vendor/onboarding"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gray-100 text-gray-500 border border-gray-200 font-medium text-xs hover:bg-amber-50 hover:text-amber-900 hover:border-amber-200 transition-colors"
              >
                <span>🔒</span> {t("vendor.layout.completeVerificationBtn")}
              </Link>
            )}
          </div>

          <div className="bg-white p-6 rounded-2xl border border-line shadow-2xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xl mb-3">
                🎨
              </div>
              <h4 className="font-semibold text-ink text-base mb-1.5">{t("vendor.dashboard.quickPortfolioTitle")}</h4>
              <p className="text-xs md:text-sm text-muted mb-4">
                {t("vendor.dashboard.quickPortfolioDesc")}
              </p>
            </div>
            <Link
              href="/vendor/onboarding?tab=portfolio"
              className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-line hover:border-brand-600 text-ink hover:text-brand-600 font-medium text-xs transition-colors"
            >
              {t("vendor.dashboard.managePortfolioBtn")}
            </Link>
          </div>
        </div>
      </div>

      {/* Verification Milestone section if profile is incomplete */}
      {!isApproved && (
        <div
          className={`p-6 md:p-8 rounded-2xl border shadow-xs ${
            status === "rejected"
              ? "bg-rose-50/70 border-rose-200"
              : status === "under_review"
              ? "bg-sky-50/70 border-sky-200"
              : "bg-amber-50/60 border-amber-200"
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="font-serif text-lg md:text-xl font-bold text-ink">
                {t("vendor.dashboard.verificationProgressTitle")}
              </h3>
              <p className="mt-1 text-xs md:text-sm text-muted">
                {t("vendor.dashboard.verificationProgressDesc")}
              </p>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-brand-600">
                {completion?.percentage || 0}%
              </span>
              <span className="text-xs text-muted font-medium">{t("common.completed")}</span>
            </div>
          </div>

          <div className="w-full h-3 bg-white/80 rounded-full overflow-hidden border border-line mb-6">
            <div
              className="h-full bg-gradient-to-r from-brand-500 to-brand-600 rounded-full transition-all duration-500"
              style={{ width: `${completion?.percentage || 0}%` }}
            />
          </div>

          <Link
            href="/vendor/onboarding"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm transition-colors shadow-sm"
          >
            {t("vendor.dashboard.completeProfileKycBtn")}
          </Link>
        </div>
      )}
    </div>
  );
}
