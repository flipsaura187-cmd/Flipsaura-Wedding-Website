import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Check,
  Clock,
  Copy,
  Heart,
  MapPin,
  Sparkles,
  Users,
} from "lucide-react";
import { buildCoupleMonogram, sanitizeAssetUrl } from "@/api/invitations";
import OpeningGateOverlay from "./OpeningGateOverlay";
import TemplateArtwork from "./TemplateArtwork";
import WatermarkOverlay from "./WatermarkOverlay";
import LuxuryGuestInteractions from "./LuxuryGuestInteractions";
import { cldUrl } from "@/lib/cloudinary";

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

function buildDemoFallbackEvents(weddingDate, primaryVenue) {
  const venueLabel = primaryVenue?.venueName || "The Heritage Courtyard";
  const venueAddr =
    primaryVenue?.manualAddress || "Exhibition Road, Near Gandhi Maidan, Patna, Bihar";

  return [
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
}

function checkInitialReducedMotion() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Safe, reusable BEPLANR Digital Wedding Invitation Renderer.
 * Renders pure React JSX text nodes (zero raw HTML injection), keeps closed opening gates
 * framed cleanly above the fold without nested scroll traps, and reveals full invitation sections.
 */
export default function InvitationRenderer({
  template,
  content,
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
  const [isOpened, setIsOpened] = useState(
    () => !interactiveOpening || checkInitialReducedMotion()
  );

  useEffect(() => {
    if (!interactiveOpening || checkInitialReducedMotion()) {
      setIsOpened(true);
    } else {
      setIsOpened(false);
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

    const rawEvents =
      Array.isArray(source?.events) && source.events.length > 0
        ? source.events
        : demoShowcase
        ? buildDemoFallbackEvents(source?.weddingDate || sample?.weddingDate, primaryVenue)
        : [];

    const resolvedBrideName = source?.brideName || sample?.brideName || "Ananya";
    const resolvedGroomName = source?.groomName || sample?.groomName || "Rohan";
    const explicitMonogram = String(source?.monogramInitials || "").trim();
    const sampleMonogram = String(sample?.monogramInitials || "").trim();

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
          (demoShowcase ? "Mrs. Sunita & Mr. Vikramaditya Verma" : ""),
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
    };
  }, [template, content, demoShowcase]);

  const palette = {
    ivoryBg: template?.designConfig?.palette?.ivoryBg || "#FCF9F4",
    champagneBg: template?.designConfig?.palette?.champagneBg || "#F5EDE0",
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
      : "font-editorial";

  const layoutKey = template?.layoutKey || "floral-ivory-classic";
  const animationStyle = template?.animationStyle || "classic";
  const isStarlightTheme = layoutKey === "starlight-seal-gates";
  const starlightHeadingStyle = isStarlightTheme ? { color: "#FAF4EB" } : undefined;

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

  const cardSurfaceStyle = {
    backgroundColor: isStarlightTheme
      ? "rgba(255,255,255,0.06)"
      : "rgba(255,255,255,0.82)",
    borderColor: `${palette.accentGold}55`,
  };

  const validGalleryPhotos = merged.gallery.filter((item) =>
    Boolean(sanitizeAssetUrl(item?.url))
  );

  // Constrain closed height cleanly above the fold so the gate controls stay centered and visible.
  const stageClosedClass = !isOpened
    ? heroSummaryMode
      ? "h-[460px] overflow-hidden"
      : "h-[480px] sm:h-[520px] overflow-hidden"
    : "h-auto";

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border shadow-lg transition-[height] duration-300 ${stageClosedClass}`}
      style={{
        backgroundColor: isStarlightTheme ? "#191522" : palette.ivoryBg,
        color: isStarlightTheme ? "#FAF4EB" : palette.inkText,
        borderColor: `${palette.accentGold}66`,
      }}
      data-testid="invitation-renderer"
      data-layout-key={layoutKey}
      data-opened={isOpened ? "true" : "false"}
    >
      {/* Interactive cover veil / envelope / gates */}
      {interactiveOpening && (
        <OpeningGateOverlay
          animationStyle={animationStyle}
          layoutKey={layoutKey}
          palette={palette}
          groomName={merged.groomName}
          brideName={merged.brideName}
          monogramInitials={merged.monogramInitials}
          headerBlessing={merged.headerBlessing}
          replayKey={replayKey}
          audioUrl={audioUrl}
          allowMusic={allowMusic}
          onOpenedChange={setIsOpened}
        />
      )}

      {/* Mandatory watermark overlay when previewing unpaid invitations */}
      <WatermarkOverlay visible={Boolean(watermark)} compact={compact || heroSummaryMode} />

      {/* Invitation Card Flow: shows crisp hero greeting immediately underneath parting doors */}
      <article className="relative z-10 flex flex-col">
        {/* 1. HERO COUPLE & HEADER BLESSING */}
        <header
          className={`relative text-center border-b ${
            heroSummaryMode
              ? "px-5 py-7 sm:px-6 sm:py-8"
              : "px-5 py-9 sm:px-8 sm:py-11"
          }`}
          style={{
            background: isStarlightTheme
              ? `linear-gradient(170deg, ${palette.primaryWine} 0%, #191522 100%)`
              : `linear-gradient(170deg, ${palette.champagneBg} 0%, ${palette.ivoryBg} 100%)`,
            borderColor: `${palette.accentGold}40`,
          }}
        >
          <p
            className="text-[11px] font-semibold uppercase tracking-[0.26em]"
            style={{ color: palette.accentGold }}
          >
            {merged.headerBlessing}
          </p>

          <div
            className="mx-auto mt-3.5 flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border font-editorial text-lg sm:text-xl font-bold shadow-sm"
            style={{
              borderColor: palette.accentGold,
              backgroundColor: isStarlightTheme
                ? "rgba(255,255,255,0.08)"
                : "#FFFFFFCC",
              color: isStarlightTheme ? "#FDE7C4" : palette.primaryWine,
            }}
          >
            {merged.monogramInitials}
          </div>

          <h1
            className={`mt-4 ${headingFontClass} font-semibold tracking-tight leading-tight ${
              heroSummaryMode ? "text-3xl sm:text-4xl" : "text-4xl sm:text-5xl"
            }`}
            style={starlightHeadingStyle}
          >
            {merged.groomName}{" "}
            <span
              className="font-serif italic font-normal"
              style={{ color: palette.accentGold }}
            >
              &amp;
            </span>{" "}
            {merged.brideName}
          </h1>

          <p className="mt-2.5 text-sm opacity-85 max-w-md mx-auto">
            {merged.coverHeadline}
          </p>

          <div
            className="mt-4 inline-flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 rounded-full border px-4 py-1.5 text-xs font-medium"
            style={cardSurfaceStyle}
          >
            <span className="inline-flex items-center gap-1.5">
              <Calendar
                className="w-3.5 h-3.5"
                style={{ color: palette.accentGold }}
                aria-hidden="true"
              />
              {formatReadableDate(merged.weddingDate)}
            </span>
            {merged.weddingTime && (
              <span className="inline-flex items-center gap-1.5 opacity-85">
                <Clock
                  className="w-3.5 h-3.5"
                  style={{ color: palette.accentGold }}
                  aria-hidden="true"
                />
                {merged.weddingTime}
                {weddingEndTime ? ` – ${weddingEndTime}` : ""}
                {timeZone ? ` (${timeZone.split(" ")[0]})` : ""}
              </span>
            )}
          </div>

          {/* 2. LIVE COUNTDOWN WIDGET */}
          {showCountdown && countdown && (
            <div
              className="mt-5 grid grid-cols-4 gap-2 max-w-xs sm:max-w-sm mx-auto"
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
                  className="rounded-xl border py-2 px-1.5 backdrop-blur-sm"
                  style={cardSurfaceStyle}
                >
                  <div
                    className="font-editorial text-lg sm:text-2xl font-bold leading-none"
                    style={{
                      color: isStarlightTheme ? "#FDE7C4" : palette.primaryWine,
                    }}
                  >
                    {String(unit.value).padStart(2, "0")}
                  </div>
                  <div className="mt-1 text-[10px] uppercase tracking-wider opacity-75">
                    {unit.label}
                  </div>
                </div>
              ))}
            </div>
          )}
        </header>

        {/* Hero Summary Mode: clean compact highlight without multi-screen overflow or nested scrollbars */}
        {isOpened && heroSummaryMode && (
          <section className="px-5 py-5 space-y-4">
            <div
              className="rounded-xl border p-4 text-left"
              style={cardSurfaceStyle}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-[10px] font-semibold uppercase tracking-[0.2em]"
                  style={{ color: palette.accentGold }}
                >
                  Main Ceremony &amp; Venue
                </span>
                <span className="text-[11px] font-medium opacity-75">
                  {merged.events.length} Celebrations
                </span>
              </div>
              <p className="mt-1 font-serif text-base font-semibold" style={starlightHeadingStyle}>
                {merged.primaryVenue.venueName}
              </p>
              <p className="mt-0.5 text-xs opacity-80">
                {merged.primaryVenue.manualAddress}
              </p>
            </div>

            {onExpandFullPreview && (
              <button
                type="button"
                onClick={onExpandFullPreview}
                className="w-full rounded-xl py-2.5 px-4 text-xs font-semibold uppercase tracking-wider text-ivory shadow-sm transition-opacity hover:opacity-95"
                style={{ backgroundColor: palette.primaryWine }}
              >
                Open Full Multi-Ceremony Preview &rarr;
              </button>
            )}
          </section>
        )}

        {/* Full Interactive Sections rendered cleanly when opened in full view */}
        {isOpened && !heroSummaryMode && (
          <>
            {/* 3. COVER FEATURE ARTWORK OR PHOTO */}
            <section className="px-5 pt-7 sm:px-8">
              <div
                className="overflow-hidden rounded-2xl border shadow-sm"
                style={{ borderColor: `${palette.accentGold}45` }}
              >
                {merged.coverImageUrl ? (
                  <img
                    src={cldUrl(merged.coverImageUrl, "f_auto,q_auto,w_900")}
                    alt={`${merged.groomName} and ${merged.brideName} wedding portrait`}
                    decoding="async"
                    fetchPriority="high"
                    className="h-56 sm:h-64 w-full object-cover"
                  />
                ) : (
                  <TemplateArtwork
                    template={template}
                    groomName={merged.groomName}
                    brideName={merged.brideName}
                    subtitle="Auspicious Celebration"
                    variant="cover"
                    className="h-48 sm:h-56 w-full"
                  />
                )}
              </div>
            </section>

            {/* 4. OUR LOVE STORY */}
            {showLoveStory && merged.loveStory?.narrative && (
              <section className="px-5 pt-8 sm:px-8 text-center">
                <div
                  className="mx-auto max-w-xl rounded-2xl border p-5 sm:p-6"
                  style={cardSurfaceStyle}
                >
                  <div
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em]"
                    style={{ color: palette.accentGold }}
                  >
                    <Heart className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{merged.loveStory.title || "Our Love Story"}</span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed opacity-90">
                    {merged.loveStory.narrative}
                  </p>
                </div>
              </section>
            )}

            {/* 5. FAMILY BLESSINGS */}
            {(merged.familyDetails?.brideParents ||
              merged.familyDetails?.groomParents) && (
              <section className="px-5 pt-7 sm:px-8">
                <div className="text-center mb-4">
                  <div
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em]"
                    style={{ color: palette.accentGold }}
                  >
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>With Love From Our Families</span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-2xl mx-auto">
                  {merged.familyDetails.groomParents && (
                    <div
                      className="rounded-2xl border p-4 text-center"
                      style={cardSurfaceStyle}
                    >
                      <p
                        className="text-[10px] font-semibold uppercase tracking-[0.2em]"
                        style={{ color: palette.accentGold }}
                      >
                        Groom&apos;s Family
                      </p>
                      <p className="mt-1.5 font-serif text-base font-semibold" style={starlightHeadingStyle}>
                        {merged.familyDetails.groomParents}
                      </p>
                      {merged.familyDetails.groomFamilyNote && (
                        <p className="mt-1 text-xs opacity-75">
                          {merged.familyDetails.groomFamilyNote}
                        </p>
                      )}
                    </div>
                  )}
                  {merged.familyDetails.brideParents && (
                    <div
                      className="rounded-2xl border p-4 text-center"
                      style={cardSurfaceStyle}
                    >
                      <p
                        className="text-[10px] font-semibold uppercase tracking-[0.2em]"
                        style={{ color: palette.accentGold }}
                      >
                        Bride&apos;s Family
                      </p>
                      <p className="mt-1.5 font-serif text-base font-semibold" style={starlightHeadingStyle}>
                        {merged.familyDetails.brideParents}
                      </p>
                      {merged.familyDetails.brideFamilyNote && (
                        <p className="mt-1 text-xs opacity-75">
                          {merged.familyDetails.brideFamilyNote}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* 6. WEDDING FUNCTIONS SCHEDULE */}
            {merged.events.length > 0 && (
              <section className="px-5 pt-8 sm:px-8">
                <div className="text-center mb-5">
                  <p
                    className="text-[11px] font-semibold uppercase tracking-[0.24em]"
                    style={{ color: palette.accentGold }}
                  >
                    Ceremony Itinerary
                  </p>
                  <h2 className="mt-1 font-editorial text-2xl sm:text-3xl font-semibold" style={starlightHeadingStyle}>
                    Wedding Celebrations
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-2xl mx-auto">
                  {merged.events.map((eventItem, idx) => (
                    <div
                      key={eventItem.id || `${eventItem.type}-${idx}`}
                      className="rounded-2xl border p-4 text-left flex flex-col justify-between"
                      style={cardSurfaceStyle}
                    >
                      <div>
                        <span
                          className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                          style={{
                            backgroundColor: `${palette.accentGold}24`,
                            color: isStarlightTheme
                              ? "#FDE7C4"
                              : palette.primaryWine,
                          }}
                        >
                          {eventItem.type || "Ceremony"}
                        </span>
                        <h3 className="mt-2 font-serif text-lg font-semibold leading-snug" style={starlightHeadingStyle}>
                          {eventItem.title || eventItem.type}
                        </h3>
                      </div>

                      <div className="mt-3 space-y-1 text-xs opacity-85">
                        {(eventItem.date || eventItem.time) && (
                          <p className="flex items-center gap-1.5">
                            <Calendar
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: palette.accentGold }}
                              aria-hidden="true"
                            />
                            <span>
                              {[eventItem.date, eventItem.time]
                                .filter(Boolean)
                                .join(" • ")}
                            </span>
                          </p>
                        )}
                        {eventItem.venueName && (
                          <p className="flex items-center gap-1.5">
                            <MapPin
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: palette.accentGold }}
                              aria-hidden="true"
                            />
                            <span>{eventItem.venueName}</span>
                          </p>
                        )}
                        {eventItem.dressCode && (
                          <p className="flex items-center gap-1.5">
                            <Sparkles
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: palette.accentGold }}
                              aria-hidden="true"
                            />
                            <span>Dress Code: {eventItem.dressCode}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 7. MANUAL VENUE & COPY ADDRESS (NO GOOGLE MAPS) */}
            <section className="px-5 pt-8 sm:px-8">
              <div
                className="mx-auto max-w-xl rounded-2xl border p-5 sm:p-6 text-center"
                style={cardSurfaceStyle}
              >
                <div
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em]"
                  style={{ color: palette.accentGold }}
                >
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Celebration Venue</span>
                </div>
                <h3 className="mt-2 font-serif text-xl font-semibold" style={starlightHeadingStyle}>
                  {merged.primaryVenue.venueName}
                </h3>
                <p className="mt-1.5 text-sm opacity-85 leading-relaxed">
                  {merged.primaryVenue.manualAddress}
                </p>
                {merged.primaryVenue.landmark && (
                  <p className="mt-1 text-xs opacity-70">
                    Landmark: {merged.primaryVenue.landmark}
                  </p>
                )}
                {venueInstructions && (
                  <p className="mt-1.5 text-xs opacity-75 italic">
                    {venueInstructions}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleCopyAddress}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors hover:opacity-90"
                  style={{
                    borderColor: palette.accentGold,
                    color: isStarlightTheme ? "#FDE7C4" : palette.primaryWine,
                    backgroundColor: isStarlightTheme
                      ? "rgba(255,255,255,0.08)"
                      : "rgba(255,255,255,0.88)",
                  }}
                >
                  {copiedAddress ? (
                    <>
                      <Check
                        className="w-3.5 h-3.5 text-emerald-500"
                        aria-hidden="true"
                      />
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

            {/* 8. OPTIONAL GALLERY SECTION */}
            {validGalleryPhotos.length > 0 && (
              <section className="px-5 pt-8 sm:px-8">
                <div className="text-center mb-4">
                  <p
                    className="text-[11px] font-semibold uppercase tracking-[0.24em]"
                    style={{ color: palette.accentGold }}
                  >
                    Captured Moments
                  </p>
                  <h2 className="mt-1 font-editorial text-2xl font-semibold" style={starlightHeadingStyle}>
                    Couple Gallery
                  </h2>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-w-2xl mx-auto">
                  {validGalleryPhotos.map((item, index) => (
                    <figure
                      key={`${item.url}-${index}`}
                      className="overflow-hidden rounded-xl border"
                      style={{ borderColor: `${palette.accentGold}40` }}
                    >
                      <img
                        src={cldUrl(sanitizeAssetUrl(item.url), "f_auto,q_auto,w_600")}
                        alt={item.caption || `Couple memory ${index + 1}`}
                        className="h-32 sm:h-36 w-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    </figure>
                  ))}
                </div>
              </section>
            )}

            {/* 9. LUXURY INTERACTIVE RSVP & GUEST WISHES */}
            <LuxuryGuestInteractions
              allowRsvp={allowRsvp}
              allowGuestWishes={allowGuestWishes}
              rsvpEnabled={Boolean(content?.rsvpEnabled)}
              guestWishesEnabled={Boolean(content?.guestWishesEnabled)}
              interactiveGuestActions={interactiveGuestActions}
              isStarlightTheme={isStarlightTheme}
              palette={palette}
              cardSurfaceStyle={cardSurfaceStyle}
              wishes={wishes}
              onSubmitRsvp={onSubmitRsvp}
              onSubmitWish={onSubmitWish}
            />

            {/* 10. PERSONAL CLOSING MESSAGE */}
            {merged.personalMessage && (
              <footer className="px-5 py-9 sm:px-8 text-center">
                <div
                  className="mx-auto mb-4 h-px w-20 opacity-70"
                  style={{ backgroundColor: palette.accentGold }}
                />
                <p className="mx-auto max-w-lg font-editorial italic text-lg sm:text-xl leading-relaxed opacity-90">
                  &ldquo;{merged.personalMessage}&rdquo;
                </p>
                <p
                  className="mt-3 text-xs font-semibold uppercase tracking-[0.22em]"
                  style={{ color: palette.accentGold }}
                >
                  {merged.groomName} &amp; {merged.brideName}
                </p>
              </footer>
            )}
          </>
        )}
      </article>
    </div>
  );
}
