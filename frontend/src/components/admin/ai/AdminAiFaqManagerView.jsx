import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2, Edit3, Eye, Plus, Search, Sparkles, Trash2 } from "lucide-react";
import {
  createAdminAiKnowledge,
  deleteAdminAiKnowledge,
  fetchAdminAiKnowledge,
  seedAdminAiVerifiedDefaults,
  toggleAdminAiKnowledge,
  updateAdminAiKnowledge,
} from "@/api/adminAi";
import AdminAiFaqEditorModal from "./AdminAiFaqEditorModal";

const CATEGORY_OPTIONS = [
  "services",
  "vendor_registration",
  "verification",
  "booking_process",
  "enquiries",
  "policies",
  "invitations",
  "pricing",
  "general",
];

export default function AdminAiFaqManagerView({
  prefillNewQuestion = "",
  onClearPrefill,
  onStatsChanged,
}) {
  const { t } = useTranslation("dashboard");

  const [entries, setEntries] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusBanner, setStatusBanner] = useState("");

  const [searchQ, setSearchQ] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [langFilter, setLangFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [previewEntry, setPreviewEntry] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadKnowledge = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await fetchAdminAiKnowledge({
        q: searchQ,
        category: categoryFilter,
        language: langFilter,
        status: statusFilter,
        limit: 50,
      });
      setEntries(Array.isArray(data.entries) ? data.entries : []);
      setAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
      setTotal(Number(data.total) || 0);
    } catch (err) {
      setErrorMsg(err?.message || t("adminAi.errors.loadFaqFailed"));
    } finally {
      setLoading(false);
    }
  }, [searchQ, categoryFilter, langFilter, statusFilter, t]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadKnowledge();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadKnowledge]);

  useEffect(() => {
    if (prefillNewQuestion) {
      setEditingEntry(null);
      setEditorOpen(true);
    }
  }, [prefillNewQuestion]);

  const handleSaveEntry = async (payload, existingId) => {
    setSaving(true);
    setStatusBanner("");
    try {
      if (existingId) {
        await updateAdminAiKnowledge(existingId, payload);
        setStatusBanner(t("adminAi.faq.updatedToast"));
      } else {
        await createAdminAiKnowledge(payload);
        setStatusBanner(t("adminAi.faq.createdToast"));
      }
      setEditorOpen(false);
      setEditingEntry(null);
      onClearPrefill?.();
      await loadKnowledge();
      onStatsChanged?.();
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (entry) => {
    setErrorMsg("");
    try {
      await toggleAdminAiKnowledge(entry._id, !entry.active);
      setStatusBanner(
        !entry.active ? t("adminAi.faq.activatedToast") : t("adminAi.faq.deactivatedToast")
      );
      await loadKnowledge();
      onStatsChanged?.();
    } catch (err) {
      setErrorMsg(err?.message || t("adminAi.errors.saveFaqFailed"));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?._id) return;
    setSaving(true);
    setErrorMsg("");
    try {
      await deleteAdminAiKnowledge(deleteTarget._id);
      setDeleteTarget(null);
      setStatusBanner(t("adminAi.faq.deletedToast"));
      await loadKnowledge();
      onStatsChanged?.();
    } catch (err) {
      setErrorMsg(err?.message || t("adminAi.errors.deleteFaqFailed"));
    } finally {
      setSaving(false);
    }
  };

  const handleSeedVerified = async () => {
    setSaving(true);
    setErrorMsg("");
    try {
      const res = await seedAdminAiVerifiedDefaults();
      setStatusBanner(
        t("adminAi.faq.seededToast", { count: Number(res.insertedCount) || 0 })
      );
      await loadKnowledge();
      onStatsChanged?.();
    } catch (err) {
      setErrorMsg(err?.message || t("adminAi.errors.saveFaqFailed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-testid="admin-faq-manager" className="space-y-5">
      {/* Header & Primary Controls */}
      <div className="bg-white rounded-2xl border border-brand-100 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-serif font-bold text-lg text-ink">
              {t("adminAi.faq.sectionTitle")}
            </h2>
            <p className="text-xs text-muted mt-0.5">{t("adminAi.faq.sectionSubtitle")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleSeedVerified}
              data-testid="faq-seed-defaults-btn"
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-white px-3.5 py-2 text-xs font-semibold text-wine hover:bg-brand-50 disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t("adminAi.faq.seedDefaultsBtn")}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingEntry(null);
                setEditorOpen(true);
              }}
              data-testid="faq-new-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-wine px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t("adminAi.faq.newFaqBtn")}</span>
            </button>
          </div>
        </div>

        {/* Search & Multi-Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder={t("adminAi.faq.searchPlaceholder")}
              data-testid="faq-filter-search"
              className="w-full rounded-xl border border-stone-200 pl-9 pr-3 py-2 text-xs sm:text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/25"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            data-testid="faq-filter-category"
            className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs sm:text-sm text-ink bg-white"
          >
            <option value="all">{t("adminAi.faq.allCategories")}</option>
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {t(`adminAi.faqCategories.${c}`, { defaultValue: c })}
              </option>
            ))}
          </select>

          <select
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value)}
            data-testid="faq-filter-language"
            className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs sm:text-sm text-ink bg-white"
          >
            <option value="all">{t("adminAi.faq.allLanguages")}</option>
            <option value="en">English</option>
            <option value="hi">हिंदी (Hindi)</option>
            <option value="hinglish">Hinglish</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            data-testid="faq-filter-status"
            className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs sm:text-sm text-ink bg-white"
          >
            <option value="all">{t("adminAi.faq.allStatuses")}</option>
            <option value="active">{t("adminAi.faq.statusActive")}</option>
            <option value="inactive">{t("adminAi.faq.statusInactive")}</option>
          </select>
        </div>

        {statusBanner && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusBanner}</span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={loadKnowledge}
              className="rounded-lg bg-white border border-rose-200 px-2.5 py-1 font-semibold"
            >
              {t("adminAi.actions.retry")}
            </button>
          </div>
        )}
      </div>

      {/* FAQ Table / Responsive Cards */}
      <div className="bg-white rounded-2xl border border-brand-100 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-brand-50 flex items-center justify-between text-xs text-muted">
          <span>{t("adminAi.faq.totalShown", { count: total })}</span>
          <span className="italic">{t("adminAi.faq.verifiedDisclaimer")}</span>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((k) => (
              <div key={k} className="h-14 rounded-xl bg-stone-100 animate-pulse" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div data-testid="faq-empty-state" className="p-8 text-center space-y-2">
            <p className="font-serif font-bold text-base text-ink">{t("adminAi.faq.emptyTitle")}</p>
            <p className="text-xs text-muted max-w-md mx-auto">{t("adminAi.faq.emptyDesc")}</p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface text-muted uppercase tracking-wider border-b border-brand-100">
                  <tr>
                    <th className="py-3 px-4">{t("adminAi.faq.colQuestion")}</th>
                    <th className="py-3 px-3">{t("adminAi.faq.colCategory")}</th>
                    <th className="py-3 px-3">{t("adminAi.faq.colLanguages")}</th>
                    <th className="py-3 px-3">{t("adminAi.faq.colStatus")}</th>
                    <th className="py-3 px-4 text-right">{t("adminAi.faq.colActions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {entries.map((entry) => (
                    <tr key={entry._id} data-testid="faq-row" className="hover:bg-surface/60">
                      <td className="py-3 px-4 max-w-md">
                        <p className="font-semibold text-ink line-clamp-1">{entry.title?.en}</p>
                        <p className="text-[11px] text-muted line-clamp-1 mt-0.5">
                          {entry.question?.en}
                        </p>
                        {Array.isArray(entry.keywords) && entry.keywords.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {entry.keywords.slice(0, 4).map((kw) => (
                              <span
                                key={kw}
                                className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] text-muted"
                              >
                                {kw}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="rounded-full bg-brand-50 border border-brand-200 px-2.5 py-0.5 text-[10px] font-semibold text-wine">
                          {t(`adminAi.faqCategories.${entry.category}`, { defaultValue: entry.category })}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          {entry.answer?.en && (
                            <span className="rounded bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-semibold">
                              EN
                            </span>
                          )}
                          {entry.answer?.hi && (
                            <span className="rounded bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 text-[10px] font-semibold">
                              HI
                            </span>
                          )}
                          {entry.answer?.hinglish && (
                            <span className="rounded bg-purple-50 text-purple-800 border border-purple-200 px-1.5 py-0.5 text-[10px] font-semibold">
                              Hinglish
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          data-testid={`faq-toggle-${entry.slug}`}
                          onClick={() => handleToggle(entry)}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-semibold border transition-colors ${
                            entry.active
                              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                              : "bg-stone-100 border-stone-200 text-muted"
                          }`}
                        >
                          {entry.active ? t("adminAi.faq.statusActive") : t("adminAi.faq.statusInactive")}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewEntry(entry)}
                            title={t("adminAi.faq.previewBtn")}
                            className="p-1.5 rounded-lg border border-stone-200 text-ink hover:bg-surface"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            data-testid={`faq-edit-${entry.slug}`}
                            onClick={() => {
                              setEditingEntry(entry);
                              setEditorOpen(true);
                            }}
                            title={t("adminAi.actions.edit")}
                            className="p-1.5 rounded-lg border border-brand-200 text-wine hover:bg-brand-50"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            data-testid={`faq-delete-${entry.slug}`}
                            onClick={() => setDeleteTarget(entry)}
                            title={t("adminAi.actions.delete")}
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards (<768px) */}
            <div className="md:hidden divide-y divide-stone-100">
              {entries.map((entry) => (
                <div key={entry._id} data-testid="faq-mobile-card" className="p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-xs text-ink break-words">
                        {entry.title?.en}
                      </p>
                      <p className="text-[11px] text-muted mt-0.5 break-words">
                        {entry.question?.en}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggle(entry)}
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                        entry.active
                          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                          : "bg-stone-100 border-stone-200 text-muted"
                      }`}
                    >
                      {entry.active ? t("adminAi.faq.statusActive") : t("adminAi.faq.statusInactive")}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-brand-50 border border-brand-200 px-2 py-0.5 text-[10px] font-semibold text-wine">
                      {t(`adminAi.faqCategories.${entry.category}`, { defaultValue: entry.category })}
                    </span>
                    {entry.answer?.hi && (
                      <span className="rounded bg-amber-50 text-amber-800 px-1.5 py-0.5 text-[10px]">
                        HI
                      </span>
                    )}
                    {entry.answer?.hinglish && (
                      <span className="rounded bg-purple-50 text-purple-800 px-1.5 py-0.5 text-[10px]">
                        Hinglish
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPreviewEntry(entry)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1 text-[11px] font-medium text-ink"
                    >
                      {t("adminAi.faq.previewBtn")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEntry(entry);
                        setEditorOpen(true);
                      }}
                      className="rounded-lg border border-brand-200 px-2.5 py-1 text-[11px] font-semibold text-wine"
                    >
                      {t("adminAi.actions.edit")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(entry)}
                      className="ml-auto rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600"
                    >
                      {t("adminAi.actions.delete")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Audit Log Trail */}
      {auditLogs.length > 0 && (
        <div className="bg-white rounded-2xl border border-brand-100 p-4 shadow-sm space-y-2">
          <h3 className="font-serif font-bold text-sm text-ink">
            {t("adminAi.faq.auditLogTitle")}
          </h3>
          <ul className="divide-y divide-stone-100 text-xs">
            {auditLogs.map((log, i) => (
              <li key={log._id || i} className="py-1.5 flex items-center justify-between gap-2">
                <span className="text-ink truncate">{log.summary || `${log.action}: ${log.targetSlug}`}</span>
                <span className="text-[10px] text-muted shrink-0">
                  {log.createdAt ? new Date(log.createdAt).toLocaleDateString() : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Editor Modal */}
      {editorOpen && (
        <AdminAiFaqEditorModal
          initialEntry={editingEntry}
          prefillQuestion={prefillNewQuestion}
          saving={saving}
          onSave={handleSaveEntry}
          onClose={() => {
            setEditorOpen(false);
            setEditingEntry(null);
            onClearPrefill?.();
          }}
        />
      )}

      {/* Standalone Quick Preview Modal */}
      {previewEntry && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-brand-200 p-4 space-y-3 shadow-2xl">
            <h3 className="font-serif font-bold text-base text-ink">{previewEntry.title?.en}</h3>
            <p className="text-xs text-muted">{previewEntry.question?.en}</p>
            <div className="rounded-xl bg-surface border border-brand-100 p-3 text-xs text-ink space-y-2">
              <p><strong>EN:</strong> {previewEntry.answer?.en}</p>
              {previewEntry.answer?.hi && <p><strong>हिंदी:</strong> {previewEntry.answer.hi}</p>}
              {previewEntry.answer?.hinglish && (
                <p><strong>Hinglish:</strong> {previewEntry.answer.hinglish}</p>
              )}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewEntry(null)}
                className="rounded-xl bg-wine px-4 py-1.5 text-xs font-semibold text-white"
              >
                {t("adminAi.actions.close")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="admin-faq-delete-confirm"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-rose-200 p-5 space-y-3 shadow-2xl">
            <h3 className="font-serif font-bold text-base text-ink">
              {t("adminAi.faq.deleteConfirmTitle")}
            </h3>
            <p className="text-xs text-muted">
              {t("adminAi.faq.deleteConfirmDesc", {
                title: deleteTarget.title?.en || deleteTarget.slug,
              })}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-stone-200 px-3.5 py-1.5 text-xs font-semibold text-ink"
              >
                {t("adminAi.actions.cancel")}
              </button>
              <button
                type="button"
                disabled={saving}
                data-testid="faq-confirm-delete-btn"
                onClick={handleConfirmDelete}
                className="rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {t("adminAi.actions.delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
