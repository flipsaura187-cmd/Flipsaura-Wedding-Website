import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Expand,
  ExternalLink,
  MapPin,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { buildCoupleMonogram, sanitizeAssetUrl } from "@/api/invitations";
import OpeningGateOverlay from "./OpeningGateOverlay";
import WatermarkOverlay from "./WatermarkOverlay";
import LuxuryGuestInteractions from "./LuxuryGuestInteractions";
import { cldUrl } from "@/lib/cloudinary";
import {
  BotanicalWreathSpray,
  InvitationTextureLayer,
  SectionCrownDivider,
  TemplateCornerOrnament,
} from "./InvitationOrnaments";
import {
  getPortraitFrameClass,
  resolveTemplateProfile,
  resolveTierVisualSystem,
} from "./invitationThemes";
import { resolveEventDisplay } from "./builder/builderSchema";

function computeCountdownParts(weddingDate, weddingTime) {
  if (!weddingDate) return null;
  const raw = String(weddingDate).trim();
  if (!raw) return null;

  const isoCandidate = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? `${raw}T18:00:00`
    : `${raw}${weddingTime ? ` ${weddingTime}` : ""}`;

  const targetMs = Date.parse(isoCandidate);
  if (Number.isNaN(targetMs)) return null;

  const diffMs = targetMs - Date.now();
  if (diffMs <= 0) {
    return { passed: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { passed: false, days, hours, minutes, seconds };
}

function formatReadableDate(dateStr, saveDateFallback = "Save The Date") {
  if (!dateStr) return saveDateFallback;
  const parsed = Date.parse(dateStr);
  if (Number.isNaN(parsed)) return String(dateStr);
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(parsed));
}

function toRomanNumeral(num) {
  const map = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  return map[num] || String(num + 1);
}

function buildDemoFallbackEvents(weddingDate, primaryVenue, maxEvents = 4) {
  const venueLabel = primaryVenue?.venueName || "The Heritage Courtyard";
  const venueAddr =
    primaryVenue?.manualAddress || "Exhibition Road, Near Gandhi Maidan, Patna, Bihar";

  const list = [
    {
      id: "demo-haldi",
      type: "Haldi",
      title: "Morning Haldi & Phoolon Ki Holi",
      date: weddingDate || "Day 1 Morning",
      time: "10:30 AM",
      venueName: venueLabel,
      manualAddress: venueAddr,
      dressCode: "Sunshine Yellow & Ivory",
    },
    {
      id: "demo-mehendi",
      type: "Mehendi",
      title: "Mehendi & Sangeet Soiree",
      date: weddingDate || "Day 1 Evening",
      time: "5:00 PM",
      venueName: venueLabel,
      manualAddress: venueAddr,
      dressCode: "Emerald & Antique Gold",
    },
    {
      id: "demo-wedding",
      type: "Wedding",
      title: "Royal Varmala & Wedding Ceremony",
      date: weddingDate || "Wedding Evening",
      time: "7:30 PM",
      venueName: venueLabel,
      manualAddress: venueAddr,
      dressCode: "Traditional Ethnic Regal",
    },
    {
      id: "demo-reception",
      type: "Reception",
      title: "Grand Dinner Reception",
      date: weddingDate || "Celebration Night",
      time: "9:30 PM",
      venueName: venueLabel,
      manualAddress: venueAddr,
      dressCode: "Classic Evening Formal",
    },
  ];
  return list.slice(0, maxEvents);
}

function checkInitialReducedMotion() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function resolveSafeMapUrl(venue = {}) {
  const raw = String(venue?.mapUrl || "").trim();
  if (raw) {
    try {
      const parsed = new URL(raw);
      const host = parsed.hostname.toLowerCase();
      if (
        parsed.protocol === "https:" &&
        (host === "maps.google.com" ||
          host === "www.google.com" ||
          host === "google.com" ||
          host === "maps.app.goo.gl" ||
          host === "goo.gl")
      ) {
        return parsed.href;
      }
    } catch {
      // Fallback to search query URL below
    }
  }
  const q = [venue?.venueName, venue?.manualAddress].filter(Boolean).join(", ");
  return q
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
    : "";
}

/**
 * Royal Arch Portrait Bezel shared by Bride & Groom showcases on Royal Plum Velvet.
 * Renders the uploaded portrait prominently (or demo portrait in template showcase mode),
 * and falls back to an equally sized initial crest arch only when no photo is available.
 */
function RoyalPlumPortraitCard({
  roleLabel,
  personName,
  bio,
  photoSlot,
  accentGold,
  bodyHeadingStyle,
  isImageBroken,
  onImageError,
}) {
  const hasUsablePhoto = Boolean(photoSlot?.url) && !isImageBroken;
  const initialLetter = String(personName || roleLabel || "W").trim().charAt(0).toUpperCase();

  return (
    <figure className="text-center flex flex-col items-center">
      <div
        className="relative w-full max-w-[260px] sm:max-w-[272px] rounded-t-[140px] rounded-b-[20px] p-2 sm:p-2.5 border shadow-[0_22px_52px_rgba(10,2,7,0.58)]"
        style={{
          borderColor: `${accentGold}75`,
          background:
            "linear-gradient(160deg, rgba(84,18,46,0.45) 0%, rgba(37,8,22,0.92) 55%, rgba(25,5,15,0.98) 100%)",
        }}
      >
        <div
          className="relative aspect-[3/4] w-full overflow-hidden rounded-t-[130px] rounded-b-[14px] border"
          style={{ borderColor: `${accentGold}55` }}
        >
          {hasUsablePhoto ? (
            <>
              <img
                src={cldUrl(photoSlot.url, "f_auto,q_auto,w_800")}
                alt={`${personName || roleLabel} portrait`}
                loading="lazy"
                decoding="async"
                onError={() => onImageError?.(photoSlot.url)}
                className="h-full w-full object-cover transition-transform duration-700"
                style={{
                  objectPosition: `${photoSlot.focalX}% ${photoSlot.focalY}%`,
                  transform: photoSlot.zoom > 1 ? `scale(${photoSlot.zoom})` : undefined,
                  transformOrigin: `${photoSlot.focalX}% ${photoSlot.focalY}%`,
                }}
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(37,8,22,0) 62%, rgba(37,8,22,0.72) 100%)",
                }}
                aria-hidden="true"
              />
            </>
          ) : (
            <div
              className="relative flex h-full w-full flex-col items-center justify-center p-6"
              style={{
                background:
                  "radial-gradient(circle at 50% 34%, rgba(139,30,63,0.52) 0%, rgba(45,10,27,0.94) 64%, rgba(26,5,16,0.98) 100%)",
              }}
            >
              <div
                className="pointer-events-none absolute inset-3 rounded-t-[118px] rounded-b-[10px] border border-dashed"
                style={{ borderColor: `${accentGold}45` }}
                aria-hidden="true"
              />
              <div
                className="flex h-20 w-20 items-center justify-center rounded-full border shadow-lg"
                style={{
                  borderColor: `${accentGold}88`,
                  background:
                    "radial-gradient(circle at 35% 30%, rgba(107,18,53,0.92), rgba(37,8,22,0.98))",
                }}
              >
                <span className="font-editorial text-4xl font-semibold text-[#DEC089]">
                  {initialLetter}
                </span>
              </div>
              <p
                className="mt-4 font-royal text-[9px] uppercase tracking-[0.26em] opacity-75"
                style={{ color: accentGold }}
              >
                {roleLabel}
              </p>
            </div>
          )}
        </div>
      </div>

      <figcaption className="mt-4 space-y-1.5">
        <p
          className="font-royal text-[10px] font-semibold uppercase tracking-[0.26em]"
          style={{ color: accentGold }}
        >
          {roleLabel}
        </p>
        <p
          className="font-editorial text-2xl sm:text-[26px] font-semibold leading-tight"
          style={bodyHeadingStyle}
        >
          {personName}
        </p>
        <div
          className="mx-auto my-1 h-px w-10"
          style={{ backgroundColor: `${accentGold}55` }}
          aria-hidden="true"
        />
        {bio && (
          <p className="mx-auto max-w-[270px] text-xs sm:text-[13px] leading-relaxed opacity-85">
            {bio}
          </p>
        )}
      </figcaption>
    </figure>
  );
}

const PLUM_GALLERY_CATEGORY_LABELS = {
  couple: "Couple",
  bride: "The Bride",
  groom: "The Groom",
  venue: "Venue",
  family: "Family",
  ceremony: "Ceremony",
  other: "Moment",
};

function formatGalleryCategoryLabel(category, t) {
  const key = String(category || "").trim().toLowerCase();
  const fallback = PLUM_GALLERY_CATEGORY_LABELS[key] || "Moment";
  if (typeof t === "function") {
    return t(`renderer.galleryCategories.${key || "other"}`, {
      defaultValue: fallback,
    });
  }
  return fallback;
}

/**
 * Spotlight Carousel + Synced Clickable Thumbnail Strip + Editorial Lightbox
 * dedicated exclusively to Royal Plum Velvet, replacing duplicate grids.
 */
function PlumGalleryShowcase({
  photos = [],
  activeIndex = 0,
  onSelectIndex,
  accentGold = "#DEC089",
}) {
  const { t } = useTranslation("invites");
  const [failedUrls, setFailedUrls] = useState({});
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const safeIdx = photos.length > 0 ? activeIndex % photos.length : 0;
  const activeItem = photos[safeIdx] || photos[0];

  const markBroken = (badUrl) => {
    if (!badUrl) return;
    setFailedUrls((prev) => (prev[badUrl] ? prev : { ...prev, [badUrl]: true }));
  };

  useEffect(() => {
    if (!lightboxOpen || typeof window === "undefined") return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation?.();
        setLightboxOpen(false);
      } else if (event.key === "ArrowLeft" && photos.length > 1) {
        event.preventDefault();
        event.stopPropagation();
        onSelectIndex((safeIdx - 1 + photos.length) % photos.length);
      } else if (event.key === "ArrowRight" && photos.length > 1) {
        event.preventDefault();
        event.stopPropagation();
        onSelectIndex((safeIdx + 1) % photos.length);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [lightboxOpen, photos.length, safeIdx, onSelectIndex]);

  if (!photos.length || !activeItem) return null;

  const counterText = `${String(safeIdx + 1).padStart(2, "0")} / ${String(
    photos.length
  ).padStart(2, "0")}`;

  return (
    <div className="mx-auto max-w-xl" data-testid="plum-gallery-carousel">
      {/* Main Arch Spotlight Stage */}
      <div
        className="relative aspect-[4/3] sm:aspect-[16/10] w-full overflow-hidden rounded-t-[100px] sm:rounded-t-[120px] rounded-b-2xl border shadow-[0_22px_52px_rgba(8,2,6,0.62)] bg-[#1A050F]"
        style={{ borderColor: `${accentGold}78` }}
      >
        {photos.map((item, idx) => {
          const isActive = idx === safeIdx;
          const cleanUrl = sanitizeAssetUrl(item.url);
          const isBroken = Boolean(failedUrls[cleanUrl]);
          const fx = Math.min(100, Math.max(0, Number(item.focalX ?? 50)));
          const fy = Math.min(100, Math.max(0, Number(item.focalY ?? 50)));
          const zm = Math.min(2.5, Math.max(1, Number(item.zoom ?? 1)));
          const catLabel = formatGalleryCategoryLabel(item.category, t);

          return (
            <div
              key={`spotlight-${cleanUrl}-${idx}`}
              className={`absolute inset-0 transition-all duration-700 ease-out ${
                isActive
                  ? "opacity-100 scale-100"
                  : "opacity-0 scale-[1.03] pointer-events-none"
              }`}
            >
              {!isBroken && cleanUrl ? (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label={t("renderer.openPhotoPreviewAria", {
                    label: item.caption || `${catLabel} ${idx + 1}`,
                  })}
                  className="block h-full w-full cursor-zoom-in focus:outline-none"
                >
                  <img
                    src={cldUrl(cleanUrl, "f_auto,q_auto,w_1200")}
                    alt={item.caption || `${catLabel} ${idx + 1}`}
                    loading={idx === 0 ? "eager" : "lazy"}
                    decoding="async"
                    onError={() => markBroken(cleanUrl)}
                    className="h-full w-full object-cover"
                    style={{
                      objectPosition: `${fx}% ${fy}%`,
                      transform: zm > 1 ? `scale(${zm})` : undefined,
                      transformOrigin: `${fx}% ${fy}%`,
                    }}
                  />
                </button>
              ) : (
                <div
                  className="flex h-full w-full flex-col items-center justify-center p-6 text-center"
                  style={{
                    background:
                      "radial-gradient(circle at 50% 40%, rgba(122,22,46,0.48), rgba(26,5,15,0.96))",
                  }}
                >
                  <span
                    className="font-royal text-[10px] uppercase tracking-[0.26em]"
                    style={{ color: accentGold }}
                  >
                    {catLabel}
                  </span>
                  <p className="mt-2 font-editorial text-lg text-[#FAF1E4]/85">
                    {item.caption || `Highlight ${idx + 1}`}
                  </p>
                </div>
              )}

            </div>
          );
        })}

        {/* Shared Top Scrim & Single Active Caption Plate (prevents overlapping captions mid-fade) */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-20"
          style={{
            background:
              "linear-gradient(180deg, rgba(22,4,13,0.72) 0%, rgba(22,4,13,0) 100%)",
          }}
          aria-hidden="true"
        />

        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-3.5 pt-10 text-center text-[#FAF1E4]"
          style={{
            background:
              "linear-gradient(180deg, rgba(22,4,13,0) 0%, rgba(22,4,13,0.88) 100%)",
          }}
        >
          <p
            key={`caption-${safeIdx}`}
            data-testid="plum-gallery-caption"
            className="font-editorial text-sm sm:text-base tracking-wide drop-shadow-sm"
          >
            {activeItem.caption ||
              `${formatGalleryCategoryLabel(activeItem.category, t)} ${t("renderer.highlightLabel")}`}
          </p>
        </div>

        {/* Inner Double Gold Frame */}
        <div
          className="pointer-events-none absolute inset-2.5 rounded-t-[90px] sm:rounded-t-[110px] rounded-b-xl border"
          style={{ borderColor: `${accentGold}36` }}
          aria-hidden="true"
        />

        {/* Top Chrome: Category Pill, Slide Counter & Lightbox Trigger */}
        <div className="pointer-events-none absolute inset-x-7 top-4 sm:inset-x-12 sm:top-5 flex items-center justify-between gap-2">
          <span
            data-testid="plum-gallery-category"
            className="rounded-full border px-3 py-1 font-royal text-[9px] font-semibold uppercase tracking-[0.22em] backdrop-blur-sm"
            style={{
              borderColor: `${accentGold}66`,
              backgroundColor: "rgba(28, 6, 17, 0.78)",
              color: "#F6DCAA",
            }}
          >
            {formatGalleryCategoryLabel(activeItem.category, t)}
          </span>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <span
              data-testid="plum-gallery-counter"
              className="rounded-full border px-2.5 py-1 font-royal text-[9.5px] font-semibold tabular-nums tracking-[0.18em] backdrop-blur-sm"
              style={{
                borderColor: `${accentGold}55`,
                backgroundColor: "rgba(28, 6, 17, 0.78)",
                color: accentGold,
              }}
            >
              {counterText}
            </span>
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              data-testid="plum-gallery-expand-btn"
              aria-label={t("renderer.viewGalleryFullscreenAria")}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-[#DEC089]/65 bg-[#1C0611]/85 text-[#FAF1E4] shadow transition-colors hover:bg-[#4B122B]"
            >
              <Expand className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Prev / Next Navigation Buttons */}
        {photos.length > 1 && (
          <>
            <button
              type="button"
              onClick={() =>
                onSelectIndex((safeIdx - 1 + photos.length) % photos.length)
              }
              aria-label={t("renderer.prevGalleryAria")}
              className="absolute left-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-[#DEC089]/70 bg-[#250816]/85 text-[#FAF1E4] shadow-lg transition-colors hover:bg-[#5B1330]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onSelectIndex((safeIdx + 1) % photos.length)}
              aria-label={t("renderer.nextGalleryAria")}
              className="absolute right-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-[#DEC089]/70 bg-[#250816]/85 text-[#FAF1E4] shadow-lg transition-colors hover:bg-[#5B1330]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}
      </div>

      {/* Synced Clickable Thumbnail Strip */}
      {photos.length > 1 && (
        <div
          className="mt-4 flex items-center justify-start sm:justify-center gap-2 overflow-x-auto px-1 py-1.5"
          data-testid="plum-gallery-thumbnails"
          role="tablist"
          aria-label={t("renderer.galleryThumbnailsAria")}
        >
          {photos.map((item, idx) => {
            const isActive = idx === safeIdx;
            const cleanUrl = sanitizeAssetUrl(item.url);
            const isBroken = Boolean(failedUrls[cleanUrl]);
            const fx = Math.min(100, Math.max(0, Number(item.focalX ?? 50)));
            const fy = Math.min(100, Math.max(0, Number(item.focalY ?? 50)));
            const zm = Math.min(2.5, Math.max(1, Number(item.zoom ?? 1)));

            return (
              <button
                key={`thumb-${cleanUrl}-${idx}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={t("renderer.selectPhotoAria", {
                  num: idx + 1,
                  label: item.caption || formatGalleryCategoryLabel(item.category, t),
                })}
                data-testid={`plum-gallery-thumb-${idx}`}
                onClick={() => onSelectIndex(idx)}
                className={`relative shrink-0 h-14 w-14 sm:h-[60px] sm:w-[60px] overflow-hidden rounded-t-2xl rounded-b-lg border transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-[#DEC089] ${
                  isActive
                    ? "border-2 border-[#DEC089] ring-2 ring-[#DEC089]/35 opacity-100 scale-[1.04] shadow-md"
                    : "border-[#DEC089]/35 opacity-60 hover:opacity-95"
                }`}
              >
                {!isBroken && cleanUrl ? (
                  <img
                    src={cldUrl(cleanUrl, "f_auto,q_auto,w_240")}
                    alt={item.caption || `Thumbnail ${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                    onError={() => markBroken(cleanUrl)}
                    className="h-full w-full object-cover"
                    style={{
                      objectPosition: `${fx}% ${fy}%`,
                      transform: zm > 1 ? `scale(${zm})` : undefined,
                      transformOrigin: `${fx}% ${fy}%`,
                    }}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[#320A1D] font-royal text-[10px] text-[#DEC089]">
                    {String(idx + 1).padStart(2, "0")}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Editorial Full-Screen Lightbox rendered via portal above modals/scroll containers */}
      {lightboxOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex flex-col justify-between bg-[#14030B]/95 backdrop-blur-md p-3 sm:p-6 text-[#FAF1E4]"
            role="dialog"
            aria-modal="true"
            aria-label={t("renderer.lightboxAria")}
            data-testid="plum-gallery-lightbox"
            onClick={(e) => {
              if (e.target === e.currentTarget) setLightboxOpen(false);
            }}
          >
            {/* Lightbox Top Bar */}
            <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="rounded-full border px-3 py-1 font-royal text-[10px] font-semibold uppercase tracking-[0.22em]"
                  style={{
                    borderColor: `${accentGold}66`,
                    backgroundColor: "rgba(42, 9, 24, 0.85)",
                    color: "#F6DCAA",
                  }}
                >
                  {formatGalleryCategoryLabel(activeItem.category, t)}
                </span>
                <span
                  className="font-royal text-xs font-semibold tabular-nums tracking-[0.2em]"
                  style={{ color: accentGold }}
                >
                  {counterText}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                data-testid="plum-lightbox-close-btn"
                aria-label={t("renderer.closeLightboxAria")}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DEC089]/65 bg-[#2A0918] px-3.5 py-1.5 font-royal text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FAF1E4] hover:bg-[#4B122B]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>{t("renderer.close")}</span>
              </button>
            </div>

            {/* Lightbox Stage */}
            <div className="relative mx-auto my-3 flex flex-1 w-full max-w-5xl items-center justify-center min-h-0">
              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    onSelectIndex((safeIdx - 1 + photos.length) % photos.length)
                  }
                  aria-label={t("renderer.prevLightboxAria")}
                  className="absolute left-1 sm:left-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-[#DEC089]/70 bg-[#250816]/90 text-[#FAF1E4] shadow-xl hover:bg-[#5B1330]"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              {!failedUrls[sanitizeAssetUrl(activeItem.url)] &&
              sanitizeAssetUrl(activeItem.url) ? (
                <img
                  src={cldUrl(sanitizeAssetUrl(activeItem.url), "f_auto,q_auto,w_1400")}
                  alt={
                    activeItem.caption ||
                    `${formatGalleryCategoryLabel(activeItem.category, t)} ${
                      safeIdx + 1
                    }`
                  }
                  onError={() => markBroken(sanitizeAssetUrl(activeItem.url))}
                  className="max-h-[65vh] sm:max-h-[72vh] w-auto max-w-full rounded-xl border object-contain shadow-2xl"
                  style={{ borderColor: `${accentGold}55` }}
                />
              ) : (
                <div className="flex h-64 w-full max-w-md flex-col items-center justify-center rounded-2xl border border-[#DEC089]/45 bg-[#250816] p-6 text-center">
                  <p className="font-royal text-xs uppercase tracking-[0.22em] text-[#DEC089]">
                    {formatGalleryCategoryLabel(activeItem.category, t)}
                  </p>
                  <p className="mt-2 font-editorial text-lg text-[#FAF1E4]">
                    {activeItem.caption || t("renderer.momentNum", { num: safeIdx + 1 })}
                  </p>
                </div>
              )}

              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={() => onSelectIndex((safeIdx + 1) % photos.length)}
                  aria-label={t("renderer.nextLightboxAria")}
                  className="absolute right-1 sm:right-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-[#DEC089]/70 bg-[#250816]/90 text-[#FAF1E4] shadow-xl hover:bg-[#5B1330]"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Lightbox Caption + Mini Strip */}
            <div className="mx-auto w-full max-w-4xl text-center space-y-2.5">
              {activeItem.caption && (
                <p className="font-editorial text-base sm:text-lg text-[#FAF1E4]">
                  {activeItem.caption}
                </p>
              )}
              {photos.length > 1 && (
                <div className="flex items-center justify-start sm:justify-center gap-2 overflow-x-auto py-1">
                  {photos.map((item, idx) => {
                    const cleanUrl = sanitizeAssetUrl(item.url);
                    const activeThumb = idx === safeIdx;
                    return (
                      <button
                        key={`lb-thumb-${cleanUrl}-${idx}`}
                        type="button"
                        onClick={() => onSelectIndex(idx)}
                        aria-label={t("renderer.jumpLightboxAria", { num: idx + 1 })}
                        className={`shrink-0 h-12 w-12 overflow-hidden rounded-lg border transition-all ${
                          activeThumb
                            ? "border-2 border-[#DEC089] opacity-100 scale-105"
                            : "border-[#DEC089]/30 opacity-55 hover:opacity-90"
                        }`}
                      >
                        {!failedUrls[cleanUrl] && cleanUrl ? (
                          <img
                            src={cldUrl(cleanUrl, "f_auto,q_auto,w_200")}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-[#320A1D] text-[10px]">
                            {idx + 1}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

/**
 * Art-Directed Luxury Digital Wedding Invitation Renderer.
 * Differentiates Basic (letterpress sheet), Premium (Vogue editorial spread), and Luxury (royal heritage folio)
 * across 6 bespoke collections without repetitive dashboard boxes or card clutter.
 */
export default function InvitationRenderer({
  template,
  content,
  packageTier,
  watermark = true,
  interactiveOpening = true,
  replayKey = 0,
  allowMusic = false,
  demoShowcase = true,
  heroSummaryMode = false,
  compact = false,
  audioUrl = "",
  designOverrides = null,
  weddingEndTime = "",
  timeZone = "",
  venueInstructions = "",
  showCountdown = true,
  showLoveStory = true,
  allowRsvp = false,
  allowGuestWishes = false,
  interactiveGuestActions = false,
  wishes = [],
  onSubmitRsvp,
  onSubmitWish,
  onExpandFullPreview,
}) {
  const { t } = useTranslation("invites");
  const resolvedTierCode = useMemo(() => {
    if (packageTier) return String(packageTier).toLowerCase();
    if (allowRsvp || allowGuestWishes) return "luxury";
    if (showLoveStory && showCountdown && template?.minPackageCode !== "basic") {
      return template?.minPackageCode || "premium";
    }
    return template?.minPackageCode || "basic";
  }, [packageTier, allowRsvp, allowGuestWishes, showLoveStory, showCountdown, template?.minPackageCode]);

  const tierSystem = resolveTierVisualSystem(resolvedTierCode);
  const layoutKey = template?.layoutKey || "floral-ivory-classic";
  const profile = resolveTemplateProfile(layoutKey);
  const animationStyle = template?.animationStyle || "classic";
  const isStarlightTheme = profile.isDark;
  const isPlumVelvet = layoutKey === "plum-velvet-envelope";
  const isPalaceHeroDark = layoutKey === "royal-palace-gates";
  const rendererRef = useRef(null);
  const [localReplayNonce, setLocalReplayNonce] = useState(0);
  const [activeGalleryIdx, setActiveGalleryIdx] = useState(0);
  const [failedPortraitUrls, setFailedPortraitUrls] = useState({});

  const markPortraitUrlBroken = (badUrl) => {
    if (!badUrl) return;
    setFailedPortraitUrls((prev) => (prev[badUrl] ? prev : { ...prev, [badUrl]: true }));
  };

  const [isOpened, setIsOpened] = useState(
    () => !interactiveOpening || checkInitialReducedMotion()
  );
  const [gatePhase, setGatePhase] = useState(
    () => (!interactiveOpening || checkInitialReducedMotion() ? "open" : "closed")
  );

  useEffect(() => {
    if (!interactiveOpening || checkInitialReducedMotion()) {
      setIsOpened(true);
      setGatePhase("open");
    } else {
      setIsOpened(false);
      setGatePhase("closed");
    }
  }, [interactiveOpening, replayKey, localReplayNonce, template?.slug]);

  const merged = useMemo(() => {
    const sample = template?.sampleContent || {};
    const source = content || sample || {};

    const primaryVenue = {
      venueName:
        source?.primaryVenue?.venueName ||
        sample?.primaryVenue?.venueName ||
        "The Heritage Courtyard",
      manualAddress:
        source?.primaryVenue?.manualAddress ||
        sample?.primaryVenue?.manualAddress ||
        t("renderer.defaultVenueAddressHint"),
      landmark:
        source?.primaryVenue?.landmark || sample?.primaryVenue?.landmark || "",
      mapUrl:
        source?.primaryVenue?.mapUrl || sample?.primaryVenue?.mapUrl || "",
    };

    const maxDemoEvents = resolvedTierCode === "basic" ? 2 : 4;
    const rawEvents =
      Array.isArray(source?.events) && source.events.length > 0
        ? source.events
        : demoShowcase
        ? buildDemoFallbackEvents(
            source?.weddingDate || sample?.weddingDate,
            primaryVenue,
            maxDemoEvents
          )
        : [];

    const resolvedBrideName = source?.brideName || sample?.brideName || "Ananya";
    const resolvedGroomName = source?.groomName || sample?.groomName || "Rohan";
    const explicitMonogram = String(source?.monogramInitials || "").trim();
    const sampleMonogram = String(sample?.monogramInitials || "").trim();

    const normalizePhotoSlot = (slot) => {
      const url = sanitizeAssetUrl(slot?.url || "");
      const focalX = Math.min(100, Math.max(0, Number(slot?.focalX ?? 50)));
      const focalY = Math.min(100, Math.max(0, Number(slot?.focalY ?? 50)));
      const zoom = Math.min(2.5, Math.max(1, Number(slot?.zoom ?? 1)));
      return { url, focalX, focalY, zoom };
    };

    const normalizeCrop = (crop) => ({
      focalX: Math.min(100, Math.max(0, Number(crop?.focalX ?? 50))),
      focalY: Math.min(100, Math.max(0, Number(crop?.focalY ?? 50))),
      zoom: Math.min(2.5, Math.max(1, Number(crop?.zoom ?? 1))),
    });

    return {
      brideName: resolvedBrideName,
      groomName: resolvedGroomName,
      brideBio:
        source?.brideBio ||
        (demoShowcase || !content ? sample?.brideBio : "") ||
        "",
      groomBio:
        source?.groomBio ||
        (demoShowcase || !content ? sample?.groomBio : "") ||
        "",
      monogramInitials:
        explicitMonogram ||
        ((demoShowcase || !content) && sampleMonogram) ||
        buildCoupleMonogram(resolvedGroomName, resolvedBrideName),
      headerBlessing:
        source?.headerBlessing ||
        sample?.headerBlessing ||
        "Together with our families",
      weddingDate: source?.weddingDate || sample?.weddingDate || "2026-12-14",
      weddingTime: source?.weddingTime || sample?.weddingTime || "7:30 PM",
      coverImageUrl: sanitizeAssetUrl(
        source?.coverImageUrl || sample?.coverImageUrl || ""
      ),
      coverPhotoCrop: normalizeCrop(source?.coverPhotoCrop || sample?.coverPhotoCrop),
      bridePhoto: normalizePhotoSlot(
        source?.bridePhoto?.url
          ? source.bridePhoto
          : sample?.bridePhoto?.url
          ? sample.bridePhoto
          : demoShowcase && isPlumVelvet
          ? { url: "/images/invites/royal-plum-bride-demo.jpg", focalX: 50, focalY: 20, zoom: 1 }
          : null
      ),
      groomPhoto: normalizePhotoSlot(
        source?.groomPhoto?.url
          ? source.groomPhoto
          : sample?.groomPhoto?.url
          ? sample.groomPhoto
          : demoShowcase && isPlumVelvet
          ? { url: "/images/invites/royal-plum-groom-demo.jpg", focalX: 50, focalY: 20, zoom: 1 }
          : null
      ),
      venuePhoto: normalizePhotoSlot(source?.venuePhoto || sample?.venuePhoto),
      backgroundPhoto: normalizePhotoSlot(
        source?.backgroundPhoto || sample?.backgroundPhoto
      ),
      coverHeadline:
        source?.coverHeadline ||
        sample?.coverHeadline ||
        "We Invite You To Celebrate Our Wedding",
      coverTagline: String(source?.coverTagline || sample?.coverTagline || "").trim(),
      sealCtaLabel: String(source?.sealCtaLabel || sample?.sealCtaLabel || "").trim(),
      formalInviteLabel: String(source?.formalInviteLabel || sample?.formalInviteLabel || "").trim(),
      weddingEndTime: weddingEndTime || source?.weddingEndTime || sample?.weddingEndTime || "",
      timeZone: timeZone || source?.timeZone || sample?.timeZone || "",
      venueInstructions:
        venueInstructions || source?.venueInstructions || sample?.venueInstructions || "",
      hostNames: source?.hostNames || sample?.hostNames || "",
      rsvpDetails: {
        contactName: source?.rsvpDetails?.contactName || sample?.rsvpDetails?.contactName || "",
        contactPhone: source?.rsvpDetails?.contactPhone || sample?.rsvpDetails?.contactPhone || "",
        contactEmail: source?.rsvpDetails?.contactEmail || sample?.rsvpDetails?.contactEmail || "",
        deadline: source?.rsvpDetails?.deadline || sample?.rsvpDetails?.deadline || "",
        note: source?.rsvpDetails?.note || sample?.rsvpDetails?.note || "",
      },
      customLabels:
        source?.customLabels && typeof source.customLabels === "object"
          ? source.customLabels
          : {},
      designStyle:
        source?.designStyle && typeof source.designStyle === "object"
          ? source.designStyle
          : {},
      loveStory: {
        title:
          source?.loveStory?.title ||
          sample?.loveStory?.title ||
          "Our Love Story",
        narrative:
          source?.loveStory?.narrative ||
          sample?.loveStory?.narrative ||
          (demoShowcase
            ? "From whispered conversations over evening chai to promising our forever beneath a canopy of marigolds and stars, every chapter has gently led us here."
            : ""),
      },
      familyDetails: {
        brideParents:
          source?.familyDetails?.brideParents ||
          (demoShowcase ? "Mrs. Kavita & Mr. Rajeshwar Sharma" : ""),
        brideFamilyNote:
          source?.familyDetails?.brideFamilyNote ||
          (demoShowcase ? "Warmly welcoming you from the bride's family" : ""),
        groomParents:
          source?.familyDetails?.groomParents ||
          (demoShowcase ? "Mrs. Sunita & Mr. Devraj Rathore" : ""),
        groomFamilyNote:
          source?.familyDetails?.groomFamilyNote ||
          (demoShowcase ? "Awaiting your gracious presence and blessings" : ""),
      },
      events: rawEvents,
      primaryVenue,
      gallery: Array.isArray(source?.gallery) ? source.gallery : [],
      personalMessage:
        source?.personalMessage ||
        (demoShowcase
          ? "Your blessings and warm presence mean more to us than any gift. Join us as we begin our forever."
          : ""),
      dressCodeNote:
        source?.dressCodeNote ||
        (!content ? sample?.dressCodeNote : "") ||
        "",
      specialNotes:
        source?.specialNotes ||
        (!content ? sample?.specialNotes : "") ||
        "",
      thankYouNote:
        source?.thankYouNote ||
        (!content ? sample?.thankYouNote : "") ||
        "",
      musicTrackKey: source?.music?.trackKey || "shehnai-soft",
    };
  }, [template, content, demoShowcase, resolvedTierCode, weddingEndTime, timeZone, venueInstructions]);

  const effectiveDesign = useMemo(
    () => ({
      ...(merged.designStyle || {}),
      ...(designOverrides || {}),
    }),
    [merged.designStyle, designOverrides]
  );

  const pickHex = (val, fallback) => {
    const raw = String(val || "").trim();
    return /^#[0-9A-Fa-f]{6}$/.test(raw) ? raw : fallback;
  };

  const customLabels = merged.customLabels || {};
  const coupleSeparator = String(customLabels.coupleSeparator || "").trim() || "&";

  const customInk = pickHex(effectiveDesign.inkText, "");
  const customGold = pickHex(effectiveDesign.accentGold, "");
  const resolvedSurfaceBg = pickHex(effectiveDesign.surfaceBg, profile.surfaceBg);

  const palette = {
    ivoryBg:
      resolvedSurfaceBg ||
      template?.designConfig?.palette?.ivoryBg ||
      profile.surfaceBg ||
      "#FBF8F2",
    champagneBg:
      template?.designConfig?.palette?.champagneBg || profile.secondaryBg || "#F4EDE2",
    primaryWine: pickHex(
      effectiveDesign.primaryWine,
      template?.designConfig?.palette?.primaryWine || "#6D2846"
    ),
    accentGold:
      customGold ||
      template?.designConfig?.palette?.accentGold ||
      "#C89D54",
    inkText:
      customInk || template?.designConfig?.palette?.inkText || "#2A1726",
  };

  const resolvedHeadingFont = effectiveDesign.headingFont;
  const headingFontClass =
    resolvedHeadingFont === "Cormorant Garamond"
      ? "font-editorial"
      : resolvedHeadingFont === "Playfair Display"
      ? "font-serif"
      : resolvedHeadingFont === "Cinzel"
      ? "font-royal"
      : resolvedHeadingFont === "Great Vibes"
      ? "font-script"
      : profile.displayFontClass || "font-editorial";

  const bodyFontClass =
    effectiveDesign.bodyFont === "Cormorant Garamond"
      ? "font-editorial"
      : effectiveDesign.bodyFont === "Playfair Display"
      ? "font-serif"
      : effectiveDesign.bodyFont === "DM Sans"
      ? "font-sans"
      : "";

  const fontScaleClass =
    effectiveDesign.fontSizeScale === "sm"
      ? "text-[13px]"
      : effectiveDesign.fontSizeScale === "lg"
      ? "text-[17px]"
      : "";

  const showTextureEffective =
    Boolean(tierSystem.showTexture) && effectiveDesign.showTexture !== false;
  const showCornerOrnamentsEffective =
    Boolean(tierSystem.showCornerOrnaments) && effectiveDesign.showCornerOrnaments !== false;
  const dividerStyleEffective = effectiveDesign.dividerStyle || "ornament";
  const borderStyleClass =
    effectiveDesign.borderStyle === "none"
      ? "border-0"
      : effectiveDesign.borderStyle === "double"
      ? "border-4 border-double"
      : "border";
  const backdropOpacityRatio = Number.isFinite(Number(effectiveDesign.backdropOpacity))
    ? Math.min(0.9, Math.max(0.1, Number(effectiveDesign.backdropOpacity) / 100))
    : 0.55;

  const accentGold = customGold || (isStarlightTheme ? "#EED29A" : palette.accentGold);
  const heroTextStyle = customInk
    ? { color: customInk }
    : isStarlightTheme || (isPalaceHeroDark && (tierSystem.showFullBleedHeroArt || merged.backgroundPhoto.url))
    ? { color: "#FAF4EB" }
    : { color: "#2A1726" };
  const bodyHeadingStyle = customInk
    ? { color: customInk }
    : isStarlightTheme
    ? { color: "#FAF4EB" }
    : { color: "#2A1726" };

  const renderSectionDivider = (dividerGold = accentGold) => {
    if (dividerStyleEffective === "minimal") return null;
    if (dividerStyleEffective === "hairline") {
      return (
        <div
          className="mx-auto my-3 h-px w-20 opacity-75"
          style={{ backgroundColor: dividerGold }}
          aria-hidden="true"
        />
      );
    }
    return (
      <SectionCrownDivider
        motifKind={profile.motifKind}
        tier={resolvedTierCode}
        accentGold={dividerGold}
        primaryWine={palette.primaryWine}
      />
    );
  };

  const [countdown, setCountdown] = useState(() =>
    computeCountdownParts(merged.weddingDate, merged.weddingTime)
  );
  const [copiedAddress, setCopiedAddress] = useState(false);

  useEffect(() => {
    setCountdown(computeCountdownParts(merged.weddingDate, merged.weddingTime));
    const interval = setInterval(() => {
      setCountdown(computeCountdownParts(merged.weddingDate, merged.weddingTime));
    }, 1000);
    return () => clearInterval(interval);
  }, [merged.weddingDate, merged.weddingTime]);

  const handleCopyAddress = async () => {
    const fullText = [
      merged.primaryVenue.venueName,
      merged.primaryVenue.manualAddress,
      merged.primaryVenue.landmark,
    ]
      .filter(Boolean)
      .join(", ");

    if (!fullText) return;
    try {
      await navigator.clipboard?.writeText(fullText);
      setCopiedAddress(true);
      setTimeout(() => setCopiedAddress(false), 2200);
    } catch {
      setCopiedAddress(false);
    }
  };

  const uploadedGalleryPhotos = merged.gallery.filter((item) =>
    Boolean(sanitizeAssetUrl(item?.url))
  );

  const validGalleryPhotos =
    uploadedGalleryPhotos.length > 0
      ? uploadedGalleryPhotos
      : demoShowcase && resolvedTierCode !== "basic"
      ? isPlumVelvet
        ? [
            {
              url: "/images/categories/photography.jpg",
              category: "couple",
              caption: "Nayan & Arushi — Courtyard Dance & Celebrations",
            },
            {
              url: "/images/hero/slide-1.jpg",
              category: "ceremony",
              caption: "Sacred Jaimala & Phere Blessings",
            },
            {
              url: "/images/categories/venues.jpg",
              category: "venue",
              caption: "Candlelit Floral Courtyard & Aisle",
            },
            {
              url: "/images/invites/royal-plum-bride-demo.jpg",
              category: "bride",
              caption: "Arushi's Bridal Couture Portrait",
              focalX: 50,
              focalY: 20,
            },
            {
              url: "/images/invites/royal-plum-groom-demo.jpg",
              category: "groom",
              caption: "Nayan's Heritage Sherwani Portrait",
              focalX: 50,
              focalY: 20,
            },
            {
              url: "/images/categories/mehndi.jpg",
              category: "ceremony",
              caption: "Arushi's Bridal Mehndi & Chooda",
            },
          ]
        : [
            {
              url: profile.artworkImage || "/images/invites/ivory-zari-art.jpg",
              caption: `${profile.collectionName} Atelier Foil`,
            },
            {
              url: "/images/hero/slide-1.jpg",
              caption: "Mandap & Venue Decor",
            },
            {
              url: "/images/hero/slide-3.jpg",
              caption: "Evening Celebration Lights",
            },
          ]
      : [];

  const stageClosedClass = !isOpened
    ? heroSummaryMode
      ? "h-[460px] overflow-hidden"
      : "h-[480px] sm:h-[540px] overflow-hidden"
    : "h-auto";

  const isEditorialLookbook = layoutKey === "editorial-monogram";
  const isRoyalPalace = layoutKey === "royal-palace-gates";
  const isFolioLeft = layoutKey === "botanical-envelope";
  const effectiveShowCountdown =
    resolvedTierCode !== "basic" && showCountdown && Boolean(countdown);
  const effectiveShowLoveStory =
    resolvedTierCode !== "basic" && showLoveStory && Boolean(merged.loveStory?.narrative);

  const outerRadiusClass = isEditorialLookbook ? "rounded-none" : "rounded-lg sm:rounded-xl";
  const showEditorialFrame = resolvedTierCode !== "basic";
  const safeMapUrl = resolveSafeMapUrl(merged.primaryVenue);
  const safeGalleryIndex =
    validGalleryPhotos.length > 0 ? activeGalleryIdx % validGalleryPhotos.length : 0;

  return (
    <div
      ref={rendererRef}
      className={`relative w-full overflow-hidden ${borderStyleClass} shadow-2xl transition-[height] duration-300 ${outerRadiusClass} ${stageClosedClass} ${bodyFontClass} ${fontScaleClass}`}
      style={{
        backgroundColor: resolvedSurfaceBg,
        color: customInk || (isStarlightTheme ? "#FAF4EB" : palette.inkText),
        borderColor:
          resolvedTierCode === "luxury"
            ? `${accentGold}BB`
            : `${accentGold}55`,
      }}
      data-testid="invitation-renderer"
      data-layout-key={layoutKey}
      data-package-tier={resolvedTierCode}
      data-opened={isOpened ? "true" : "false"}
    >
      {/* Subtle Texture Film for Premium & Luxury */}
      {showTextureEffective && (
        <InvitationTextureLayer
          patternKind={profile.patternKind}
          accentGold={accentGold}
          isDark={isStarlightTheme}
        />
      )}

      {/* Cinematic Opening Screen + Refined Music Dock */}
      {(interactiveOpening || (allowMusic && resolvedTierCode !== "basic")) && (
        <OpeningGateOverlay
          animationStyle={animationStyle}
          layoutKey={layoutKey}
          packageTier={resolvedTierCode}
          palette={palette}
          groomName={merged.groomName}
          brideName={merged.brideName}
          monogramInitials={merged.monogramInitials}
          headerBlessing={merged.headerBlessing}
          coverHeadline={merged.coverHeadline}
          coverTagline={merged.coverTagline}
          sealCtaLabel={merged.sealCtaLabel}
          formalInviteLabel={merged.formalInviteLabel}
          customLabels={customLabels}
          headingFontClass={headingFontClass}
          backgroundPhotoUrl={merged.backgroundPhoto?.url || ""}
          venueName={merged.primaryVenue?.venueName || ""}
          weddingDate={formatReadableDate(merged.weddingDate, t("renderer.saveTheDate"))}
          compact={Boolean(compact || heroSummaryMode)}
          replayKey={replayKey + localReplayNonce}
          audioUrl={audioUrl}
          musicTrackKey={merged.musicTrackKey}
          allowMusic={Boolean(allowMusic && resolvedTierCode !== "basic")}
          skipCover={!interactiveOpening}
          onOpenedChange={setIsOpened}
          onPhaseChange={setGatePhase}
        />
      )}

      {/* Watermark strictly overlaid when unpaid */}
      <WatermarkOverlay visible={Boolean(watermark)} compact={compact || heroSummaryMode} />

      <article className="relative z-10 flex flex-col">
        {/* ================================================================
            1. HERO & COUPLE INTRODUCTION
            ================================================================ */}
        <header
          className={`relative overflow-hidden ${
            heroSummaryMode
              ? "px-5 py-8 sm:px-8"
              : resolvedTierCode === "luxury"
              ? `px-5 pb-10 sm:px-10 sm:pb-12 ${
                  allowMusic ? "pt-14 sm:pt-16" : "pt-9 sm:pt-12"
                }`
              : resolvedTierCode === "premium"
              ? `px-5 pb-9 sm:px-10 sm:pb-11 ${
                  allowMusic ? "pt-14 sm:pt-16" : "pt-9 sm:pt-11"
                }`
              : "px-5 py-8 sm:px-10 sm:py-10"
          } ${
            effectiveDesign.textAlign === "left"
              ? "text-left"
              : effectiveDesign.textAlign === "center"
              ? "text-center"
              : isFolioLeft && resolvedTierCode === "premium"
              ? "text-left"
              : "text-center"
          }`}
          style={{
            borderBottom: `1px solid ${accentGold}38`,
          }}
        >
          {/* Full-Bleed Atmospheric Artwork or Custom Background Backdrop */}
          {(merged.backgroundPhoto?.url || tierSystem.showFullBleedHeroArt) && (
            <>
              {merged.backgroundPhoto?.url ? (
                <>
                  <img
                    src={cldUrl(merged.backgroundPhoto.url, "f_auto,q_auto,w_1200")}
                    alt=""
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                    style={{
                      objectPosition: `${merged.backgroundPhoto.focalX}% ${merged.backgroundPhoto.focalY}%`,
                      transform:
                        merged.backgroundPhoto.zoom > 1
                          ? `scale(${merged.backgroundPhoto.zoom})`
                          : undefined,
                      transformOrigin: `${merged.backgroundPhoto.focalX}% ${merged.backgroundPhoto.focalY}%`,
                    }}
                  />
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        isStarlightTheme || isPalaceHeroDark
                          ? `rgba(18, 7, 14, ${backdropOpacityRatio})`
                          : `rgba(252, 248, 242, ${backdropOpacityRatio})`,
                    }}
                  />
                </>
              ) : (
                <>
                  {profile.artworkImage && (
                    <img
                      src={profile.artworkImage}
                      alt=""
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                    />
                  )}
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{ background: profile.headerOverlay }}
                  />
                </>
              )}
            </>
          )}

          {/* Subtle Corner Architectural Flourishes */}
          {showCornerOrnamentsEffective && (
            <>
              <TemplateCornerOrnament
                motifKind={profile.motifKind}
                position="top-left"
                accentGold={accentGold}
                primaryWine={palette.primaryWine}
              />
              <TemplateCornerOrnament
                motifKind={profile.motifKind}
                position="top-right"
                accentGold={accentGold}
                primaryWine={palette.primaryWine}
              />
            </>
          )}

          {/* Inner hero typography stays hidden during gate closing/opening so zero duplicate names overlap */}
          <div
            className={`relative z-10 max-w-2xl mx-auto transition-all duration-500 ${
              interactiveOpening && gatePhase !== "open"
                ? "opacity-0 scale-[0.985] pointer-events-none"
                : "opacity-100 scale-100"
            }`}
          >
            {(merged.coverTagline || resolvedTierCode === "luxury") && (
              <p
                className="mb-3 font-royal text-[10px] font-semibold uppercase tracking-[0.36em] break-words"
                style={{
                  color:
                    isStarlightTheme || isPalaceHeroDark ? "#F3D79B" : palette.primaryWine,
                }}
              >
                {merged.coverTagline ||
                  t(`renderer.tagline.${layoutKey}`, { defaultValue: profile.taglinePrefix })}
              </p>
            )}

            <p
              className="text-[11px] font-semibold uppercase tracking-[0.28em] break-words"
              style={{
                color:
                  isStarlightTheme || (isPalaceHeroDark && tierSystem.showFullBleedHeroArt)
                    ? "#F0D59E"
                    : palette.primaryWine,
              }}
            >
              {merged.headerBlessing}
            </p>

            {/* Bespoke Monogram Seal */}
            {isPlumVelvet && (
              <div className="mt-3 -mb-2">
                <BotanicalWreathSpray accentGold={accentGold} />
              </div>
            )}
            <div
              className={`mt-5 flex items-center justify-center border font-royal font-semibold tracking-[0.12em] ${
                isFolioLeft && resolvedTierCode === "premium" ? "" : "mx-auto"
              } ${
                isEditorialLookbook
                  ? "h-12 w-12 rotate-45 text-xs"
                  : isRoyalPalace
                  ? "h-14 w-14 rounded-t-full rounded-b-sm text-sm"
                  : "h-14 w-14 rounded-full text-sm"
              }`}
              style={{
                borderColor: accentGold,
                backgroundColor:
                  isStarlightTheme || (isPalaceHeroDark && resolvedTierCode === "luxury")
                    ? "rgba(22,12,20,0.72)"
                    : "rgba(255,253,249,0.88)",
                color:
                  isStarlightTheme || (isPalaceHeroDark && resolvedTierCode === "luxury")
                    ? "#F6DCAA"
                    : palette.primaryWine,
              }}
            >
              <span className={isEditorialLookbook ? "-rotate-45" : ""}>
                {merged.monogramInitials}
              </span>
            </div>

            <h1
              className={`mt-6 ${headingFontClass} font-semibold tracking-tight leading-[1.2] sm:leading-[1.12] flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 sm:gap-x-4 sm:gap-y-2 break-words ${
                heroSummaryMode
                  ? "text-2xl sm:text-4xl"
                  : compact
                  ? "text-[26px] sm:text-3xl"
                  : resolvedTierCode === "luxury"
                  ? "text-[28px] sm:text-6xl"
                  : resolvedTierCode === "premium"
                  ? "text-[28px] sm:text-5xl"
                  : "text-[26px] sm:text-4xl"
              }`}
              style={heroTextStyle}
            >
              <span>{merged.groomName}</span>
              <span
                className="font-script text-[1.18em] leading-none font-normal inline-block pl-1 pr-2.5 sm:pl-1.5 sm:pr-3"
                style={{
                  color:
                    isStarlightTheme || (isPalaceHeroDark && tierSystem.showFullBleedHeroArt)
                      ? "#EED29A"
                      : accentGold,
                }}
              >
                {coupleSeparator}
              </span>
              <span>{merged.brideName}</span>
            </h1>

            {renderSectionDivider(
              isStarlightTheme || (isPalaceHeroDark && tierSystem.showFullBleedHeroArt)
                ? "#EED29A"
                : accentGold
            )}

            <p
              className="mt-2 font-editorial italic text-base sm:text-lg opacity-90 max-w-md mx-auto"
              style={heroTextStyle}
            >
              {merged.coverHeadline}
            </p>

            {/* Open Ruled Date & Time Lockup (No pill clutter) */}
            <div
              className="mt-6 inline-flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-y py-2 px-5 font-royal text-[11px] uppercase tracking-[0.22em]"
              style={{
                ...heroTextStyle,
                borderColor: `${accentGold}66`,
              }}
            >
              <span>{formatReadableDate(merged.weddingDate, t("renderer.saveTheDate"))}</span>
              {merged.weddingTime && (
                <>
                  <span style={{ color: accentGold }}>&bull;</span>
                  <span>
                    {merged.weddingTime}
                    {merged.weddingEndTime &&
                    !String(merged.weddingTime || "").includes(merged.weddingEndTime)
                      ? ` – ${merged.weddingEndTime}`
                      : ""}
                    {merged.timeZone ? ` ${String(merged.timeZone).split(" ")[0]}` : ""}
                  </span>
                </>
              )}
            </div>

            {/* 2. TYPED EDITORIAL COUNTDOWN LEDGER (Zero boxes!) */}
            {effectiveShowCountdown && (
              <div
                className={`mt-8 mx-auto max-w-md grid grid-cols-4 divide-x ${
                  resolvedTierCode === "luxury"
                    ? "py-3 px-2 backdrop-blur-sm border"
                    : "py-2"
                }`}
                style={{
                  borderColor: `${accentGold}55`,
                  ...(resolvedTierCode === "luxury"
                    ? {
                        backgroundColor:
                          isStarlightTheme || (isPalaceHeroDark && tierSystem.showFullBleedHeroArt)
                            ? "rgba(18, 10, 16, 0.40)"
                            : "rgba(255, 253, 249, 0.78)",
                      }
                    : {}),
                }}
                aria-label={t("renderer.countdownAria")}
              >
                {[
                  { key: "days", label: t("renderer.days"), value: countdown.days },
                  { key: "hours", label: t("renderer.hours"), value: countdown.hours },
                  { key: "mins", label: t("renderer.mins"), value: countdown.minutes },
                  { key: "secs", label: t("renderer.secs"), value: countdown.seconds },
                ].map((unit) => (
                  <div
                    key={unit.key}
                    className="text-center px-2"
                    style={{ borderColor: `${accentGold}35` }}
                  >
                    <div
                      className="font-editorial text-2xl sm:text-3xl font-semibold tabular-nums leading-none"
                      style={
                        isStarlightTheme || (isPalaceHeroDark && tierSystem.showFullBleedHeroArt)
                          ? { color: "#F6DCAA" }
                          : { color: palette.primaryWine }
                      }
                    >
                      {String(unit.value).padStart(2, "0")}
                    </div>
                    <div
                      className="mt-1.5 font-royal text-[8.5px] uppercase tracking-[0.22em] opacity-75"
                      style={heroTextStyle}
                    >
                      {unit.label}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </header>

        {/* Compact Hero Showcase Summary (Invites Page Above-the-Fold Preview) */}
        {isOpened && heroSummaryMode && (
          <section className="px-6 py-6 text-center space-y-4">
            <div>
              <p
                className="font-royal text-[10px] font-semibold uppercase tracking-[0.24em]"
                style={{ color: accentGold }}
              >
                {t("renderer.sacredCeremoniesCount", { count: merged.events.length })}
              </p>
              <p className="mt-1 font-editorial text-xl font-semibold" style={bodyHeadingStyle}>
                {merged.primaryVenue.venueName}
              </p>
              <p className="mt-0.5 text-xs opacity-75">
                {merged.primaryVenue.manualAddress}
              </p>
            </div>

            {onExpandFullPreview && (
              <button
                type="button"
                onClick={onExpandFullPreview}
                className="w-full rounded-full border py-2.5 px-5 font-royal text-[10px] font-semibold uppercase tracking-[0.24em] text-ivory shadow-sm transition-opacity hover:opacity-95"
                style={{
                  backgroundColor: isStarlightTheme ? "#C89B4D" : palette.primaryWine,
                  color: isStarlightTheme ? "#160F1D" : "#FCF8F0",
                  borderColor: accentGold,
                }}
              >
                {t("renderer.experienceFullInvitation")} &rarr;
              </button>
            )}
          </section>
        )}

        {/* ================================================================
            FULL INVITATION SUITE SECTIONS
            ================================================================ */}
        {isOpened && !heroSummaryMode && (
          <div className="animate-invite-reveal divide-y" style={{ borderColor: `${accentGold}26` }}>
            {/* 3. COUPLE PORTRAIT (Rendered cleanly when couple uploads their cover portrait) */}
            {merged.coverImageUrl && (
              <section className="px-6 py-8 sm:px-10" style={{ borderColor: `${accentGold}24` }}>
                <div
                  className={`mx-auto max-w-md overflow-hidden shadow-lg border ${getPortraitFrameClass(
                    profile.portraitShape
                  )}`}
                  style={{ borderColor: `${accentGold}66` }}
                >
                  <img
                    src={cldUrl(merged.coverImageUrl, "f_auto,q_auto,w_900")}
                    alt={`${merged.groomName} and ${merged.brideName} wedding portrait`}
                    decoding="async"
                    fetchPriority="high"
                    className={`w-full object-cover ${tierSystem.portraitAspectClass} ${
                      profile.portraitShape === "deckle-mat" ? "rounded-sm" : ""
                    }`}
                    style={{
                      objectPosition: `${merged.coverPhotoCrop.focalX}% ${merged.coverPhotoCrop.focalY}%`,
                      transform:
                        merged.coverPhotoCrop.zoom > 1
                          ? `scale(${merged.coverPhotoCrop.zoom})`
                          : undefined,
                      transformOrigin: `${merged.coverPhotoCrop.focalX}% ${merged.coverPhotoCrop.focalY}%`,
                    }}
                  />
                </div>
              </section>
            )}

            {/* 3A. WEDDING ANNOUNCEMENT & INVITATION MESSAGE */}
            {merged.personalMessage && (
              <section
                className="px-6 py-10 sm:px-12 text-center"
                data-testid="plum-announcement-section"
                style={{
                  borderColor: `${accentGold}24`,
                  background: isPlumVelvet
                    ? "radial-gradient(ellipse at 50% 50%, rgba(107,18,53,0.22) 0%, rgba(37,8,22,0) 75%)"
                    : isStarlightTheme
                    ? "rgba(255,244,224,0.025)"
                    : `${palette.champagneBg}45`,
                }}
              >
                <div className="mx-auto max-w-xl">
                  <p
                    className="font-royal text-[10px] font-semibold uppercase tracking-[0.32em] break-words"
                    style={{ color: accentGold }}
                  >
                    {merged.formalInviteLabel || t("renderer.formalInvitation")}
                  </p>
                  {renderSectionDivider()}
                  <p
                    className={`mt-4 font-editorial italic text-xl sm:text-2xl leading-relaxed ${
                      isStarlightTheme ? "text-[#FAF1E4]/95" : "opacity-90"
                    }`}
                  >
                    &ldquo;{merged.personalMessage}&rdquo;
                  </p>
                </div>
              </section>
            )}

            {/* 3B. BRIDE & GROOM PORTRAIT SHOWCASE (Royal Plum Velvet Royal Arch Showcase OR Premium/Luxury portraits) */}
            {resolvedTierCode !== "basic" &&
              (isPlumVelvet ||
                merged.bridePhoto.url ||
                merged.groomPhoto.url) && (
              <section
                className="px-6 py-10 sm:px-10"
                data-testid="renderer-couple-portraits"
                style={{ borderColor: `${accentGold}24` }}
              >
                {isPlumVelvet ? (
                  <div className="mx-auto max-w-2xl">
                    <div className="text-center mb-8">
                      <p
                        className="font-royal text-[10px] font-semibold uppercase tracking-[0.32em]"
                        style={{ color: accentGold }}
                      >
                        {customLabels.portraitsEyebrow || t("renderer.brideAndGroom")}
                      </p>
                      <h2
                        className={`mt-1.5 ${headingFontClass} text-2xl sm:text-3xl font-semibold`}
                        style={bodyHeadingStyle}
                      >
                        {customLabels.portraitsHeading || t("renderer.heartsUnited")}
                      </h2>
                    </div>

                    <div
                      className={`grid items-start gap-8 ${
                        compact
                          ? "grid-cols-1"
                          : "grid-cols-1 md:grid-cols-[1fr_auto_1fr] md:gap-5"
                      }`}
                    >
                      <RoyalPlumPortraitCard
                        roleLabel={customLabels.brideRoleLabel || t("renderer.theBride")}
                        personName={merged.brideName}
                        bio={merged.brideBio}
                        photoSlot={merged.bridePhoto}
                        accentGold={accentGold}
                        bodyHeadingStyle={bodyHeadingStyle}
                        isImageBroken={Boolean(failedPortraitUrls[merged.bridePhoto.url])}
                        onImageError={markPortraitUrlBroken}
                      />

                      <div
                        className={`${
                          compact ? "hidden" : "hidden md:flex"
                        } flex-col items-center justify-center self-center py-6`}
                        aria-hidden="true"
                      >
                        <div
                          className="h-10 w-px"
                          style={{ backgroundColor: `${accentGold}45` }}
                        />
                        <div
                          className="my-3 flex h-11 w-11 items-center justify-center rounded-full border font-script text-2xl"
                          style={{
                            borderColor: `${accentGold}75`,
                            color: accentGold,
                            backgroundColor: "rgba(37,8,22,0.86)",
                          }}
                        >
                          {coupleSeparator}
                        </div>
                        <div
                          className="h-10 w-px"
                          style={{ backgroundColor: `${accentGold}45` }}
                        />
                      </div>

                      <RoyalPlumPortraitCard
                        roleLabel={customLabels.groomRoleLabel || t("renderer.theGroom")}
                        personName={merged.groomName}
                        bio={merged.groomBio}
                        photoSlot={merged.groomPhoto}
                        accentGold={accentGold}
                        bodyHeadingStyle={bodyHeadingStyle}
                        isImageBroken={Boolean(failedPortraitUrls[merged.groomPhoto.url])}
                        onImageError={markPortraitUrlBroken}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="mx-auto max-w-xl">
                    <div className="text-center mb-6">
                      <p
                        className="font-royal text-[10px] font-semibold uppercase tracking-[0.3em]"
                        style={{ color: accentGold }}
                      >
                        {customLabels.portraitsEyebrow || t("renderer.brideAndGroom")}
                      </p>
                      {customLabels.portraitsHeading && (
                        <h2
                          className={`mt-1.5 ${headingFontClass} text-2xl sm:text-3xl font-semibold`}
                          style={bodyHeadingStyle}
                        >
                          {customLabels.portraitsHeading}
                        </h2>
                      )}
                    </div>
                    <div
                      className={`grid gap-6 ${
                        merged.bridePhoto.url && merged.groomPhoto.url
                          ? "grid-cols-1 sm:grid-cols-2"
                          : "grid-cols-1 max-w-xs mx-auto"
                      }`}
                    >
                      {merged.bridePhoto.url && (
                        <figure className="text-center space-y-2.5">
                          <div
                            className={`mx-auto max-w-[230px] aspect-[3/4] overflow-hidden shadow-md border ${getPortraitFrameClass(
                              profile.portraitShape
                            )}`}
                            style={{ borderColor: `${accentGold}66` }}
                          >
                            <img
                              src={cldUrl(merged.bridePhoto.url, "f_auto,q_auto,w_600")}
                              alt={`${merged.brideName} portrait`}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover"
                              style={{
                                objectPosition: `${merged.bridePhoto.focalX}% ${merged.bridePhoto.focalY}%`,
                                transform:
                                  merged.bridePhoto.zoom > 1
                                    ? `scale(${merged.bridePhoto.zoom})`
                                    : undefined,
                                transformOrigin: `${merged.bridePhoto.focalX}% ${merged.bridePhoto.focalY}%`,
                              }}
                            />
                          </div>
                          <figcaption className="space-y-1">
                            <p
                              className="font-royal text-[10px] uppercase tracking-[0.22em]"
                              style={{ color: accentGold }}
                            >
                              {customLabels.brideRoleLabel || t("renderer.theBride")}
                            </p>
                            <p
                              className={`font-editorial text-xl font-semibold ${headingFontClass}`}
                              style={bodyHeadingStyle}
                            >
                              {merged.brideName}
                            </p>
                            {merged.brideBio && (
                              <p className="mx-auto max-w-[250px] text-xs leading-relaxed opacity-80">
                                {merged.brideBio}
                              </p>
                            )}
                          </figcaption>
                        </figure>
                      )}

                      {merged.groomPhoto.url && (
                        <figure className="text-center space-y-2.5">
                          <div
                            className={`mx-auto max-w-[230px] aspect-[3/4] overflow-hidden shadow-md border ${getPortraitFrameClass(
                              profile.portraitShape
                            )}`}
                            style={{ borderColor: `${accentGold}66` }}
                          >
                            <img
                              src={cldUrl(merged.groomPhoto.url, "f_auto,q_auto,w_600")}
                              alt={`${merged.groomName} portrait`}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover"
                              style={{
                                objectPosition: `${merged.groomPhoto.focalX}% ${merged.groomPhoto.focalY}%`,
                                transform:
                                  merged.groomPhoto.zoom > 1
                                    ? `scale(${merged.groomPhoto.zoom})`
                                    : undefined,
                                transformOrigin: `${merged.groomPhoto.focalX}% ${merged.groomPhoto.focalY}%`,
                              }}
                            />
                          </div>
                          <figcaption className="space-y-1">
                            <p
                              className="font-royal text-[10px] uppercase tracking-[0.22em]"
                              style={{ color: accentGold }}
                            >
                              {customLabels.groomRoleLabel || t("renderer.theGroom")}
                            </p>
                            <p
                              className={`font-editorial text-xl font-semibold ${headingFontClass}`}
                              style={bodyHeadingStyle}
                            >
                              {merged.groomName}
                            </p>
                            {merged.groomBio && (
                              <p className="mx-auto max-w-[250px] text-xs leading-relaxed opacity-80">
                                {merged.groomBio}
                              </p>
                            )}
                          </figcaption>
                        </figure>
                      )}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* 4. EDITORIAL LOVE STORY WITH DROP CAP (Premium & Luxury) */}
            {effectiveShowLoveStory && (
              <section
                className="px-6 py-8 sm:px-10"
                style={{ borderColor: `${accentGold}24` }}
              >
                <div className="mx-auto max-w-xl">
                  <div
                    className={
                      effectiveDesign.textAlign === "left" ||
                      (effectiveDesign.textAlign !== "center" && isFolioLeft)
                        ? "text-left"
                        : "text-center"
                    }
                  >
                    <p
                      className="font-royal text-[10px] font-semibold uppercase tracking-[0.3em]"
                      style={{ color: accentGold }}
                    >
                      {customLabels.loveStoryEyebrow || t("renderer.ourChapter")}
                    </p>
                    <h2
                      className={`mt-1.5 ${headingFontClass} text-3xl sm:text-4xl font-semibold`}
                      style={bodyHeadingStyle}
                    >
                      {merged.loveStory.title || t("renderer.defaultLoveStoryTitle")}
                    </h2>
                  </div>

                  <p
                    className={`mt-5 leading-relaxed opacity-90 text-left ${
                      resolvedTierCode === "luxury"
                        ? "font-editorial text-lg sm:text-xl"
                        : "text-sm sm:text-base"
                    } ${
                      tierSystem.allowDropCapStory
                        ? "first-letter:float-left first-letter:mr-2 first-letter:mt-0.5 first-letter:font-editorial first-letter:text-5xl first-letter:font-bold first-letter:leading-[0.82]"
                        : ""
                    }`}
                  >
                    {merged.loveStory.narrative}
                  </p>
                </div>
              </section>
            )}

            {/* 5. FAMILY BLESSINGS DIPTYCH (Hairline Split — Zero Card Boxes) */}
            {(merged.familyDetails?.brideParents ||
              merged.familyDetails?.groomParents ||
              merged.hostNames) && (
              <section
                className="px-6 py-10 sm:px-12"
                style={{ borderColor: `${accentGold}24` }}
              >
                <p
                  className="text-center font-royal text-[10px] font-semibold uppercase tracking-[0.3em] mb-7"
                  style={{ color: accentGold }}
                >
                  {customLabels.familyHeading ||
                    (resolvedTierCode === "luxury"
                      ? t("renderer.elderBlessings")
                      : t("renderer.familyLove"))}
                </p>

                {merged.hostNames && (
                  <p
                    className={`mb-6 text-center ${headingFontClass} text-lg sm:text-xl font-medium opacity-90`}
                    style={bodyHeadingStyle}
                  >
                    {merged.hostNames}
                  </p>
                )}

                {(merged.familyDetails?.brideParents ||
                  merged.familyDetails?.groomParents) && (
                <div
                  className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x max-w-2xl mx-auto"
                  style={{ borderColor: `${accentGold}40` }}
                >
                  {merged.familyDetails.groomParents && (
                    <div
                      className="pb-5 sm:pb-0 sm:pr-7 text-center"
                      style={{ borderColor: `${accentGold}40` }}
                    >
                      <p
                        className="font-royal text-[9.5px] uppercase tracking-[0.26em] opacity-75"
                        style={{ color: accentGold }}
                      >
                        {customLabels.groomFamilyLabel || t("renderer.groomSide")}
                      </p>
                      <p className={`mt-2 ${headingFontClass} text-xl font-semibold`} style={bodyHeadingStyle}>
                        {merged.familyDetails.groomParents}
                      </p>
                      {merged.familyDetails.groomFamilyNote && (
                        <p className="mt-1.5 text-xs italic opacity-75">
                          {merged.familyDetails.groomFamilyNote}
                        </p>
                      )}
                    </div>
                  )}
                  {merged.familyDetails.brideParents && (
                    <div
                      className="pt-5 sm:pt-0 sm:pl-7 text-center"
                      style={{ borderColor: `${accentGold}40` }}
                    >
                      <p
                        className="font-royal text-[9.5px] uppercase tracking-[0.26em] opacity-75"
                        style={{ color: accentGold }}
                      >
                        {customLabels.brideFamilyLabel || t("renderer.brideSide")}
                      </p>
                      <p className={`mt-2 ${headingFontClass} text-xl font-semibold`} style={bodyHeadingStyle}>
                        {merged.familyDetails.brideParents}
                      </p>
                      {merged.familyDetails.brideFamilyNote && (
                        <p className="mt-1.5 text-xs italic opacity-75">
                          {merged.familyDetails.brideFamilyNote}
                        </p>
                      )}
                    </div>
                  )}
                </div>
                )}
              </section>
            )}

            {/* 6. CEREMONY TIMELINE — Structurally Unique Across Basic / Premium / Luxury */}
            {merged.events.length > 0 && (
              <section
                className="px-6 py-11 sm:px-12"
                data-ceremony-layout={tierSystem.ceremonyLayout}
                style={{
                  borderColor: `${accentGold}24`,
                  backgroundColor:
                    resolvedTierCode === "luxury"
                      ? isStarlightTheme
                        ? "rgba(255,244,224,0.03)"
                        : `${palette.champagneBg}55`
                      : "transparent",
                }}
              >
                <div className="text-center mb-8">
                  <p
                    className="font-royal text-[10px] font-semibold uppercase tracking-[0.3em]"
                    style={{ color: accentGold }}
                  >
                    {customLabels.eventsEyebrow ||
                      (resolvedTierCode === "luxury"
                        ? t("renderer.chronicleLuxury")
                        : resolvedTierCode === "premium"
                        ? t("renderer.chroniclePremium")
                        : t("renderer.chronicleBasic"))}
                  </p>
                  <h2
                    className={`mt-1.5 ${headingFontClass} text-3xl sm:text-4xl font-semibold`}
                    style={bodyHeadingStyle}
                  >
                    {customLabels.eventsHeading ||
                      (resolvedTierCode === "luxury"
                        ? t("renderer.ceremoniesTitleLuxury")
                        : t("renderer.ceremoniesTitleDefault"))}
                  </h2>
                  {isPlumVelvet && (
                    <p className="mt-2 mx-auto max-w-md text-xs sm:text-sm opacity-80">
                      {t(
                        merged.events.length === 1
                          ? "renderer.celebrationChapterSingular"
                          : "renderer.celebrationChapterPlural",
                        { count: merged.events.length }
                      )}{" "}
                      &bull; {formatReadableDate(merged.weddingDate, t("renderer.saveTheDate"))}
                      {merged.primaryVenue?.venueName && (
                        <>
                          {" "}
                          &bull; {merged.primaryVenue.venueName}
                        </>
                      )}
                    </p>
                  )}
                  {renderSectionDivider()}
                </div>

                {/* BASIC (₹299): Clean Centered Ruled Stationery Ledger */}
                {tierSystem.ceremonyLayout === "classic-ledger" && (
                  <div
                    className="mx-auto max-w-lg divide-y"
                    style={{ borderColor: `${accentGold}40` }}
                  >
                    {merged.events.map((eventItem, idx) => {
                      const timeSpan = [eventItem.time, eventItem.endTime]
                        .filter(Boolean)
                        .join(" – ");
                      const { heading: evHeading, eyebrowType } = resolveEventDisplay(
                        eventItem,
                        t("renderer.defaultCeremony")
                      );
                      return (
                        <div
                          key={eventItem.id || `${eventItem.type}-${idx}`}
                          className="py-5 text-center"
                          style={{ borderColor: `${accentGold}35` }}
                        >
                          <span
                            className="font-royal text-[10px] uppercase tracking-[0.28em]"
                            style={{ color: accentGold }}
                          >
                            {toRomanNumeral(idx)}
                            {eyebrowType ? `. ${eyebrowType}` : ""}
                          </span>
                          <h3
                            className={`mt-1 ${headingFontClass} text-2xl font-semibold`}
                            style={bodyHeadingStyle}
                          >
                            {evHeading}
                          </h3>
                          <p className="mt-1.5 text-xs tracking-wide opacity-80">
                            {[eventItem.date, timeSpan, eventItem.venueName]
                              .filter(Boolean)
                              .join("  ·  ")}
                          </p>
                          {eventItem.manualAddress && (
                            <p className="mt-1 text-[11px] opacity-70">{eventItem.manualAddress}</p>
                          )}
                          {eventItem.description && (
                            <p className="mt-1.5 mx-auto max-w-md text-xs italic opacity-75">
                              {eventItem.description}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* PREMIUM (₹499): Editorial Vertical Gold Rail & Chapter Spread */}
                {tierSystem.ceremonyLayout === "editorial-chapters" && (
                  <div
                    className="mx-auto max-w-xl border-l pl-6 sm:pl-8 space-y-7"
                    style={{ borderColor: `${accentGold}75` }}
                  >
                    {merged.events.map((eventItem, idx) => {
                      const timeSpan = [eventItem.time, eventItem.endTime]
                        .filter(Boolean)
                        .join(" – ");
                      const { heading: evHeading, eyebrowType } = resolveEventDisplay(
                        eventItem,
                        t("renderer.defaultCeremony")
                      );
                      return (
                        <div
                          key={eventItem.id || `${eventItem.type}-${idx}`}
                          className="relative pb-6 border-b last:border-b-0 last:pb-0 text-left"
                          style={{ borderColor: `${accentGold}30` }}
                        >
                          <span
                            className="absolute -left-[29px] sm:-left-[37px] top-1.5 h-2.5 w-2.5 rounded-full border-2"
                            style={{
                              borderColor: palette.primaryWine,
                              backgroundColor: isStarlightTheme ? "#120D1A" : resolvedSurfaceBg,
                            }}
                            aria-hidden="true"
                          />
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span
                              className="font-royal text-[10px] font-semibold uppercase tracking-[0.26em]"
                              style={{ color: accentGold }}
                            >
                              0{idx + 1}
                              {eyebrowType ? ` — ${eyebrowType}` : ""}
                            </span>
                            <span className="text-xs font-medium opacity-75">
                              {[eventItem.date, timeSpan].filter(Boolean).join(" • ")}
                            </span>
                          </div>
                          <h3
                            className={`mt-1.5 ${headingFontClass} text-2xl font-semibold`}
                            style={bodyHeadingStyle}
                          >
                            {evHeading}
                          </h3>
                          <p className="mt-1.5 text-xs opacity-80">
                            {[
                              eventItem.venueName,
                              eventItem.dressCode
                                ? t("renderer.attireLabel", { dressCode: eventItem.dressCode })
                                : "",
                            ]
                              .filter(Boolean)
                              .join("  •  ")}
                          </p>
                          {eventItem.manualAddress && (
                            <p className="mt-1 text-[11px] opacity-70">{eventItem.manualAddress}</p>
                          )}
                          {eventItem.description && (
                            <p className="mt-1.5 text-xs italic opacity-75">
                              {eventItem.description}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* LUXURY (₹699): Royal Procession Chapters (Full Hierarchy Spread) */}
                {tierSystem.ceremonyLayout === "royal-procession" && (
                  <div
                    className="mx-auto max-w-2xl divide-y"
                    style={{ borderColor: `${accentGold}45` }}
                  >
                    {merged.events.map((eventItem, idx) => {
                      const timeSpan = [eventItem.time, eventItem.endTime]
                        .filter(Boolean)
                        .join(" – ");
                      const { heading: evHeading, eyebrowType } = resolveEventDisplay(
                        eventItem,
                        t("renderer.defaultCeremony")
                      );
                      return (
                        <div
                          key={eventItem.id || `${eventItem.type}-${idx}`}
                          className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6 items-baseline text-left"
                          style={{ borderColor: `${accentGold}35` }}
                        >
                          <div className="sm:col-span-4">
                            <p
                              className="font-royal text-xs font-semibold uppercase tracking-[0.24em]"
                              style={{ color: accentGold }}
                            >
                              {toRomanNumeral(idx)}
                              {eyebrowType ? `. ${eyebrowType}` : "."}
                            </p>
                            <p className="mt-1 text-xs opacity-75">
                              {[eventItem.date, timeSpan].filter(Boolean).join(" • ")}
                            </p>
                          </div>

                          <div className="sm:col-span-8">
                            <h3
                              className={`${headingFontClass} text-2xl sm:text-3xl font-semibold leading-snug`}
                              style={bodyHeadingStyle}
                            >
                              {evHeading}
                            </h3>
                            <div className="mt-2 space-y-0.5 text-xs opacity-85">
                              {eventItem.venueName && <p>{eventItem.venueName}</p>}
                              {eventItem.manualAddress && (
                                <p className="opacity-75">{eventItem.manualAddress}</p>
                              )}
                              {eventItem.dressCode && (
                                <p className="italic" style={{ color: accentGold }}>
                                  {t("renderer.attireLabel", { dressCode: eventItem.dressCode })}
                                </p>
                              )}
                              {eventItem.description && (
                                <p className="pt-1 italic opacity-80">{eventItem.description}</p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* 7. VENUE PAVILION & MANUAL ADDRESS */}
            <section className="px-6 py-11 sm:px-12" style={{ borderColor: `${accentGold}24` }}>
              <div className="mx-auto max-w-lg text-center">
                <p
                  className="font-royal text-[10px] font-semibold uppercase tracking-[0.3em]"
                  style={{ color: accentGold }}
                >
                  {customLabels.venueEyebrow || t("renderer.celebrationVenue")}
                </p>
                <h3
                  className={`mt-2 ${headingFontClass} text-2xl sm:text-3xl font-semibold`}
                  style={bodyHeadingStyle}
                >
                  {merged.primaryVenue.venueName}
                </h3>
                <p className="mt-2 text-sm opacity-85 leading-relaxed">
                  {merged.primaryVenue.manualAddress}
                </p>
                {merged.primaryVenue.landmark && (
                  <p className="mt-1.5 text-xs opacity-70">
                    {t("renderer.nearLandmark", { landmark: merged.primaryVenue.landmark })}
                  </p>
                )}
                {merged.venueInstructions && (
                  <p className="mt-1.5 text-xs italic opacity-75">
                    {merged.venueInstructions}
                  </p>
                )}

                {resolvedTierCode !== "basic" && merged.venuePhoto.url && (
                  <div
                    className="mt-5 mx-auto max-w-md aspect-[16/9] overflow-hidden rounded-xl border shadow-md"
                    data-testid="renderer-venue-photo"
                    style={{ borderColor: `${accentGold}55` }}
                  >
                    <img
                      src={cldUrl(merged.venuePhoto.url, "f_auto,q_auto,w_900")}
                      alt={`${merged.primaryVenue.venueName} wedding venue`}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                      style={{
                        objectPosition: `${merged.venuePhoto.focalX}% ${merged.venuePhoto.focalY}%`,
                        transform:
                          merged.venuePhoto.zoom > 1
                            ? `scale(${merged.venuePhoto.zoom})`
                            : undefined,
                        transformOrigin: `${merged.venuePhoto.focalX}% ${merged.venuePhoto.focalY}%`,
                      }}
                    />
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleCopyAddress}
                    className="inline-flex items-center gap-1.5 rounded-full border px-5 py-2 font-royal text-[10px] font-semibold uppercase tracking-[0.2em] transition-colors hover:opacity-85"
                    style={{
                      borderColor: accentGold,
                      color: isStarlightTheme ? "#F6DCAA" : palette.primaryWine,
                    }}
                  >
                    {copiedAddress ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                        <span>{t("renderer.addressCopied")}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{customLabels.copyAddressLabel || t("renderer.copyAddress")}</span>
                      </>
                    )}
                  </button>

                  {safeMapUrl && (isPlumVelvet || Boolean(merged.primaryVenue.mapUrl)) && (
                    <a
                      href={safeMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="venue-google-maps-link"
                      className="inline-flex items-center gap-1.5 rounded-full border px-5 py-2 font-royal text-[10px] font-semibold uppercase tracking-[0.2em] transition-colors hover:opacity-90"
                      style={{
                        borderColor: accentGold,
                        backgroundColor: isStarlightTheme
                          ? "rgba(222, 192, 137, 0.14)"
                          : `${palette.primaryWine}12`,
                        color: isStarlightTheme ? "#FAF1E4" : palette.primaryWine,
                      }}
                    >
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{customLabels.mapButtonLabel || t("renderer.openGoogleMaps")}</span>
                      <ExternalLink className="w-3 h-3 opacity-80" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </section>

            {/* 8. PHOTO GALLERY SALON */}
            {validGalleryPhotos.length > 0 && (
              <section
                className="px-6 py-11 sm:px-12"
                data-gallery-layout={tierSystem.galleryLayout}
                style={{ borderColor: `${accentGold}24` }}
              >
                <div className="text-center mb-6">
                  <p
                    className="font-royal text-[10px] font-semibold uppercase tracking-[0.3em]"
                    style={{ color: accentGold }}
                  >
                    {customLabels.galleryEyebrow || t("renderer.capturedMoments")}
                  </p>
                  <h2
                    className={`mt-1 ${headingFontClass} text-3xl font-semibold`}
                    style={bodyHeadingStyle}
                  >
                    {customLabels.galleryHeading || t("renderer.coupleGallery")}
                  </h2>
                </div>
                {isPlumVelvet ? (
                  <PlumGalleryShowcase
                    photos={validGalleryPhotos}
                    activeIndex={safeGalleryIndex}
                    onSelectIndex={setActiveGalleryIdx}
                    accentGold={accentGold}
                  />
                ) : (
                  <div
                    className={`grid gap-3.5 max-w-2xl mx-auto ${
                      tierSystem.galleryLayout === "minimal-strip"
                        ? "grid-cols-2"
                        : "grid-cols-2 sm:grid-cols-3"
                    }`}
                  >
                    {validGalleryPhotos.map((item, index) => {
                      const isFeaturedEditorial =
                        tierSystem.galleryLayout === "editorial-mosaic" && index === 0;
                      const isArchSalon = tierSystem.galleryLayout === "arch-salon";

                      const fx = Math.min(100, Math.max(0, Number(item.focalX ?? 50)));
                      const fy = Math.min(100, Math.max(0, Number(item.focalY ?? 50)));
                      const zm = Math.min(2.5, Math.max(1, Number(item.zoom ?? 1)));

                      return (
                        <figure
                          key={`${item.url}-${index}`}
                          className={`overflow-hidden border flex flex-col ${
                            isFeaturedEditorial
                              ? "col-span-2 aspect-[16/9]"
                              : isArchSalon
                              ? getPortraitFrameClass(profile.portraitShape)
                              : "rounded-sm"
                          }`}
                          style={{ borderColor: `${accentGold}55` }}
                        >
                          <div
                            className={`overflow-hidden w-full ${
                              isFeaturedEditorial ? "h-full" : "h-36 sm:h-44"
                            }`}
                          >
                            <img
                              src={cldUrl(sanitizeAssetUrl(item.url), "f_auto,q_auto,w_600")}
                              alt={item.caption || `Couple memory ${index + 1}`}
                              className="h-full w-full object-cover"
                              style={{
                                objectPosition: `${fx}% ${fy}%`,
                                transform: zm > 1 ? `scale(${zm})` : undefined,
                                transformOrigin: `${fx}% ${fy}%`,
                              }}
                              loading="lazy"
                              decoding="async"
                            />
                          </div>
                          {item.caption && !isFeaturedEditorial && (
                            <figcaption className="px-2 py-1 text-[10px] text-center opacity-80 truncate">
                              {item.caption}
                            </figcaption>
                          )}
                        </figure>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* 8B. DRESS CODE & SPECIAL NOTES (Royal Plum Velvet & Custom Attire Notes) */}
            {(isPlumVelvet || merged.dressCodeNote || merged.specialNotes) &&
              (merged.dressCodeNote ||
                merged.specialNotes ||
                merged.events.some((e) => e.dressCode)) && (
                <section
                  className="px-6 py-10 sm:px-12"
                  data-testid="dress-code-notes-section"
                  style={{ borderColor: `${accentGold}24` }}
                >
                  <div
                    className="mx-auto max-w-xl rounded-2xl border p-6 sm:p-7 text-center"
                    style={{
                      borderColor: `${accentGold}55`,
                      backgroundColor: isStarlightTheme
                        ? "rgba(75, 18, 43, 0.34)"
                        : `${palette.champagneBg}75`,
                    }}
                  >
                    <p
                      className="font-royal text-[10px] font-semibold uppercase tracking-[0.3em] inline-flex items-center gap-1.5"
                      style={{ color: accentGold }}
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{customLabels.notesEyebrow || t("renderer.attireSpecialNotes")}</span>
                    </p>
                    <h3
                      className={`mt-1.5 ${headingFontClass} text-2xl sm:text-3xl font-semibold`}
                      style={bodyHeadingStyle}
                    >
                      {customLabels.notesHeading || t("renderer.dressCodeHospitality")}
                    </h3>
                    {merged.dressCodeNote && (
                      <p className="mt-3 text-sm font-medium leading-relaxed opacity-95">
                        {merged.dressCodeNote}
                      </p>
                    )}
                    {merged.specialNotes && (
                      <p className="mt-2.5 text-xs sm:text-sm leading-relaxed opacity-80">
                        {merged.specialNotes}
                      </p>
                    )}
                    {!merged.dressCodeNote &&
                      merged.events.some((e) => e.dressCode) && (
                        <p className="mt-3 text-xs sm:text-sm leading-relaxed opacity-85">
                          {merged.events
                            .filter((e) => e.dressCode)
                            .map((e) => {
                              const { heading: evName } = resolveEventDisplay(
                                e,
                                t("renderer.defaultCeremony")
                              );
                              return `${evName}: ${e.dressCode}`;
                            })
                            .join("  •  ")}
                        </p>
                      )}
                  </div>
                </section>
              )}

            {/* 8C. HOST RSVP & HOSPITALITY CONTACT DETAILS */}
            {(merged.rsvpDetails?.contactName ||
              merged.rsvpDetails?.contactPhone ||
              merged.rsvpDetails?.contactEmail ||
              merged.rsvpDetails?.deadline ||
              merged.rsvpDetails?.note) && (
              <section
                className="px-6 py-8 sm:px-12 text-center"
                data-testid="renderer-rsvp-contact-section"
                style={{ borderColor: `${accentGold}24` }}
              >
                <div className="mx-auto max-w-lg space-y-2">
                  <p
                    className="font-royal text-[10px] font-semibold uppercase tracking-[0.3em]"
                    style={{ color: accentGold }}
                  >
                    {customLabels.rsvpEyebrow || t("guestInteractions.rsvpEyebrow")}
                  </p>
                  {merged.rsvpDetails.deadline && (
                    <p className="text-xs font-semibold uppercase tracking-wider opacity-85">
                      {t("renderer.rsvpDeadlineLabel", {
                        defaultValue: "Kindly reply by",
                      })}{" "}
                      {merged.rsvpDetails.deadline}
                    </p>
                  )}
                  {(merged.rsvpDetails.contactName ||
                    merged.rsvpDetails.contactPhone ||
                    merged.rsvpDetails.contactEmail) && (
                    <p className="text-xs sm:text-sm opacity-90">
                      {[
                        merged.rsvpDetails.contactName,
                        merged.rsvpDetails.contactPhone,
                        merged.rsvpDetails.contactEmail,
                      ]
                        .filter(Boolean)
                        .join("  ·  ")}
                    </p>
                  )}
                  {merged.rsvpDetails.note && (
                    <p className="text-xs italic opacity-75">{merged.rsvpDetails.note}</p>
                  )}
                </div>
              </section>
            )}

            {/* 9. LUXURY RSVP & WISHES SALON */}
            <LuxuryGuestInteractions
              allowRsvp={allowRsvp}
              allowGuestWishes={allowGuestWishes}
              rsvpEnabled={Boolean(content?.rsvpEnabled)}
              guestWishesEnabled={Boolean(content?.guestWishesEnabled)}
              interactiveGuestActions={interactiveGuestActions}
              isStarlightTheme={isStarlightTheme}
              palette={palette}
              customLabels={customLabels}
              headingFontClass={headingFontClass}
              inkText={customInk}
              wishes={wishes}
              onSubmitRsvp={onSubmitRsvp}
              onSubmitWish={onSubmitWish}
            />

            {/* 10. FINAL THANK-YOU SCREEN & CLOSING BLESSING FOOTER */}
            {(merged.personalMessage ||
              merged.thankYouNote ||
              isPlumVelvet ||
              customLabels.footerSignature ||
              interactiveOpening) && (
              <footer
                className={`px-6 sm:px-12 text-center ${
                  isPlumVelvet && watermark ? "pt-12 pb-20 sm:pb-24" : "py-12"
                }`}
                data-testid="invitation-thank-you-footer"
                style={{ borderColor: `${accentGold}24` }}
              >
                {isPlumVelvet ? (
                  <BotanicalWreathSpray accentGold={accentGold} />
                ) : (
                  renderSectionDivider()
                )}
                {(customLabels.footerEyebrow || isPlumVelvet) && (
                  <p
                    className="mt-2 font-royal text-[10px] font-semibold uppercase tracking-[0.34em]"
                    style={{ color: accentGold }}
                  >
                    {customLabels.footerEyebrow || t("renderer.endlessGratitude")}
                  </p>
                )}
                {(merged.thankYouNote || isPlumVelvet) && (
                  <p className="mt-4 mx-auto max-w-lg font-editorial italic text-xl sm:text-2xl leading-relaxed opacity-90">
                    &ldquo;
                    {merged.thankYouNote || t("renderer.defaultThankYouNote")}
                    &rdquo;
                  </p>
                )}
                <p
                  className={`mt-4 font-script text-2xl sm:text-3xl ${
                    customLabels.footerSignature
                      ? ""
                      : isPlumVelvet
                      ? "flex flex-wrap items-center justify-center gap-x-2"
                      : ""
                  }`}
                  style={{ color: accentGold }}
                >
                  {customLabels.footerSignature ? (
                    <span>{customLabels.footerSignature}</span>
                  ) : isPlumVelvet ? (
                    <>
                      <span>{merged.groomName}</span>
                      <span className="inline-block pl-0.5 pr-1.5">{coupleSeparator}</span>
                      <span>{merged.brideName}</span>
                    </>
                  ) : (
                    <>
                      {merged.groomName} {coupleSeparator} {merged.brideName}
                    </>
                  )}
                </p>
                {interactiveOpening && (
                  <button
                    type="button"
                    onClick={() => {
                      setLocalReplayNonce((n) => n + 1);
                      rendererRef.current?.scrollIntoView?.({
                        behavior: "smooth",
                        block: "start",
                      });
                    }}
                    className="mt-6 inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 font-royal text-[10px] font-semibold uppercase tracking-[0.22em] transition-colors hover:opacity-85"
                    style={{
                      borderColor: `${accentGold}66`,
                      color: accentGold,
                    }}
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>{customLabels.replayCtaLabel || t("renderer.replayEnvelope")}</span>
                  </button>
                )}
              </footer>
            )}
          </div>
        )}
      </article>
    </div>
  );
}
