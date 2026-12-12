import { Check, ChevronLeft, ChevronRight, Eye, PenLine } from "lucide-react";
import { useTranslation } from "react-i18next";
import { EDITOR_STEPS } from "./builderSchema";

/**
 * Sticky progress stepper + mobile Edit/Preview switcher for the Phase 4B builder.
 */
export default function BuilderStepperNav({
  currentStep,
  completedSteps = [],
  onSelectStep,
  mobileTab = "edit",
  onMobileTabChange,
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-3">
      {/* Step Pills Row */}
      <nav
        aria-label="Invitation builder steps"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
      >
        {EDITOR_STEPS.map((step, index) => {
          const isCurrent = index === currentStep;
          const isDone = completedSteps.includes(index) && !isCurrent;

          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onSelectStep?.(index)}
              aria-current={isCurrent ? "step" : undefined}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                isCurrent
                  ? "border-wine bg-wine text-ivory shadow-sm"
                  : isDone
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100/70"
                  : "border-amber-900/15 bg-white text-espresso/80 hover:bg-champagne/60"
              }`}
            >
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                  isCurrent
                    ? "bg-white/20 text-ivory"
                    : isDone
                    ? "bg-emerald-600 text-white"
                    : "bg-champagne text-espresso"
                }`}
              >
                {isDone ? <Check className="w-2.5 h-2.5" aria-hidden="true" /> : step.number}
              </span>
              <span>{step.shortTitle}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Edit / Live Preview Switcher */}
      <div className="flex lg:hidden rounded-xl border border-amber-900/15 bg-champagne/60 p-1">
        <button
          type="button"
          onClick={() => onMobileTabChange?.("edit")}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
            mobileTab === "edit"
              ? "bg-white text-wine shadow-sm"
              : "text-espresso/75"
          }`}
        >
          <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t("invites.builder.editStep", { step: currentStep + 1 })}</span>
        </button>

        <button
          type="button"
          onClick={() => onMobileTabChange?.("preview")}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
            mobileTab === "preview"
              ? "bg-white text-wine shadow-sm"
              : "text-espresso/75"
          }`}
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t("invites.builder.livePreview")}</span>
        </button>
      </div>
    </div>
  );
}

export function BuilderStepFooterControls({
  currentStep,
  totalSteps = EDITOR_STEPS.length,
  onPrev,
  onNext,
}) {
  const { t } = useTranslation();
  const isFirst = currentStep <= 0;
  const isLast = currentStep >= totalSteps - 1;

  return (
    <div className="flex items-center justify-between gap-3 pt-4 border-t border-amber-900/10">
      <button
        type="button"
        onClick={onPrev}
        disabled={isFirst}
        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-900/20 bg-white px-4 py-2.5 text-xs font-semibold text-espresso hover:bg-champagne/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        <span>{t("invites.builder.previous")}</span>
      </button>

      <span className="text-xs font-medium text-muted">
        {t("invites.builder.stepCount", {
          current: currentStep + 1,
          total: totalSteps,
        })}
      </span>

      {!isLast ? (
        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center gap-1.5 rounded-xl bg-wine px-5 py-2.5 text-xs font-semibold text-ivory shadow-sm hover:opacity-95 transition-opacity"
        >
          <span>{t("invites.builder.nextStep")}</span>
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      ) : (
        <span className="text-xs font-semibold text-wine">
          {t("invites.builder.finalReviewStep")}
        </span>
      )}
    </div>
  );
}
