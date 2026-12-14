"use client";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useAuth } from "@/context/AuthContext";
import {
  fetchVendorData,
  hasFreshVendorKeys,
  invalidateVendorServices,
  selectVendorSlice,
} from "@/store/vendorSlice";
import HomeSetupOnboarding, { HOME_SETUP_CATEGORIES } from "@/components/vendor/HomeSetupOnboarding";
import api from "@/api/axios";
import { uploadFile } from "@/lib/uploadHelper";
import { useTranslation } from "react-i18next";

function categoryToSlug(cat) {
  return cat.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const COLOR_MAP = {
  "Tent & Pandal": "amber",
  "Furniture & Seating": "orange",
  "Stage & Decoration": "pink",
  "DJ & Sound System": "purple",
  "Lighting & Special Effects": "yellow",
  "Power & Generator": "green",
};

function colorClass(color) {
  const map = {
    amber: { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200", btn: "bg-amber-100 hover:bg-amber-200 text-amber-800" },
    orange: { bg: "bg-orange-50", text: "text-orange-700", border: "border-orange-200", btn: "bg-orange-100 hover:bg-orange-200 text-orange-800" },
    pink: { bg: "bg-pink-50", text: "text-pink-700", border: "border-pink-200", btn: "bg-pink-100 hover:bg-pink-200 text-pink-800" },
    purple: { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200", btn: "bg-purple-100 hover:bg-purple-200 text-purple-800" },
    yellow: { bg: "bg-yellow-50", text: "text-yellow-700", border: "border-yellow-200", btn: "bg-yellow-100 hover:bg-yellow-200 text-yellow-800" },
    green: { bg: "bg-green-50", text: "text-green-700", border: "border-green-200", btn: "bg-green-100 hover:bg-green-200 text-green-800" },
  };
  return map[color] || map.amber;
}

const HOME_SETUP_KEYS = ["homeSetupProfile", "homeSetupStats", "homeSetupServices"];

export default function VendorHomeSetupPage() {
  const { t } = useTranslation("dashboard");
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useAuth();
  const userId = user?.id || user?._id || null;
  const vendorState = useSelector(selectVendorSlice);

  const profile = vendorState.homeSetupProfile?.data || null;
  const stats = vendorState.homeSetupStats?.data || null;
  const services = vendorState.homeSetupServices?.data || [];

  const [loading, setLoading] = useState(
    () => !hasFreshVendorKeys(vendorState, HOME_SETUP_KEYS)
  );
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [uploadingCoverCat, setUploadingCoverCat] = useState(null);

  const handleCategoryCoverUpload = async (catId, file) => {
    if (!file) return;
    setUploadingCoverCat(catId);
    try {
      const url = await uploadFile(file, "flipsaura/homesetup");
      if (!url) throw new Error("Upload failed");
      const nextCovers = { ...(profile?.categoryCovers || {}), [catId]: url };
      await api.put("/api/vendor/home-setup-v2/profile", { categoryCovers: nextCovers });
      await fetchData(true);
    } catch (err) {
      alert(err.response?.data?.error || err.message || t("vendor.homeSetup.coverUpdateFailed"));
    } finally {
      setUploadingCoverCat(null);
    }
  };

  const handleRemoveCategoryCover = async (catId) => {
    setUploadingCoverCat(catId);
    try {
      const nextCovers = { ...(profile?.categoryCovers || {}) };
      delete nextCovers[catId];
      await api.put("/api/vendor/home-setup-v2/profile", { categoryCovers: nextCovers });
      await fetchData(true);
    } catch (err) {
      alert(err.response?.data?.error || err.message || t("vendor.homeSetup.coverRemoveFailed"));
    } finally {
      setUploadingCoverCat(null);
    }
  };

  const fetchData = async (force = true) => {
    if (!force && hasFreshVendorKeys(vendorState, HOME_SETUP_KEYS)) {
      if (!vendorState.homeSetupProfile?.data) setShowOnboarding(true);
      setLoading(false);
      return;
    }
    if (force) dispatch(invalidateVendorServices());
    else setLoading(true);
    try {
      const res = await dispatch(
        fetchVendorData({ keys: HOME_SETUP_KEYS, force, userId })
      ).unwrap();
      const prof =
        res?.updates && "homeSetupProfile" in res.updates
          ? res.updates.homeSetupProfile.data
          : vendorState.homeSetupProfile?.data;
      if (!prof) setShowOnboarding(true);
    } catch {
      setShowOnboarding(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(false); }, [userId]);

  // Count services per category
  const serviceCountByCategory = {};
  const publishedCountByCategory = {};
  services.forEach((svc) => {
    const cat = svc.mainCategory;
    if (!serviceCountByCategory[cat]) serviceCountByCategory[cat] = 0;
    if (!publishedCountByCategory[cat]) publishedCountByCategory[cat] = 0;
    serviceCountByCategory[cat]++;
    if (svc.status === "published") publishedCountByCategory[cat]++;
  });

  const allCategories = [
    ...(profile?.selectedCategories?.map((id) => {
      const found = HOME_SETUP_CATEGORIES.find((c) => c.id === id);
      return found || { id, label: id, icon: "📦", color: "amber" };
    }) || []),
    ...(profile?.customCategories?.map((cc) => ({
      id: cc.name,
      label: cc.name,
      icon: "🏷️",
      color: "amber",
      isCustom: true,
    })) || []),
  ];

  if (loading) {
    return (
      <div className="py-24 text-center">
        <div className="inline-block w-8 h-8 border-4 border-amber-200 border-t-amber-500 rounded-full animate-spin mb-4" />
        <p className="text-sm text-gray-500 font-medium">{t("vendor.homeSetup.loading")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Onboarding Modal */}
      <HomeSetupOnboarding
        isOpen={showOnboarding}
        initialStep={onboardingStep}
        initialData={onboardingStep === 1 ? null : profile}
        onClose={() => {
          setShowOnboarding(false);
          setOnboardingStep(1);
        }}
        onComplete={() => {
          setShowOnboarding(false);
          setOnboardingStep(1);
          fetchData();
        }}
      />

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-amber-100">
        <div>
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/vendor/items"))}
            className="text-xs font-medium text-amber-700 hover:text-amber-900 mb-2 inline-flex items-center gap-1 cursor-pointer"
          >
            {t("common.back")}
          </button>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-2xl">🎪</span>
            <h1 className="font-serif text-2xl md:text-3xl font-bold text-amber-900 tracking-tight">
              {t("vendor.homeSetup.title")}
            </h1>
          </div>
          <p className="text-xs text-gray-500">
            {t("vendor.homeSetup.subtitle")}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => { setOnboardingStep(1); setShowOnboarding(true); }}
            className="px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-sm font-medium transition-colors cursor-pointer"
          >
            📍 {t("vendor.homeSetup.editLocationsBtn")}
          </button>
          <button
            type="button"
            onClick={() => { setOnboardingStep(2); setShowOnboarding(true); }}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {t("vendor.homeSetup.addMoreCategoriesBtn")}
          </button>
        </div>
      </div>

      {/* Stats Bar */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: t("vendor.homeSetup.statTotalCategories"), value: allCategories.length, icon: "📂", color: "bg-amber-50 border-amber-200 text-amber-700" },
            { label: t("vendor.homeSetup.statTotalServices"), value: stats.total ?? services.length, icon: "📦", color: "bg-blue-50 border-blue-200 text-blue-700" },
            { label: t("common.published"), value: stats.published ?? services.filter(s => s.status === "published").length, icon: "✅", color: "bg-emerald-50 border-emerald-200 text-emerald-700" },
            { label: t("common.draft"), value: stats.draft ?? services.filter(s => s.status === "draft").length, icon: "📝", color: "bg-gray-50 border-gray-200 text-gray-700" },
            { label: t("vendor.homeSetup.statUnavailable"), value: stats.unavailable ?? services.filter(s => s.isAvailable === false).length, icon: "⛔", color: "bg-rose-50 border-rose-200 text-rose-700" },
          ].map((stat) => (
            <div
              key={stat.label}
              className={`rounded-2xl border p-4 flex flex-col items-center text-center ${stat.color}`}
            >
              <span className="text-xl mb-1">{stat.icon}</span>
              <span className="text-2xl font-bold">{stat.value ?? 0}</span>
              <span className="text-xs font-medium mt-0.5 opacity-80">{stat.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Category Cards Grid */}
      {allCategories.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {allCategories.map((cat) => {
            const color = colorClass(COLOR_MAP[cat.id] || cat.color || "amber");
            const count = serviceCountByCategory[cat.id] || 0;
            const published = publishedCountByCategory[cat.id] || 0;
            const slug = categoryToSlug(cat.id);
            const coverImg = profile?.categoryCovers?.[cat.id] || "";
            const isUploadingThisCover = uploadingCoverCat === cat.id;

            return (
              <div
                key={cat.id}
                className={`rounded-2xl border ${color.border} ${color.bg} p-5 flex flex-col gap-3 hover:shadow-md transition-shadow`}
              >
                {/* Category Cover Image Banner / Picker */}
                <div className="relative h-28 rounded-xl overflow-hidden border border-white/80 bg-white/60 flex items-center justify-center group">
                  {coverImg ? (
                    <img
                      src={coverImg}
                      alt={`${cat.label} cover`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-gray-400">
                      <span className="text-3xl">{cat.icon}</span>
                      <span className="text-[11px] font-medium">{t("vendor.homeSetup.noCoverImage")}</span>
                    </div>
                  )}

                  {coverImg && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-bold">
                      ★ {t("vendor.homeSetup.coverBadge")}
                    </span>
                  )}

                  <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
                    <label className="px-2.5 py-1 rounded-lg bg-white/90 hover:bg-white text-gray-800 text-[11px] font-semibold shadow-xs border border-gray-200 cursor-pointer">
                      {isUploadingThisCover ? t("common.uploading") : coverImg ? t("vendor.homeSetup.changeCoverBtn") : t("vendor.homeSetup.addCoverBtn")}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isUploadingThisCover}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleCategoryCoverUpload(cat.id, file);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {coverImg && (
                      <button
                        type="button"
                        disabled={isUploadingThisCover}
                        onClick={() => handleRemoveCategoryCover(cat.id)}
                        className="w-6 h-6 rounded-lg bg-rose-600/90 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center shadow-xs cursor-pointer"
                        title={t("vendor.homeSetup.removeCoverTitle")}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-3xl">{cat.icon}</span>
                  <div className="flex-1 min-w-0">
                    <h3 className={`font-serif font-bold text-base ${color.text} truncate`}>
                      {cat.label}
                    </h3>
                    {cat.isCustom && (
                      <span className="text-[10px] font-semibold text-gray-500 bg-gray-100 border border-gray-200 px-1.5 py-0.5 rounded-full">
                        {t("vendor.homeSetup.customBadge")}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex gap-3 text-sm">
                  <div className="flex flex-col items-center bg-white/70 rounded-xl px-3 py-2 flex-1 border border-white">
                    <span className="text-lg font-bold text-gray-800">{count}</span>
                    <span className="text-[10px] text-gray-500">{t("common.total")}</span>
                  </div>
                  <div className="flex flex-col items-center bg-white/70 rounded-xl px-3 py-2 flex-1 border border-white">
                    <span className="text-lg font-bold text-emerald-600">{published}</span>
                    <span className="text-[10px] text-gray-500">{t("common.published")}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate(`/vendor/home-setup/${slug}`)}
                  className={`w-full py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${color.btn}`}
                >
                  {t("vendor.dashboard.manageServicesBtn")}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-16 bg-amber-50/50 rounded-2xl border border-dashed border-amber-200">
          <span className="text-5xl mb-4 block">🎪</span>
          <h3 className="font-serif text-lg font-bold text-amber-900 mb-2">{t("vendor.homeSetup.emptyTitle")}</h3>
          <p className="text-sm text-amber-700 mb-5">
            {t("vendor.homeSetup.emptyDesc")}
          </p>
          <button
            type="button"
            onClick={() => setShowOnboarding(true)}
            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            {t("vendor.homeSetup.startSetupBtn")}
          </button>
        </div>
      )}

      {/* Service Locations */}
      {profile?.locations?.length > 0 && (
        <div className="p-5 rounded-2xl bg-white border border-amber-100 shadow-xs">
          <h3 className="font-semibold text-amber-900 text-sm mb-3 flex items-center gap-2">
            <span>📍</span> {t("vendor.homeSetup.serviceLocationsTitle")}
          </h3>
          <div className="flex flex-wrap gap-2">
            {profile.locations.map((loc, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800"
              >
                {loc.city}{loc.state ? `, ${loc.state}` : ""}
                {loc.serviceRadius ? ` · ${loc.serviceRadius}` : ""}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
