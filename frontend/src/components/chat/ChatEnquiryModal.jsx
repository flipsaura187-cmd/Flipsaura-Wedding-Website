import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { submitAiVendorEnquiry, trackAiAnalytics } from "@/api/aiAssistant";

export default function ChatEnquiryModal({ vendor, memory = {}, onClose }) {
  const { t } = useTranslation("common");
  const { user } = useAuth();

  const [customerName, setCustomerName] = useState(user?.name || "");
  const [customerPhone, setCustomerPhone] = useState(user?.phone || "");
  const [customerEmail, setCustomerEmail] = useState(user?.email || "");
  const [eventDate, setEventDate] = useState(memory?.eventDate || "");
  const [guestCount, setGuestCount] = useState(
    memory?.guestCount > 0 ? String(memory.guestCount) : ""
  );
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  if (!vendor) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    const digits = customerPhone.replace(/\D/g, "");
    if (!customerName.trim() || digits.length < 10) {
      setErrorMsg(t("aiChat.enquiry.validationNamePhone"));
      return;
    }

    setSubmitting(true);
    try {
      await submitAiVendorEnquiry({
        item: vendor.id,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim(),
        eventDate: eventDate.trim(),
        guestCount: Math.max(0, Number(guestCount) || 0),
        notes: notes.trim(),
      });
      await trackAiAnalytics({
        eventType: "enquiry_generated",
        vendorId: vendor.id,
        vendorSource: vendor.source || "item",
        categorySlug: vendor.categorySlug || "",
        city: vendor.city || "",
      });
      setSubmitted(true);
    } catch (err) {
      setErrorMsg(err?.message || t("errors.generic"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="chat-enquiry-title"
      data-testid="chat-enquiry-modal"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-brand-200 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-wine to-brand-700 text-white">
          <div className="min-w-0">
            <h3 id="chat-enquiry-title" className="font-serif font-bold text-base text-white truncate">
              {t("aiChat.enquiry.title")}
            </h3>
            <p className="text-[11px] text-white/85 truncate">
              {t("aiChat.enquiry.subtitle", { vendor: vendor.name })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("aiChat.closeAria")}
            className="p-1.5 rounded-lg hover:bg-white/15 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="p-6 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <p className="text-sm font-semibold text-ink">{t("aiChat.enquiry.successMsg")}</p>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-wine px-5 py-2 text-xs font-semibold text-white hover:bg-brand-700 transition-colors"
            >
              OK
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-4 space-y-3">
            {errorMsg && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-ink mb-1">
                {t("aiChat.enquiry.nameLabel")} *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={t("aiChat.enquiry.namePlaceholder")}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/30"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-ink mb-1">
                  {t("aiChat.enquiry.phoneLabel")} *
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder={t("aiChat.enquiry.phonePlaceholder")}
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/30"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-ink mb-1">
                  {t("aiChat.enquiry.emailLabel")}
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder={t("aiChat.enquiry.emailPlaceholder")}
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/30"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-ink mb-1">
                  {t("aiChat.enquiry.dateLabel")}
                </label>
                <input
                  type="date"
                  value={/^\d{4}-\d{2}-\d{2}$/.test(eventDate) ? eventDate : ""}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/30"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-ink mb-1">
                  {t("aiChat.enquiry.guestsLabel")}
                </label>
                <input
                  type="number"
                  min={0}
                  value={guestCount}
                  onChange={(e) => setGuestCount(e.target.value)}
                  placeholder="e.g. 250"
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-ink mb-1">
                {t("aiChat.enquiry.notesLabel")}
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t("aiChat.enquiry.notesPlaceholder")}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/30 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-semibold text-ink hover:bg-stone-50"
              >
                {t("aiChat.enquiry.cancelBtn")}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-wine px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60 transition-colors"
              >
                {submitting ? t("aiChat.enquiry.submittingBtn") : t("aiChat.enquiry.submitBtn")}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
