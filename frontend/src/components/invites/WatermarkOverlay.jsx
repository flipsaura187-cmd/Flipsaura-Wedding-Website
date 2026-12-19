import React from "react";
import { useTranslation } from "react-i18next";
import { Lock } from "lucide-react";

const WATERMARK_ITEMS = Array.from({ length: 12 }, (_, idx) => idx);

/**
 * Non-bypassable watermark overlay rendered across unpaid preview invitations.
 * Uses pointer-events-none on the tiled backdrop so scrolling and template
 * controls remain functional while clearly marking the preview state.
 */
export default function WatermarkOverlay({
  visible = true,
  label,
  compact = false,
  isDark = false,
}) {
  const { t } = useTranslation("invites");
  if (!visible) return null;
  const resolvedLabel = label || t("watermark.defaultLabel");

  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden select-none"
      data-testid="invitation-watermark-overlay"
      aria-label={t("watermark.ariaLabel")}
    >
      {/* Subtle diagonal repeating watermark grid */}
      <div
        aria-hidden="true"
        className={`absolute -inset-24 flex flex-wrap items-center justify-center gap-x-10 gap-y-14 ${
          isDark ? "opacity-[0.28]" : "opacity-[0.18]"
        }`}
        style={{ transform: "rotate(-24deg)" }}
      >
        {WATERMARK_ITEMS.map((idx) => (
          <span
            key={idx}
            className={`font-sans font-bold uppercase tracking-[0.26em] whitespace-nowrap ${
              isDark ? "text-[#FAF1E4]" : "text-espresso"
            } ${compact ? "text-[10px]" : "text-xs sm:text-sm"}`}
            style={{
              textShadow: isDark
                ? "0 1px 2px rgba(0,0,0,0.65)"
                : "0 1px 0 rgba(255,255,255,0.65)",
            }}
          >
            {resolvedLabel}
          </span>
        ))}
      </div>

      {/* Bottom anchored status pill */}
      {!compact && (
        <div className="sticky top-[calc(100%-3.25rem)] flex justify-center px-3 pb-3">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-espresso/85 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory shadow-md backdrop-blur-sm border border-amber-200/30">
            <Lock className="w-3 h-3 text-amber-300" aria-hidden="true" />
            <span>{resolvedLabel}</span>
          </div>
        </div>
      )}
    </div>
  );
}
