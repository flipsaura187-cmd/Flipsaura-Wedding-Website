import React, { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { resolveBlossomColorTheme } from "../invitationThemes";

/**
 * Template #8 — Starting Cinematic 3D Luxury Envelope.
 * Handcrafted cotton-paper stationery (#F8F4EC) or deep burgundy velvet (#542638)
 * with embossed botanical relief, metallic champagne-gold (#C6A46A) accents,
 * dimensional wax seal with dynamic monogram, smooth 3D V-flap rotation, and an
 * inner invitation card that emerges upward from the pocket before handoff.
 */
export default function BurgundyBlossomEnvelope3D({
  groomName = "",
  brideName = "",
  monogram = "",
  headerBlessing = "",
  coverHeadline = "",
  weddingDate = "",
  venueName = "",
  formalInvitationLabel = "Formal Wedding Invitation",
  unlockCtaText = "Tap to Open",
  phase = "closed",
  reducedMotion = false,
  compact = false,
  colorTheme = "cream-blush-botanical",
  onRequestOpen,
}) {
  const palette = resolveBlossomColorTheme(colorTheme);
  const isDark = Boolean(palette.isDark);
  const [beat, setBeat] = useState("idle");
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const stageRef = useRef(null);
  const timersRef = useRef([]);

  const clearTimers = () => {
    for (const id of timersRef.current) clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => {
    clearTimers();
    if (phase === "closed") {
      setBeat("idle");
      return undefined;
    }
    if (phase === "open") {
      setBeat("revealed");
      return undefined;
    }
    if (phase === "opening") {
      setTilt({ x: 0, y: 0 });
      if (reducedMotion) {
        setBeat("handoff");
        return undefined;
      }
      setBeat("seal-release");
      timersRef.current.push(setTimeout(() => setBeat("flap-open"), 190));
      timersRef.current.push(setTimeout(() => setBeat("card-emerge"), 520));
      timersRef.current.push(setTimeout(() => setBeat("handoff"), 1020));
    }
    return clearTimers;
  }, [phase, reducedMotion]);

  useEffect(() => clearTimers, []);

  const handlePointerMove = (e) => {
    if (reducedMotion || phase !== "closed" || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    setTilt({
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    });
  };

  const resetTilt = () => setTilt({ x: 0, y: 0 });

  const isClosed = phase === "closed";
  const sealReleasing =
    beat === "seal-release" || beat === "flap-open" || beat === "card-emerge" || beat === "handoff";
  const flapOpen = beat === "flap-open" || beat === "card-emerge" || beat === "handoff";
  const cardEmerging = beat === "card-emerge" || beat === "handoff";
  const handoffOut = beat === "handoff";

  const tiltX = isClosed && !reducedMotion ? (-tilt.y * 4.5).toFixed(2) : "0";
  const tiltY = isClosed && !reducedMotion ? (tilt.x * 5.5).toFixed(2) : "0";
  const lightX = (tilt.x * 35 + 50).toFixed(0);
  const lightY = (tilt.y * 35 + 32).toFixed(0);

  const stageBg = isDark
    ? "radial-gradient(ellipse at 50% 24%, #652E44 0%, #542638 56%, #35251F 100%)"
    : "radial-gradient(ellipse at 50% 24%, #FCFBF8 0%, #F8F4EC 58%, #EFE7DC 100%)";

  const envelopePaper = isDark
    ? "linear-gradient(165deg, #5D2A3E 0%, #441D2D 65%, #35251F 100%)"
    : "linear-gradient(165deg, #FBF9F4 0%, #F5EFE4 65%, #EDE4D6 100%)";
  const flapFill = isDark ? "#542638" : "#F8F4EC";
  const foldStroke = isDark ? "rgba(198, 164, 106, 0.34)" : "rgba(198, 164, 106, 0.42)";
  const textPrimary = isDark ? "#F8F4EC" : "#35251F";
  const textMuted = isDark ? "rgba(248, 244, 236, 0.72)" : "rgba(53, 37, 31, 0.72)";
  const goldAccent = "#C6A46A";
  const burgundyAccent = isDark ? "#C6A46A" : "#542638";

  const triggerOpen = (e) => {
    e?.stopPropagation?.();
    if (isClosed && typeof onRequestOpen === "function") {
      onRequestOpen();
    }
  };

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      onClick={triggerOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          triggerOpen(e);
        }
      }}
      aria-label={`${unlockCtaText} — ${brideName} & ${groomName}`}
      data-testid="burgundy-blossom-3d-stage"
      data-beat={beat}
      className={`relative flex h-full w-full cursor-pointer flex-col items-center justify-between overflow-hidden px-4 py-5 sm:py-7 transition-all duration-500 ${
        handoffOut ? "opacity-0 scale-[1.04]" : "opacity-100 scale-100"
      }`}
      style={{ background: stageBg }}
    >
      {/* Fine-Art Floral Stationery Flatlay Background */}
      <img
        src={
          isDark
            ? "/images/invites/blossom-atelier/closing-floral-finale.jpg"
            : "/images/invites/blossom-atelier/opening-floral-flatlay.jpg"
        }
        alt=""
        aria-hidden="true"
        loading="eager"
        decoding="async"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
        style={{ opacity: isDark ? 0.88 : 0.96 }}
      />
      {/* Subtle Center Readability Veil so envelope & Ganesha stay crisp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: isDark
            ? "radial-gradient(ellipse at 50% 50%, rgba(53, 37, 31, 0.36) 0%, rgba(53, 37, 31, 0.14) 68%, rgba(30, 12, 18, 0.38) 100%)"
            : "radial-gradient(ellipse at 50% 50%, rgba(248, 244, 236, 0.45) 0%, rgba(248, 244, 236, 0.12) 65%, rgba(248, 244, 236, 0.04) 100%)",
        }}
      />

      {/* Top Lord Ganesha & Sacred Blessing */}
      <div className="relative z-20 flex flex-col items-center pt-1 text-center">
        <img
          src="/images/invites/royal-plum-ganesha.png"
          alt="Lord Ganesha"
          data-testid="blossom-envelope-ganesha"
          className={`${compact ? "h-10 w-10" : "h-12 w-12 sm:h-14 sm:w-14"} object-contain drop-shadow-sm`}
        />
        {headerBlessing && (
          <p
            className="mt-1.5 max-w-[205px] sm:max-w-[270px] text-[10px] font-medium tracking-[0.18em] uppercase leading-snug"
            style={{ color: textMuted }}
          >
            {headerBlessing}
          </p>
        )}
      </div>

      {/* Central 3D Physical Envelope + Emerging Inner Invitation Card */}
      <div
        className="relative z-10 my-auto w-full max-w-[368px] perspective-1400"
        style={{
          transform: `rotateX(${tiltX}deg) rotateY(${tiltY}deg)`,
          transition: isClosed ? "transform 240ms ease-out" : "transform 560ms cubic-bezier(0.22,1,0.36,1)",
        }}
      >
        <div
          className={`relative mx-auto w-full preserve-3d ${
            compact ? "h-[232px]" : "h-[272px] sm:h-[300px]"
          }`}
        >
          {/* INNER INVITATION CARD (Emerges smoothly upward as flap rotates open) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-4 top-3 bottom-3 z-10 flex flex-col items-center justify-center rounded-lg border px-5 text-center transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              background: "#F8F4EC",
              borderColor: "rgba(198, 164, 106, 0.55)",
              boxShadow: cardEmerging
                ? "0 20px 42px rgba(53, 37, 31, 0.24)"
                : "0 4px 12px rgba(53, 37, 31, 0.08)",
              transform: cardEmerging
                ? "translateY(-56px) translateZ(18px) scale(1.03)"
                : flapOpen
                ? "translateY(-14px) translateZ(8px) scale(0.99)"
                : "translateY(8px) translateZ(0px) scale(0.96)",
              opacity: flapOpen ? 1 : 0,
            }}
          >
            <span className="text-[9px] font-semibold uppercase tracking-[0.28em]" style={{ color: goldAccent }}>
              {formalInvitationLabel}
            </span>
            <p className="mt-2 font-script text-3xl leading-tight" style={{ color: "#542638" }}>
              {brideName} &amp; {groomName}
            </p>
            {weddingDate && (
              <p className="mt-1.5 text-[10px] uppercase tracking-[0.2em]" style={{ color: "rgba(53,37,31,0.72)" }}>
                {weddingDate}
              </p>
            )}
          </div>

          {/* OUTER LAYERED ENVELOPE BODY */}
          <div
            className="relative z-20 h-full w-full overflow-hidden rounded-xl border"
            style={{
              background: envelopePaper,
              borderColor: foldStroke,
              boxShadow: isDark
                ? "0 28px 60px rgba(18, 6, 12, 0.52), inset 0 1px 0 rgba(248,244,236,0.1)"
                : "0 24px 52px rgba(53, 37, 31, 0.14), inset 0 1px 0 rgba(255,255,255,0.9)",
            }}
          >
            {/* Dynamic Subtle Lighting Sweep */}
            {!reducedMotion && isClosed && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                style={{
                  background: `radial-gradient(circle at ${lightX}% ${lightY}%, ${
                    isDark ? "rgba(198,164,106,0.14)" : "rgba(255,255,255,0.55)"
                  } 0%, transparent 62%)`,
                }}
              />
            )}

            {/* Hairline Champagne-Gold Inner Stationery Frame */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2 rounded-lg border"
              style={{ borderColor: isDark ? "rgba(198,164,106,0.2)" : "rgba(198,164,106,0.28)" }}
            />

            {/* Envelope Pocket Diagonal Folds */}
            <svg
              aria-hidden="true"
              viewBox="0 0 368 300"
              className="pointer-events-none absolute inset-0 h-full w-full"
              preserveAspectRatio="none"
            >
              <path d="M0 300 L184 150 L368 300" fill="none" stroke={foldStroke} strokeWidth="1.2" />
              <path d="M0 0 L184 152 L368 0" fill={flapFill} stroke={foldStroke} strokeWidth="1.2" />
            </svg>

            {/* 3D Rotating Top V-Flap with Embossed Botanical Dusty-Rose & Sage Sprigs */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-[56%] origin-top transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: flapOpen ? "rotateX(-172deg)" : "rotateX(0deg)",
                opacity: flapOpen ? 0.25 : 1,
              }}
            >
              <svg viewBox="0 0 368 170" className="h-full w-full" preserveAspectRatio="xMidYMid meet">
                <g opacity={isDark ? 0.92 : 0.95}>
                  <path
                    d="M182 106 Q134 80 96 42 M140 78 Q120 82 104 70 M154 90 Q134 62 126 42"
                    fill="none"
                    stroke={goldAccent}
                    strokeWidth="1.25"
                    strokeLinecap="round"
                  />
                  <path
                    d="M186 106 Q234 80 272 42 M228 78 Q248 82 264 70 M214 90 Q234 62 242 42"
                    fill="none"
                    stroke={goldAccent}
                    strokeWidth="1.25"
                    strokeLinecap="round"
                  />
                  {/* Soft Sage Leaves & Dusty Rose Buds */}
                  <ellipse cx="104" cy="48" rx="6" ry="3.2" transform="rotate(-34 104 48)" fill="#A7B3A1" />
                  <ellipse cx="124" cy="54" rx="5.5" ry="3" transform="rotate(-22 124 54)" fill="#D9B9B3" />
                  <ellipse cx="264" cy="48" rx="6" ry="3.2" transform="rotate(34 264 48)" fill="#A7B3A1" />
                  <ellipse cx="244" cy="54" rx="5.5" ry="3" transform="rotate(22 244 54)" fill="#D9B9B3" />
                  <circle cx="148" cy="58" r="2.8" fill={goldAccent} />
                  <circle cx="220" cy="58" r="2.8" fill={goldAccent} />
                  {/* Center Dusty Rose Blossom */}
                  <circle cx="184" cy="68" r="16" fill="#D9B9B3" />
                  <circle cx="184" cy="68" r="11" fill={isDark ? "#E7CEC8" : "#EEDBD6"} />
                  <circle cx="184" cy="68" r="6" fill="#C6A46A" opacity="0.85" />
                </g>
              </svg>
            </div>

            {/* Dimensional Metallic Champagne-Gold / Dusty-Rose Wax Seal */}
            <div className="absolute inset-0 flex items-center justify-center">
              <button
                type="button"
                onClick={triggerOpen}
                data-testid="blossom-envelope-seal-btn"
                className={`group relative flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-full transition-all duration-500 ${
                  sealReleasing ? "scale-110 opacity-0" : "hover:scale-105 active:scale-95"
                }`}
                style={{
                  background: isDark
                    ? "radial-gradient(circle at 32% 28%, #F2DFB8 0%, #C6A46A 54%, #8E6E3B 100%)"
                    : "radial-gradient(circle at 32% 28%, #F3E0DA 0%, #D9B9B3 52%, #B58C83 100%)",
                  boxShadow: isDark
                    ? "0 12px 28px rgba(0, 0, 0, 0.45), inset 0 2px 4px rgba(255,255,255,0.45), inset 0 -3px 6px rgba(53,37,31,0.45)"
                    : "0 14px 30px rgba(84, 38, 56, 0.22), inset 0 2px 5px rgba(255,255,255,0.72), inset 0 -3px 6px rgba(84,38,56,0.22)",
                }}
              >
                <span
                  className="flex h-[78%] w-[78%] items-center justify-center rounded-full border"
                  style={{
                    borderColor: isDark ? "rgba(53, 37, 31, 0.32)" : "rgba(248, 244, 236, 0.72)",
                  }}
                >
                  <span
                    className="whitespace-nowrap font-script text-xl sm:text-2xl leading-none tracking-normal px-1"
                    style={{ color: isDark ? "#35251F" : "#FFFFFF" }}
                  >
                    {monogram || `${(brideName || "V")[0]} & ${(groomName || "M")[0]}`}
                  </span>
                </span>
              </button>
            </div>

            {/* Couple Names & Stacked Non-Truncated Date / Venue */}
            <div className="pointer-events-none absolute inset-x-3 bottom-2.5 text-center">
              <p
                className="font-script text-xl sm:text-2xl leading-tight"
                style={{ color: textPrimary }}
              >
                {brideName} <span className="font-editorial italic text-base opacity-75">&amp;</span> {groomName}
              </p>
              {weddingDate && (
                <p
                  className="mt-0.5 text-[9.5px] tracking-[0.15em] uppercase leading-snug"
                  style={{ color: textMuted }}
                >
                  {weddingDate}
                </p>
              )}
              {venueName && (
                <p
                  className="text-[9.5px] tracking-[0.12em] uppercase leading-snug"
                  style={{ color: textMuted }}
                >
                  {venueName}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Refined "Tap to Open" CTA */}
      <div className="relative z-20 flex flex-col items-center pb-1">
        {coverHeadline && !compact && (
          <p
            className="mb-2 max-w-[215px] sm:max-w-xs text-center font-editorial italic text-xs leading-snug"
            style={{ color: textMuted }}
          >
            {coverHeadline}
          </p>
        )}
        <button
          type="button"
          onClick={triggerOpen}
          className="inline-flex items-center gap-2 rounded-full border px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.26em] transition-all hover:opacity-90 active:scale-95"
          style={{
            background: isDark ? "rgba(53, 37, 31, 0.82)" : "rgba(248, 244, 236, 0.94)",
            borderColor: "rgba(198, 164, 106, 0.52)",
            color: burgundyAccent,
            boxShadow: isDark
              ? "0 6px 18px rgba(0,0,0,0.3)"
              : "0 6px 18px rgba(53, 37, 31, 0.1)",
          }}
        >
          <Sparkles className="h-3 w-3" style={{ color: goldAccent }} aria-hidden="true" />
          <span>{unlockCtaText || formalInvitationLabel}</span>
        </button>
      </div>
    </div>
  );
}
