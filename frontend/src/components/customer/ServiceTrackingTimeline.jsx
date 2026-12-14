import React from "react";
import { useTranslation } from "react-i18next";
import { Check, Clock, XCircle, AlertTriangle } from "lucide-react";

const STATUS_STAGE_INDEX = {
  pending: 0,
  paid: 0,
  confirmed: 1,
  scheduled: 2,
  in_progress: 3,
  completed: 4,
};

export default function ServiceTrackingTimeline({ booking, compact = false }) {
  const { t, i18n } = useTranslation("marketplace");
  const status = String(booking?.status || "pending").toLowerCase();
  const history = Array.isArray(booking?.statusHistory) ? booking.statusHistory : [];
  const dateLocale = i18n.language === "hi" ? "hi-IN" : "en-IN";

  const lifecycleSteps = [
    { key: "placed", label: t("customerPortal.tracking.steps.placed"), statuses: ["pending", "paid"] },
    { key: "confirmed", label: t("customerPortal.tracking.steps.confirmed"), statuses: ["confirmed"] },
    { key: "scheduled", label: t("customerPortal.tracking.steps.scheduled"), statuses: ["scheduled"] },
    { key: "in_progress", label: t("customerPortal.tracking.steps.inProgress"), statuses: ["in_progress"] },
    { key: "completed", label: t("customerPortal.tracking.steps.completed"), statuses: ["completed"] },
  ];

  if (status === "cancelled" || status === "rejected" || status === "failed") {
    const isRejected = status === "rejected";
    const isFailed = status === "failed";
    return (
      <div
        className={`rounded-2xl border p-3.5 flex items-start gap-3 ${
          isFailed
            ? "bg-amber-50/70 border-amber-200 text-amber-900"
            : "bg-rose-50/70 border-rose-200 text-rose-900"
        }`}
      >
        <span className="mt-0.5 shrink-0">
          {isFailed ? <AlertTriangle className="w-4 h-4 text-amber-600" /> : <XCircle className="w-4 h-4 text-rose-600" />}
        </span>
        <div className="text-xs space-y-0.5 min-w-0">
          <div className="font-bold">
            {isRejected
              ? t("customerPortal.tracking.declinedByVendor")
              : isFailed
              ? t("customerPortal.tracking.paymentFailed")
              : t("customerPortal.tracking.bookingCancelled")}
          </div>
          {(booking?.cancellation?.reason || booking?.payment?.failureReason) && (
            <p className="opacity-85 m-0">
              {booking?.cancellation?.reason || booking?.payment?.failureReason}
            </p>
          )}
        </div>
      </div>
    );
  }

  const currentStage = STATUS_STAGE_INDEX[status] ?? 0;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-5 gap-1 sm:gap-2">
        {lifecycleSteps.map((step, idx) => {
          const isCompleted = idx < currentStage || (idx === 4 && status === "completed");
          const isCurrent = idx === currentStage && status !== "completed";

          return (
            <div key={step.key} className="relative flex flex-col items-center text-center">
              {idx < lifecycleSteps.length - 1 && (
                <div
                  className={`hidden sm:block absolute top-3.5 left-[55%] right-[-45%] h-0.5 ${
                    idx < currentStage ? "bg-emerald-500" : "bg-brand-100"
                  }`}
                />
              )}

              <div
                className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border transition-all ${
                  isCompleted
                    ? "bg-emerald-600 border-emerald-600 text-white shadow-xs"
                    : isCurrent
                    ? "bg-brand-600 border-brand-600 text-white ring-4 ring-brand-100"
                    : "bg-white border-brand-200 text-muted"
                }`}
              >
                {isCompleted ? <Check className="w-3.5 h-3.5" /> : isCurrent ? <Clock className="w-3.5 h-3.5" /> : idx + 1}
              </div>

              <span
                className={`mt-1.5 text-[10px] sm:text-[11px] leading-tight font-semibold ${
                  isCompleted
                    ? "text-emerald-800"
                    : isCurrent
                    ? "text-brand-700"
                    : "text-muted"
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>

      {!compact && history.length > 0 && (
        <div className="bg-slate-50/80 rounded-2xl border border-slate-200/80 p-3 space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted">
            {t("customerPortal.tracking.activityLogTitle")}
          </div>
          <div className="space-y-1.5">
            {history.map((h, i) => (
              <div key={i} className="flex items-start justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-ink">{h.label || h.status}</span>
                  {h.note && <span className="text-muted"> — {h.note}</span>}
                </div>
                <span className="text-[11px] text-muted shrink-0">
                  {h.timestamp ? new Date(h.timestamp).toLocaleDateString(dateLocale, { day: "numeric", month: "short" }) : ""}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
