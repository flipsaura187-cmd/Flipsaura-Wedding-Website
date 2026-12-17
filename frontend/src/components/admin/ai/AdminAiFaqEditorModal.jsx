import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ExternalLink, Eye, Plus, Sparkles, Trash2, X } from "lucide-react";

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

export function isSafeInternalRoute(pathVal) {
  const raw = String(pathVal ?? "");
  if (!raw || /[\u0000-\u001F\u007F]/.test(raw)) return false;
  const clean = raw.trim();
  if (!clean.startsWith("/")) return false;
  if (clean.startsWith("//") || clean.includes("\\")) return false;
  if (/(?:javascript|data|vbscript|file|https?):/i.test(clean)) return false;
  return true;
}

export default function AdminAiFaqEditorModal({
  initialEntry = null,
  prefillQuestion = "",
  saving = false,
  onSave,
  onClose,
}) {
  const { t } = useTranslation("dashboard");
  const isEdit = Boolean(initialEntry?._id);

  const [category, setCategory] = useState(initialEntry?.category || "general");
  const [slug, setSlug] = useState(initialEntry?.slug || "");
  const [titleEn, setTitleEn] = useState(initialEntry?.title?.en || prefillQuestion || "");
  const [titleHi, setTitleHi] = useState(initialEntry?.title?.hi || "");
  const [questionEn, setQuestionEn] = useState(initialEntry?.question?.en || prefillQuestion || "");
  const [questionHi, setQuestionHi] = useState(initialEntry?.question?.hi || "");
  const [answerEn, setAnswerEn] = useState(initialEntry?.answer?.en || "");
  const [answerHi, setAnswerHi] = useState(initialEntry?.answer?.hi || "");
  const [answerHinglish, setAnswerHinglish] = useState(initialEntry?.answer?.hinglish || "");
  const [keywordsText, setKeywordsText] = useState(
    Array.isArray(initialEntry?.keywords) ? initialEntry.keywords.join(", ") : ""
  );
  const [relatedRoutes, setRelatedRoutes] = useState(
    Array.isArray(initialEntry?.relatedRoutes) ? initialEntry.relatedRoutes : []
  );
  const [verifiedSource, setVerifiedSource] = useState(
    initialEntry?.verifiedSource || "BEPLANR Admin Verified"
  );
  const [priority, setPriority] = useState(
    initialEntry?.priority !== undefined ? String(initialEntry.priority) : "0"
  );
  const [active, setActive] = useState(
    initialEntry?.active !== undefined ? Boolean(initialEntry.active) : true
  );
  const [previewLang, setPreviewLang] = useState("en");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleAddRouteRow = () => {
    if (relatedRoutes.length >= 6) return;
    setRelatedRoutes((prev) => [...prev, { label: "", path: "/" }]);
  };

  const handleUpdateRouteRow = (idx, field, val) => {
    setRelatedRoutes((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  };

  const handleRemoveRouteRow = (idx) => {
    setRelatedRoutes((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!titleEn.trim() || !questionEn.trim() || !answerEn.trim()) {
      setFormError(t("adminAi.faq.validationRequired"));
      return;
    }

    for (const row of relatedRoutes) {
      if ((row.label && !row.path) || (!row.label && row.path)) {
        setFormError(t("adminAi.faq.validationRoutePair"));
        return;
      }
      if (row.path && !isSafeInternalRoute(row.path)) {
        setFormError(t("adminAi.faq.validationRouteInternal"));
        return;
      }
    }

    const keywords = keywordsText
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const payload = {
      ...(isEdit ? {} : slug.trim() ? { slug: slug.trim().toLowerCase() } : {}),
      category,
      titleEn: titleEn.trim(),
      titleHi: titleHi.trim(),
      questionEn: questionEn.trim(),
      questionHi: questionHi.trim(),
      answerEn: answerEn.trim(),
      answerHi: answerHi.trim(),
      answerHinglish: answerHinglish.trim(),
      keywords,
      relatedRoutes: relatedRoutes
        .filter((r) => r.label.trim() && r.path.trim())
        .map((r) => ({ label: r.label.trim(), path: r.path.trim() })),
      verifiedSource: verifiedSource.trim() || "BEPLANR Admin Verified",
      priority: Number(priority) || 0,
      active: Boolean(active),
    };

    try {
      await onSave?.(payload, initialEntry?._id || null);
    } catch (err) {
      setFormError(err?.message || t("adminAi.errors.saveFaqFailed"));
    }
  };

  const previewAnswerText =
    previewLang === "hi"
      ? answerHi.trim() || answerEn.trim()
      : previewLang === "hinglish"
      ? answerHinglish.trim() || answerEn.trim()
      : answerEn.trim();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-faq-modal-title"
      data-testid="admin-faq-editor-modal"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-3xl rounded-2xl bg-white border border-brand-200 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 bg-gradient-to-r from-wine to-brand-700 text-white shrink-0">
          <div>
            <h2 id="admin-faq-modal-title" className="font-serif font-bold text-base sm:text-lg text-white">
              {isEdit ? t("adminAi.faq.editModalTitle") : t("adminAi.faq.createModalTitle")}
            </h2>
            <p className="text-[11px] text-white/85">{t("adminAi.faq.modalSubtitle")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("adminAi.actions.close")}
            className="p-1.5 rounded-lg hover:bg-white/15"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-4 sm:p-5 space-y-4">
          {formError && (
            <div
              data-testid="admin-faq-form-error"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                {t("adminAi.faq.fieldCategory")} *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                data-testid="faq-input-category"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink bg-white focus:outline-none focus:ring-2 focus:ring-wine/25"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {t(`adminAi.faqCategories.${opt}`, { defaultValue: opt })}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                {t("adminAi.faq.fieldSlug")}
              </label>
              <input
                type="text"
                disabled={isEdit}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="e.g. booking-refund-rules"
                data-testid="faq-input-slug"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink disabled:bg-stone-50 disabled:text-muted focus:outline-none focus:ring-2 focus:ring-wine/25"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  {t("adminAi.faq.fieldPriority")}
                </label>
                <input
                  type="number"
                  min={-100}
                  max={100}
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/25"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="rounded border-stone-300 text-wine focus:ring-wine"
                  />
                  <span>{t("adminAi.faq.fieldActive")}</span>
                </label>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                {t("adminAi.faq.fieldTitleEn")} *
              </label>
              <input
                type="text"
                required
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                data-testid="faq-input-title-en"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/25"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                {t("adminAi.faq.fieldTitleHi")}
              </label>
              <input
                type="text"
                value={titleHi}
                onChange={(e) => setTitleHi(e.target.value)}
                data-testid="faq-input-title-hi"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/25"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                {t("adminAi.faq.fieldQuestionEn")} *
              </label>
              <input
                type="text"
                required
                value={questionEn}
                onChange={(e) => setQuestionEn(e.target.value)}
                data-testid="faq-input-question-en"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/25"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                {t("adminAi.faq.fieldQuestionHi")}
              </label>
              <input
                type="text"
                value={questionHi}
                onChange={(e) => setQuestionHi(e.target.value)}
                data-testid="faq-input-question-hi"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/25"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">
              {t("adminAi.faq.fieldAnswerEn")} *
            </label>
            <textarea
              rows={3}
              required
              value={answerEn}
              onChange={(e) => setAnswerEn(e.target.value)}
              data-testid="faq-input-answer-en"
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/25"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                {t("adminAi.faq.fieldAnswerHi")}
              </label>
              <textarea
                rows={3}
                value={answerHi}
                onChange={(e) => setAnswerHi(e.target.value)}
                data-testid="faq-input-answer-hi"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/25"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                {t("adminAi.faq.fieldAnswerHinglish")}
              </label>
              <textarea
                rows={3}
                value={answerHinglish}
                onChange={(e) => setAnswerHinglish(e.target.value)}
                data-testid="faq-input-answer-hinglish"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/25"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                {t("adminAi.faq.fieldKeywords")}
              </label>
              <input
                type="text"
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                placeholder="refund, cancellation, policy, booking"
                data-testid="faq-input-keywords"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/25"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                {t("adminAi.faq.fieldSource")}
              </label>
              <input
                type="text"
                value={verifiedSource}
                onChange={(e) => setVerifiedSource(e.target.value)}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/25"
              />
            </div>
          </div>

          {/* Related BEPLANR Routes */}
          <div className="rounded-xl border border-stone-200 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink">{t("adminAi.faq.fieldRoutes")}</span>
              <button
                type="button"
                onClick={handleAddRouteRow}
                disabled={relatedRoutes.length >= 6}
                className="inline-flex items-center gap-1 rounded-lg border border-brand-200 px-2.5 py-1 text-[11px] font-semibold text-wine hover:bg-brand-50 disabled:opacity-50"
              >
                <Plus className="w-3 h-3" />
                <span>{t("adminAi.faq.addRouteBtn")}</span>
              </button>
            </div>
            {relatedRoutes.length === 0 ? (
              <p className="text-[11px] text-muted">{t("adminAi.faq.noRoutesHint")}</p>
            ) : (
              <div className="space-y-2">
                {relatedRoutes.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) => handleUpdateRouteRow(idx, "label", e.target.value)}
                      placeholder={t("adminAi.faq.routeLabelPlaceholder")}
                      className="sm:col-span-5 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs text-ink"
                    />
                    <input
                      type="text"
                      value={row.path}
                      onChange={(e) => handleUpdateRouteRow(idx, "path", e.target.value)}
                      placeholder="/venues"
                      className="sm:col-span-6 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs text-ink"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveRouteRow(idx)}
                      className="sm:col-span-1 inline-flex items-center justify-center p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Chatbot Preview Box */}
          <div
            data-testid="admin-faq-live-preview"
            className="rounded-xl border border-brand-200 bg-surface p-3 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-wine">
                <Eye className="w-3.5 h-3.5" />
                <span>{t("adminAi.faq.previewHeading")}</span>
              </span>
              <div className="inline-flex rounded-lg border border-brand-200 bg-white p-0.5 text-[11px]">
                {["en", "hi", "hinglish"].map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setPreviewLang(code)}
                    className={`px-2 py-0.5 rounded-md font-semibold ${
                      previewLang === code ? "bg-wine text-white" : "text-ink/80 hover:bg-brand-50"
                    }`}
                  >
                    {code === "en" ? "EN" : code === "hi" ? "हिंदी" : "Hinglish"}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl rounded-bl-sm bg-white border border-brand-100 p-3 text-xs text-ink leading-relaxed shadow-xs">
              <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-wine mb-1">
                <Sparkles className="w-3 h-3" />
                <span>BEPLANR Event Assistant</span>
              </div>
              <p>{previewAnswerText || t("adminAi.faq.previewEmpty")}</p>
              {relatedRoutes.filter((r) => r.label.trim() && r.path.trim()).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {relatedRoutes
                    .filter((r) => r.label.trim() && r.path.trim())
                    .map((r, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-surface px-2.5 py-0.5 text-[10px] font-semibold text-wine"
                      >
                        <span>{r.label}</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </span>
                    ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-ink hover:bg-stone-50"
            >
              {t("adminAi.actions.cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              data-testid="faq-submit-btn"
              className="rounded-xl bg-wine px-5 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {saving ? t("adminAi.actions.saving") : isEdit ? t("adminAi.faq.saveChangesBtn") : t("adminAi.faq.createFaqBtn")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
