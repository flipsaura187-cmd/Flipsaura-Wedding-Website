import React, { useEffect, useRef, useState } from "react";
import { MailOpen, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import { buildCoupleMonogram, sanitizeAssetUrl } from "@/api/invitations";

const PETAL_POSITIONS = [
  { left: "14%", delay: "0s", duration: "6.5s", size: 10 },
  { left: "32%", delay: "1.1s", duration: "7.2s", size: 8 },
  { left: "58%", delay: "0.5s", duration: "6.8s", size: 11 },
  { left: "76%", delay: "1.6s", duration: "7.4s", size: 9 },
  { left: "88%", delay: "0.8s", duration: "6.2s", size: 8 },
];

function checkReducedMotion() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Architectural Rajasthani / Celestial lattice pattern rendered cleanly on hinged gate doors
 * so closed palace gates look richly detailed rather than a flat maroon block.
 */
function GateDoorFiligree({ side, accentGold, isNightGate }) {
  const stroke = accentGold || "#D4AF7A";
  const isLeft = side === "left";

  return (
    <svg
      viewBox="0 0 120 260"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      {/* Double door trim frame */}
      <rect
        x={isLeft ? 8 : 6}
        y="8"
        width="106"
        height="244"
        rx="4"
        fill="none"
        stroke={stroke}
        strokeWidth="1"
        opacity="0.55"
      />
      {/* Half-arch motif meeting cleanly along the vertical center seam */}
      <path
        d={
          isLeft
            ? "M18 242 V92 C18 60 54 40 120 24"
            : "M102 242 V92 C102 60 66 40 0 24"
        }
        fill="none"
        stroke={stroke}
        strokeWidth="1.5"
        opacity="0.78"
      />
      <path
        d={
          isLeft
            ? "M30 242 V98 C30 72 62 56 120 42"
            : "M90 242 V98 C90 72 58 56 0 42"
        }
        fill="none"
        stroke={stroke}
        strokeWidth="0.8"
        strokeDasharray="3 4"
        opacity="0.52"
      />
      {/* Subtle geometric lattice accent */}
      <circle
        cx={isLeft ? 58 : 62}
        cy="130"
        r="16"
        fill="none"
        stroke={stroke}
        strokeWidth="0.75"
        opacity="0.32"
      />
      {isNightGate && (
        <circle
          cx={isLeft ? 48 : 72}
          cy="56"
          r="1.8"
          fill="#FDE7C4"
          opacity="0.75"
        />
      )}
    </svg>
  );
}

/**
 * Interactive opening choreography for BEPLANR digital wedding invitations.
 * Supports three animation tiers: "classic", "envelope", and "gates".
 * Reports phase transitions via onOpenedChange(boolean) so parent containers keep
 * cover height crisp above the fold and reveal the full invitation reliably.
 */
export default function OpeningGateOverlay({
  animationStyle = "classic",
  layoutKey = "floral-ivory-classic",
  palette = {},
  groomName = "Aarav",
  brideName = "Meera",
  monogramInitials = "",
  headerBlessing = "With the blessings of our families",
  replayKey = 0,
  audioUrl = "",
  allowMusic = false,
  onOpenedChange,
}) {
  const [reducedMotion, setReducedMotion] = useState(() => checkReducedMotion());
  const [phase, setPhase] = useState(() =>
    checkReducedMotion() ? "open" : "closed"
  );
  const [isMuted, setIsMuted] = useState(true);
  const audioRef = useRef(null);
  const timerRef = useRef(null);

  const primaryWine = palette?.primaryWine || "#6D2846";
  const accentGold = palette?.accentGold || "#C89D54";
  const ivoryBg = palette?.ivoryBg || "#FCF9F4";
  const champagneBg = palette?.champagneBg || "#F5EDE0";
  const inkText = palette?.inkText || "#2A1726";

  const monogram =
    String(monogramInitials || "").trim() ||
    buildCoupleMonogram(groomName, brideName);
  const safeAudioUrl = sanitizeAssetUrl(audioUrl);
  const hasRealAudio = Boolean(allowMusic && safeAudioUrl);
  const isNightGate = layoutKey === "starlight-seal-gates";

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
    if (reducedMotion) {
      setPhase("open");
      onOpenedChange?.(true);
      return;
    }
    setPhase("closed");
    onOpenedChange?.(false);
  }, [replayKey, animationStyle, reducedMotion]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const triggerOpen = (immediate = false) => {
    if (phase === "open") return;

    if (immediate || reducedMotion) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setPhase("open");
      onOpenedChange?.(true);
      return;
    }

    if (phase === "opening") return;

    setPhase("opening");
    const durationMs =
      animationStyle === "gates" ? 950 : animationStyle === "envelope" ? 850 : 620;

    timerRef.current = setTimeout(() => {
      setPhase("open");
      onOpenedChange?.(true);
    }, durationMs);
  };

  const toggleMusic = async () => {
    if (!hasRealAudio || !audioRef.current) return;
    if (isMuted) {
      try {
        await audioRef.current.play();
        setIsMuted(false);
      } catch {
        setIsMuted(true);
      }
    } else {
      audioRef.current.pause();
      setIsMuted(true);
    }
  };

  const isRevealed = phase === "open";
  const isAnimatingOpen = phase === "opening" || phase === "open";

  return (
    <>
      {/* Audio player rendered strictly when verified audioUrl is provided */}
      {hasRealAudio && (
        <div className="absolute top-3 left-3 z-40">
          <audio ref={audioRef} loop preload="none" src={safeAudioUrl} />
          <button
            type="button"
            onClick={toggleMusic}
            aria-label={isMuted ? "Play invitation music" : "Mute invitation music"}
            className="inline-flex items-center gap-1.5 rounded-full bg-espresso/85 px-3 py-1.5 text-xs font-medium text-ivory shadow-md backdrop-blur-sm border border-amber-200/30 hover:bg-espresso transition-colors"
          >
            {isMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
            )}
            <span>{isMuted ? "Sound Off" : "Music Playing"}</span>
          </button>
        </div>
      )}

      {/* Self-contained interactive cover stage; cleanly hidden once revealed */}
      {!isRevealed && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center overflow-hidden"
          data-testid="opening-gate-overlay"
          data-animation-style={animationStyle}
          data-phase={phase}
          role="dialog"
          aria-modal="false"
          aria-label={`Open wedding invitation for ${groomName} and ${brideName}`}
        >
          {/* Always-visible Skip Intro pill */}
          <button
            type="button"
            onClick={() => triggerOpen(true)}
            className="absolute top-3.5 right-3.5 z-50 inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-espresso shadow-sm border border-black/10 hover:bg-white transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Skip Intro</span>
          </button>

          {/* TIER 3: GATES (Royal Jharokha / Starlit Double Doors + Drifting Petals) */}
          {animationStyle === "gates" && (
            <div
              className={`relative h-full w-full flex overflow-hidden perspective-1200 transition-opacity duration-700 ${
                isAnimatingOpen ? "opacity-95" : "opacity-100"
              }`}
            >
              {/* Subtle floral petals visible as gates swing open */}
              <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
                {PETAL_POSITIONS.map((petal, idx) => (
                  <span
                    key={idx}
                    className="animate-invite-petal absolute top-0 rounded-full opacity-75"
                    style={{
                      left: petal.left,
                      width: `${petal.size}px`,
                      height: `${petal.size * 1.35}px`,
                      backgroundColor: accentGold,
                      animationDelay: petal.delay,
                      animationDuration: petal.duration,
                    }}
                  />
                ))}
              </div>

              {/* Left hinged ornate palace gate */}
              <div
                className="relative h-full w-1/2 origin-left preserve-3d transition-transform duration-[950ms] ease-[cubic-bezier(0.22,1,0.36,1)] border-r"
                style={{
                  background: isNightGate
                    ? `linear-gradient(155deg, ${primaryWine}, #141726)`
                    : `linear-gradient(155deg, ${primaryWine}, #431223)`,
                  borderColor: `${accentGold}99`,
                  transform: isAnimatingOpen ? "rotateY(-108deg)" : "rotateY(0deg)",
                }}
              >
                <GateDoorFiligree
                  side="left"
                  accentGold={accentGold}
                  isNightGate={isNightGate}
                />
              </div>

              {/* Right hinged ornate palace gate */}
              <div
                className="relative h-full w-1/2 origin-right preserve-3d transition-transform duration-[950ms] ease-[cubic-bezier(0.22,1,0.36,1)] border-l"
                style={{
                  background: isNightGate
                    ? `linear-gradient(205deg, ${primaryWine}, #141726)`
                    : `linear-gradient(205deg, ${primaryWine}, #431223)`,
                  borderColor: `${accentGold}99`,
                  transform: isAnimatingOpen ? "rotateY(108deg)" : "rotateY(0deg)",
                }}
              >
                <GateDoorFiligree
                  side="right"
                  accentGold={accentGold}
                  isNightGate={isNightGate}
                />
              </div>

              {/* Centered crest medallion & couple intro guaranteed visible inside the stage */}
              <div
                className={`absolute inset-0 z-40 flex flex-col items-center justify-center px-6 text-center transition-all duration-500 ${
                  isAnimatingOpen ? "opacity-0 scale-95 pointer-events-none" : "opacity-100"
                }`}
              >
                <div className="rounded-2xl bg-espresso/40 px-5 py-5 backdrop-blur-[2px] border border-amber-200/20 max-w-xs w-full shadow-lg">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-amber-200 drop-shadow-sm">
                    {headerBlessing}
                  </p>
                  <h3 className="mt-2 font-editorial text-2xl sm:text-3xl font-semibold text-ivory drop-shadow">
                    {groomName} &amp; {brideName}
                  </h3>
                  <p className="mt-1 text-[11px] uppercase tracking-[0.2em] text-amber-100/80">
                    Wedding Invitation
                  </p>

                  <button
                    type="button"
                    onClick={() => triggerOpen(false)}
                    className="mt-5 mx-auto group flex h-24 w-24 flex-col items-center justify-center rounded-full border-2 shadow-xl transition-transform duration-300 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-amber-300"
                    style={{
                      borderColor: "#F6DDA6",
                      background: `radial-gradient(circle at 30% 30%, #F1CE8A, ${accentGold}, #8C6324)`,
                      color: "#221319",
                    }}
                  >
                    <span className="font-editorial text-lg font-bold tracking-wide">
                      {monogram}
                    </span>
                    <span className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.16em]">
                      Open Gates
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TIER 2: ENVELOPE (3D Top Flap Reveal + Monogram Wax Seal) */}
          {animationStyle === "envelope" && (
            <div
              className={`h-full w-full flex items-center justify-center p-5 transition-opacity duration-700 ${
                isAnimatingOpen ? "opacity-0" : "opacity-100"
              }`}
              style={{
                background: `linear-gradient(155deg, ${ivoryBg} 0%, ${champagneBg} 100%)`,
              }}
            >
              <div
                className="relative w-full max-w-sm rounded-2xl border shadow-2xl overflow-hidden perspective-1200"
                style={{
                  borderColor: `${accentGold}99`,
                  backgroundColor: champagneBg,
                  color: inkText,
                }}
              >
                {/* Animated hinged upper envelope flap */}
                <div
                  className="relative z-20 h-28 w-full origin-top preserve-3d transition-transform duration-700 ease-out border-b flex items-end justify-center pb-4"
                  style={{
                    background: `linear-gradient(180deg, ${ivoryBg}, ${champagneBg})`,
                    borderColor: `${accentGold}99`,
                    transform: isAnimatingOpen ? "rotateX(165deg)" : "rotateX(0deg)",
                  }}
                >
                  <span
                    className="text-[10px] font-semibold uppercase tracking-[0.28em]"
                    style={{ color: primaryWine }}
                  >
                    Private Wedding Invitation
                  </span>
                </div>

                {/* Envelope pocket body */}
                <div className="relative z-10 flex flex-col items-center px-6 py-7 text-center">
                  <p className="text-[11px] uppercase tracking-[0.22em] opacity-75">
                    {headerBlessing}
                  </p>
                  <h3 className="mt-2 font-editorial text-3xl font-semibold">
                    {groomName} &amp; {brideName}
                  </h3>

                  <button
                    type="button"
                    onClick={() => triggerOpen(false)}
                    className="mt-5 inline-flex items-center gap-2 rounded-full px-6 py-3 text-xs font-bold uppercase tracking-[0.16em] text-ivory shadow-lg transition-transform duration-200 hover:scale-105 focus:outline-none focus:ring-2"
                    style={{
                      backgroundColor: primaryWine,
                      boxShadow: `0 10px 24px -8px ${primaryWine}`,
                    }}
                  >
                    <MailOpen className="w-4 h-4 text-amber-200" aria-hidden="true" />
                    <span>Break Seal &amp; Open ({monogram})</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TIER 1: CLASSIC (Soft Veil Editorial Silk Reveal) */}
          {animationStyle === "classic" && (
            <div
              className={`h-full w-full flex items-center justify-center p-5 transition-all duration-700 ease-out ${
                isAnimatingOpen ? "opacity-0 scale-105" : "opacity-100 scale-100"
              }`}
              style={{
                background: `radial-gradient(circle at top, ${ivoryBg} 0%, ${champagneBg} 100%)`,
                color: inkText,
              }}
            >
              <div
                className="w-full max-w-sm rounded-2xl border p-6 text-center shadow-xl bg-white/85 backdrop-blur-sm"
                style={{ borderColor: `${accentGold}99` }}
              >
                <div
                  className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border font-editorial text-base font-bold"
                  style={{
                    borderColor: accentGold,
                    color: primaryWine,
                    backgroundColor: ivoryBg,
                  }}
                >
                  {monogram}
                </div>
                <p
                  className="mt-3.5 text-[10px] font-semibold uppercase tracking-[0.25em]"
                  style={{ color: accentGold }}
                >
                  {headerBlessing}
                </p>
                <h3 className="mt-2 font-editorial text-3xl font-semibold">
                  {groomName} &amp; {brideName}
                </h3>
                <p className="mt-2 text-xs opacity-75">
                  Tap below to unveil our wedding celebration details
                </p>
                <button
                  type="button"
                  onClick={() => triggerOpen(false)}
                  className="mt-5 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-ivory shadow-md transition-transform hover:scale-105"
                  style={{ backgroundColor: primaryWine }}
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
                  <span>Tap to Open Invitation</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
