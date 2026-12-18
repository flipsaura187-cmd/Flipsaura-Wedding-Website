import React from "react";
import { useTranslation } from "react-i18next";
import {
  BarChart3,
  Calendar,
  HelpCircle,
  MapPin,
  MousePointerClick,
  Plus,
  Search,
  Send,
  TrendingUp,
} from "lucide-react";

function KpiCard({ label, value, subtext = "", highlight = false }) {
  return (
    <div
      className={`rounded-2xl border p-4 shadow-xs flex flex-col justify-between ${
        highlight
          ? "bg-brand-50/60 border-brand-200"
          : "bg-white border-brand-100"
      }`}
    >
      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
        {label}
      </span>
      <b className="mt-2 text-2xl font-extrabold text-ink font-sans">
        {value}
      </b>
      {subtext && <span className="mt-1 text-[11px] text-muted">{subtext}</span>}
    </div>
  );
}

export default function AdminAiAnalyticsView({
  analytics,
  loading = false,
  errorMsg = "",
  range = "30d",
  customStart = "",
  customEnd = "",
  onRangeChange,
  onCustomStartChange,
  onCustomEndChange,
  onApplyCustomRange,
  onRetry,
  onCreateFaqFromQuery,
  mode = "full", // "full" | "insights"
}) {
  const { t } = useTranslation("dashboard");

  const summary = analytics?.summary || {};
  const funnel = Array.isArray(analytics?.funnel) ? analytics.funnel : [];
  const dailyTrend = Array.isArray(analytics?.dailyTrend) ? analytics.dailyTrend : [];
  const topSearches = Array.isArray(analytics?.topSearches) ? analytics.topSearches : [];
  const popularCities = Array.isArray(analytics?.popularCities) ? analytics.popularCities : [];
  const popularCategories = Array.isArray(analytics?.popularCategories)
    ? analytics.popularCategories
    : [];
  const faqUsage = Array.isArray(analytics?.faqUsage) ? analytics.faqUsage : [];
  const unansweredQueries = Array.isArray(analytics?.unansweredQueries)
    ? analytics.unansweredQueries
    : [];
  const topQuestions = Array.isArray(analytics?.topQuestions) ? analytics.topQuestions : [];
  const languageBreakdown = Array.isArray(analytics?.languageBreakdown)
    ? analytics.languageBreakdown
    : [];

  const maxTrendVal = Math.max(
    1,
    ...dailyTrend.map((d) => Math.max(d.messages || 0, d.searches || 0, d.enquiries || 0))
  );
  const maxFunnelVal = Math.max(1, ...funnel.map((f) => f.count || 0));

  return (
    <div data-testid="admin-ai-analytics" className="space-y-6">
      {/* Date Filter Bar */}
      <div className="bg-white rounded-2xl border border-brand-100 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-wine shrink-0" />
          <span className="text-xs font-semibold text-ink">{t("adminAi.analytics.dateFilterLabel")}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {["7d", "30d", "90d", "custom"].map((opt) => (
            <button
              key={opt}
              type="button"
              data-testid={`analytics-range-${opt}`}
              onClick={() => onRangeChange?.(opt)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors ${
                range === opt
                  ? "bg-wine text-white border-wine"
                  : "bg-white text-ink border-stone-200 hover:bg-brand-50"
              }`}
            >
              {t(`adminAi.analytics.ranges.${opt}`)}
            </button>
          ))}

          {range === "custom" && (
            <div className="flex flex-wrap items-center gap-2 pt-1 sm:pt-0">
              <input
                type="date"
                value={customStart}
                onChange={(e) => onCustomStartChange?.(e.target.value)}
                data-testid="analytics-custom-start"
                className="rounded-lg border border-stone-200 px-2.5 py-1 text-xs text-ink"
              />
              <span className="text-xs text-muted">–</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => onCustomEndChange?.(e.target.value)}
                data-testid="analytics-custom-end"
                className="rounded-lg border border-stone-200 px-2.5 py-1 text-xs text-ink"
              />
              <button
                type="button"
                data-testid="analytics-custom-apply"
                onClick={onApplyCustomRange}
                className="rounded-lg bg-wine px-3 py-1 text-xs font-semibold text-white hover:bg-brand-700"
              >
                {t("adminAi.actions.apply")}
              </button>
            </div>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg bg-white border border-rose-200 px-3 py-1 font-semibold"
          >
            {t("adminAi.actions.retry")}
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 rounded-2xl bg-stone-100 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {mode === "full" && (
            <>
              {/* KPI Cards */}
              <div
                data-testid="analytics-kpi-grid"
                className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4"
              >
                <KpiCard
                  label={t("adminAi.analytics.kpi.sessions")}
                  value={summary.totalSessions ?? 0}
                  subtext={t("adminAi.analytics.kpi.sessionsSub", {
                    opens: summary.chatOpenedCount ?? 0,
                  })}
                />
                <KpiCard
                  label={t("adminAi.analytics.kpi.messages")}
                  value={summary.totalMessages ?? 0}
                  subtext={
                    summary.avgLatencyMs !== null && summary.avgLatencyMs !== undefined
                      ? t("adminAi.analytics.kpi.latencySub", { ms: summary.avgLatencyMs })
                      : t("adminAi.analytics.kpi.latencyUnavailable")
                  }
                />
                <KpiCard
                  label={t("adminAi.analytics.kpi.searches")}
                  value={summary.vendorSearches ?? 0}
                  subtext={t("adminAi.analytics.kpi.comparisonsSub", {
                    count: summary.comparisonsPerformed ?? 0,
                  })}
                />
                <KpiCard
                  label={t("adminAi.analytics.kpi.clicksAndEnquiries")}
                  value={`${summary.vendorCardClicks ?? 0} / ${summary.enquiriesGenerated ?? 0}`}
                  highlight
                  subtext={
                    summary.enquiryConversionRate !== null &&
                    summary.enquiryConversionRate !== undefined
                      ? t("adminAi.analytics.kpi.conversionRate", {
                          rate: summary.enquiryConversionRate,
                        })
                      : t("adminAi.analytics.kpi.conversionUnavailable")
                  }
                />
              </div>

              {/* Trend Chart + Enquiry Funnel */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Daily Activity Trend */}
                <div className="bg-white rounded-2xl border border-brand-100 p-4 sm:p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-wine" />
                      <h3 className="font-serif font-bold text-sm sm:text-base text-ink">
                        {t("adminAi.analytics.trendTitle")}
                      </h3>
                    </div>
                    <div className="flex items-center gap-3 text-[10px] text-muted">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-wine" />
                        {t("adminAi.analytics.legendMessages")}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-amber-500" />
                        {t("adminAi.analytics.legendSearches")}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-emerald-600" />
                        {t("adminAi.analytics.legendEnquiries")}
                      </span>
                    </div>
                  </div>

                  {dailyTrend.length === 0 ? (
                    <div className="py-10 text-center text-xs text-muted">
                      {t("adminAi.analytics.emptyTrend")}
                    </div>
                  ) : (
                    <div className="flex items-end gap-1.5 h-44 pt-4 overflow-x-auto pb-1">
                      {dailyTrend.slice(-14).map((day) => {
                        const msgH = Math.max(4, Math.round(((day.messages || 0) / maxTrendVal) * 120));
                        const srchH = Math.max(2, Math.round(((day.searches || 0) / maxTrendVal) * 120));
                        const enqH = Math.max(2, Math.round(((day.enquiries || 0) / maxTrendVal) * 120));
                        return (
                          <div
                            key={day.date}
                            title={`${day.date}: ${day.messages} msgs, ${day.searches} searches, ${day.enquiries} enquiries`}
                            className="flex-1 min-w-[24px] flex flex-col items-center justify-end gap-1"
                          >
                            <div className="flex items-end gap-0.5 h-32">
                              <div
                                className="w-2 rounded-t bg-wine"
                                style={{ height: `${msgH}px` }}
                              />
                              <div
                                className="w-2 rounded-t bg-amber-500"
                                style={{ height: `${srchH}px` }}
                              />
                              <div
                                className="w-2 rounded-t bg-emerald-600"
                                style={{ height: `${enqH}px` }}
                              />
                            </div>
                            <span className="text-[9px] text-muted whitespace-nowrap">
                              {String(day.date).slice(5)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Enquiry Conversion Funnel */}
                <div className="bg-white rounded-2xl border border-brand-100 p-4 sm:p-5 shadow-sm space-y-3">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-wine" />
                    <h3 className="font-serif font-bold text-sm sm:text-base text-ink">
                      {t("adminAi.analytics.funnelTitle")}
                    </h3>
                  </div>

                  {funnel.every((f) => (f.count || 0) === 0) ? (
                    <div className="py-10 text-center text-xs text-muted">
                      {t("adminAi.analytics.emptyFunnel")}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {funnel.map((step) => {
                        const pct = Math.round(((step.count || 0) / maxFunnelVal) * 100);
                        return (
                          <div key={step.stage} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-ink">
                                {t(`adminAi.analytics.funnelStages.${step.stage}`, {
                                  defaultValue: step.stage,
                                })}
                              </span>
                              <span className="font-bold text-wine">{step.count || 0}</span>
                            </div>
                            <div className="h-2.5 rounded-full bg-stone-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-wine to-brand-500 transition-all"
                                style={{ width: `${Math.max(step.count > 0 ? 4 : 0, pct)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Language Distribution */}
                  {languageBreakdown.length > 0 && (
                    <div className="pt-2 border-t border-stone-100 flex flex-wrap gap-2">
                      {languageBreakdown.map((l) => (
                        <span
                          key={l.language}
                          className="rounded-full bg-surface border border-brand-100 px-2.5 py-1 text-[11px] font-semibold text-ink"
                        >
                          {l.language.toUpperCase()}: {l.count}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Top Searches & Unanswered Queries */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Top Searches */}
            <div className="bg-white rounded-2xl border border-brand-100 p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-wine" />
                <h3 className="font-serif font-bold text-sm sm:text-base text-ink">
                  {t("adminAi.analytics.topSearchesTitle")}
                </h3>
              </div>

              {topSearches.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">
                  {t("adminAi.analytics.emptySearches")}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="text-muted border-b border-stone-100">
                      <tr>
                        <th className="py-2 pr-2">{t("adminAi.analytics.colQuery")}</th>
                        <th className="py-2 px-2">{t("adminAi.analytics.colCity")}</th>
                        <th className="py-2 px-2 text-right">{t("adminAi.analytics.colHits")}</th>
                        <th className="py-2 pl-2 text-right">{t("adminAi.analytics.colAvgResults")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {topSearches.map((s) => (
                        <tr key={s.query}>
                          <td className="py-2 pr-2 font-medium text-ink max-w-[210px] truncate">
                            {s.query}
                          </td>
                          <td className="py-2 px-2 text-muted">{s.city || "—"}</td>
                          <td className="py-2 px-2 text-right font-bold text-wine">{s.count}</td>
                          <td className="py-2 pl-2 text-right text-muted">{s.avgResults}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Unanswered Queries & Improvement Opportunities */}
            <div className="bg-white rounded-2xl border border-brand-100 p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-wine" />
                <h3 className="font-serif font-bold text-sm sm:text-base text-ink">
                  {t("adminAi.analytics.unansweredTitle")}
                </h3>
              </div>

              {unansweredQueries.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">
                  {t("adminAi.analytics.emptyUnanswered")}
                </p>
              ) : (
                <ul className="divide-y divide-stone-100 text-xs">
                  {unansweredQueries.map((u) => (
                    <li
                      key={u.query}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-ink truncate">{u.query}</p>
                        <p className="text-[10px] text-muted">
                          {t("adminAi.analytics.hitsLabel", { count: u.count })}
                          {u.city ? ` • ${u.city}` : ""}
                        </p>
                      </div>
                      {onCreateFaqFromQuery && (
                        <button
                          type="button"
                          onClick={() => onCreateFaqFromQuery(u.query)}
                          className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-brand-200 px-2.5 py-1 text-[11px] font-semibold text-wine hover:bg-brand-50"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{t("adminAi.analytics.turnIntoFaqBtn")}</span>
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Popular Cities, Categories, Common Questions & FAQ Usage */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl border border-brand-100 p-4 shadow-sm space-y-2.5">
              <div className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-wine" />
                <h3 className="font-serif font-bold text-sm text-ink">
                  {t("adminAi.analytics.popularCitiesTitle")}
                </h3>
              </div>
              {popularCities.length === 0 ? (
                <p className="text-xs text-muted py-4">{t("adminAi.analytics.emptyCities")}</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {popularCities.map((c) => (
                    <li key={c.city} className="flex items-center justify-between">
                      <span className="text-ink font-medium">{c.city}</span>
                      <span className="font-bold text-wine">{c.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-brand-100 p-4 shadow-sm space-y-2.5">
              <div className="flex items-center gap-1.5">
                <MousePointerClick className="w-4 h-4 text-wine" />
                <h3 className="font-serif font-bold text-sm text-ink">
                  {t("adminAi.analytics.popularCategoriesTitle")}
                </h3>
              </div>
              {popularCategories.length === 0 ? (
                <p className="text-xs text-muted py-4">{t("adminAi.analytics.emptyCategories")}</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {popularCategories.map((cat) => (
                    <li key={cat.categorySlug} className="flex items-center justify-between gap-2">
                      <span className="text-ink font-medium truncate">{cat.categorySlug}</span>
                      <span className="font-bold text-wine">{cat.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-brand-100 p-4 shadow-sm space-y-2.5">
              <div className="flex items-center gap-1.5">
                <Send className="w-4 h-4 text-wine" />
                <h3 className="font-serif font-bold text-sm text-ink">
                  {t("adminAi.analytics.faqUsageAndQuestionsTitle")}
                </h3>
              </div>
              {faqUsage.length === 0 && topQuestions.length === 0 ? (
                <p className="text-xs text-muted py-4">{t("adminAi.analytics.emptyFaqUsage")}</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {faqUsage.slice(0, 4).map((f) => (
                    <div key={f.faqSlug} className="flex items-center justify-between gap-2">
                      <span className="text-wine font-medium truncate">{f.faqSlug}</span>
                      <span className="font-bold text-ink">{f.count}</span>
                    </div>
                  ))}
                  {topQuestions.slice(0, 4).map((q) => (
                    <div key={q.query} className="flex items-center justify-between gap-2 text-muted">
                      <span className="truncate">{q.query}</span>
                      <span className="font-semibold text-ink shrink-0">{q.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
