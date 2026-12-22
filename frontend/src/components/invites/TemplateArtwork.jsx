import React, { useState } from "react";
import { buildCoupleMonogram, sanitizeAssetUrl } from "@/api/invitations";
import { resolveTemplateProfile } from "./invitationThemes";

/**
 * Displays verified uploaded photography or bespoke collection artwork paired with
 * editorial calligraphy/monument typography unique to each of the 6 collections.
 */
export default function TemplateArtwork({
  template,
  groomName,
  brideName,
  subtitle,
  variant = "card",
  className = "",
}) {
  const [imageError, setImageError] = useState(false);

  const layoutKey = template?.layoutKey || "floral-ivory-classic";
  const profile = resolveTemplateProfile(layoutKey);
  const palette = template?.designConfig?.palette || {};

  const primaryWine = palette?.primaryWine || "#6D2846";
  const accentGold = palette?.accentGold || "#C89D54";

  const resolvedGroom =
    groomName ||
    template?.sampleContent?.groomName ||
    template?.sampleContent?.couple?.groomName ||
    profile?.sampleNames?.groom ||
    "Aarav";
  const resolvedBride =
    brideName ||
    template?.sampleContent?.brideName ||
    template?.sampleContent?.couple?.brideName ||
    profile?.sampleNames?.bride ||
    "Meera";
  const monogram =
    String(template?.sampleContent?.monogramInitials || "").trim() ||
    profile?.sampleNames?.monogram ||
    buildCoupleMonogram(resolvedGroom, resolvedBride);

  const safeUploadedPreview = sanitizeAssetUrl(template?.previewImage);
  const customNonPlaceholder =
    Boolean(safeUploadedPreview) && !template?.isPlaceholderPreview;
  const activeBgSrc =
    !imageError && (customNonPlaceholder ? safeUploadedPreview : profile.artworkImage);

  const isDark = profile.isDark;
  const isPlumVelvet = layoutKey === "plum-velvet-envelope";
  const isBurgundyBlossom = layoutKey === "burgundy-blossom-3d";
  const isPalace = layoutKey === "royal-palace-gates";
  const isEditorial = layoutKey === "editorial-monogram";
  const displayFont = profile.displayFontClass || "font-editorial";

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden ${className}`}
      style={{
        backgroundColor: profile.surfaceBg,
        backgroundImage: isPlumVelvet
          ? "radial-gradient(ellipse at 50% 25%, rgba(145,28,72,0.58) 0%, rgba(72,13,38,0.88) 52%, #210613 100%)"
          : isBurgundyBlossom
          ? "linear-gradient(165deg, #4A102A 0%, #2C0818 48%, #F4DFE2 50%, #FBF4EC 100%)"
          : undefined,
      }}
    >
      {/* Delicate plum floral filigree SVG frame when rendering Royal Plum Velvet */}
      {isPlumVelvet && !activeBgSrc && (
        <svg
          viewBox="0 0 320 420"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
          aria-hidden="true"
        >
          <rect x="14" y="14" width="292" height="392" rx="18" fill="none" stroke="#DEC089" strokeWidth="1" strokeOpacity="0.6" />
          <rect x="22" y="22" width="276" height="376" rx="14" fill="none" stroke="#DEC089" strokeWidth="0.6" strokeOpacity="0.38" strokeDasharray="4 4" />
          <path d="M22 86 C32 42 54 26 98 22" fill="none" stroke="#DEC089" strokeWidth="1.4" />
          <circle cx="34" cy="34" r="9" fill="#8C1D46" stroke="#DEC089" strokeWidth="1" />
          <circle cx="34" cy="34" r="3" fill="#FBE9C6" />
          <ellipse cx="56" cy="30" rx="10" ry="4" transform="rotate(-18 56 30)" fill="#DEC089" opacity="0.6" />
          <ellipse cx="32" cy="58" rx="9" ry="3.8" transform="rotate(-70 32 58)" fill="#C97391" opacity="0.65" />
          <path d="M298 334 C288 378 266 394 222 398" fill="none" stroke="#DEC089" strokeWidth="1.4" />
          <circle cx="286" cy="386" r="9" fill="#8C1D46" stroke="#DEC089" strokeWidth="1" />
          <circle cx="286" cy="386" r="3" fill="#FBE9C6" />
        </svg>
      )}

      {/* Bespoke illustrated / textured luxury collection backdrop */}
      {activeBgSrc && (
        <img
          src={activeBgSrc}
          alt={template?.name ? `${template.name} collection art` : "Wedding invitation artwork"}
          onError={() => setImageError(true)}
          loading={variant === "cover" ? "eager" : "lazy"}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
        />
      )}

      {/* Subtle atmospheric contrast wash over center typographic zone only */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: isDark
            ? "radial-gradient(circle at 50% 56%, rgba(16,10,24,0.72) 0%, rgba(16,10,24,0.34) 62%, rgba(16,10,24,0.12) 100%)"
            : isPalace
            ? "radial-gradient(ellipse at 50% 62%, rgba(25,10,16,0.72) 0%, rgba(25,10,16,0.36) 56%, rgba(25,10,16,0.12) 100%)"
            : "radial-gradient(circle at 50% 50%, rgba(252,248,242,0.82) 0%, rgba(252,248,242,0.28) 62%, rgba(252,248,242,0) 100%)",
        }}
      />

      {/* Editorial centerpiece directly embedded inside the artwork canvas */}
      <div
        className={`relative z-10 flex flex-col items-center text-center px-5 py-4 max-w-[88%] ${
          isDark || isPalace ? "text-[#FAF4EA]" : "text-[#2A1726]"
        }`}
      >
        <span
          className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.3em]"
          style={{
            color: isDark || isPalace ? "#F3D39B" : primaryWine,
          }}
        >
          {subtitle || profile.badge}
        </span>

        {variant !== "cover" && (
          <div
            className={`mt-2.5 flex items-center justify-center border font-royal text-[11px] font-semibold tracking-wider shadow-sm ${
              isEditorial
                ? "h-10 w-10 rotate-45"
                : isPalace
                ? "h-11 w-11 rounded-t-full rounded-b-sm"
                : "h-11 w-11 rounded-full"
            }`}
            style={{
              borderColor: isDark || isPalace ? "#F0CF8E" : accentGold,
              backgroundColor:
                isDark || isPalace
                  ? "rgba(22, 12, 20, 0.72)"
                  : "rgba(255, 253, 249, 0.88)",
              color: isDark || isPalace ? "#F8E3BA" : primaryWine,
            }}
          >
            <span className={isEditorial ? "-rotate-45" : ""}>{monogram}</span>
          </div>
        )}

        <p
          className={`mt-3 ${displayFont} font-semibold leading-tight drop-shadow-sm flex flex-wrap items-center justify-center gap-x-1.5 ${
            variant === "cover"
              ? "text-xl sm:text-3xl"
              : "text-lg sm:text-xl"
          } ${isPalace || isEditorial ? "tracking-[0.03em]" : ""}`}
        >
          {resolvedGroom}{" "}
          <span
            className="font-script text-[1.28em] font-normal mx-0.5"
            style={{ color: isDark || isPalace ? "#EED29A" : accentGold }}
          >
            &amp;
          </span>{" "}
          {resolvedBride}
        </p>

        <div
          className="mt-2 h-px w-12 opacity-75"
          style={{ backgroundColor: isDark || isPalace ? "#EED29A" : accentGold }}
        />

        <span
          className="mt-2 text-[9px] font-medium uppercase tracking-[0.24em] opacity-85"
          style={{ color: isDark || isPalace ? "#EFE4D1" : "#5A424E" }}
        >
          {profile.collectionName}
        </span>
      </div>
    </div>
  );
}
