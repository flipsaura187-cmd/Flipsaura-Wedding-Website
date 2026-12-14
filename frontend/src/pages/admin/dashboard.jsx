"use client";
import { useEffect, useState } from "react";
import Link from "@/compat/Link";
import { useTranslation } from "react-i18next";
import api from "@/api/axios";

export default function AdminDashboard() {
  const { t } = useTranslation("dashboard");
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api
      .get("/api/admin/stats")
      .then((r) => r.data)
      .then((j) => j.ok && setStats(j.data.stats));
  }, []);

  if (!stats) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center text-muted">
          <div className="w-8 h-8 border-3 border-brand-200 border-t-brand-600 rounded-full animate-spin mx-auto mb-2" />
          <p className="text-sm">{t("admin.dashboard.loading")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink">{t("admin.dashboard.title")}</h1>
          <p className="text-sm text-muted mt-0.5">{t("admin.dashboard.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/users"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-brand-200 bg-white hover:bg-brand-50 text-ink font-semibold text-sm shadow-xs transition"
          >
            👥 {t("admin.dashboard.userDirectoryBtn")} →
          </Link>
          <Link
            href="/admin/vendors"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-sm transition"
          >
            {t("admin.dashboard.manageVendorsBtn")} →
          </Link>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 sm:gap-4">
        <Link
          href="/admin/users"
          className="bg-white hover:bg-brand-50/40 rounded-2xl p-4 sm:p-5 border border-brand-100 shadow-sm flex flex-col justify-between transition group"
        >
          <span className="text-xs text-muted font-medium uppercase tracking-wider group-hover:text-brand-600 flex items-center justify-between">
            <span>{t("admin.dashboard.metrics.totalUsers")}</span>
            <span className="text-[10px] text-brand-600 font-bold opacity-0 group-hover:opacity-100 transition">{t("admin.dashboard.metrics.view")} →</span>
          </span>
          <b className="text-2xl sm:text-3xl font-extrabold text-ink mt-2 font-sans">{stats.users}</b>
        </Link>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-brand-100 shadow-sm flex flex-col justify-between">
          <span className="text-xs text-muted font-medium uppercase tracking-wider">{t("admin.dashboard.metrics.vendors")}</span>
          <b className="text-2xl sm:text-3xl font-extrabold text-ink mt-2 font-sans">{stats.vendors || 0}</b>
        </div>

        <div
          className={`rounded-2xl p-4 sm:p-5 border shadow-sm flex flex-col justify-between ${
            stats.pendingVendors > 0
              ? "bg-blue-50/70 border-blue-200 text-blue-900"
              : "bg-white border-brand-100"
          }`}
        >
          <span className="text-xs text-muted font-medium uppercase tracking-wider">{t("admin.dashboard.metrics.pendingKyc")}</span>
          <b
            className={`text-2xl sm:text-3xl font-extrabold mt-2 font-sans ${
              stats.pendingVendors > 0 ? "text-blue-700" : "text-ink"
            }`}
          >
            {stats.pendingVendors || 0}
          </b>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-brand-100 shadow-sm flex flex-col justify-between">
          <span className="text-xs text-muted font-medium uppercase tracking-wider">{t("admin.dashboard.metrics.activeItems")}</span>
          <b className="text-2xl sm:text-3xl font-extrabold text-ink mt-2 font-sans">{stats.items}</b>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-brand-100 shadow-sm flex flex-col justify-between">
          <span className="text-xs text-muted font-medium uppercase tracking-wider">{t("admin.dashboard.metrics.bookings")}</span>
          <b className="text-2xl sm:text-3xl font-extrabold text-ink mt-2 font-sans">{stats.bookings}</b>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-brand-100 shadow-sm flex flex-col justify-between">
          <span className="text-xs text-muted font-medium uppercase tracking-wider">{t("admin.dashboard.metrics.revenue")}</span>
          <b className="text-2xl sm:text-3xl font-extrabold text-brand-700 mt-2 font-sans truncate">
            ₹{stats.revenue?.toLocaleString("en-IN")}
          </b>
        </div>
      </div>

      {/* Action / Management Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-6 rounded-2xl border border-brand-100 shadow-sm flex flex-col justify-between">
          <div>
            <h4 className="font-bold text-base text-ink mb-1.5 flex items-center gap-2">
              <span>🏛️</span> {t("admin.dashboard.cards.venues.title")}
            </h4>
            <p className="text-xs sm:text-sm text-muted mb-5 leading-relaxed">
              {t("admin.dashboard.cards.venues.desc")}
            </p>
          </div>
          <div>
            <Link
              href="/admin/venues"
              className="inline-flex items-center px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-medium text-xs transition shadow-xs"
            >
              {t("admin.dashboard.cards.venues.cta")} →
            </Link>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-brand-100 shadow-sm flex flex-col justify-between">
          <div>
            <h4 className="font-bold text-base text-ink mb-1.5 flex items-center gap-2">
              <span>🏪</span> {t("admin.dashboard.cards.vendorQueue.title")}
            </h4>
            <p className="text-xs sm:text-sm text-muted mb-5 leading-relaxed">
              {t("admin.dashboard.cards.vendorQueue.desc", { count: stats.pendingVendors || 0 })}
            </p>
          </div>
          <div>
            <Link
              href="/admin/vendors?status=under_review"
              className="inline-flex items-center px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-medium text-xs transition"
            >
              {t("admin.dashboard.cards.vendorQueue.cta")} →
            </Link>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-brand-100 shadow-sm flex flex-col justify-between">
          <div>
            <h4 className="font-bold text-base text-ink mb-1.5 flex items-center gap-2">
              <span>🏷️</span> {t("admin.dashboard.cards.categories.title")}
            </h4>
            <p className="text-xs sm:text-sm text-muted mb-5 leading-relaxed">
              {t("admin.dashboard.cards.categories.desc")}
            </p>
          </div>
          <div>
            <Link
              href="/admin/categories"
              className="inline-flex items-center px-4 py-2 rounded-xl border border-brand-200 hover:bg-brand-50 text-ink font-medium text-xs transition"
            >
              {t("admin.dashboard.cards.categories.cta")} →
            </Link>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-brand-100 shadow-sm flex flex-col justify-between">
          <div>
            <h4 className="font-bold text-base text-ink mb-1.5 flex items-center gap-2">
              <span>📦</span> {t("admin.dashboard.cards.items.title")}
            </h4>
            <p className="text-xs sm:text-sm text-muted mb-5 leading-relaxed">
              {t("admin.dashboard.cards.items.desc")}
            </p>
          </div>
          <div>
            <Link
              href="/admin/items"
              className="inline-flex items-center px-4 py-2 rounded-xl border border-brand-200 hover:bg-brand-50 text-ink font-medium text-xs transition"
            >
              {t("admin.dashboard.cards.items.cta")} →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
