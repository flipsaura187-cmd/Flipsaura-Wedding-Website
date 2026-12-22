import React, { useState } from "react";
import { RotateCcw } from "lucide-react";
import { resolveBlossomColorTheme } from "../invitationThemes";

/**
 * Template #8 (Midnight Teal Editorial) — Real 3D Closing Keepsake Animation.
 * Layered luxury physical wedding card that smoothly folds/closes in 3D perspective
 * with a brushed-champagne embossed wax seal, delicate botanical linework,
 * dynamic thank-you typography, and working replay control.
 */
export default function BurgundyBlossomClosing3D({
  groomName = "",
  brideName = "",
  monogram = "",
  thankYouText = "",
  eyebrow = "With Gratitude",
  replayLabel = "Replay Opening",
  watermark = false,
  interactiveOpening = true,
  colorTheme = "burgundy-gold",
  onReplay,
}) {
  const palette = resolveBlossomColorTheme(colorTheme);
  const [closed, setClosed] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    setTilt({
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    });
  };

  const resetTilt = () => setTilt({ x: 0, y: 0 });

  const rx = closed ? 4 : (-tilt.y * 5).toFixed(2);
  const ry = closed ? 0 : (tilt.x * 6).toFixed(2);

  return (
    <footer
      data-testid="invitation-thank-you-footer"
      className={`relative px-5 sm:px-10 overflow-hidden ${
        watermark ? "pt-16 pb-28 sm:pb-32" : "py-20"
      }`}
      style={{
        background: palette.stageBg,
        color: palette.inkOnDark,
      }}
    >
      <div className="relative z-10 mx-auto max-w-xl text-center">
        <p
          className="text-[10px] font-medium uppercase tracking-[0.38em] mb-6"
          style={{ color: palette.isDark ? palette.accent : palette.botanical }}
        >
          {eyebrow}
        </p>

        {/* 3D Layered Closing Keepsake Card */}
        <div
          className="perspective-1400 mx-auto w-full max-w-[420px] cursor-pointer"
          onPointerMove={handleMove}
          onPointerLeave={resetTilt}
          onClick={() => setClosed((c) => !c)}
          role="button"
          tabIndex={0}
          aria-pressed={closed}
          aria-label={closed ? "Open thank-you card" : "Fold and seal card"}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setClosed((c) => !c);
            }
          }}
        >
          <div
            className="relative w-full min-h-[270px] sm:min-h-[290px] preserve-3d transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform: `rotateX(${rx}deg) rotateY(${ry}deg)`,
            }}
          >
            {/* OUTER ARCHIVAL THANK-YOU CARD */}
            <div
              className="relative z-10 flex flex-col items-center justify-center rounded-[2px] px-7 py-10 sm:px-9 sm:py-12 transition-all duration-700"
              style={{
                background: palette.innerCardBg,
                border: `1px solid ${palette.frameBorder}`,
                boxShadow: "0 28px 60px rgba(24, 6, 14, 0.35)",
                color: palette.inkOnLight,
              }}
            >
              {/* Subtle botanical top ornament */}
              <svg
                viewBox="0 0 120 20"
                className="mb-4 h-4 w-24 opacity-70"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 10 Q32 2 60 10 Q88 18 116 10"
                  stroke={palette.accent}
                  strokeWidth="0.9"
                />
                <circle cx="60" cy="10" r="2.2" fill={palette.botanical} />
              </svg>

              <p className="font-editorial italic text-base sm:text-lg leading-relaxed break-words max-w-[300px]">
                &ldquo;{thankYouText}&rdquo;
              </p>

              <div
                className="my-5 h-px w-16"
                style={{ backgroundColor: palette.accent }}
              />

              <p className="font-editorial text-2xl sm:text-3xl tracking-tight flex flex-wrap items-center justify-center gap-x-2">
                <span>{groomName}</span>
                <span className="italic" style={{ color: palette.accent }}>
                  &amp;
                </span>
                <span>{brideName}</span>
              </p>
            </div>

            {/* 3D TOP FOLDING FLAP (folds down to seal the card) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 origin-top rounded-[2px] flex flex-col items-center justify-center transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                background: palette.darkCardBg,
                border: `1px solid ${palette.accent}`,
                transform: closed
                  ? "rotateX(0deg) translateZ(6px)"
                  : "rotateX(108deg) translateZ(4px)",
                opacity: closed ? 1 : 0,
                boxShadow: "0 24px 50px rgba(24, 6, 14, 0.45)",
              }}
            >
              {/* Dimensional Wax Seal */}
              <div
                className="flex h-16 w-16 items-center justify-center rounded-full border-2 shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
                style={{
                  borderColor: palette.accentSoft,
                  background: palette.sealGradient,
                  color: palette.sealText,
                }}
              >
                <span className="font-royal text-xs font-bold tracking-[0.12em]">
                  {monogram || "∞"}
                </span>
              </div>
              <p
                className="mt-4 text-[9px] uppercase tracking-[0.34em]"
                style={{ color: palette.accent }}
              >
                Tap to Unseal
              </p>
            </div>
          </div>
        </div>

        <p
          className="mt-4 text-[9px] uppercase tracking-[0.26em]"
          style={{ color: palette.inkMutedOnDark }}
        >
          {closed ? "Sealed Keepsake • Tap to Open" : "Tap card to fold & seal"}
        </p>

        {interactiveOpening && typeof onReplay === "function" && (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-[10px] uppercase tracking-[0.28em] transition-opacity hover:opacity-80 cursor-pointer"
              style={{
                color: palette.inkOnDark,
                borderTop: `1px solid ${palette.accent}`,
                borderBottom: `1px solid ${palette.accent}`,
              }}
            >
              <RotateCcw className="h-3 w-3" />
              {replayLabel}
            </button>
          </div>
        )}
      </div>
    </footer>
  );
}
