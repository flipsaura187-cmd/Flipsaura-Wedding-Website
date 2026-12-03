import React, { useState } from "react";
import { buildCoupleMonogram, sanitizeAssetUrl } from "@/api/invitations";

const DEFAULT_PALETTE = {
  ivoryBg: "#FCF9F4",
  champagneBg: "#F5EDE0",
  primaryWine: "#6D2846",
  accentGold: "#C89D54",
  inkText: "#2A1726",
};

function mergePalette(palette = {}) {
  return {
    ivoryBg: palette?.ivoryBg || DEFAULT_PALETTE.ivoryBg,
    champagneBg: palette?.champagneBg || DEFAULT_PALETTE.champagneBg,
    primaryWine: palette?.primaryWine || DEFAULT_PALETTE.primaryWine,
    accentGold: palette?.accentGold || DEFAULT_PALETTE.accentGold,
    inkText: palette?.inkText || DEFAULT_PALETTE.inkText,
  };
}

/**
 * Distinct vector illustrations and architectural motifs for each seeded template.
 */
function LayoutVectorMotif({ layoutKey, palette }) {
  const { primaryWine, accentGold } = palette;

  if (layoutKey === "royal-palace-gates") {
    return (
      <svg viewBox="0 0 240 280" className="w-full h-full" aria-hidden="true">
        {/* Outer royal portal frame */}
        <rect x="14" y="14" width="212" height="252" rx="8" fill="none" stroke={accentGold} strokeWidth="1.2" opacity="0.6" />
        {/* Scalloped Rajasthani jharokha double arch */}
        <path
          d="M28 266 V118 C28 84 48 64 74 52 C92 43 106 32 120 22 C134 32 148 43 166 52 C192 64 212 84 212 118 V266"
          fill={primaryWine}
          fillOpacity="0.08"
          stroke={accentGold}
          strokeWidth="1.6"
          opacity="0.85"
        />
        <path
          d="M42 266 V122 C42 94 64 74 120 44 C176 74 198 94 198 122 V266"
          fill="none"
          stroke={primaryWine}
          strokeWidth="1"
          strokeDasharray="3 4"
          opacity="0.55"
        />
        {/* Gate center partition seam & ornamental lock finial */}
        <line x1="120" y1="44" x2="120" y2="266" stroke={accentGold} strokeWidth="1" strokeDasharray="4 3" opacity="0.55" />
        <polygon points="120,16 125,24 120,32 115,24" fill={accentGold} opacity="0.9" />
      </svg>
    );
  }

  if (layoutKey === "starlight-seal-gates") {
    return (
      <svg viewBox="0 0 240 280" className="w-full h-full" aria-hidden="true">
        {/* Celestial pointed ogee arch */}
        <path
          d="M26 264 V112 C26 68 68 38 120 20 C172 38 214 68 214 112 V264"
          fill="none"
          stroke={accentGold}
          strokeWidth="1.5"
          opacity="0.82"
        />
        <path
          d="M38 264 V116 C38 78 74 52 120 36 C166 52 202 78 202 116 V264"
          fill="none"
          stroke={accentGold}
          strokeWidth="0.7"
          strokeDasharray="2 4"
          opacity="0.5"
        />
        {/* Crescent moon & star cluster */}
        <path
          d="M126 44 A14 14 0 1 0 126 70 A11 11 0 1 1 126 44 Z"
          fill={accentGold}
          opacity="0.92"
        />
        <circle cx="64" cy="68" r="2.2" fill={accentGold} opacity="0.8" />
        <circle cx="176" cy="70" r="2" fill={accentGold} opacity="0.8" />
        <circle cx="88" cy="48" r="1.5" fill="#FDE7C4" opacity="0.75" />
        <circle cx="156" cy="48" r="1.5" fill="#FDE7C4" opacity="0.75" />
        <circle cx="54" cy="116" r="1.3" fill={accentGold} opacity="0.5" />
        <circle cx="186" cy="116" r="1.3" fill={accentGold} opacity="0.5" />
      </svg>
    );
  }

  if (layoutKey === "vedic-gold-classic") {
    return (
      <svg viewBox="0 0 240 280" className="w-full h-full" aria-hidden="true">
        {/* Ornate Vedic temple border */}
        <rect x="16" y="16" width="208" height="248" rx="10" fill="none" stroke={accentGold} strokeWidth="1.5" opacity="0.85" />
        <rect x="23" y="23" width="194" height="234" rx="6" fill="none" stroke={primaryWine} strokeWidth="0.9" opacity="0.5" />
        {/* Lotus mandap crown & sunburst dots */}
        <circle cx="120" cy="54" r="22" fill="none" stroke={accentGold} strokeWidth="1" strokeDasharray="2 3" opacity="0.7" />
        <path
          d="M100 56 C108 40 120 30 120 30 C120 30 132 40 140 56 C132 51 125 51 120 57 C115 51 108 51 100 56 Z"
          fill={primaryWine}
          opacity="0.82"
        />
        <circle cx="120" cy="24" r="3" fill={accentGold} />
        {/* Bottom temple toran scalloped garland */}
        <path d="M40 240 Q80 226 120 240 Q160 226 200 240" fill="none" stroke={accentGold} strokeWidth="1.2" opacity="0.7" />
      </svg>
    );
  }

  if (layoutKey === "botanical-envelope") {
    return (
      <svg viewBox="0 0 240 280" className="w-full h-full" aria-hidden="true">
        {/* Tactile lower pocket fold lines */}
        <path d="M12 184 L120 242 L228 184 L228 268 L12 268 Z" fill={primaryWine} opacity="0.09" />
        <path d="M12 184 L120 242 L228 184" fill="none" stroke={accentGold} strokeWidth="1.4" opacity="0.8" />
        <path d="M12 268 L92 212 M228 268 L148 212" fill="none" stroke={accentGold} strokeWidth="0.8" opacity="0.45" />
        {/* Pressed botanical olive/rose leaves at top left & bottom right */}
        <path d="M30 82 C48 56 76 40 108 32" fill="none" stroke={primaryWine} strokeWidth="1.2" opacity="0.65" />
        <ellipse cx="52" cy="56" rx="8" ry="3.5" transform="rotate(-38 52 56)" fill={accentGold} opacity="0.55" />
        <ellipse cx="74" cy="43" rx="8" ry="3.5" transform="rotate(-24 74 43)" fill={primaryWine} opacity="0.45" />
        <ellipse cx="64" cy="69" rx="6.5" ry="3" transform="rotate(24 64 69)" fill={accentGold} opacity="0.5" />
        <ellipse cx="90" cy="36" rx="7" ry="3" transform="rotate(-10 90 36)" fill={accentGold} opacity="0.6" />
      </svg>
    );
  }

  if (layoutKey === "editorial-monogram") {
    return (
      <svg viewBox="0 0 240 280" className="w-full h-full" aria-hidden="true">
        {/* High-fashion minimalist double hairline rule */}
        <rect x="24" y="20" width="192" height="240" fill="none" stroke={primaryWine} strokeWidth="1" opacity="0.4" />
        <rect x="30" y="26" width="180" height="228" fill="none" stroke={accentGold} strokeWidth="0.6" opacity="0.55" />
        <line x1="68" y1="62" x2="172" y2="62" stroke={accentGold} strokeWidth="0.9" opacity="0.6" />
        <line x1="68" y1="224" x2="172" y2="224" stroke={accentGold} strokeWidth="0.9" opacity="0.6" />
        <circle cx="120" cy="62" r="3" fill={primaryWine} />
      </svg>
    );
  }

  // Default: floral-ivory-classic
  return (
    <svg viewBox="0 0 240 280" className="w-full h-full" aria-hidden="true">
      <rect x="16" y="16" width="208" height="248" rx="14" fill="none" stroke={accentGold} strokeWidth="1.2" opacity="0.72" />
      {/* Watercolor corner floral rosettes */}
      <circle cx="38" cy="40" r="14" fill={primaryWine} opacity="0.16" />
      <circle cx="52" cy="30" r="9" fill={accentGold} opacity="0.3" />
      <circle cx="30" cy="54" r="8" fill={primaryWine} opacity="0.12" />
      <circle cx="202" cy="240" r="14" fill={primaryWine} opacity="0.16" />
      <circle cx="188" cy="250" r="9" fill={accentGold} opacity="0.3" />
      <path d="M26 64 C52 58 64 44 70 24" fill="none" stroke={primaryWine} strokeWidth="1.1" opacity="0.5" />
      <path d="M214 216 C188 222 176 236 170 256" fill="none" stroke={primaryWine} strokeWidth="1.1" opacity="0.5" />
    </svg>
  );
}

/**
 * Displays either a verified real template image or a bespoke, high-contrast BEPLANR
 * bridal vector + typographic preview tailored to each of the 6 layouts.
 */
export default function TemplateArtwork({
  template,
  groomName,
  brideName,
  subtitle = "Save The Date",
  variant = "card",
  className = "",
}) {
  const [imageError, setImageError] = useState(false);

  const palette = mergePalette(template?.designConfig?.palette);
  const layoutKey = template?.layoutKey || "floral-ivory-classic";
  const resolvedGroom =
    groomName ||
    template?.sampleContent?.groomName ||
    template?.sampleContent?.couple?.groomName ||
    "Aarav";
  const resolvedBride =
    brideName ||
    template?.sampleContent?.brideName ||
    template?.sampleContent?.couple?.brideName ||
    "Meera";
  const monogram =
    String(template?.sampleContent?.monogramInitials || "").trim() ||
    buildCoupleMonogram(resolvedGroom, resolvedBride);

  const safePreviewUrl = sanitizeAssetUrl(template?.previewImage);
  const shouldShowRealPhoto =
    Boolean(safePreviewUrl) &&
    !template?.isPlaceholderPreview &&
    !imageError;

  const isStarlightDark = layoutKey === "starlight-seal-gates";
  const isPalaceWineAccent = layoutKey === "royal-palace-gates";

  if (shouldShowRealPhoto) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        <img
          src={safePreviewUrl}
          alt={template?.name ? `${template.name} invitation preview` : "Wedding invitation preview"}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setImageError(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden ${className}`}
      style={{
        background: isStarlightDark
          ? `linear-gradient(160deg, ${palette.primaryWine} 0%, #191221 100%)`
          : isPalaceWineAccent
          ? `linear-gradient(160deg, ${palette.ivoryBg} 0%, ${palette.champagneBg} 60%, #E7D2B0 100%)`
          : `linear-gradient(155deg, ${palette.ivoryBg} 0%, ${palette.champagneBg} 100%)`,
        color: isStarlightDark ? "#FDF7EE" : palette.inkText,
      }}
    >
      {/* Decorative SVG layer */}
      <div className="pointer-events-none absolute inset-0">
        <LayoutVectorMotif layoutKey={layoutKey} palette={palette} />
      </div>

      {/* Layered typographic vignette */}
      <div className="relative z-10 flex flex-col items-center text-center px-5 py-4 max-w-[88%]">
        <span
          className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.26em]"
          style={{ color: isStarlightDark ? "#F3D39B" : palette.accentGold }}
        >
          {subtitle}
        </span>

        {variant !== "cover" && (
          <div
            className="mt-2.5 flex h-12 w-12 items-center justify-center rounded-full border text-xs font-serif font-bold shadow-sm"
            style={{
              borderColor: palette.accentGold,
              backgroundColor: isStarlightDark
                ? "rgba(255,255,255,0.1)"
                : isPalaceWineAccent
                ? palette.primaryWine
                : "rgba(255,255,255,0.88)",
              color:
                isStarlightDark || isPalaceWineAccent
                  ? "#FCE9C8"
                  : palette.primaryWine,
            }}
          >
            {monogram}
          </div>
        )}

        <p
          className={`mt-2.5 font-editorial font-semibold leading-tight ${
            variant === "cover"
              ? "text-2xl sm:text-3xl"
              : "text-xl sm:text-2xl"
          }`}
        >
          {resolvedGroom}
          <span
            className="mx-1.5 font-serif italic font-normal"
            style={{ color: palette.accentGold }}
          >
            &amp;
          </span>
          {resolvedBride}
        </p>

        <div
          className="mt-2 h-px w-14 opacity-75"
          style={{ backgroundColor: palette.accentGold }}
        />

        <span className="mt-2 text-[10px] font-semibold tracking-[0.16em] uppercase opacity-80">
          {template?.category || "Wedding Collection"}
        </span>
      </div>

      {variant === "card" && (
        <span
          className="absolute bottom-2.5 right-2.5 z-10 rounded-full px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider backdrop-blur-sm"
          style={{
            backgroundColor: isStarlightDark
              ? "rgba(255,255,255,0.14)"
              : "rgba(42,23,38,0.08)",
            color: isStarlightDark ? "#F8E5C3" : palette.primaryWine,
          }}
        >
          Atelier Preview
        </span>
      )}
    </div>
  );
}
