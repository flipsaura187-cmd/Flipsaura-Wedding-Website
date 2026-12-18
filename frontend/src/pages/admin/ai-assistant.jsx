import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BarChart3, BookOpenCheck, Search, Sparkles } from "lucide-react";
import { fetchAdminAiAnalytics } from "@/api/adminAi";
import AdminAiAnalyticsView from "@/components/admin/ai/AdminAiAnalyticsView";
import AdminAiFaqManagerView from "@/components/admin/ai/AdminAiFaqManagerView";

export default function AdminAiAssistantPage() {
  const { t } = useTranslation("dashboard");

  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "faq" | "insights"
  const [range, setRange] = useState("30d");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [prefillFaqQuestion, setPrefillFaqQuestion] = useState("");

  const loadAnalytics = useCallback(
    async (opts = {}) => {
      const targetRange = opts.range ?? range;
      const start = opts.startDate ?? customStart;
      const end = opts.endDate ?? customEnd;
      if (targetRange === "custom" && (!start || !end)) {
        return;
      }

      setLoading(true);
      setErrorMsg("");
      try {
        const params = { range: targetRange };
        if (targetRange === "custom") {
          params.startDate = start;
          params.endDate = end;
        }
        const data = await fetchAdminAiAnalytics(params);
        setAnalytics(data);
      } catch (err) {
        setErrorMsg(err?.message || t("adminAi.errors.loadAnalyticsFailed"));
      } finally {
        setLoading(false);
      }
    },
    [range, customStart, customEnd, t]
  );

  useEffect(() => {
    if (range !== "custom") {
      loadAnalytics({ range });
    }
  }, [range, loadAnalytics]);

  const overview = analytics?.overview || {};

  const handleTurnQueryIntoFaq = (queryText) => {
    setPrefillFaqQuestion(queryText);
    setActiveTab("faq");
  };

  return (
    <div data-testid="admin-ai-page" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-wine shrink-0" />
            <span>{t("adminAi.pageTitle")}</span>
          </h1>
          <p className="text-sm text-muted mt-0.5">{t("adminAi.pageSubtitle")}</p>
        </div>
      </div>

      {/* Overview Snapshot Cards */}
      <div data-testid="admin-ai-overview-cards" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-brand-100 p-4 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            {t("adminAi.overview.providerStatusLabel")}
          </span>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                overview.fallbackActive !== false ? "bg-amber-500" : "bg-emerald-600"
              }`}
            />
            <b className="text-base sm:text-lg font-bold text-ink">
              {overview.fallbackActive !== false
                ? t("adminAi.overview.fallbackMode")
                : overview.providerMode}
            </b>
          </div>
          <p className="text-[11px] text-muted mt-1">{t("adminAi.overview.keysServerOnly")}</p>
        </div>

        <div className="bg-white rounded-2xl border border-brand-100 p-4 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            {t("adminAi.overview.faqCountLabel")}
          </span>
          <b className="mt-2 block text-2xl font-extrabold text-ink font-sans">
            {overview.knowledgeEntriesActive ?? 0}{" "}
            <span className="text-xs font-medium text-muted">
              / {overview.knowledgeEntriesTotal ?? 0}
            </span>
          </b>
          <p className="text-[11px] text-muted mt-1">{t("adminAi.overview.faqActiveSub")}</p>
        </div>

        <div className="bg-white rounded-2xl border border-brand-100 p-4 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            {t("adminAi.overview.activeConversationsLabel")}
          </span>
          <b className="mt-2 block text-2xl font-extrabold text-ink font-sans">
            {overview.activeConversationsCount ?? 0}
          </b>
          <p className="text-[11px] text-muted mt-1">{t("adminAi.overview.activeConversationsSub")}</p>
        </div>

        <div className="bg-white rounded-2xl border border-brand-100 p-4 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            {t("adminAi.overview.totalEnquiriesLabel")}
          </span>
          <b className="mt-2 block text-2xl font-extrabold text-wine font-sans">
            {analytics?.summary?.enquiriesGenerated ?? 0}
          </b>
          <p className="text-[11px] text-muted mt-1">{t("adminAi.overview.totalEnquiriesSub")}</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-brand-100 pb-3">
        <button
          type="button"
          data-testid="admin-ai-tab-overview"
          onClick={() => setActiveTab("overview")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
            activeTab === "overview"
              ? "bg-wine text-white shadow-sm"
              : "bg-white border border-brand-100 text-ink hover:bg-brand-50"
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>{t("adminAi.tabs.overviewAnalytics")}</span>
        </button>

        <button
          type="button"
          data-testid="admin-ai-tab-faq"
          onClick={() => setActiveTab("faq")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
            activeTab === "faq"
              ? "bg-wine text-white shadow-sm"
              : "bg-white border border-brand-100 text-ink hover:bg-brand-50"
          }`}
        >
          <BookOpenCheck className="w-4 h-4" />
          <span>{t("adminAi.tabs.faqManager")}</span>
        </button>

        <button
          type="button"
          data-testid="admin-ai-tab-insights"
          onClick={() => setActiveTab("insights")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
            activeTab === "insights"
              ? "bg-wine text-white shadow-sm"
              : "bg-white border border-brand-100 text-ink hover:bg-brand-50"
          }`}
        >
          <Search className="w-4 h-4" />
          <span>{t("adminAi.tabs.searchInsights")}</span>
        </button>
      </div>

      {/* Active Section */}
      {activeTab === "faq" ? (
        <AdminAiFaqManagerView
          prefillNewQuestion={prefillFaqQuestion}
          onClearPrefill={() => setPrefillFaqQuestion("")}
          onStatsChanged={() => loadAnalytics()}
        />
      ) : (
        <AdminAiAnalyticsView
          analytics={analytics}
          loading={loading}
          errorMsg={errorMsg}
          range={range}
          customStart={customStart}
          customEnd={customEnd}
          onRangeChange={(next) => setRange(next)}
          onCustomStartChange={setCustomStart}
          onCustomEndChange={setCustomEnd}
          onApplyCustomRange={() => loadAnalytics({ range: "custom" })}
          onRetry={() => loadAnalytics()}
          onCreateFaqFromQuery={handleTurnQueryIntoFaq}
          mode={activeTab === "insights" ? "insights" : "full"}
        />
      )}
    </div>
  );
}
