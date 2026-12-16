"use client";
import React, { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import Link from "@/compat/Link";
import api from "@/api/axios";
import { cldUrl } from "@/lib/cloudinary";
import AdminMakeupFormModal from "@/components/admin/AdminMakeupFormModal";

const DEFAULT_MAKEUP_IMG =
  "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226359/flipsaura/categories/category_makeup-grooming.png";

export default function AdminMakeupPage() {
  const { t } = useTranslation("dashboard");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cities, setCities] = useState([]);
  const [stats, setStats] = useState({ total: 0, active: 0, withPackages: 0, citiesCount: 0 });

  const [search, setSearch] = useState("");
  const [selectedCity, setSelectedCity] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const [actionMsg, setActionMsg] = useState("");
  const [loadError, setLoadError] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      setLoadError("");
      const { data } = await api.get("/api/admin/makeup");
      if (data?.ok) {
        setItems(data.data.items || []);
        setCities(data.data.cities || []);
        if (data.data.stats) setStats(data.data.stats);
      }
    } catch (err) {
      console.error("Failed to load Makeup Artist listings:", err);
      setLoadError(err.response?.data?.error || err.message || t("admin.makeup.errors.loadFailed"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedCity !== "all" && (item.city || "").toLowerCase() !== selectedCity.toLowerCase()) {
        return false;
      }
      if (statusFilter === "active" && !item.active) return false;
      if (statusFilter === "inactive" && item.active) return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        const titleMatch = (item.title || "").toLowerCase().includes(q);
        const cityMatch = (item.city || "").toLowerCase().includes(q);
        const addrMatch = (item.address || "").toLowerCase().includes(q);
        const phoneMatch = (item.contactPhone || item.vendor?.phone || "").toLowerCase().includes(q);
        if (!titleMatch && !cityMatch && !addrMatch && !phoneMatch) return false;
      }
      return true;
    });
  }, [items, selectedCity, statusFilter, search]);

  const handleDelete = async (item) => {
    if (!window.confirm(t("admin.makeup.confirmDelete", { title: item.title }))) return;

    try {
      const { data } = await api.delete(`/api/admin/makeup/${item._id}`);
      if (data?.ok) {
        setActionMsg(t("admin.makeup.deletedMsg", { title: item.title }));
        setTimeout(() => setActionMsg(""), 3500);
        loadData();
      } else {
        alert(data?.error || t("admin.makeup.errors.deleteFailed"));
      }
    } catch (err) {
      alert(err.response?.data?.error || err.message || t("admin.makeup.errors.deleteFailed"));
    }
  };

  const handleToggleStatus = async (item) => {
    try {
      const { data } = await api.patch(`/api/admin/makeup/${item._id}/toggle`);
      if (data?.ok) {
        setActionMsg(data.message || t("admin.makeup.statusUpdated"));
        setTimeout(() => setActionMsg(""), 2500);
        loadData();
      }
    } catch (err) {
      alert(err.response?.data?.error || err.message || t("admin.makeup.errors.toggleFailed"));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-brand-100">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-8 h-8 rounded-lg bg-fuchsia-600 text-white flex items-center justify-center text-lg shadow-sm">
              💄
            </span>
            <h1 className="font-serif font-bold text-2xl md:text-3xl text-ink">
              {t("admin.makeup.title")}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted">
            {t("admin.makeup.subtitle")}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingItem(null);
            setFormModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-fuchsia-600 hover:bg-fuchsia-700 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md shadow-fuchsia-600/20 cursor-pointer transition-all self-start sm:self-auto shrink-0"
        >
          <span>+ {t("admin.makeup.addBtn")}</span>
        </button>
      </div>

      {actionMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2">
          <span>✓</span>
          <span>{actionMsg}</span>
        </div>
      )}
      {loadError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2">
          <span>⚠️</span>
          <span>{loadError}</span>
        </div>
      )}

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 bg-white rounded-2xl border border-brand-100 shadow-xs">
          <span className="text-[11px] font-bold text-muted uppercase block">{t("admin.makeup.stats.total")}</span>
          <span className="text-2xl font-serif font-bold text-ink mt-0.5 block">{stats.total}</span>
          <span className="text-[10px] text-muted">{t("admin.makeup.stats.totalSub")}</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-emerald-100 bg-emerald-50/20 shadow-xs">
          <span className="text-[11px] font-bold text-emerald-700 uppercase block">{t("admin.makeup.stats.active")}</span>
          <span className="text-2xl font-serif font-bold text-emerald-700 mt-0.5 block">{stats.active}</span>
          <span className="text-[10px] text-emerald-600 font-medium">{t("admin.makeup.stats.activeSub")}</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-fuchsia-100 bg-fuchsia-50/20 shadow-xs">
          <span className="text-[11px] font-bold text-fuchsia-700 uppercase block">{t("admin.makeup.stats.withPackages")}</span>
          <span className="text-2xl font-serif font-bold text-fuchsia-700 mt-0.5 block">{stats.withPackages}</span>
          <span className="text-[10px] text-fuchsia-600 font-medium">{t("admin.makeup.stats.withPackagesSub")}</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-brand-100 shadow-xs">
          <span className="text-[11px] font-bold text-muted uppercase block">{t("admin.makeup.stats.coveredCities")}</span>
          <span className="text-2xl font-serif font-bold text-fuchsia-700 mt-0.5 block">{stats.citiesCount || cities.length}</span>
          <span className="text-[10px] text-muted">{t("admin.makeup.stats.coveredCitiesSub")}</span>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 bg-white rounded-2xl border border-brand-100 shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex-1 relative">
          <span className="absolute left-3 top-2.5 text-muted text-sm">🔍</span>
          <input
            type="text"
            placeholder={t("admin.makeup.searchPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-brand-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
          />
        </div>

        <div className="flex gap-2 items-center flex-wrap">
          <select
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="px-3 py-2 rounded-xl border border-brand-200 text-xs font-medium text-ink bg-white focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
          >
            <option value="all">{t("admin.makeup.filters.allCities", { count: cities.length })}</option>
            {cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-brand-200 text-xs font-medium text-ink bg-white focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
          >
            <option value="all">{t("admin.makeup.filters.allStatus")}</option>
            <option value="active">{t("admin.makeup.filters.activeOnly")}</option>
            <option value="inactive">{t("admin.makeup.filters.inactiveOnly")}</option>
          </select>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="py-20 text-center text-muted">
          <div className="w-8 h-8 border-3 border-fuchsia-200 border-t-fuchsia-600 rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs sm:text-sm">{t("admin.makeup.loading")}</p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="py-16 bg-white rounded-2xl border border-dashed border-fuchsia-200 text-center">
          <span className="text-4xl block mb-2">💄</span>
          <h3 className="font-serif font-bold text-lg text-ink">{t("admin.makeup.emptyTitle")}</h3>
          <p className="text-xs text-muted max-w-sm mx-auto mt-1 mb-4">
            {search || selectedCity !== "all" || statusFilter !== "all"
              ? t("admin.makeup.emptyFiltered")
              : t("admin.makeup.emptyInitial")}
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setFormModalOpen(true);
            }}
            className="px-4 py-2 bg-fuchsia-600 text-white rounded-xl text-xs font-bold hover:bg-fuchsia-700 cursor-pointer shadow-xs"
          >
            + {t("admin.makeup.addFirst")}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const pkg = item.photographyPackages || {};
            const basicPrice = Number(pkg.basic?.price) || 0;
            const stdPrice = Number(pkg.standard?.price) || 0;
            const premPrice = Number(pkg.premium?.price) || 0;
            const luxPrice = Number(pkg.luxury?.price) || 0;
            const hasBasic = basicPrice > 0;
            const hasStd = stdPrice > 0;
            const hasPrem = premPrice > 0;
            const hasLux = luxPrice > 0;
            const positivePkgPrices = [basicPrice, stdPrice, premPrice, luxPrice].filter((p) => p > 0);
            const startingTariff =
              basicPrice > 0
                ? basicPrice
                : positivePkgPrices.length > 0
                ? Math.min(...positivePkgPrices)
                : Number(item.price) || 0;

            return (
              <div
                key={item._id}
                className="bg-white rounded-2xl border border-brand-100 shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col group"
              >
                <div className="relative aspect-[16/9] bg-fuchsia-50 overflow-hidden">
                  <img
                    src={cldUrl(item.images?.[0] || DEFAULT_MAKEUP_IMG, "f_auto,q_auto,w_600")}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = cldUrl(DEFAULT_MAKEUP_IMG, "f_auto,q_auto,w_600");
                    }}
                  />
                  <span
                    className={`absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-xs ${
                      item.active ? "bg-emerald-600 text-white" : "bg-ink/70 text-white"
                    }`}
                  >
                    {item.active ? t("admin.makeup.badges.live") : t("admin.makeup.badges.inactive")}
                  </span>

                  {item.featured && (
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-ink shadow-xs">
                      ⭐ {t("admin.makeup.badges.featured")}
                    </span>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="font-serif font-bold text-base text-ink line-clamp-1 group-hover:text-fuchsia-700 transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs text-muted flex items-center gap-1 mt-0.5">
                      <span>📍</span>
                      <span className="truncate">{item.locality ? `${item.locality}, ` : ""}{item.city || t("admin.makeup.defaultCity")}</span>
                    </p>

                    {item.subcategories?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-fuchsia-50 text-fuchsia-800 border border-fuchsia-200">
                          💄 {t("admin.makeup.servicesCount", { count: item.subcategories.length })}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-1 mt-2.5">
                      <span className="text-[10px] font-bold text-muted uppercase mr-1">{t("admin.makeup.tiersLabel")}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${hasBasic ? "bg-blue-50 text-blue-700 border border-blue-200" : "bg-gray-100 text-gray-400"}`}>
                        {t("admin.makeup.tiers.party")}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${hasStd ? "bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200" : "bg-gray-100 text-gray-400"}`}>
                        {t("admin.makeup.tiers.hd")}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${hasPrem ? "bg-purple-50 text-purple-700 border border-purple-200" : "bg-gray-100 text-gray-400"}`}>
                        {t("admin.makeup.tiers.airbrush")}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${hasLux ? "bg-amber-50 text-amber-700 border border-amber-200" : "bg-gray-100 text-gray-400"}`}>
                        {t("admin.makeup.tiers.luxury")}
                      </span>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-line text-xs space-y-1">
                      <div className="flex items-center justify-between text-muted">
                        <span>📞 {t("admin.makeup.phoneLabel")}</span>
                        <span className="font-semibold text-ink">{item.contactPhone || item.vendor?.phone || "—"}</span>
                      </div>
                      <div className="flex items-center justify-between text-muted">
                        <span>💰 {t("admin.makeup.startingTariff")}</span>
                        <span className="font-bold text-wine">
                          {startingTariff > 0 ? `₹${startingTariff.toLocaleString("en-IN")}` : t("admin.makeup.priceOnRequest")}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-line flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(item)}
                      className={`text-[11px] font-semibold px-2 py-1 rounded-lg border transition cursor-pointer ${
                        item.active
                          ? "text-rose-600 border-rose-200 hover:bg-rose-50"
                          : "text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                      }`}
                    >
                      {item.active ? t("admin.makeup.pause") : t("admin.makeup.activate")}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/product/${item._id}`}
                        className="px-2.5 py-1 text-xs font-semibold text-muted hover:text-ink rounded-lg hover:bg-surface transition"
                        title={t("admin.makeup.viewTitle")}
                      >
                        {t("admin.makeup.viewBtn")}
                      </Link>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem(item);
                          setFormModalOpen(true);
                        }}
                        className="px-2.5 py-1 text-xs font-semibold text-fuchsia-700 hover:bg-fuchsia-50 rounded-lg transition cursor-pointer"
                        title={t("admin.makeup.editTitle")}
                      >
                        {t("admin.makeup.editBtn")} ✏️
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="p-1 text-muted hover:text-rose-600 rounded-lg hover:bg-rose-50 transition cursor-pointer"
                        title={t("admin.makeup.deleteTitle")}
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AdminMakeupFormModal
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingItem(null);
        }}
        initialData={editingItem}
        onSaved={() => {
          loadData();
          setActionMsg(editingItem ? t("admin.makeup.updatedMsg") : t("admin.makeup.createdMsg"));
          setTimeout(() => setActionMsg(""), 3500);
        }}
      />
    </div>
  );
}
