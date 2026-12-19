import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Lock } from "lucide-react";

function escapeSvgText(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildWatermarkTileDataUrl({ text, isDark, compact }) {
  const safeText = escapeSvgText(String(text || "").toUpperCase());
  const isLong = String(text || "").length > 18;
  const tileW = isLong ? (compact ? 340 : 440) : compact ? 230 : 280;
  const tileH = isLong ? (compact ? 170 : 210) : compact ? 150 : 190;
  const fontSize = isLong ? (compact ? 10 : 11) : compact ? 11 : 13;
  const fill = isDark ? "rgba(250,241,228,0.28)" : "rgba(42,23,38,0.18)";
  const shadow = isDark ? "rgba(0,0,0,0.55)" : "rgba(255,255,255,0.65)";
  const cx = tileW / 2;
  const cy = tileH / 2;

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${tileW}" height="${tileH}" viewBox="0 0 ${tileW} ${tileH}">`,
    `<g transform="rotate(-24 ${cx} ${cy})" font-family="system-ui,-apple-system,sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="3" text-anchor="middle" dominant-baseline="central">`,
    `<text x="${cx}" y="${cy + 1}" fill="${shadow}">${safeText}</text>`,
    `<text x="${cx}" y="${cy}" fill="${fill}">${safeText}</text>`,
    `</g>`,
    `</svg>`,
  ].join("");

  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * Non-bypassable watermark overlay rendered across unpaid preview invitations.
 * Uses a seamless repeating SVG tile so the watermark covers 100% of any card
 * height (from the top hero through the footer) with pointer-events-none so
 * scrolling and template controls remain functional.
 */
export default function WatermarkOverlay({
  visible = true,
  label,
  compact = false,
  isDark = false,
}) {
  const { t } = useTranslation("invites");
  const resolvedLabel = label || t("watermark.defaultLabel");

  const tileBackgroundImage = useMemo(
    () => buildWatermarkTileDataUrl({ text: resolvedLabel, isDark, compact }),
    [resolvedLabel, isDark, compact]
  );

  if (!visible) return null;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden select-none"
      data-testid="invitation-watermark-overlay"
      aria-label={t("watermark.ariaLabel")}
    >
      {/* Full-height seamless diagonal repeating watermark pattern */}
      <div
        aria-hidden="true"
        data-testid="invitation-watermark-pattern"
        className="absolute inset-0"
        style={{
          backgroundImage: tileBackgroundImage,
          backgroundRepeat: "repeat",
          backgroundPosition: "center top",
        }}
      />

      {/* Screen-reader label preserving accessible watermark announcement */}
      <span className="sr-only">{resolvedLabel}</span>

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
