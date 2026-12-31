"use client";
import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import Link from "@/compat/Link";
import { useSearchParams } from "@/compat/navigation";
import api from "@/api/axios";
import { cldUrl } from "@/lib/cloudinary";
import { BIHAR_DISTRICTS } from "@/lib/biharSeoData";
import { CANONICAL_ORIGIN, usePageMeta } from "@/lib/usePageMeta";

export default function VehiclesPage() {
  const { t } = useTranslation("listings");
  const sp = useSearchParams();
  const rawInitialService = (sp.get("service") || "").toLowerCase();
  const initialService =
    rawInitialService === "transport" ? "wedding" : rawInitialService;
  const initialType = sp.get("type") || "";

  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [total, setTotal] = useState(0);

  // Filters
  const [serviceType, setServiceType] = useState(initialService);
  const [vehicleType, setVehicleType] = useState(initialType);
  const [city, setCity] = useState(sp.get("city") || "");
  const [seating, setSeating] = useState("");

  usePageMeta({
    title: "Wedding Cars, Baraat Transport & Bus Rentals in Bihar | Beplanr",
    description:
      "Book decorated luxury wedding cars, vintage cars, SUVs, tempo travellers, and baraat buses with verified drivers across Patna and all 38 Bihar districts on Beplanr.",
    canonical: `${CANONICAL_ORIGIN}/vehicles`,
    ogImage: `${CANONICAL_ORIGIN}/images/categories/transport.jpg`,
    jsonLdId: "vehicles-category-schema",
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${CANONICAL_ORIGIN}/` },
            { "@type": "ListItem", position: 2, name: "Wedding Transport & Vehicles", item: `${CANONICAL_ORIGIN}/vehicles` },
          ],
        },
        {
          "@type": "CollectionPage",
          name: "Wedding Cars, Baraat Transport & Bus Rentals in Bihar",
          url: `${CANONICAL_ORIGIN}/vehicles`,
        },
      ],
    },
  });
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("featured");

  useEffect(() => {
    const paramService = (sp.get("service") || "").toLowerCase();
    if (paramService === "transport") setServiceType("wedding");
    else if (["normal", "wedding", "rental", ""].includes(paramService)) {
      setServiceType(paramService);
    }
  }, [sp]);

  const loadVehicles = async () => {
    try {
      setLoading(true);
      setLoadError("");
      const params = new URLSearchParams();
      if (serviceType) params.append("serviceType", serviceType);
      if (vehicleType) params.append("vehicleType", vehicleType);
      if (city) params.append("city", city);
      if (seating) params.append("seating", seating);
      if (q) params.append("q", q);
      if (sort) params.append("sort", sort);

      const res = await api.get(`/api/vehicles?${params.toString()}`);
      if (res.data?.ok) {
        setVehicles(res.data.data.vehicles || []);
        setTotal(res.data.data.total || 0);
      } else {
        setLoadError(res.data?.error || "Unable to load vehicles right now.");
      }
    } catch (err) {
      console.error("Failed to load vehicles:", err);
      setLoadError(
        err?.message ||
          "Unable to connect to the server. Please check your internet connection and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVehicles();
  }, [serviceType, vehicleType, sort]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadVehicles();
  };

  const getVehicleBadge = (v) => {
    if (v.vehicleType === "bus") return `🚌 ${t("vehicles.badges.bus")}`;
    if (v.vehicleType === "auto") return `🛺 ${t("vehicles.badges.auto")}`;
    if (v.vehicleType === "four_wheeler") return `🚙 ${t("vehicles.badges.fourWheeler")}`;
    if (v.vehicleType === "car") return `🚗 ${t("vehicles.badges.car")}`;
    return `🚗 ${v.vehicleType || t("vehicles.badges.fallback")}`;
  };

  const getSupportedCategories = (v) => {
    const svcs = Array.isArray(v?.supportedServices) ? v.supportedServices : [];
    return {
      normal: svcs.includes("normal") || svcs.includes("transport"),
      wedding: svcs.includes("wedding") || svcs.includes("transport"),
      rental: svcs.includes("rental"),
    };
  };

  const getCardPricing = (v) => {
    const cats = getSupportedCategories(v);
    const normalPrice =
      (v.normalPricing?.baseTripPrice || 0) > 0
        ? v.normalPricing.baseTripPrice
        : v.transportPricing?.baseTripPrice || 0;
    const weddingPrice = v.transportPricing?.baseTripPrice || 0;
    const rentalPrice = v.rentalPricing?.pricePerDay || 0;

    if (serviceType === "normal") {
      return normalPrice > 0
        ? { label: t("vehicles.pricing.normalTripFrom"), amount: normalPrice, unit: t("vehicles.pricing.perTrip") }
        : { label: t("vehicles.pricing.normalTrip"), amount: 0, unit: t("vehicles.pricing.quoteOnRequest") };
    }
    if (serviceType === "wedding") {
      return weddingPrice > 0
        ? { label: t("vehicles.pricing.weddingFrom"), amount: weddingPrice, unit: t("vehicles.pricing.perTrip") }
        : { label: t("vehicles.pricing.weddingTransport"), amount: 0, unit: t("vehicles.pricing.quoteOnRequest") };
    }
    if (serviceType === "rental") {
      return rentalPrice > 0
        ? { label: t("vehicles.pricing.rentalFrom"), amount: rentalPrice, unit: t("vehicles.pricing.perDay") }
        : { label: t("vehicles.pricing.selfDriveRental"), amount: 0, unit: t("vehicles.pricing.quoteOnRequest") };
    }
    if (cats.rental && rentalPrice > 0) {
      return { label: t("vehicles.pricing.rentalFrom"), amount: rentalPrice, unit: t("vehicles.pricing.perDay") };
    }
    if (cats.wedding && weddingPrice > 0) {
      return { label: t("vehicles.pricing.tripFrom"), amount: weddingPrice, unit: t("vehicles.pricing.perTrip") };
    }
    if (cats.normal && normalPrice > 0) {
      return { label: t("vehicles.pricing.tripFrom"), amount: normalPrice, unit: t("vehicles.pricing.perTrip") };
    }
    return { label: t("vehicles.pricing.customService"), amount: 0, unit: t("vehicles.pricing.quoteOnRequest") };
  };

  return (
    <div style={{ background: "#FAFAF9", minHeight: "100vh", paddingBottom: 80 }}>
      {/* Hero Banner */}
      <section
        className="py-6 px-3 sm:pt-14 sm:pb-12 sm:px-5 text-center relative overflow-hidden"
        style={{
          background: "linear-gradient(135deg, #4A0E17 0%, #8B1E3F 50%, #2B0810 100%)",
          color: "#fff",
        }}
      >
        <div className="max-w-[920px] mx-auto relative z-[2]">
          <span
            className="inline-block px-3 sm:px-4 py-1 sm:py-1.5 rounded-full text-[10px] sm:text-[13px] font-semibold tracking-wider uppercase mb-2.5 sm:mb-4 border border-white/25"
            style={{
              background: "rgba(255, 255, 255, 0.16)",
              backdropFilter: "blur(8px)",
              color: "#fff",
            }}
          >
            {t("vehicles.hero.badge")}
          </span>
          <h1
            className="text-xl sm:text-[2.6rem] font-extrabold m-0 mb-2 sm:mb-4 tracking-tight leading-tight !text-white"
            style={{ color: "#ffffff" }}
          >
            {t("vehicles.hero.title")}
          </h1>
          <p className="hidden sm:block text-[1.08rem] text-white/85 max-w-[720px] mx-auto mb-7 leading-relaxed">
            {t("vehicles.hero.subtitle")}
          </p>

          {/* Service Switcher Buttons: All / Normal / Wedding / Rental */}
          <div className="grid grid-cols-4 sm:inline-flex w-full sm:w-auto bg-white/12 backdrop-blur-md p-1 sm:p-1.5 rounded-xl sm:rounded-full border border-white/20 gap-1 sm:gap-1.5">
            {[
              { id: "", label: `🌟 ${t("vehicles.tabs.all")}`, shortLabel: `🌟 ${t("vehicles.tabs.allShort")}` },
              { id: "normal", label: `🚕 ${t("vehicles.tabs.normal")}`, shortLabel: `🚕 ${t("vehicles.tabs.normalShort")}` },
              { id: "wedding", label: `💒 ${t("vehicles.tabs.wedding")}`, shortLabel: `💒 ${t("vehicles.tabs.weddingShort")}` },
              { id: "rental", label: `⏱️ ${t("vehicles.tabs.rental")}`, shortLabel: `⏱️ ${t("vehicles.tabs.rentalShort")}` },
            ].map((tab) => {
              const active = serviceType === tab.id;
              return (
                <button
                  key={tab.id || "all"}
                  type="button"
                  onClick={() => setServiceType(tab.id)}
                  className={`px-1.5 sm:px-5 py-1.5 sm:py-2.5 rounded-lg sm:rounded-full text-[11px] sm:text-sm font-semibold transition-all cursor-pointer border-0 whitespace-nowrap ${
                    active ? "bg-white text-[#8B1E3F] shadow-sm" : "bg-transparent text-white hover:bg-white/10"
                  }`}
                >
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Container */}
      <div className="max-w-[1240px] -mt-3 sm:-mt-5 mx-auto px-2.5 sm:px-4">
        {/* Search & Filter Bar */}
        <div
          className="bg-white rounded-2xl p-3 sm:px-6 sm:py-5 mb-4 sm:mb-8 border border-black/5"
          style={{
            boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
          }}
        >
          <form onSubmit={handleSearchSubmit}>
            <div className="grid grid-cols-2 md:grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-2.5 sm:gap-3.5 items-end">
              <div>
                <label className="block text-[10px] sm:text-xs font-bold text-[#666] uppercase mb-1 sm:mb-1.5">
                  {t("vehicles.filters.searchVehicle")}
                </label>
                <input
                  type="text"
                  placeholder={t("vehicles.filters.searchPlaceholder")}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="w-full px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-lg border border-[#ddd] text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-[10px] sm:text-xs font-bold text-[#666] uppercase mb-1 sm:mb-1.5">
                  {t("vehicles.filters.cityLocation")}
                </label>
                <input
                  type="text"
                  placeholder={t("vehicles.filters.cityPlaceholder")}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-lg border border-[#ddd] text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-[10px] sm:text-xs font-bold text-[#666] uppercase mb-1 sm:mb-1.5">
                  {t("vehicles.filters.minSeats")}
                </label>
                <select
                  value={seating}
                  onChange={(e) => setSeating(e.target.value)}
                  className="w-full px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-lg border border-[#ddd] text-xs sm:text-sm bg-white"
                >
                  <option value="">{t("vehicles.filters.anyCapacity")}</option>
                  <option value="3">{t("vehicles.filters.seats3")}</option>
                  <option value="4">{t("vehicles.filters.seats4")}</option>
                  <option value="7">{t("vehicles.filters.seats7")}</option>
                  <option value="20">{t("vehicles.filters.seats20")}</option>
                  <option value="40">{t("vehicles.filters.seats40")}</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] sm:text-xs font-bold text-[#666] uppercase mb-1 sm:mb-1.5">
                  {t("vehicles.filters.sortOrder")}
                </label>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="w-full px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-lg border border-[#ddd] text-xs sm:text-sm bg-white"
                >
                  <option value="featured">{t("vehicles.filters.featuredFirst")}</option>
                  <option value="priceAsc">{t("common.priceLowToHigh")}</option>
                  <option value="priceDesc">{t("common.priceHighToLow")}</option>
                  <option value="seating">{t("vehicles.filters.seatingCapacity")}</option>
                  <option value="newest">{t("vehicles.filters.recentlyAdded")}</option>
                </select>
              </div>

              <div className="col-span-2 md:col-span-1 flex gap-2">
                <button
                  type="submit"
                  className="btn btn-primary flex-1 py-2.5 px-4 rounded-lg font-semibold text-xs sm:text-sm"
                >
                  🔍 {t("vehicles.filters.findVehicles")}
                </button>
              </div>
            </div>
          </form>

          {/* Quick Vehicle Type Pill Filters */}
          <div className="flex gap-1.5 sm:gap-2 flex-wrap mt-3 pt-3 sm:mt-4 sm:pt-4 border-t border-[#f0f0f0] items-center">
            <span className="hidden sm:inline text-[13px] text-[#777] font-semibold mr-1.5">{t("vehicles.filters.vehicleCategory")}</span>
            {[
              { id: "", label: t("vehicles.filters.allVehicles") },
              { id: "car", label: `🚗 ${t("vehicles.filters.carsSedans")}` },
              { id: "four_wheeler", label: `🚙 ${t("vehicles.filters.fourWheelersSuvs")}` },
              { id: "auto", label: `🛺 ${t("vehicles.filters.autoRickshaws")}` },
              { id: "bus", label: `🚌 ${t("vehicles.filters.busesCoaches")}` },
            ].map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setVehicleType(btn.id)}
                className="px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-full text-[11px] sm:text-[13px] font-medium cursor-pointer transition-all"
                style={{
                  border: vehicleType === btn.id ? "1px solid var(--pink-700, #8B1E3F)" : "1px solid #e2e8f0",
                  background: vehicleType === btn.id ? "var(--pink-50, #FDF2F4)" : "#fff",
                  color: vehicleType === btn.id ? "var(--pink-700, #8B1E3F)" : "#4b5563",
                }}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3 Customer Vehicle Modes: Normal / Wedding / Rental */}
        <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-5 sm:mb-6">
          {[
            {
              id: "normal",
              icon: "🚕",
              title: t("vehicles.modes.normalShort"),
              fullTitle: t("vehicles.modes.normalFull"),
              desc: t("vehicles.modes.normalDesc"),
              activeBorder: "border-sky-500 bg-sky-50/70 ring-2 ring-sky-100",
              idleBorder: "border-gray-200 bg-white hover:border-sky-300",
              titleColor: "text-sky-900",
            },
            {
              id: "wedding",
              icon: "💒",
              title: t("vehicles.modes.weddingShort"),
              fullTitle: t("vehicles.modes.weddingFull"),
              desc: t("vehicles.modes.weddingDesc"),
              activeBorder: "border-brand-600 bg-rose-50/70 ring-2 ring-rose-100",
              idleBorder: "border-gray-200 bg-white hover:border-brand-300",
              titleColor: "text-brand-800",
            },
            {
              id: "rental",
              icon: "⏱️",
              title: t("vehicles.modes.rentalShort"),
              fullTitle: t("vehicles.modes.rentalFull"),
              desc: t("vehicles.modes.rentalDesc"),
              activeBorder: "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-100",
              idleBorder: "border-gray-200 bg-white hover:border-emerald-300",
              titleColor: "text-emerald-900",
            },
          ].map((mode) => {
            const isSelected = serviceType === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setServiceType(isSelected ? "" : mode.id)}
                className={`text-left rounded-xl sm:rounded-2xl border p-2.5 sm:p-4 transition-all cursor-pointer shadow-2xs ${
                  isSelected ? mode.activeBorder : mode.idleBorder
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-lg sm:text-2xl">{mode.icon}</span>
                  {isSelected && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/90 text-gray-800 border border-gray-200">
                      ✓
                    </span>
                  )}
                </div>
                <div className={`font-bold text-xs sm:text-base mt-1 ${mode.titleColor}`}>
                  <span className="sm:hidden">{mode.title}</span>
                  <span className="hidden sm:inline">{mode.fullTitle}</span>
                </div>
                <p className="hidden sm:block text-xs text-gray-600 mt-1 m-0 leading-snug">
                  {mode.desc}
                </p>
              </button>
            );
          })}
        </div>

        {/* Results Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 10 }}>
          <h2 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: "#1f2937" }}>
            {serviceType === "normal"
              ? t("vehicles.results.normalHeading", { count: total })
              : serviceType === "wedding"
              ? t("vehicles.results.weddingHeading", { count: total })
              : serviceType === "rental"
              ? t("vehicles.results.rentalHeading", { count: total })
              : t("vehicles.results.allHeading", { count: total })}
          </h2>
          <div style={{ fontSize: 13, color: "#6b7280" }}>
            {t("vehicles.results.subtitle")}
          </div>
        </div>

        {/* Vehicle Cards Grid */}
        {loading ? (
          <div style={{ padding: "80px 20px", textAlign: "center", color: "#888" }}>
            <div style={{ fontSize: 28, marginBottom: 12 }}>🚗</div>
            {t("vehicles.results.loading")}
          </div>
        ) : vehicles.length === 0 ? (
          <div
            style={{
              padding: "60px 20px",
              textAlign: "center",
              background: "#fff",
              borderRadius: 16,
              border: "1px dashed #cbd5e1",
            }}
          >
            <div style={{ fontSize: 44, marginBottom: 12 }}>🚘</div>
            <h3 style={{ margin: "0 0 8px", color: "#374151" }}>{t("vehicles.results.emptyTitle")}</h3>
            <p style={{ color: "#6b7280", margin: "0 0 20px" }}>
              {t("vehicles.results.emptyDesc")}
            </p>
            <button
              type="button"
              onClick={() => {
                setServiceType("");
                setVehicleType("");
                setCity("");
                setSeating("");
                setQ("");
                loadVehicles();
              }}
              className="btn btn-primary"
            >
              {t("common.resetAllFilters")}
            </button>
          </div>
        ) : loadError && vehicles.length === 0 ? (
          <div
            data-testid="vehicles-error-state"
            className="bg-rose-50/60 border border-rose-200 rounded-2xl p-8 text-center max-w-xl mx-auto my-6"
          >
            <div className="text-4xl mb-3">⚠️</div>
            <h3 className="font-serif text-xl font-bold text-ink mb-2">
              Unable to load vehicles right now
            </h3>
            <p className="text-sm text-muted mb-5">{loadError}</p>
            <button
              type="button"
              onClick={loadVehicles}
              className="btn btn-primary"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-6 sm:[grid-template-columns:repeat(auto-fill,minmax(340px,1fr))]">
            {vehicles.map((v) => {
              const mainImg =
                v.images && v.images.length > 0
                  ? v.images[0]
                  : "https://images.unsplash.com/photo-1549399542-7e3f8b79c341?q=80&w=1200&auto=format&fit=crop";

              return (
                <div
                  key={v._id}
                  className="bg-white rounded-xl sm:rounded-2xl overflow-hidden shadow-sm border border-[#f0f0f0] flex flex-col transition-all"
                >
                  {/* Vehicle Image Container */}
                  <div className="relative h-28 sm:h-[210px] w-full bg-[#eee] overflow-hidden">
                    <img
                      src={cldUrl(mainImg, "f_auto,q_auto,w_600")}
                      alt={v.name}
                      width={600}
                      height={360}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      loading="lazy"
                      decoding="async"
                    />

                    {/* Badge */}
                    <div className="absolute top-1.5 left-1.5 sm:top-3 sm:left-3 bg-black/70 backdrop-blur-xs text-white px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold truncate max-w-[75%]">
                      {getVehicleBadge(v)}
                    </div>

                    {/* City Tag */}
                    <div className="absolute bottom-1.5 left-1.5 sm:bottom-3 sm:left-3 bg-white/92 text-gray-800 px-2 py-0.5 sm:px-2.5 sm:py-[3px] rounded-xl text-[10px] sm:text-xs font-semibold shadow-xs">
                      📍 {v.city}
                    </div>

                    {v.featured && (
                      <div className="hidden sm:block absolute top-3 right-3 bg-[#EAB308] text-[#713F12] px-2 py-[3px] rounded-xl text-[11px] font-bold">
                        ⭐ {t("common.featured")}
                      </div>
                    )}
                  </div>

                  {/* Body Content */}
                  <div className="p-2.5 sm:p-5 flex flex-col flex-1">
                    <div className="flex justify-between items-start mb-1 sm:mb-1.5 gap-1">
                      <div className="min-w-0">
                        <span className="text-[10px] sm:text-xs font-bold uppercase text-brand-700 block truncate">
                          {v.brand}
                        </span>
                        <h3 className="text-[13px] sm:text-lg font-bold m-0 sm:mt-0.5 text-gray-900 truncate sm:whitespace-normal">
                          {v.name}
                        </h3>
                      </div>
                      <div className="text-[11px] sm:text-[13px] font-bold text-[#D97706] flex items-center gap-0.5 shrink-0">
                        ★ {v.rating || "5.0"}
                      </div>
                    </div>

                    <p className="hidden sm:block text-[13px] text-[#6b7280] m-0 mb-4 leading-relaxed">
                      <span className="line-clamp-2">
                        {v.description || t("vehicles.card.defaultDesc")}
                      </span>
                    </p>

                    {/* Compact mobile spec line */}
                    <div className="sm:hidden text-[10px] text-gray-500 mb-1.5 truncate">
                      👥 {t("vehicles.card.seats", { count: v.seatingCapacity })} · {v.fuelType}
                    </div>

                    {/* Supported Category Tags: Normal / Wedding / Rental */}
                    {(() => {
                      const cats = getSupportedCategories(v);
                      return (
                        <div className="flex flex-wrap gap-1 mb-2 sm:mb-3">
                          {cats.normal && (
                            <span className="text-[9px] sm:text-[11px] font-semibold px-1.5 sm:px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200">
                              🚕 {t("vehicles.card.tagNormal")}
                            </span>
                          )}
                          {cats.wedding && (
                            <span className="text-[9px] sm:text-[11px] font-semibold px-1.5 sm:px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
                              💒 {t("vehicles.card.tagWedding")}
                            </span>
                          )}
                          {cats.rental && (
                            <span className="text-[9px] sm:text-[11px] font-semibold px-1.5 sm:px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                              ⏱️ {t("vehicles.card.tagRental")}
                            </span>
                          )}
                        </div>
                      );
                    })()}

                    {/* Quick Specs Chips (Tablet/Desktop) */}
                    <div className="hidden sm:flex gap-2 flex-wrap mb-[18px]">
                      <span style={{ fontSize: 12, background: "#f3f4f6", padding: "4px 8px", borderRadius: 6, color: "#4b5563" }}>
                        👥 {t("vehicles.card.seats", { count: v.seatingCapacity })}
                      </span>
                      <span style={{ fontSize: 12, background: "#f3f4f6", padding: "4px 8px", borderRadius: 6, color: "#4b5563", textTransform: "capitalize" }}>
                        ⛽ {v.fuelType}
                      </span>
                      <span style={{ fontSize: 12, background: "#f3f4f6", padding: "4px 8px", borderRadius: 6, color: "#4b5563", textTransform: "capitalize" }}>
                        ⚙️ {v.transmission}
                      </span>
                      <span style={{ fontSize: 12, background: "#f3f4f6", padding: "4px 8px", borderRadius: 6, color: "#4b5563" }}>
                        🔒 {v.registrationNumber}
                      </span>
                    </div>

                    {/* Pricing Block */}
                    {(() => {
                      const priceInfo = getCardPricing(v);
                      const detailHref = serviceType
                        ? `/vehicles/${v._id}?service=${encodeURIComponent(serviceType)}`
                        : `/vehicles/${v._id}`;
                      return (
                        <div className="mt-auto pt-2 sm:pt-3.5 border-t border-gray-100 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1.5 sm:gap-2">
                          <div>
                            {priceInfo.amount > 0 ? (
                              <div>
                                <span className="hidden sm:block text-[11px] text-gray-400">
                                  {priceInfo.label}
                                </span>
                                <span className="text-sm sm:text-lg font-extrabold text-brand-700">
                                  ₹{priceInfo.amount.toLocaleString("en-IN")}
                                </span>
                                <span className="text-[10px] sm:text-[11px] text-gray-500">
                                  {" "}{priceInfo.unit}
                                </span>
                              </div>
                            ) : (
                              <div>
                                <span className="hidden sm:block text-[11px] text-gray-400">
                                  {priceInfo.label}
                                </span>
                                <span className="text-xs sm:text-base font-bold text-brand-700">
                                  {priceInfo.unit}
                                </span>
                              </div>
                            )}
                          </div>

                          <Link
                            href={detailHref}
                            to={detailHref}
                            className="btn btn-primary w-full sm:w-auto text-center py-1.5 sm:py-2 px-2.5 sm:px-[18px] rounded-lg text-[11px] sm:text-[13px] font-semibold no-underline"
                          >
                            <span className="sm:hidden">{t("vehicles.card.bookShort")}</span>
                            <span className="hidden sm:inline">{t("vehicles.card.viewAndBook")}</span>
                          </Link>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom Explainer Section */}
        <section
          style={{
            marginTop: 60,
            background: "#fff",
            borderRadius: 20,
            padding: "40px 32px",
            border: "1px solid #f0f0f0",
            boxShadow: "0 6px 24px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ textAlign: "center", maxWidth: 700, margin: "0 auto 36px" }}>
            <h2 style={{ fontSize: 26, fontWeight: 800, color: "#111827", margin: "0 0 10px" }}>
              {t("vehicles.explainer.title")}
            </h2>
            <p style={{ color: "#6b7280", margin: 0, fontSize: 15 }}>
              {t("vehicles.explainer.subtitle")}
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20 }}>
            <div style={{ background: "#F0F9FF", padding: 24, borderRadius: 14, border: "1px solid rgba(2,132,199,0.15)" }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>🚕</div>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: "#075985", margin: "0 0 8px" }}>
                {t("vehicles.explainer.card1Title")}
              </h3>
              <p style={{ fontSize: 14, color: "#4b5563", lineHeight: 1.6, margin: 0 }}>
                {t("vehicles.explainer.card1Desc")}
              </p>
            </div>

            <div style={{ background: "var(--pink-50, #FDF2F4)", padding: 24, borderRadius: 14, border: "1px solid rgba(139,30,63,0.12)" }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>💒</div>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: "var(--pink-700, #8B1E3F)", margin: "0 0 8px" }}>
                {t("vehicles.explainer.card2Title")}
              </h3>
              <p style={{ fontSize: 14, color: "#4b5563", lineHeight: 1.6, margin: 0 }}>
                {t("vehicles.explainer.card2Desc")}
              </p>
            </div>

            <div style={{ background: "#F0FDF4", padding: 24, borderRadius: 14, border: "1px solid rgba(22,101,52,0.12)" }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>⏱️</div>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: "#166534", margin: "0 0 8px" }}>
                {t("vehicles.explainer.card3Title")}
              </h3>
              <p style={{ fontSize: 14, color: "#4b5563", lineHeight: 1.6, margin: 0 }}>
                {t("vehicles.explainer.card3Desc")}
              </p>
            </div>
          </div>
        </section>

        {/* Bihar 38-District Internal Links for Wedding Transportation */}
        <section className="mt-10 rounded-2xl border border-brand-100 bg-brand-50/35 p-5 sm:p-6">
          <h2 className="font-serif text-lg sm:text-xl font-bold text-ink mb-2">
            Book Verified Wedding Transportation &amp; Baraat Vehicles Across Patna &amp; All 38 Districts of Bihar
          </h2>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            Compare decorated dulha cars, luxury SUVs, tempo travellers, and baraat buses with verified drivers across Patna, Gaya, Muzaffarpur, Darbhanga, Bhagalpur, Purnia, and every district of Bihar.
          </p>
          <div className="mt-4 pt-3 border-t border-brand-100/80">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-700 mb-2.5">
              Browse Wedding Transportation by Bihar District
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {BIHAR_DISTRICTS.map((d) => (
                <Link
                  key={d.slug}
                  href={`/bihar/${d.slug}/transport-car-bus-auto`}
                  className="px-2.5 py-1 rounded-full text-xs bg-white border border-brand-200/80 text-ink/85 hover:text-brand-700 hover:border-brand-400 transition-colors"
                >
                  {d.name}
                </Link>
              ))}
              <Link
                href="/bihar-wedding-services"
                className="px-2.5 py-1 rounded-full text-xs bg-brand-600 text-white hover:bg-brand-700 transition-colors"
              >
                All 38 Districts Directory →
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
