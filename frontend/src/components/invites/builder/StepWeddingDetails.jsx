import React from "react";
import { useTranslation } from "react-i18next";
import { Clock, Lock } from "lucide-react";
import { TIMEZONE_OPTIONS } from "./builderSchema";

/**
 * Builder Step 2 — Wedding Details (Date, Start Time, End Time, Time Zone, Countdown status).
 */
export default function StepWeddingDetails({
  draft,
  pkgLimits,
  isTimeOptionalTemplate = false,
  onUpdateContent,
  onUpdateDraftMeta,
  onRequestUpgrade,
}) {
  const { t } = useTranslation("invites");
  const { content } = draft;
  const allowCountdown = Boolean(pkgLimits?.allowCountdown);

  return (
    <div className="space-y-5" data-testid="step-wedding-details">
      <div>
        <h2 className="font-editorial text-2xl font-semibold text-espresso">
          {t("builder.stepWedding.title")}
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          {t("builder.stepWedding.subtitle")}
        </p>
      </div>

      <div>
        <label
          htmlFor="builder-wedding-date"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("builder.stepWedding.dateLabel")}
        </label>
        <input
          id="builder-wedding-date"
          type="date"
          value={content.weddingDate || ""}
          onChange={(e) => onUpdateContent({ weddingDate: e.target.value })}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="builder-start-time"
            className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
          >
            {t("builder.stepWedding.startTimeLabel")}
            {isTimeOptionalTemplate && (
              <span className="ml-1.5 font-normal normal-case tracking-normal text-muted">
                ({t("builder.stepWedding.optionalLabel", { defaultValue: "Optional" })})
              </span>
            )}
          </label>
          <input
            id="builder-start-time"
            type="text"
            maxLength={20}
            value={content.weddingTime || ""}
            onChange={(e) => onUpdateContent({ weddingTime: e.target.value })}
            placeholder={t("builder.stepWedding.startTimePlaceholder")}
            className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
          />
        </div>

        <div>
          <label
            htmlFor="builder-end-time"
            className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
          >
            {t("builder.stepWedding.endTimeLabel")}
          </label>
          <input
            id="builder-end-time"
            type="text"
            maxLength={20}
            value={draft.weddingEndTime || ""}
            onChange={(e) => onUpdateDraftMeta({ weddingEndTime: e.target.value })}
            placeholder={t("builder.stepWedding.endTimePlaceholder")}
            className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="builder-timezone"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("builder.stepWedding.timeZoneLabel")}
        </label>
        <select
          id="builder-timezone"
          value={draft.timeZone || "Asia/Kolkata (IST)"}
          onChange={(e) => onUpdateDraftMeta({ timeZone: e.target.value })}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        >
          {TIMEZONE_OPTIONS.map((tz) => (
            <option key={tz} value={tz}>
              {tz}
            </option>
          ))}
        </select>
      </div>

      {/* Countdown Entitlement Box */}
      <div
        className={`rounded-2xl border p-4 ${
          allowCountdown
            ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
            : "border-amber-300 bg-amber-50/80 text-amber-950"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {allowCountdown ? (
              <Clock className="w-4 h-4 shrink-0 text-emerald-700 mt-0.5" aria-hidden="true" />
            ) : (
              <Lock className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
            )}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider">
                {allowCountdown
                  ? t("builder.stepWedding.countdownActiveTitle")
                  : t("builder.stepWedding.countdownLockedTitle")}
              </p>
              <p className="mt-1 text-xs leading-relaxed opacity-90">
                {allowCountdown
                  ? t("builder.stepWedding.countdownActiveDesc")
                  : t("builder.stepWedding.countdownLockedDesc")}
              </p>
            </div>
          </div>

          {!allowCountdown && (
            <button
              type="button"
              onClick={() => onRequestUpgrade?.("premium")}
              className="shrink-0 rounded-lg bg-wine px-3 py-1.5 text-[11px] font-semibold text-ivory hover:opacity-95"
            >
              {t("builder.stepWedding.upgrade")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
