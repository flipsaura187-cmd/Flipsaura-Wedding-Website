import React, { useEffect, useRef, useState } from "react";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  MapPin,
  Navigation,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { resolveEventDisplay } from "../eventDisplay";
import { formatCleanTimeRange } from "../eventTimeUtils";
import { resolveBlossomColorTheme } from "../invitationThemes";
import LuxuryGuestInteractions from "../LuxuryGuestInteractions";
import BurgundyBlossomInterlude3D from "./BurgundyBlossomInterlude3D";
import BurgundyBlossomClosing3D from "./BurgundyBlossomClosing3D";
import EditorialPhotoFrame3D from "./EditorialPhotoFrame3D";

function WatercolorLotusBalustrade({ isDark }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 640 120"
      className="pointer-events-none w-full h-20 sm:h-24 select-none"
      preserveAspectRatio="xMidYMax slice"
    >
      {/* Delicate Mughal-inspired balustrade rail */}
      <g opacity={isDark ? 0.28 : 0.48} stroke={isDark ? "#DFBC7C" : "#C99B84"} fill="none">
        <line x1="0" y1="74" x2="640" y2="74" strokeWidth="1.2" />
        <line x1="0" y1="84" x2="640" y2="84" strokeWidth="0.9" />
        {Array.from({ length: 24 }).map((_, i) => (
          <line key={i} x1={i * 28 + 12} y1="74" x2={i * 28 + 12} y2="112" strokeWidth="1" />
        ))}
      </g>
      {/* Left watercolor foliage & lotus cluster */}
      <g opacity={isDark ? 0.85 : 0.94}>
        <ellipse cx="42" cy="104" rx="52" ry="18" fill={isDark ? "#2E4A3E" : "#8FA895"} />
        <ellipse cx="105" cy="110" rx="44" ry="15" fill={isDark ? "#3B5B4C" : "#A9BFA9"} />
        <ellipse cx="72" cy="92" rx="18" ry="11" fill={isDark ? "#C47D88" : "#F0B6BE"} />
        <ellipse cx="64" cy="88" rx="11" ry="15" transform="rotate(-18 64 88)" fill={isDark ? "#D99AA4" : "#F6CBD1"} />
        <ellipse cx="80" cy="88" rx="11" ry="15" transform="rotate(18 80 88)" fill={isDark ? "#D99AA4" : "#F6CBD1"} />
        <ellipse cx="72" cy="84" rx="9" ry="15" fill={isDark ? "#EBC0C7" : "#FBE0E4"} />
        <ellipse cx="148" cy="100" rx="13" ry="9" fill={isDark ? "#C9858F" : "#EDB2BC"} />
      </g>
      {/* Right watercolor foliage & lotus cluster */}
      <g opacity={isDark ? 0.85 : 0.94}>
        <ellipse cx="598" cy="104" rx="52" ry="18" fill={isDark ? "#2E4A3E" : "#8FA895"} />
        <ellipse cx="535" cy="110" rx="44" ry="15" fill={isDark ? "#3B5B4C" : "#A9BFA9"} />
        <ellipse cx="568" cy="92" rx="18" ry="11" fill={isDark ? "#C47D88" : "#F0B6BE"} />
        <ellipse cx="560" cy="88" rx="11" ry="15" transform="rotate(-18 560 88)" fill={isDark ? "#D99AA4" : "#F6CBD1"} />
        <ellipse cx="576" cy="88" rx="11" ry="15" transform="rotate(18 576 88)" fill={isDark ? "#D99AA4" : "#F6CBD1"} />
        <ellipse cx="568" cy="84" rx="9" ry="15" fill={isDark ? "#EBC0C7" : "#FBE0E4"} />
        <ellipse cx="492" cy="100" rx="13" ry="9" fill={isDark ? "#C9858F" : "#EDB2BC"} />
      </g>
    </svg>
  );
}

function SectionBotanicalSprig({ color }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 20"
      className="mx-auto mt-2 h-4 w-24 opacity-80"
      fill="none"
    >
      <path d="M12 10 H46 M74 10 H108" stroke={color} strokeWidth="0.9" strokeOpacity="0.45" />
      <path d="M52 10 Q56 4 60 10 Q64 16 68 10" stroke={color} strokeWidth="1.2" />
      <circle cx="60" cy="10" r="2.2" fill={color} />
    </svg>
  );
}

/**
 * Template #8 — Burgundy Blossom Atelier (Complete Reference-Video Editorial Suite).
 * Isolated strictly to Template #8; Templates 1–7 remain completely untouched.
 */
export default function BurgundyBlossomEditorialSuite({
  merged,
  blossomColorTheme = "cream-blush-botanical",
  familyDisplayOrder = "groom-first",
  showDressCode = true,
  showHospitality = true,
  countdown = null,
  effectiveShowCountdown = false,
  effectiveShowLoveStory = false,
  validBridePortrait = "",
  validGroomPortrait = "",
  validVenuePhoto = "",
  validGalleryPhotos = [],
  safeMapUrl = "",
  allowMusic = false,
  allowRsvp = false,
  allowGuestWishes = false,
  rsvpEnabled = false,
  guestWishesEnabled = false,
  interactiveGuestActions = false,
  palette: rendererPalette = {},
  wishes = [],
  onSubmitRsvp,
  onSubmitWish,
  interactiveOpening = false,
  gatePhase = "open",
  heroSummaryMode = false,
  compact = false,
  formatReadableDate,
  markPortraitUrlBroken,
  onReplayEnvelope,
  t,
}) {
  const palette = resolveBlossomColorTheme(blossomColorTheme);
  const isDark = Boolean(palette.isDark);
  const [galleryIdx, setGalleryIdx] = useState(0);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const touchStartXRef = useRef(null);

  // Luxury editorial stationery palette (#F8F4EC, #C6A46A, #542638, #D9B9B3, #A7B3A1, #35251F)
  const bandIvory = isDark ? "#2E1520" : "#F8F4EC";
  const bandBlush = isDark
    ? "linear-gradient(180deg, #542638 0%, #3E1C2A 55%, #35251F 100%)"
    : "linear-gradient(180deg, #FAF7F1 0%, #F4E9E3 56%, #EEDFD9 100%)";
  const bandSage = isDark ? "#381B27" : "#EEF2EC";
  const scriptAccent = isDark ? "#C6A46A" : "#542638";
  const goldAccent = "#C6A46A";
  const textMain = isDark ? "#F8F4EC" : "#35251F";
  const textMuted = isDark ? "rgba(248, 244, 236, 0.75)" : "rgba(53, 37, 31, 0.74)";
  const hairline = isDark ? "rgba(198, 164, 106, 0.28)" : "rgba(198, 164, 106, 0.36)";

  const readableDate = formatReadableDate(merged.weddingDate, t("renderer.saveTheDate"));
  const hasDressCode = Boolean(showDressCode && String(merged.dressCodeNote || "").trim());
  const hasHospitality = Boolean(showHospitality && String(merged.specialNotes || "").trim());
  const showEventDressCodes = hasDressCode;
  const showSection8B = hasDressCode || hasHospitality;

  const events = Array.isArray(merged.events) ? merged.events : [];
  const safeGalleryLen = validGalleryPhotos.length;
  const activeIdx = safeGalleryLen > 0 ? ((galleryIdx % safeGalleryLen) + safeGalleryLen) % safeGalleryLen : 0;

  const prevIdx = safeGalleryLen > 1 ? (activeIdx - 1 + safeGalleryLen) % safeGalleryLen : -1;
  const nextIdx = safeGalleryLen > 1 ? (activeIdx + 1) % safeGalleryLen : -1;

  // Curated 3-Photo Upload Architecture for Template 8:
  // 1) Bride Portrait (validBridePortrait), 2) Groom Portrait (validGroomPortrait), 3) Couple Photo Gallery (validGalleryPhotos).
  // Customer-uploaded photos ALWAYS take strict priority; legacy coverImageUrl/venuePhoto stay backward-compatible.
  const resolvedBridePortrait =
    validBridePortrait || "/images/invites/blossom-atelier/bride-editorial-portrait.jpg";
  const resolvedGroomPortrait =
    validGroomPortrait || "/images/invites/blossom-atelier/groom-editorial-portrait.jpg";
  const legacyCoverUrl = merged.coverImageUrl || merged.coverPhotoUrl || "";
  const hasUploadedGallery = Array.isArray(merged.gallery) && merged.gallery.some((g) => g?.url);
  const heroCouplePortrait =
    validGalleryPhotos[0]?.url ||
    legacyCoverUrl ||
    "/images/invites/blossom-atelier/couple-hero-portrait.jpg";
  const togetherHighlightPhoto = hasUploadedGallery
    ? validGalleryPhotos[1]?.url || (legacyCoverUrl && legacyCoverUrl !== heroCouplePortrait ? legacyCoverUrl : "")
    : validGalleryPhotos[1]?.url ||
      validGalleryPhotos[0]?.url ||
      "/images/invites/blossom-atelier/couple-together-walk.jpg";

  // Build editorial Love Story milestones cleanly from existing narrative / couple data
  const storyNarrative = String(merged.loveStory?.narrative || "").trim();
  const storyParagraphs = storyNarrative
    ? storyNarrative.split(/\n+/).map((s) => s.trim()).filter(Boolean)
    : [];
  const storyFeaturedPhoto = hasUploadedGallery
    ? validGalleryPhotos[2]?.url || validGalleryPhotos[1]?.url || validGalleryPhotos[0]?.url || ""
    : validGalleryPhotos[0]?.url || "/images/invites/blossom-atelier/couple-hero-portrait.jpg";
  const storySecondaryPhoto = hasUploadedGallery
    ? validGalleryPhotos[3]?.url || (validGalleryPhotos[1]?.url && validGalleryPhotos[1]?.url !== storyFeaturedPhoto ? validGalleryPhotos[1].url : "")
    : validGalleryPhotos[1]?.url || "/images/invites/blossom-atelier/couple-together-walk.jpg";

  // Family blocks respecting Bride First / Groom First order
  const brideFamilyBlock = {
    key: "bride",
    eyebrow: t("renderer.brideFamilyLabel", { defaultValue: "Bride's Family" }),
    parents: merged.familyDetails?.brideParents || "",
    note: merged.familyDetails?.brideFamilyNote || "",
  };
  const groomFamilyBlock = {
    key: "groom",
    eyebrow: t("renderer.groomFamilyLabel", { defaultValue: "Groom's Family" }),
    parents: merged.familyDetails?.groomParents || "",
    note: merged.familyDetails?.groomFamilyNote || "",
  };
  const orderedFamilies =
    familyDisplayOrder === "bride-first"
      ? [brideFamilyBlock, groomFamilyBlock]
      : [groomFamilyBlock, brideFamilyBlock];
  const hasAnyFamily = orderedFamilies.some((f) => f.parents || f.note);

  const coupleHashtag = `#${String(merged.brideName || "Bride").replace(/\s+/g, "")}Weds${String(merged.groomName || "Groom").replace(/\s+/g, "")}`;

  return (
    <article
      className="relative z-10 flex flex-col"
      style={{ backgroundColor: bandIvory, color: textMain }}
      data-testid="burgundy-blossom-editorial-suite"
    >
      {/* ================================================================
          1. FINE-ART BOTANICAL HERO INVITATION CARD
          ================================================================ */}
      <header
        className={`relative overflow-hidden text-center ${
          heroSummaryMode
            ? "px-5 pt-7 pb-20"
            : allowMusic
            ? "px-5 pt-14 pb-28 sm:px-10 sm:pt-16 sm:pb-36"
            : "px-5 pt-9 pb-28 sm:px-10 sm:pt-12 sm:pb-36"
        }`}
        style={{ background: bandBlush }}
      >
        {/* Bespoke Fine-Art Botanical Stationery Background */}
        <img
          src={
            isDark
              ? "/images/invites/blossom-atelier/closing-floral-finale.jpg"
              : "/images/invites/blossom-atelier/hero-botanical-garden.jpg"
          }
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="async"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom select-none"
          style={{ opacity: isDark ? 0.86 : 0.96 }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: isDark
              ? "linear-gradient(180deg, rgba(53,37,31,0.52) 0%, rgba(84,38,56,0.44) 55%, rgba(53,37,31,0.28) 100%)"
              : "linear-gradient(180deg, rgba(248,244,236,0.52) 0%, rgba(248,244,236,0.34) 58%, rgba(248,244,236,0.02) 100%)",
          }}
        />
        {/* Delicate Double Hairline Arch Frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 sm:inset-5 rounded-t-[160px] rounded-b-xl border"
          style={{ borderColor: hairline }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-4 sm:inset-6 rounded-t-[152px] rounded-b-lg border border-dashed opacity-60"
          style={{ borderColor: hairline }}
        />

        <div
          className={`relative z-10 mx-auto max-w-xl pb-6 transition-all duration-500 ${
            interactiveOpening && gatePhase !== "open"
              ? "opacity-0 scale-[0.985] pointer-events-none"
              : "opacity-100 scale-100"
          }`}
        >
          {/* Transparent Lord Ganesha Emblem */}
          <div className="mx-auto mb-3 flex items-center justify-center" data-testid="plum-hero-ganesha">
            <img
              src="/images/invites/royal-plum-ganesha.png"
              alt={t("renderer.ganeshaAlt")}
              loading="eager"
              decoding="async"
              className={`${
                heroSummaryMode
                  ? "h-14 w-14 sm:h-16 sm:w-16"
                  : compact
                  ? "h-16 w-16"
                  : "h-20 w-20 sm:h-24 sm:w-24"
              } object-contain drop-shadow-sm`}
            />
          </div>

          {merged.headerBlessing && (
            <p
              className="font-editorial text-xs sm:text-sm tracking-[0.14em]"
              style={{ color: textMuted }}
            >
              || {merged.headerBlessing} ||
            </p>
          )}

          <p
            className="mt-3 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.26em]"
            style={{ color: goldAccent }}
          >
            {merged.coverHeadline || t("renderer.formalInvitation")}
          </p>

          {/* Romantic Arched Couple Hero Portrait (Customer Upload Priority) */}
          {!heroSummaryMode && (
            <div className="mx-auto mt-5 mb-5 w-48 sm:w-56">
              <div
                className="relative overflow-hidden rounded-t-[130px] rounded-b-2xl border p-1.5 shadow-xl"
                style={{
                  borderColor: "rgba(198, 164, 106, 0.58)",
                  background: isDark ? "rgba(53,37,31,0.55)" : "rgba(255,252,248,0.88)",
                }}
              >
                <div className="aspect-[3/4] w-full overflow-hidden rounded-t-[122px] rounded-b-xl">
                  <img
                    src={heroCouplePortrait}
                    alt={`${merged.brideName} & ${merged.groomName}`}
                    loading="eager"
                    decoding="async"
                    className="h-full w-full object-cover object-top transition-transform duration-700 hover:scale-[1.03] cursor-pointer"
                    onClick={() =>
                      setLightboxPhoto({
                        url: heroCouplePortrait,
                        caption: `${merged.brideName} & ${merged.groomName}`,
                      })
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {/* Calligraphic Script Couple Names */}
          <div className="mt-4 sm:mt-5 flex flex-col items-center">
            <h1
              className="font-script text-5xl sm:text-6xl leading-[1.08]"
              style={{ color: scriptAccent }}
            >
              {merged.brideName}
            </h1>
            {merged.familyDetails?.brideParents && !heroSummaryMode && (
              <p className="mt-1 text-[11px] sm:text-xs font-editorial" style={{ color: textMuted }}>
                {merged.familyDetails.brideParents}
              </p>
            )}

            <span
              className="my-2 font-editorial italic text-lg sm:text-xl"
              style={{ color: goldAccent }}
            >
              with
            </span>

            <p
              className="font-script text-5xl sm:text-6xl leading-[1.08]"
              style={{ color: scriptAccent }}
            >
              {merged.groomName}
            </p>
            {merged.familyDetails?.groomParents && !heroSummaryMode && (
              <p className="mt-1 text-[11px] sm:text-xs font-editorial" style={{ color: textMuted }}>
                {merged.familyDetails.groomParents}
              </p>
            )}
          </div>

          {/* Subtle Date & Venue Ribbon */}
          {(() => {
            const cleanHeroTime = formatCleanTimeRange(merged.weddingTime);
            return (
              <div
                className="mt-6 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full border px-5 py-1.5 text-[11px] font-medium tracking-[0.14em] uppercase"
                style={{
                  borderColor: hairline,
                  backgroundColor: isDark ? "rgba(32, 7, 18, 0.55)" : "rgba(255, 252, 248, 0.72)",
                  color: textMain,
                }}
              >
                <span>{readableDate}</span>
                {cleanHeroTime && (
                  <>
                    <span style={{ color: goldAccent }}>•</span>
                    <span>{cleanHeroTime}</span>
                  </>
                )}
              </div>
            );
          })()}
        </div>

        {/* Bottom Botanical Spacing handled organically by hero-botanical-garden.jpg */}
      </header>

      {!heroSummaryMode && (
        <>
          {/* ================================================================
              2. SAVE THE DATE & MINIMAL EDITORIAL COUNTDOWN
              ================================================================ */}
          {effectiveShowCountdown && countdown && (
            <section
              className="px-5 py-10 sm:px-10 sm:py-12 text-center border-b"
              style={{ backgroundColor: bandIvory, borderColor: hairline }}
            >
              <span
                className="inline-block rounded-full px-4 py-1 text-[10px] font-semibold uppercase tracking-[0.28em]"
                style={{
                  background: isDark
                    ? "linear-gradient(90deg, #7A5424, #C99D54, #7A5424)"
                    : "linear-gradient(90deg, #E7CFA2, #F3E2BE, #E7CFA2)",
                  color: isDark ? "#FFF9F0" : "#5A3F2B",
                }}
              >
                {t("renderer.saveTheDate", { defaultValue: "Save the Date" })}
              </span>
              <p
                className="mt-3 font-script text-3xl sm:text-4xl"
                style={{ color: scriptAccent }}
              >
                {readableDate}
              </p>

              <div className="mx-auto mt-6 grid max-w-sm grid-cols-4 divide-x" style={{ borderColor: hairline }}>
                {[
                  { val: countdown.days, label: t("renderer.countdown.days", { defaultValue: "Days" }) },
                  { val: countdown.hours, label: t("renderer.countdown.hours", { defaultValue: "Hours" }) },
                  { val: countdown.minutes, label: t("renderer.countdown.minutes", { defaultValue: "Mins" }) },
                  { val: countdown.seconds, label: t("renderer.countdown.seconds", { defaultValue: "Secs" }) },
                ].map((unit) => (
                  <div key={unit.label} className="px-2 py-1" style={{ borderColor: hairline }}>
                    <div
                      className="font-editorial text-2xl sm:text-3xl font-semibold tabular-nums"
                      style={{ color: textMain }}
                    >
                      {String(unit.val).padStart(2, "0")}
                    </div>
                    <div
                      className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.22em]"
                      style={{ color: textMuted }}
                    >
                      {unit.label}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ================================================================
              3. MEET THE COUPLE (EDITORIAL PORTRAITS & QUOTE)
              ================================================================ */}
          <section
            className="px-5 py-12 sm:px-10 sm:py-14 text-center border-b"
            style={{ backgroundColor: bandIvory, borderColor: hairline }}
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.28em]" style={{ color: goldAccent }}>
              {t("renderer.meetTheCoupleEyebrow", { defaultValue: "Together Forever" })}
            </p>
            <h2 className="mt-1 font-script text-4xl sm:text-5xl" style={{ color: scriptAccent }}>
              {t("renderer.meetTheCouple", { defaultValue: "Meet the Couple" })}
            </h2>
            <SectionBotanicalSprig color={goldAccent} />

            <div className="mx-auto mt-9 grid max-w-2xl grid-cols-1 gap-10 sm:grid-cols-2 sm:gap-10 items-start">
              {/* Bride Card */}
              <div className="flex flex-col items-center">
                <div className="w-56 sm:w-64">
                  <EditorialPhotoFrame3D
                    src={resolvedBridePortrait}
                    alt={merged.brideName}
                    aspectClass="aspect-[3/4]"
                    colorTheme={blossomColorTheme}
                    imgClassName="rounded-xl object-top"
                    onClick={() => setLightboxPhoto({ url: resolvedBridePortrait, caption: merged.brideName })}
                  />
                </div>
                <p
                  className="mt-5 text-[10px] font-semibold uppercase tracking-[0.26em]"
                  style={{ color: goldAccent }}
                >
                  {t("renderer.theBride", { defaultValue: "The Bride" })}
                </p>
                <h3 className="mt-1 font-script text-3xl" style={{ color: scriptAccent }}>
                  {merged.brideName}
                </h3>
                {merged.brideBio && (
                  <p className="mt-2 max-w-xs font-editorial italic text-sm leading-relaxed" style={{ color: textMuted }}>
                    &ldquo;{merged.brideBio}&rdquo;
                  </p>
                )}
              </div>

              {/* Groom Card (balanced editorial pairing) */}
              <div className="flex flex-col items-center">
                <div className="w-56 sm:w-64">
                  <EditorialPhotoFrame3D
                    src={resolvedGroomPortrait}
                    alt={merged.groomName}
                    aspectClass="aspect-[3/4]"
                    colorTheme={blossomColorTheme}
                    imgClassName="rounded-xl object-top"
                    onClick={() => setLightboxPhoto({ url: resolvedGroomPortrait, caption: merged.groomName })}
                  />
                </div>
                <p
                  className="mt-5 text-[10px] font-semibold uppercase tracking-[0.26em]"
                  style={{ color: goldAccent }}
                >
                  {t("renderer.theGroom", { defaultValue: "The Groom" })}
                </p>
                <h3 className="mt-1 font-script text-3xl" style={{ color: scriptAccent }}>
                  {merged.groomName}
                </h3>
                {merged.groomBio && (
                  <p className="mt-2 max-w-xs font-editorial italic text-sm leading-relaxed" style={{ color: textMuted }}>
                    &ldquo;{merged.groomBio}&rdquo;
                  </p>
                )}
              </div>
            </div>

            {/* Dedicated "Together" Cinematic Couple Editorial Feature */}
            {togetherHighlightPhoto && (
              <div className="mx-auto mt-10 max-w-2xl" data-testid="blossom-together-feature">
                <div
                  className="relative overflow-hidden rounded-2xl border p-2.5 sm:p-3 shadow-lg"
                  style={{
                    borderColor: hairline,
                    backgroundColor: isDark ? "rgba(248,244,236,0.05)" : "#FFFFFF",
                  }}
                >
                  <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border" style={{ borderColor: hairline }}>
                    <img
                      src={togetherHighlightPhoto}
                      alt={`${merged.brideName} & ${merged.groomName} Together`}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover object-center transition-transform duration-700 hover:scale-[1.03] cursor-pointer"
                      onClick={() =>
                        setLightboxPhoto({
                          url: togetherHighlightPhoto,
                          caption: `${merged.brideName} & ${merged.groomName}`,
                        })
                      }
                    />
                  </div>
                  <p className="pt-3.5 pb-1 font-script text-2xl sm:text-3xl" style={{ color: scriptAccent }}>
                    {merged.brideName} &amp; {merged.groomName}
                  </p>
                </div>
              </div>
            )}

            {/* Editorial Quote Box */}
            {merged.personalMessage && (
              <div
                className="mx-auto mt-10 max-w-lg rounded-2xl border px-6 py-5"
                style={{
                  borderColor: hairline,
                  backgroundColor: isDark ? "rgba(255,248,240,0.04)" : "#FFFFFF",
                }}
              >
                <span className="font-editorial text-2xl leading-none" style={{ color: goldAccent }}>
                  &ldquo;
                </span>
                <p className="mt-1 font-editorial italic text-sm sm:text-base leading-relaxed" style={{ color: textMain }}>
                  {merged.personalMessage}
                </p>
                <span className="mt-1 block font-editorial text-2xl leading-none" style={{ color: goldAccent }}>
                  &rdquo;
                </span>
              </div>
            )}
          </section>

          {/* ================================================================
              4. OUR LOVE STORY (EDITORIAL VERTICAL TIMELINE)
              ================================================================ */}
          {effectiveShowLoveStory && (
            <section
              className="px-5 py-12 sm:px-10 sm:py-14 border-b"
              style={{ backgroundColor: bandIvory, borderColor: hairline }}
            >
              <div className="text-center">
                <p className="text-[10px] font-semibold uppercase tracking-[0.28em]" style={{ color: goldAccent }}>
                  {t("renderer.ourJourney", { defaultValue: "Our Journey" })}
                </p>
                <h2 className="mt-1 font-script text-4xl sm:text-5xl" style={{ color: scriptAccent }}>
                  {merged.loveStory?.title || t("renderer.ourLoveStory", { defaultValue: "Our Love Story" })}
                </h2>
                <SectionBotanicalSprig color={goldAccent} />
              </div>

              <div className="mx-auto mt-8 max-w-xl">
                <div className="relative space-y-6 pl-7 before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-px" style={{ "--tw-border-opacity": 1 }}>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-[9px] top-2 bottom-2 w-px"
                    style={{ backgroundColor: hairline }}
                  />
                  {(storyParagraphs.length > 0 ? storyParagraphs : [storyNarrative]).map((para, idx) => (
                    <div key={idx} className="relative">
                      <span
                        className="absolute -left-7 top-1 flex h-5 w-5 items-center justify-center rounded-full border"
                        style={{
                          backgroundColor: bandIvory,
                          borderColor: goldAccent,
                          color: scriptAccent,
                        }}
                      >
                        <Heart className="h-2.5 w-2.5" aria-hidden="true" />
                      </span>
                      <p className="font-editorial text-sm sm:text-base leading-relaxed" style={{ color: textMain }}>
                        {para}
                      </p>
                    </div>
                  ))}
                </div>

                {storyFeaturedPhoto && (
                  <div
                    className={`mx-auto mt-8 grid items-center gap-5 ${
                      storySecondaryPhoto && storySecondaryPhoto !== storyFeaturedPhoto
                        ? "max-w-xl grid-cols-1 sm:grid-cols-2"
                        : "max-w-xs sm:max-w-sm grid-cols-1"
                    }`}
                  >
                    <EditorialPhotoFrame3D
                      src={storyFeaturedPhoto}
                      alt={`${merged.brideName} & ${merged.groomName}`}
                      aspectClass="aspect-[3/4]"
                      imgClassName="object-top"
                      colorTheme={blossomColorTheme}
                      onClick={() =>
                        setLightboxPhoto({
                          url: storyFeaturedPhoto,
                          caption: `${merged.brideName} & ${merged.groomName}`,
                        })
                      }
                    />
                    {storySecondaryPhoto && storySecondaryPhoto !== storyFeaturedPhoto && (
                      <EditorialPhotoFrame3D
                        src={storySecondaryPhoto}
                        alt={`${merged.brideName} & ${merged.groomName} Story Moment`}
                        aspectClass="aspect-[4/3]"
                        colorTheme={blossomColorTheme}
                        onClick={() =>
                          setLightboxPhoto({
                            url: storySecondaryPhoto,
                            caption: `${merged.brideName} & ${merged.groomName}`,
                          })
                        }
                      />
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ================================================================
              5. MOMENTS OF LOVE (TRUE 3D PERSPECTIVE COVERFLOW + TOUCH SWIPE)
              ================================================================ */}
          {safeGalleryLen > 0 && (
            <section
              className="px-4 py-12 sm:px-10 sm:py-14 text-center border-b"
              style={{ backgroundColor: bandSage, borderColor: hairline }}
              data-testid="blossom-moments-gallery"
              onTouchStart={(e) => {
                touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                const startX = touchStartXRef.current;
                const endX = e.changedTouches?.[0]?.clientX ?? null;
                touchStartXRef.current = null;
                if (startX == null || endX == null || safeGalleryLen <= 1) return;
                const dx = endX - startX;
                if (Math.abs(dx) > 36) {
                  setGalleryIdx((i) =>
                    dx < 0 ? (i + 1) % safeGalleryLen : (i - 1 + safeGalleryLen) % safeGalleryLen
                  );
                }
              }}
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.28em]" style={{ color: goldAccent }}>
                {t("renderer.capturedMemories", { defaultValue: "Captured Memories" })}
              </p>
              <h2 className="mt-1 font-script text-4xl sm:text-5xl" style={{ color: scriptAccent }}>
                {t("renderer.momentsOfLove", { defaultValue: "Moments of Love" })}
              </h2>
              <SectionBotanicalSprig color={goldAccent} />

              <div
                className="relative mx-auto mt-8 flex max-w-2xl items-center justify-center gap-2 sm:gap-4"
                style={{ perspective: "1200px" }}
              >
                {/* Left 3D Angled Coverflow Card */}
                {prevIdx >= 0 && safeGalleryLen >= 3 && (
                  <button
                    type="button"
                    onClick={() => setGalleryIdx(prevIdx)}
                    aria-label="Previous photo"
                    className="hidden sm:block w-36 shrink-0 opacity-65 transition-all duration-500 hover:opacity-90 cursor-pointer"
                    style={{ transform: "rotateY(24deg) scale(0.86) translateZ(-24px)" }}
                  >
                    <EditorialPhotoFrame3D
                      src={validGalleryPhotos[prevIdx].url}
                      alt={validGalleryPhotos[prevIdx].caption || "Gallery photo"}
                      aspectClass="aspect-[3/4]"
                      offsetLayer={false}
                      staticMode
                      colorTheme={blossomColorTheme}
                    />
                  </button>
                )}

                {/* Center Elevated 3D Hero Gallery Card */}
                <div
                  className="w-64 sm:w-72 shrink-0 transition-transform duration-500"
                  style={{ transform: "translateZ(28px)" }}
                >
                  <EditorialPhotoFrame3D
                    src={validGalleryPhotos[activeIdx].url}
                    alt={validGalleryPhotos[activeIdx].caption || `${merged.brideName} & ${merged.groomName}`}
                    aspectClass="aspect-[3/4]"
                    colorTheme={blossomColorTheme}
                    loading="eager"
                    onClick={() => setLightboxPhoto(validGalleryPhotos[activeIdx])}
                  />
                </div>

                {/* Right 3D Angled Coverflow Card */}
                {nextIdx >= 0 && safeGalleryLen >= 2 && (
                  <button
                    type="button"
                    onClick={() => setGalleryIdx(nextIdx)}
                    aria-label="Next photo"
                    className="hidden sm:block w-36 shrink-0 opacity-65 transition-all duration-500 hover:opacity-90 cursor-pointer"
                    style={{ transform: "rotateY(-24deg) scale(0.86) translateZ(-24px)" }}
                  >
                    <EditorialPhotoFrame3D
                      src={validGalleryPhotos[nextIdx].url}
                      alt={validGalleryPhotos[nextIdx].caption || "Gallery photo"}
                      aspectClass="aspect-[3/4]"
                      offsetLayer={false}
                      staticMode
                      colorTheme={blossomColorTheme}
                    />
                  </button>
                )}
              </div>

              {/* Caption & Carousel Controls */}
              {validGalleryPhotos[activeIdx]?.caption && (
                <p className="mt-4 font-script text-xl sm:text-2xl" style={{ color: scriptAccent }}>
                  {validGalleryPhotos[activeIdx].caption}
                </p>
              )}

              {safeGalleryLen > 1 && (
                <div className="mt-5 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setGalleryIdx((i) => (i - 1 + safeGalleryLen) % safeGalleryLen)}
                    aria-label="Previous gallery photo"
                    className="flex h-8 w-8 items-center justify-center rounded-full border transition hover:opacity-80 cursor-pointer"
                    style={{ borderColor: hairline, backgroundColor: bandIvory, color: textMain }}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <div className="flex items-center gap-1.5">
                    {validGalleryPhotos.map((p, idx) => (
                      <button
                        key={p.url + idx}
                        type="button"
                        onClick={() => setGalleryIdx(idx)}
                        aria-label={`View photo ${idx + 1}`}
                        className="h-2 rounded-full transition-all cursor-pointer"
                        style={{
                          width: idx === activeIdx ? "20px" : "8px",
                          backgroundColor: idx === activeIdx ? scriptAccent : hairline,
                        }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setGalleryIdx((i) => (i + 1) % safeGalleryLen)}
                    aria-label="Next gallery photo"
                    className="flex h-8 w-8 items-center justify-center rounded-full border transition hover:opacity-80 cursor-pointer"
                    style={{ borderColor: hairline, backgroundColor: bandIvory, color: textMain }}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </section>
          )}

          {/* ================================================================
              6. MIDDLE 3D KEEPSAKE INTERLUDE (PRESERVED FOR T8)
              ================================================================ */}
          <BurgundyBlossomInterlude3D
            groomName={merged.groomName}
            brideName={merged.brideName}
            monogram={merged.monogramInitials}
            weddingDate={readableDate}
            venueName={merged.primaryVenue?.venueName || ""}
            colorTheme={blossomColorTheme}
          />

          {/* ================================================================
              7. EVENTS SCHEDULE (RICH EDITORIAL CEREMONY CARDS)
              ================================================================ */}
          {events.length > 0 && (
            <section
              className="px-5 py-12 sm:px-10 sm:py-14 border-b"
              style={{ backgroundColor: bandIvory, borderColor: hairline }}
            >
              <div className="text-center">
                <p className="text-[10px] font-semibold uppercase tracking-[0.28em]" style={{ color: goldAccent }}>
                  {t("renderer.celebrationsEyebrow", { defaultValue: "The Celebrations" })}
                </p>
                <h2 className="mt-1 font-script text-4xl sm:text-5xl" style={{ color: scriptAccent }}>
                  {t("renderer.eventsSchedule", { defaultValue: "Events Schedule" })}
                </h2>
                <SectionBotanicalSprig color={goldAccent} />
              </div>

              <div className="mx-auto mt-8 grid max-w-2xl grid-cols-1 gap-5">
                {events.map((ev, idx) => {
                  const display = resolveEventDisplay(ev, t("renderer.defaultCeremonyTitle", { defaultValue: "Ceremony" }));
                  const isAlternate = idx % 2 === 1;
                  const cardBg = isAlternate
                    ? "linear-gradient(135deg, rgba(84, 38, 56, 0.92) 0%, rgba(53, 37, 31, 0.94) 100%)"
                    : "linear-gradient(135deg, rgba(53, 37, 31, 0.92) 0%, rgba(38, 26, 22, 0.95) 100%)";

                  return (
                    <div
                      key={ev.id || `${display.heading}-${idx}`}
                      className="relative overflow-hidden rounded-2xl border p-6 sm:p-8 text-center text-[#F8F4EC] shadow-lg transition-transform duration-300 hover:-translate-y-1"
                      style={{
                        borderColor: "rgba(198, 164, 106, 0.44)",
                      }}
                    >
                      <img
                        src={
                          isAlternate
                            ? "/images/invites/blossom-atelier/closing-floral-finale.jpg"
                            : "/images/invites/blossom-atelier/venue-palace-courtyard.jpg"
                        }
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        decoding="async"
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 select-none"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{ background: cardBg }}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-2.5 rounded-xl border border-dashed"
                        style={{ borderColor: "rgba(223, 188, 124, 0.22)" }}
                      />
                      <div className="relative z-10">
                        {display.badge && (
                          <span className="inline-block rounded-full border border-[#DFBC7C]/40 px-3 py-0.5 text-[9px] font-semibold uppercase tracking-[0.24em] text-[#E6C994]">
                            {display.badge}
                          </span>
                        )}
                        <h3 className="mt-2 font-script text-3xl sm:text-4xl text-[#F5DDB0]">
                          {display.heading}
                        </h3>

                        {(() => {
                          const cleanEvTime = formatCleanTimeRange(ev.time);
                          if (!ev.date && !cleanEvTime) return null;
                          return (
                            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#FAF3EA]/90">
                              {ev.date && (
                                <span className="inline-flex items-center gap-1.5">
                                  <Calendar className="h-3.5 w-3.5 text-[#DFBC7C]" aria-hidden="true" />
                                  <span>{formatReadableDate(ev.date, ev.date)}</span>
                                </span>
                              )}
                              {cleanEvTime && (
                                <span className="inline-flex items-center gap-1.5">
                                  <Clock className="h-3.5 w-3.5 text-[#DFBC7C]" aria-hidden="true" />
                                  <span>{cleanEvTime}</span>
                                </span>
                              )}
                            </div>
                          );
                        })()}

                        {ev.venueName && (
                          <p className="mt-2.5 inline-flex items-center justify-center gap-1.5 text-xs text-[#FAF3EA]/80">
                            <MapPin className="h-3.5 w-3.5 text-[#DFBC7C]" aria-hidden="true" />
                            <span>{ev.venueName}</span>
                          </p>
                        )}

                        {ev.description && (
                          <p className="mx-auto mt-3 max-w-md font-editorial italic text-sm text-[#FAF3EA]/80">
                            {ev.description}
                          </p>
                        )}

                        {showEventDressCodes && ev.dressCode && (
                          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F5DDB0]">
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            <span>{ev.dressCode}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* ================================================================
              8. OPTIONAL DRESS CODE & HOSPITALITY (ZERO EMPTY SPACE WHEN HIDDEN)
              ================================================================ */}
          {showSection8B && (
            <section
              data-testid="dress-code-notes-section"
              className="px-5 py-10 sm:px-10 sm:py-12 border-b"
              style={{ backgroundColor: bandIvory, borderColor: hairline }}
            >
              <div
                className={`mx-auto grid max-w-2xl gap-5 ${
                  hasDressCode && hasHospitality && !compact
                    ? "grid-cols-1 sm:grid-cols-2"
                    : "grid-cols-1 max-w-lg"
                }`}
              >
                {hasDressCode && (
                  <div
                    className="rounded-2xl border p-6 text-center"
                    style={{
                      borderColor: hairline,
                      backgroundColor: isDark ? "rgba(255,248,240,0.04)" : "#FFFFFF",
                    }}
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-[0.26em]" style={{ color: goldAccent }}>
                      {t("renderer.dressCodeTitle", { defaultValue: "Dress Code" })}
                    </p>
                    <p className="mt-2.5 font-editorial text-sm sm:text-base leading-relaxed" style={{ color: textMain }}>
                      {merged.dressCodeNote}
                    </p>
                  </div>
                )}
                {hasHospitality && (
                  <div
                    className="rounded-2xl border p-6 text-center"
                    style={{
                      borderColor: hairline,
                      backgroundColor: isDark ? "rgba(255,248,240,0.04)" : "#FFFFFF",
                    }}
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-[0.26em]" style={{ color: goldAccent }}>
                      {t("renderer.hospitalityTitle", { defaultValue: "Hospitality & Notes" })}
                    </p>
                    <p className="mt-2.5 font-editorial text-sm sm:text-base leading-relaxed" style={{ color: textMain }}>
                      {merged.specialNotes}
                    </p>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ================================================================
              9. AWAITING YOUR NOBLE PRESENCE & THE FAMILIES (SAGE-MIST BAND)
              ================================================================ */}
          {hasAnyFamily && (
            <section
              className="px-5 py-12 sm:px-10 sm:py-14 text-center border-b"
              style={{ backgroundColor: bandSage, borderColor: hairline }}
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.28em]" style={{ color: goldAccent }}>
                {t("renderer.withLove", { defaultValue: "With Love" })}
              </p>
              <h2 className="mt-1 font-script text-4xl sm:text-5xl" style={{ color: scriptAccent }}>
                {t("renderer.theFamilies", { defaultValue: "The Families" })}
              </h2>
              <SectionBotanicalSprig color={goldAccent} />

              <div className="mx-auto mt-8 max-w-lg divide-y" style={{ borderColor: hairline }}>
                {orderedFamilies.map((fam) =>
                  fam.parents || fam.note ? (
                    <div key={fam.key} className="py-5 first:pt-0 last:pb-0" style={{ borderColor: hairline }}>
                      <p
                        className="text-[10px] font-semibold uppercase tracking-[0.26em]"
                        style={{ color: goldAccent }}
                      >
                        {fam.eyebrow}
                      </p>
                      {fam.parents && (
                        <p className="mt-2 font-editorial text-lg sm:text-xl font-medium" style={{ color: textMain }}>
                          {fam.parents}
                        </p>
                      )}
                      {fam.note && (
                        <p className="mt-1.5 font-editorial italic text-sm" style={{ color: textMuted }}>
                          {fam.note}
                        </p>
                      )}
                    </div>
                  ) : null
                )}
              </div>
            </section>
          )}

          {/* ================================================================
              10. WHERE WE CELEBRATE (VENUE & DIRECTIONS)
              ================================================================ */}
          <section
            className="px-5 py-12 sm:px-10 sm:py-14 text-center border-b"
            style={{ backgroundColor: bandIvory, borderColor: hairline }}
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.28em]" style={{ color: goldAccent }}>
              {t("renderer.venueEyebrow", { defaultValue: "Venue & Location" })}
            </p>
            <h2 className="mt-1 font-script text-4xl sm:text-5xl" style={{ color: scriptAccent }}>
              {t("renderer.whereWeCelebrate", { defaultValue: "Where We Celebrate" })}
            </h2>
            <SectionBotanicalSprig color={goldAccent} />

            <div
              className="mx-auto mt-7 max-w-lg overflow-hidden rounded-2xl border p-5 sm:p-7 shadow-sm"
              style={{
                borderColor: hairline,
                backgroundColor: isDark ? "rgba(248,244,236,0.04)" : "#FFFFFF",
              }}
            >
              <div className="mb-5 aspect-[16/9] w-full overflow-hidden rounded-xl border" style={{ borderColor: hairline }}>
                <img
                  src={validVenuePhoto || "/images/invites/blossom-atelier/venue-palace-courtyard.jpg"}
                  alt={merged.primaryVenue?.venueName || "Wedding Venue"}
                  loading="lazy"
                  decoding="async"
                  onError={() => {
                    if (validVenuePhoto) markPortraitUrlBroken?.(validVenuePhoto);
                  }}
                  className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                />
              </div>

              <h3 className="font-editorial text-xl sm:text-2xl font-semibold" style={{ color: textMain }}>
                {merged.primaryVenue?.venueName}
              </h3>
              {merged.primaryVenue?.manualAddress && (
                <p className="mt-2 text-sm leading-relaxed" style={{ color: textMuted }}>
                  {merged.primaryVenue.manualAddress}
                </p>
              )}
              {merged.primaryVenue?.landmark && (
                <p className="mt-1 text-xs italic" style={{ color: textMuted }}>
                  {merged.primaryVenue.landmark}
                </p>
              )}

              {safeMapUrl && (
                <a
                  href={safeMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.2em] transition hover:opacity-90"
                  style={{
                    background: isDark
                      ? "linear-gradient(90deg, #B58843, #DFBC7C)"
                      : "linear-gradient(90deg, #C69B59, #D7B477)",
                    color: isDark ? "#230714" : "#FFFFFF",
                  }}
                >
                  <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("renderer.getDirections", { defaultValue: "Get Directions" })}</span>
                </a>
              )}
            </div>
          </section>

          {/* ================================================================
              11. RSVP & GUEST WISHES (EXISTING FUNCTIONALITY PRESERVED 100%)
              ================================================================ */}
          {(allowRsvp || allowGuestWishes) && (
            <section
              className="px-5 py-10 sm:px-10 sm:py-12 border-b"
              style={{ backgroundColor: bandIvory, borderColor: hairline }}
            >
              <div className="mx-auto max-w-2xl">
                <LuxuryGuestInteractions
                  allowRsvp={allowRsvp}
                  allowGuestWishes={allowGuestWishes}
                  rsvpEnabled={rsvpEnabled}
                  guestWishesEnabled={guestWishesEnabled}
                  interactiveGuestActions={interactiveGuestActions}
                  isStarlightTheme={isDark}
                  palette={{
                    ...rendererPalette,
                    accentGold: goldAccent,
                    primaryWine: isDark ? "#DFBC7C" : "#8B4A3E",
                  }}
                  wishes={wishes}
                  onSubmitRsvp={onSubmitRsvp}
                  onSubmitWish={onSubmitWish}
                />
              </div>
            </section>
          )}

          {/* ================================================================
              12. SIGNATURE 3D LUXURY WEDDING ALBUM FINALE
              ================================================================ */}
          <BurgundyBlossomClosing3D
            groomName={merged.groomName}
            brideName={merged.brideName}
            monogram={merged.monogramInitials}
            thankYouText={merged.thankYouNote || t("renderer.defaultThankYouNote")}
            weddingDate={readableDate}
            coupleHashtag={coupleHashtag}
            eyebrow={t("renderer.withLove", { defaultValue: "With Love" })}
            replayLabel={t("renderer.replayEnvelope", { defaultValue: "Replay Invitation" })}
            interactiveOpening={interactiveOpening}
            colorTheme={blossomColorTheme}
            onReplay={onReplayEnvelope}
          />
        </>
      )}

      {/* Lightbox Modal for Full-Resolution Photo Viewing */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[88vh] max-w-lg overflow-hidden rounded-2xl bg-[#FBF8F3] p-2.5 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              aria-label="Close photo"
              className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={lightboxPhoto.url}
              alt={lightboxPhoto.caption || "Wedding photo"}
              className="max-h-[78vh] w-full rounded-xl object-contain"
            />
            {lightboxPhoto.caption && (
              <p className="mt-2 pb-1 text-center font-script text-xl text-[#8B4A3E]">
                {lightboxPhoto.caption}
              </p>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
