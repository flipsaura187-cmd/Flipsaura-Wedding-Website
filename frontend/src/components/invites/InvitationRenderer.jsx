import React, { useEffect, useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import { buildCoupleMonogram, sanitizeAssetUrl } from "@/api/invitations";
import OpeningGateOverlay from "./OpeningGateOverlay";
import WatermarkOverlay from "./WatermarkOverlay";
import LuxuryGuestInteractions from "./LuxuryGuestInteractions";
import { cldUrl } from "@/lib/cloudinary";
import {
  InvitationTextureLayer,
  SectionCrownDivider,
  TemplateCornerOrnament,
} from "./InvitationOrnaments";
import {
  getPortraitFrameClass,
  resolveTemplateProfile,
  resolveTierVisualSystem,
} from "./invitationThemes";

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

function formatReadableDate(dateStr) {
  if (!dateStr) return "Save The Date";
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
  const isPalaceHeroDark = layoutKey === "royal-palace-gates";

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
  }, [interactiveOpening, replayKey, template?.slug]);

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
        "Venue address shared personally by the host",
      landmark:
        source?.primaryVenue?.landmark || sample?.primaryVenue?.landmark || "",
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
      monogramInitials:
        explicitMonogram ||
        (!content && sampleMonogram) ||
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
      bridePhoto: normalizePhotoSlot(source?.bridePhoto || sample?.bridePhoto),
      groomPhoto: normalizePhotoSlot(source?.groomPhoto || sample?.groomPhoto),
      venuePhoto: normalizePhotoSlot(source?.venuePhoto || sample?.venuePhoto),
      coverHeadline:
        source?.coverHeadline ||
        sample?.coverHeadline ||
        "We Invite You To Celebrate Our Wedding",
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
      musicTrackKey: source?.music?.trackKey || "shehnai-soft",
    };
  }, [template, content, demoShowcase, resolvedTierCode]);

  const palette = {
    ivoryBg: template?.designConfig?.palette?.ivoryBg || profile.surfaceBg || "#FBF8F2",
    champagneBg:
      template?.designConfig?.palette?.champagneBg || profile.secondaryBg || "#F4EDE2",
    primaryWine:
      designOverrides?.primaryWine ||
      template?.designConfig?.palette?.primaryWine ||
      "#6D2846",
    accentGold:
      designOverrides?.accentGold ||
      template?.designConfig?.palette?.accentGold ||
      "#C89D54",
    inkText: template?.designConfig?.palette?.inkText || "#2A1726",
  };

  const headingFontClass =
    designOverrides?.headingFont === "Cormorant Garamond"
      ? "font-editorial"
      : designOverrides?.headingFont === "Playfair Display"
      ? "font-serif"
      : profile.displayFontClass || "font-editorial";

  const accentGold = isStarlightTheme ? "#EED29A" : palette.accentGold;
  const heroTextStyle =
    isStarlightTheme || (isPalaceHeroDark && tierSystem.showFullBleedHeroArt)
      ? { color: "#FAF4EB" }
      : { color: "#2A1726" };
  const bodyHeadingStyle = isStarlightTheme
    ? { color: "#FAF4EB" }
    : { color: "#2A1726" };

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
      ? [
          {
            url: profile.artworkImage,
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

  return (
    <div
      className={`relative w-full overflow-hidden border shadow-2xl transition-[height] duration-300 ${outerRadiusClass} ${stageClosedClass}`}
      style={{
        backgroundColor: isStarlightTheme ? "#120D1A" : profile.surfaceBg,
        color: isStarlightTheme ? "#FAF4EB" : palette.inkText,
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
      {tierSystem.showTexture && (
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
          weddingDate={formatReadableDate(merged.weddingDate)}
          replayKey={replayKey}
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
          } ${isFolioLeft && resolvedTierCode === "premium" ? "text-left" : "text-center"}`}
          style={{
            borderBottom: `1px solid ${accentGold}38`,
          }}
        >
          {/* Full-Bleed Atmospheric Artwork Backdrop for Premium & Luxury */}
          {tierSystem.showFullBleedHeroArt && (
            <>
              <img
                src={profile.artworkImage}
                alt=""
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{ background: profile.headerOverlay }}
              />
            </>
          )}

          {/* Subtle Corner Architectural Flourishes */}
          {tierSystem.showCornerOrnaments && (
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
            {resolvedTierCode === "luxury" && (
              <p
                className="mb-3 font-royal text-[10px] font-semibold uppercase tracking-[0.36em]"
                style={{
                  color:
                    isStarlightTheme || isPalaceHeroDark ? "#F3D79B" : palette.primaryWine,
                }}
              >
                {profile.taglinePrefix}
              </p>
            )}

            <p
              className="text-[11px] font-semibold uppercase tracking-[0.28em]"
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
              className={`mt-6 ${headingFontClass} font-semibold tracking-tight leading-[1.2] sm:leading-[1.12] flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 sm:gap-x-3 sm:gap-y-2 break-words ${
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
                className="font-script text-[1.18em] leading-none font-normal px-0.5"
                style={{
                  color:
                    isStarlightTheme || (isPalaceHeroDark && tierSystem.showFullBleedHeroArt)
                      ? "#EED29A"
                      : accentGold,
                }}
              >
                &amp;
              </span>
              <span>{merged.brideName}</span>
            </h1>

            <SectionCrownDivider
              motifKind={profile.motifKind}
              tier={resolvedTierCode}
              accentGold={
                isStarlightTheme || (isPalaceHeroDark && tierSystem.showFullBleedHeroArt)
                  ? "#EED29A"
                  : accentGold
              }
              primaryWine={palette.primaryWine}
            />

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
              <span>{formatReadableDate(merged.weddingDate)}</span>
              {merged.weddingTime && (
                <>
                  <span style={{ color: accentGold }}>&bull;</span>
                  <span>
                    {merged.weddingTime}
                    {weddingEndTime ? ` – ${weddingEndTime}` : ""}
                    {timeZone ? ` ${timeZone.split(" ")[0]}` : ""}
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
                aria-label="Wedding countdown"
              >
                {[
                  { label: "Days", value: countdown.days },
                  { label: "Hours", value: countdown.hours },
                  { label: "Mins", value: countdown.minutes },
                  { label: "Secs", value: countdown.seconds },
                ].map((unit) => (
                  <div
                    key={unit.label}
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
                {merged.events.length} Sacred Ceremonies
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
                Experience Full Invitation &rarr;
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

            {/* 3B. BRIDE & GROOM PORTRAIT SHOWCASE (Premium & Luxury when uploaded) */}
            {resolvedTierCode !== "basic" &&
              (merged.bridePhoto.url || merged.groomPhoto.url) && (
              <section
                className="px-6 py-8 sm:px-10"
                data-testid="renderer-couple-portraits"
                style={{ borderColor: `${accentGold}24` }}
              >
                <div className="mx-auto max-w-xl">
                  <div className="text-center mb-6">
                    <p
                      className="font-royal text-[10px] font-semibold uppercase tracking-[0.3em]"
                      style={{ color: accentGold }}
                    >
                      The Bride &amp; Groom
                    </p>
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
                        <figcaption className="space-y-0.5">
                          <p
                            className="font-royal text-[10px] uppercase tracking-[0.22em]"
                            style={{ color: accentGold }}
                          >
                            The Bride
                          </p>
                          <p
                            className="font-editorial text-xl font-semibold"
                            style={bodyHeadingStyle}
                          >
                            {merged.brideName}
                          </p>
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
                        <figcaption className="space-y-0.5">
                          <p
                            className="font-royal text-[10px] uppercase tracking-[0.22em]"
                            style={{ color: accentGold }}
                          >
                            The Groom
                          </p>
                          <p
                            className="font-editorial text-xl font-semibold"
                            style={bodyHeadingStyle}
                          >
                            {merged.groomName}
                          </p>
                        </figcaption>
                      </figure>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* 4. EDITORIAL LOVE STORY WITH DROP CAP (Premium & Luxury) */}
            {effectiveShowLoveStory && (
              <section
                className="px-6 py-8 sm:px-10"
                style={{ borderColor: `${accentGold}24` }}
              >
                <div className="mx-auto max-w-xl">
                  <div className={isFolioLeft ? "text-left" : "text-center"}>
                    <p
                      className="font-royal text-[10px] font-semibold uppercase tracking-[0.3em]"
                      style={{ color: accentGold }}
                    >
                      Our Chapter
                    </p>
                    <h2
                      className="mt-1.5 font-editorial text-3xl sm:text-4xl font-semibold"
                      style={bodyHeadingStyle}
                    >
                      {merged.loveStory.title || "Our Love Story"}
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
              merged.familyDetails?.groomParents) && (
              <section
                className="px-6 py-10 sm:px-12"
                style={{ borderColor: `${accentGold}24` }}
              >
                <p
                  className="text-center font-royal text-[10px] font-semibold uppercase tracking-[0.3em] mb-7"
                  style={{ color: accentGold }}
                >
                  {resolvedTierCode === "luxury"
                    ? "With Elder Blessings & Warm Hospitality"
                    : "With Love From Our Families"}
                </p>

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
                        Var Paksha &bull; Groom&apos;s Family
                      </p>
                      <p className="mt-2 font-editorial text-xl font-semibold" style={bodyHeadingStyle}>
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
                        Vadhu Paksha &bull; Bride&apos;s Family
                      </p>
                      <p className="mt-2 font-editorial text-xl font-semibold" style={bodyHeadingStyle}>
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
                    {resolvedTierCode === "luxury"
                      ? "Royal Celebration Chronicle"
                      : resolvedTierCode === "premium"
                      ? "The Wedding Itinerary"
                      : "Ceremony Schedule"}
                  </p>
                  <h2
                    className="mt-1.5 font-editorial text-3xl sm:text-4xl font-semibold"
                    style={bodyHeadingStyle}
                  >
                    {resolvedTierCode === "luxury"
                      ? "Sacred Moments & Processions"
                      : "Wedding Celebrations"}
                  </h2>
                  <SectionCrownDivider
                    motifKind={profile.motifKind}
                    tier={resolvedTierCode}
                    accentGold={accentGold}
                    primaryWine={palette.primaryWine}
                  />
                </div>

                {/* BASIC (₹299): Clean Centered Ruled Stationery Ledger */}
                {tierSystem.ceremonyLayout === "classic-ledger" && (
                  <div
                    className="mx-auto max-w-lg divide-y"
                    style={{ borderColor: `${accentGold}40` }}
                  >
                    {merged.events.map((eventItem, idx) => (
                      <div
                        key={eventItem.id || `${eventItem.type}-${idx}`}
                        className="py-5 text-center"
                        style={{ borderColor: `${accentGold}35` }}
                      >
                        <span
                          className="font-royal text-[10px] uppercase tracking-[0.28em]"
                          style={{ color: accentGold }}
                        >
                          {toRomanNumeral(idx)}. {eventItem.type || "Ceremony"}
                        </span>
                        <h3
                          className="mt-1 font-editorial text-2xl font-semibold"
                          style={bodyHeadingStyle}
                        >
                          {eventItem.title || eventItem.type}
                        </h3>
                        <p className="mt-1.5 text-xs tracking-wide opacity-80">
                          {[eventItem.date, eventItem.time, eventItem.venueName]
                            .filter(Boolean)
                            .join("  ·  ")}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* PREMIUM (₹499): Editorial Vertical Gold Rail & Chapter Spread */}
                {tierSystem.ceremonyLayout === "editorial-chapters" && (
                  <div
                    className="mx-auto max-w-xl border-l pl-6 sm:pl-8 space-y-7"
                    style={{ borderColor: `${accentGold}75` }}
                  >
                    {merged.events.map((eventItem, idx) => (
                      <div
                        key={eventItem.id || `${eventItem.type}-${idx}`}
                        className="relative pb-6 border-b last:border-b-0 last:pb-0 text-left"
                        style={{ borderColor: `${accentGold}30` }}
                      >
                        <span
                          className="absolute -left-[29px] sm:-left-[37px] top-1.5 h-2.5 w-2.5 rounded-full border-2"
                          style={{
                            borderColor: palette.primaryWine,
                            backgroundColor: isStarlightTheme ? "#120D1A" : profile.surfaceBg,
                          }}
                          aria-hidden="true"
                        />
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span
                            className="font-royal text-[10px] font-semibold uppercase tracking-[0.26em]"
                            style={{ color: accentGold }}
                          >
                            0{idx + 1} &mdash; {eventItem.type || "Ceremony"}
                          </span>
                          <span className="text-xs font-medium opacity-75">
                            {[eventItem.date, eventItem.time].filter(Boolean).join(" • ")}
                          </span>
                        </div>
                        <h3
                          className="mt-1.5 font-editorial text-2xl font-semibold"
                          style={bodyHeadingStyle}
                        >
                          {eventItem.title || eventItem.type}
                        </h3>
                        <p className="mt-1.5 text-xs opacity-80">
                          {[eventItem.venueName, eventItem.dressCode ? `Attire: ${eventItem.dressCode}` : ""]
                            .filter(Boolean)
                            .join("  •  ")}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* LUXURY (₹699): Royal Procession Chapters (Full Hierarchy Spread) */}
                {tierSystem.ceremonyLayout === "royal-procession" && (
                  <div
                    className="mx-auto max-w-2xl divide-y"
                    style={{ borderColor: `${accentGold}45` }}
                  >
                    {merged.events.map((eventItem, idx) => (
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
                            {toRomanNumeral(idx)}. {eventItem.type || "Ceremony"}
                          </p>
                          <p className="mt-1 text-xs opacity-75">
                            {[eventItem.date, eventItem.time].filter(Boolean).join(" • ")}
                          </p>
                        </div>

                        <div className="sm:col-span-8">
                          <h3
                            className="font-editorial text-2xl sm:text-3xl font-semibold leading-snug"
                            style={bodyHeadingStyle}
                          >
                            {eventItem.title || eventItem.type}
                          </h3>
                          <div className="mt-2 space-y-0.5 text-xs opacity-85">
                            {eventItem.venueName && <p>{eventItem.venueName}</p>}
                            {eventItem.dressCode && (
                              <p className="italic" style={{ color: accentGold }}>
                                Attire: {eventItem.dressCode}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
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
                  Celebration Venue
                </p>
                <h3
                  className="mt-2 font-editorial text-2xl sm:text-3xl font-semibold"
                  style={bodyHeadingStyle}
                >
                  {merged.primaryVenue.venueName}
                </h3>
                <p className="mt-2 text-sm opacity-85 leading-relaxed">
                  {merged.primaryVenue.manualAddress}
                </p>
                {merged.primaryVenue.landmark && (
                  <p className="mt-1.5 text-xs opacity-70">
                    Near {merged.primaryVenue.landmark}
                  </p>
                )}
                {venueInstructions && (
                  <p className="mt-1.5 text-xs italic opacity-75">
                    {venueInstructions}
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

                <button
                  type="button"
                  onClick={handleCopyAddress}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-full border px-5 py-2 font-royal text-[10px] font-semibold uppercase tracking-[0.2em] transition-colors hover:opacity-85"
                  style={{
                    borderColor: accentGold,
                    color: isStarlightTheme ? "#F6DCAA" : palette.primaryWine,
                  }}
                >
                  {copiedAddress ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                      <span>Address Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy Venue Address</span>
                    </>
                  )}
                </button>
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
                    Captured Moments
                  </p>
                  <h2
                    className="mt-1 font-editorial text-3xl font-semibold"
                    style={bodyHeadingStyle}
                  >
                    Couple Gallery
                  </h2>
                </div>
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
              wishes={wishes}
              onSubmitRsvp={onSubmitRsvp}
              onSubmitWish={onSubmitWish}
            />

            {/* 10. CLOSING BLESSING FOOTER */}
            {merged.personalMessage && (
              <footer
                className="px-6 py-12 sm:px-12 text-center"
                style={{ borderColor: `${accentGold}24` }}
              >
                <SectionCrownDivider
                  motifKind={profile.motifKind}
                  tier={resolvedTierCode}
                  accentGold={accentGold}
                  primaryWine={palette.primaryWine}
                />
                <p className="mt-4 mx-auto max-w-lg font-editorial italic text-xl sm:text-2xl leading-relaxed opacity-90">
                  &ldquo;{merged.personalMessage}&rdquo;
                </p>
                <p
                  className="mt-4 font-script text-2xl sm:text-3xl"
                  style={{ color: accentGold }}
                >
                  {merged.groomName} &amp; {merged.brideName}
                </p>
              </footer>
            )}
          </div>
        )}
      </article>
    </div>
  );
}
