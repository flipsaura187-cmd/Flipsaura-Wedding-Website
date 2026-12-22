import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Volume2, VolumeX, X } from "lucide-react";
import { buildCoupleMonogram, sanitizeAssetUrl } from "@/api/invitations";
import {
  CURATED_MUSIC_LABELS,
  createAmbientSoundscapeController,
} from "./ambientAudio";
import PlumVelvetEnvelope3D from "./cinema/PlumVelvetEnvelope3D";
import BurgundyBlossomEnvelope3D from "./cinema/BurgundyBlossomEnvelope3D";
import { resolveTemplateProfile } from "./invitationThemes";

const PETAL_POSITIONS = [
  { left: "14%", delay: "0s", duration: "6.4s", size: 9 },
  { left: "34%", delay: "1.2s", duration: "7.3s", size: 7 },
  { left: "58%", delay: "0.5s", duration: "6.9s", size: 10 },
  { left: "78%", delay: "1.6s", duration: "7.2s", size: 8 },
];

function checkReducedMotion() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Embossed architectural crest medallion serving as interactive wax seal or brass palace lock.
 */
function RoyalSealMedallion({ monogram, label, isDarkOrPalace, accentGold, primaryWine }) {
  return (
    <div className="relative flex flex-col items-center">
      <div
        className="relative flex h-24 w-24 items-center justify-center rounded-full border-2 shadow-2xl transition-transform duration-300 group-hover:scale-105"
        style={{
          borderColor: isDarkOrPalace ? "#F3D79B" : accentGold,
          background: isDarkOrPalace
            ? "radial-gradient(circle at 32% 28%, #F4D898 0%, #C89B4D 58%, #7C541C 100%)"
            : `radial-gradient(circle at 32% 28%, ${primaryWine} 0%, #4E1025 85%)`,
          color: isDarkOrPalace ? "#231219" : "#FCECD0",
          boxShadow: "0 14px 34px -8px rgba(18, 8, 12, 0.55), inset 0 1px 2px rgba(255,255,255,0.4)",
        }}
      >
        <div
          className="flex h-[78px] w-[78px] flex-col items-center justify-center rounded-full border border-dashed"
          style={{
            borderColor: isDarkOrPalace ? "rgba(35,18,25,0.38)" : "rgba(252,236,208,0.45)",
          }}
        >
          <span className="font-royal text-base font-bold tracking-[0.12em]">
            {monogram}
          </span>
          <span className="mt-0.5 text-[7.5px] font-semibold uppercase tracking-[0.22em] opacity-85">
            BEPLANR
          </span>
        </div>
      </div>
      <span
        className="mt-3 text-[10px] font-semibold uppercase tracking-[0.28em]"
        style={{ color: isDarkOrPalace ? "#F5D99F" : primaryWine }}
      >
        {label}
      </span>
    </div>
  );
}

/**
 * Interactive full-stage cinematic cover for all 3 reveal tiers:
 * Classic (linen sheet), Envelope (sculpted V-flap + wax seal), and Gates (3D architectural doors).
 */
export default function OpeningGateOverlay({
  animationStyle = "classic",
  layoutKey = "floral-ivory-classic",
  packageTier = "basic",
  palette = {},
  colorTheme = "burgundy-gold",
  groomName = "Aarav",
  brideName = "Meera",
  monogramInitials = "",
  headerBlessing = "With the blessings of our families",
  coverHeadline = "",
  sealCtaLabel = "",
  formalInviteLabel = "",
  venueName = "",
  weddingDate = "",
  compact = false,
  replayKey = 0,
  audioUrl = "",
  musicTrackKey = "shehnai-soft",
  allowMusic = false,
  skipCover = false,
  onOpenedChange,
  onPhaseChange,
}) {
  const { t } = useTranslation("invites");
  const [reducedMotion, setReducedMotion] = useState(() => checkReducedMotion());
  const [phase, setPhase] = useState(() =>
    skipCover || checkReducedMotion() ? "open" : "closed"
  );
  const [isMuted, setIsMuted] = useState(true);
  const [musicNotice, setMusicNotice] = useState("");
  const audioRef = useRef(null);
  const synthRef = useRef(null);
  const timerRef = useRef(null);

  const profile = resolveTemplateProfile(layoutKey);
  const primaryWine = palette?.primaryWine || "#6D2846";
  const accentGold = palette?.accentGold || "#C89D54";

  const monogram =
    String(monogramInitials || "").trim() ||
    buildCoupleMonogram(groomName, brideName);
  const safeAudioUrl = sanitizeAssetUrl(audioUrl);
  const hasRealAudio = Boolean(allowMusic && safeAudioUrl);
  const isDarkOrPalace = profile.isDark || layoutKey === "royal-palace-gates";
  const trackLabel =
    CURATED_MUSIC_LABELS[musicTrackKey] || t("openingGate.defaultTrackLabel");
  const unlockCtaText = t(`renderer.unlockCta.${layoutKey}`, {
    defaultValue: profile.unlockCtaLabel,
  });
  const resolvedUnlockCtaText =
    ((layoutKey === "plum-velvet-envelope" || layoutKey === "burgundy-blossom-3d") &&
      String(sealCtaLabel || "").trim()) ||
    unlockCtaText;
  const resolvedFormalInvitationLabel =
    ((layoutKey === "plum-velvet-envelope" || layoutKey === "burgundy-blossom-3d") &&
      String(formalInviteLabel || "").trim()) ||
    t("renderer.formalInvitation");

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return undefined;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (skipCover || reducedMotion) {
      setPhase("open");
      onPhaseChange?.("open");
      onOpenedChange?.(true);
      return;
    }
    setPhase("closed");
    onPhaseChange?.("closed");
    onOpenedChange?.(false);
  }, [replayKey, animationStyle, reducedMotion, skipCover]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (synthRef.current) {
        synthRef.current.destroy();
        synthRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!allowMusic) {
      if (audioRef.current) audioRef.current.pause();
      if (synthRef.current) synthRef.current.stop();
      setIsMuted(true);
      setMusicNotice("");
    }
  }, [allowMusic]);

  useEffect(() => {
    if (!allowMusic || isMuted || hasRealAudio) return;
    if (!synthRef.current) {
      synthRef.current = createAmbientSoundscapeController();
    }
    let active = true;
    synthRef.current.start(musicTrackKey).then((res) => {
      if (!active) return;
      if (!res?.ok) {
        setIsMuted(true);
        setMusicNotice(res?.error || t("openingGate.tapPlayResume"));
      } else {
        setMusicNotice("");
      }
    });
    return () => {
      active = false;
    };
  }, [musicTrackKey, allowMusic]);

  const triggerOpen = (immediate = false) => {
    if (phase === "open") return;

    if (immediate || reducedMotion) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setPhase("open");
      onPhaseChange?.("open");
      onOpenedChange?.(true);
      return;
    }

    if (phase === "opening") return;

    setPhase("opening");
    onPhaseChange?.("opening");
    const durationMs =
      animationStyle === "gates"
        ? 950
        : layoutKey === "plum-velvet-envelope" || layoutKey === "burgundy-blossom-3d"
        ? 1400
        : animationStyle === "envelope"
        ? 850
        : 620;

    timerRef.current = setTimeout(() => {
      setPhase("open");
      onPhaseChange?.("open");
      onOpenedChange?.(true);
    }, durationMs);
  };

  const toggleMusic = async () => {
    if (!allowMusic) return;
    setMusicNotice("");
    if (isMuted) {
      if (hasRealAudio && audioRef.current) {
        try {
          await audioRef.current.play();
          setIsMuted(false);
          return;
        } catch {
          // Graceful fallback to original Web Audio synthesis if external audio fails or is blocked
        }
      }
      if (!synthRef.current) {
        synthRef.current = createAmbientSoundscapeController();
      }
      const res = await synthRef.current.start(musicTrackKey);
      if (res?.ok) {
        setIsMuted(false);
        setMusicNotice("");
      } else {
        setIsMuted(true);
        setMusicNotice(
          res?.error || t("openingGate.browserBlockedAudio")
        );
      }
    } else {
      if (hasRealAudio && audioRef.current) {
        audioRef.current.pause();
      }
      if (synthRef.current) {
        synthRef.current.stop();
      }
      setIsMuted(true);
    }
  };

  const isRevealed = phase === "open";
  const isAnimatingOpen = phase === "opening" || phase === "open";
  const formattedShortDate = weddingDate
    ? String(weddingDate).trim()
    : "";

  const musicButtonNode = allowMusic ? (
    <div className="flex flex-col items-start gap-1">
      {hasRealAudio && (
        <audio
          ref={audioRef}
          loop
          preload="none"
          src={safeAudioUrl}
          onError={() => {
            setMusicNotice(t("openingGate.audioFallbackSynth"));
          }}
        />
      )}
      <button
        type="button"
        onClick={toggleMusic}
        data-testid="invitation-music-toggle"
        data-track-key={musicTrackKey}
        aria-label={isMuted ? t("openingGate.playMusicAria") : t("openingGate.muteMusicAria")}
        style={{
          backgroundColor: "rgba(26, 12, 20, 0.90)",
          color: "#FAF1E2",
        }}
        className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] shadow-lg backdrop-blur-md border border-[#E5C585]/45 hover:opacity-95 transition-all max-w-[205px] sm:max-w-none"
      >
        {isMuted ? (
          <VolumeX className="w-3.5 h-3.5 shrink-0 text-[#E5C585]" aria-hidden="true" />
        ) : (
          <Volume2 className="w-3.5 h-3.5 shrink-0 text-[#E5C585]" aria-hidden="true" />
        )}
        <span className="inline-flex items-center gap-1.5 truncate">
          {!isMuted && (
            <span className="inline-flex items-end gap-0.5 h-2.5 shrink-0" aria-hidden="true">
              <span className="w-0.5 h-2 bg-[#E5C585] animate-invite-eq" />
              <span className="w-0.5 h-2.5 bg-[#F5DDA8] animate-invite-eq" style={{ animationDelay: "180ms" }} />
              <span className="w-0.5 h-1.5 bg-[#E5C585] animate-invite-eq" style={{ animationDelay: "340ms" }} />
            </span>
          )}
          <span className="sm:hidden">{isMuted ? t("openingGate.soundOff") : t("openingGate.playing")}</span>
          <span className="hidden sm:inline truncate">
            {isMuted ? t("openingGate.playTrack", { track: trackLabel }) : trackLabel}
          </span>
        </span>
      </button>
      {musicNotice && (
        <span
          role="status"
          className="pointer-events-auto rounded-lg bg-black/80 px-2.5 py-1 text-[10px] font-medium text-amber-100 shadow"
        >
          {musicNotice}
        </span>
      )}
    </div>
  ) : null;

  return (
    <>
      {/* Curated Sound Dock when already unveiled (sits cleanly top-left inside hero margin) */}
      {allowMusic && isRevealed && (
        <div className="absolute top-3 left-3 z-40 pointer-events-none">
          {musicButtonNode}
        </div>
      )}

      {/* Full-Stage Cover Experience */}
      {!isRevealed && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center overflow-hidden"
          data-testid="opening-gate-overlay"
          data-animation-style={animationStyle}
          data-phase={phase}
          role="dialog"
          aria-modal="false"
          aria-label={t("openingGate.dialogAria", { groom: groomName, bride: brideName })}
        >
          {/* Single non-overlapping top controls row for Music + Skip Intro */}
          <div className="absolute inset-x-3 top-3 z-50 flex items-center justify-between gap-2 pointer-events-none">
            <div>{musicButtonNode}</div>
            <button
              type="button"
              onClick={() => triggerOpen(true)}
              className="pointer-events-auto inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-espresso shadow-md border border-black/15 hover:bg-white transition-colors shrink-0"
            >
              <X className="w-3 h-3" aria-hidden="true" />
              <span>{t("openingGate.skipIntro")}</span>
            </button>
          </div>

          {/* LUXURY GATES: Full-bleed Architectural Doors with Gold Filigree & Monogram Seal */}
          {animationStyle === "gates" && (
            <div
              className={`relative h-full w-full flex overflow-hidden perspective-1200 transition-opacity duration-700 ${
                isAnimatingOpen ? "opacity-95" : "opacity-100"
              }`}
            >
              <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
                {PETAL_POSITIONS.map((petal, idx) => (
                  <span
                    key={idx}
                    className="animate-invite-petal absolute top-0 rounded-full opacity-70"
                    style={{
                      left: petal.left,
                      width: `${petal.size}px`,
                      height: `${petal.size * 1.35}px`,
                      backgroundColor: "#E8C684",
                      animationDelay: petal.delay,
                      animationDuration: petal.duration,
                    }}
                  />
                ))}
              </div>

              {/* Left Hinged Architectural Door */}
              <div
                className="relative h-full w-1/2 origin-left preserve-3d overflow-hidden transition-transform duration-[950ms] ease-[cubic-bezier(0.22,1,0.36,1)] border-r border-[#E5C585]/60"
                style={{
                  transform: isAnimatingOpen ? "rotateY(-108deg)" : "rotateY(0deg)",
                }}
              >
                <img
                  src={profile.artworkImage}
                  alt=""
                  className="h-full w-[200%] max-w-none object-cover object-left"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(90deg, rgba(16,8,16,0.52) 0%, rgba(16,8,16,0.72) 100%)",
                  }}
                />
                <div className="absolute inset-y-4 left-3 right-1 border border-[#E5C585]/35 pointer-events-none" />
              </div>

              {/* Right Hinged Architectural Door */}
              <div
                className="relative h-full w-1/2 origin-right preserve-3d overflow-hidden transition-transform duration-[950ms] ease-[cubic-bezier(0.22,1,0.36,1)] border-l border-[#E5C585]/60"
                style={{
                  transform: isAnimatingOpen ? "rotateY(108deg)" : "rotateY(0deg)",
                }}
              >
                <img
                  src={profile.artworkImage}
                  alt=""
                  className="h-full w-[200%] max-w-none object-cover object-right -translate-x-1/2"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(270deg, rgba(16,8,16,0.52) 0%, rgba(16,8,16,0.72) 100%)",
                  }}
                />
                <div className="absolute inset-y-4 right-3 left-1 border border-[#E5C585]/35 pointer-events-none" />
              </div>

              {/* Centered Typographic Vignette & Seal Clasp fades rapidly before doors clear */}
              <div
                className={`absolute inset-0 z-40 flex flex-col items-center justify-center px-6 text-center transition-all duration-200 ${
                  isAnimatingOpen ? "opacity-0 scale-95 pointer-events-none" : "opacity-100"
                }`}
              >
                <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#F3D79B]">
                  {headerBlessing}
                </p>

                <h3 className="mt-3 font-editorial text-3xl sm:text-5xl font-semibold text-[#FCF7EE] drop-shadow flex flex-wrap items-center justify-center gap-x-3">
                  <span>{groomName}</span>
                  <span className="font-script text-[1.15em] font-normal text-[#EED29A] inline-block pl-1 pr-2">
                    &amp;
                  </span>
                  <span>{brideName}</span>
                </h3>

                {formattedShortDate && (
                  <p className="mt-2 font-royal text-[11px] uppercase tracking-[0.28em] text-[#EADCC4]">
                    {formattedShortDate}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => triggerOpen(false)}
                  className="mt-7 group focus:outline-none"
                >
                  <RoyalSealMedallion
                    monogram={monogram}
                    label={unlockCtaText}
                    isDarkOrPalace={true}
                    accentGold={accentGold}
                    primaryWine={primaryWine}
                  />
                </button>
              </div>
            </div>
          )}

          {/* ENVELOPE: Royal Plum Velvet 3D Layered Envelope + Wax Seal */}
          {animationStyle === "envelope" && layoutKey === "plum-velvet-envelope" && (
            <PlumVelvetEnvelope3D
              groomName={groomName}
              brideName={brideName}
              monogram={monogram}
              headerBlessing={headerBlessing}
              coverHeadline={coverHeadline}
              weddingDate={formattedShortDate}
              venueName={venueName}
              formalInvitationLabel={resolvedFormalInvitationLabel}
              unlockCtaText={resolvedUnlockCtaText}
              colorTheme={colorTheme}
              phase={phase}
              reducedMotion={reducedMotion}
              compact={compact}
              onRequestOpen={() => triggerOpen(false)}
            />
          )}

          {/* ENVELOPE: Burgundy Blossom Atelier 3D Dual-Tone Envelope (Template #8) */}
          {animationStyle === "envelope" && layoutKey === "burgundy-blossom-3d" && (
            <BurgundyBlossomEnvelope3D
              groomName={groomName}
              brideName={brideName}
              monogram={monogram}
              headerBlessing={headerBlessing}
              coverHeadline={coverHeadline}
              weddingDate={formattedShortDate}
              venueName={venueName}
              formalInvitationLabel={resolvedFormalInvitationLabel}
              unlockCtaText={resolvedUnlockCtaText}
              colorTheme={colorTheme}
              phase={phase}
              reducedMotion={reducedMotion}
              compact={compact}
              onRequestOpen={() => triggerOpen(false)}
            />
          )}

          {/* ENVELOPE: Sunlit Textured Paper + Hinged V-Flap + Wax Seal */}
          {animationStyle === "envelope" &&
            layoutKey !== "plum-velvet-envelope" &&
            layoutKey !== "burgundy-blossom-3d" && (
            <div
              className={`relative h-full w-full flex items-center justify-center transition-opacity duration-700 ${
                isAnimatingOpen ? "opacity-0" : "opacity-100"
              }`}
            >
              {profile.artworkImage && (
                <img
                  src={profile.artworkImage}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                />
              )}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "radial-gradient(circle at 50% 52%, rgba(252,248,242,0.88) 0%, rgba(242,232,216,0.72) 55%, rgba(42,23,38,0.28) 100%)",
                }}
              />

              {/* Centered Pocket Foil + Hinged V-Flap */}
              <div className="relative z-10 w-[88%] max-w-md overflow-hidden shadow-2xl border border-[#C89D54]/50 bg-[#FBF7F0]">
                <div
                  className="relative z-20 h-32 w-full origin-top preserve-3d transition-transform duration-700 ease-out flex flex-col items-center justify-center border-b border-[#C89D54]/45"
                  style={{
                    background:
                      "linear-gradient(180deg, #F5ECDC 0%, #EDE0CA 100%)",
                    transform: isAnimatingOpen ? "rotateX(165deg)" : "rotateX(0deg)",
                  }}
                >
                  <span
                    className="text-[9px] font-semibold uppercase tracking-[0.32em]"
                    style={{ color: primaryWine }}
                  >
                    {t("openingGate.privateSuite")}
                  </span>
                </div>

                <div className="relative px-7 pb-8 pt-6 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#7A6470]">
                    {headerBlessing}
                  </p>
                  <h3 className="mt-2.5 font-editorial text-3xl sm:text-4xl font-semibold text-[#2A1726]">
                    {groomName}{" "}
                    <span
                      className="font-script text-[1.15em] font-normal"
                      style={{ color: primaryWine }}
                    >
                      &amp;
                    </span>{" "}
                    {brideName}
                  </h3>
                  {formattedShortDate && (
                    <p className="mt-1.5 font-royal text-[11px] tracking-[0.22em] text-[#6B5461]">
                      {formattedShortDate}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => triggerOpen(false)}
                    className="mt-6 group mx-auto inline-flex flex-col items-center focus:outline-none"
                  >
                    <RoyalSealMedallion
                      monogram={monogram}
                      label={unlockCtaText}
                      isDarkOrPalace={false}
                      accentGold={accentGold}
                      primaryWine={primaryWine}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* CLASSIC: Handmade Stationery Card Reveal */}
          {animationStyle === "classic" && (
            <div
              className={`relative h-full w-full flex items-center justify-center transition-all duration-700 ease-out ${
                isAnimatingOpen ? "opacity-0 scale-105" : "opacity-100 scale-100"
              }`}
            >
              <img
                src={profile.artworkImage}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "radial-gradient(circle at 50% 50%, rgba(252,248,242,0.88) 0%, rgba(252,248,242,0.45) 56%, rgba(252,248,242,0.1) 100%)",
                }}
              />

              <div className="relative z-10 max-w-sm px-6 py-8 text-center">
                <p
                  className="text-[10px] font-semibold uppercase tracking-[0.3em]"
                  style={{ color: primaryWine }}
                >
                  {headerBlessing}
                </p>

                <h3
                  className={`mt-3 ${profile.displayFontClass} text-3xl sm:text-4xl font-semibold text-[#2A1726] leading-tight`}
                >
                  {groomName}
                  <span
                    className="block font-script text-3xl font-normal my-0.5"
                    style={{ color: accentGold }}
                  >
                    {t("openingGate.andWord")}
                  </span>
                  {brideName}
                </h3>

                <div
                  className="mx-auto my-4 h-px w-16"
                  style={{ backgroundColor: accentGold }}
                />

                {formattedShortDate && (
                  <p className="font-royal text-[11px] uppercase tracking-[0.24em] text-[#5C4652]">
                    {formattedShortDate}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => triggerOpen(false)}
                  className="mt-6 inline-flex items-center gap-2 rounded-full border px-7 py-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-ivory shadow-md transition-transform hover:scale-105"
                  style={{
                    backgroundColor: primaryWine,
                    borderColor: accentGold,
                  }}
                >
                  <span>{unlockCtaText}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
