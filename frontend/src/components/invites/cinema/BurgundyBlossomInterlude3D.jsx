import React, { useState } from "react";
import { RotateCw } from "lucide-react";
import { resolveBlossomColorTheme } from "../invitationThemes";

/**
 * Template #8 — Middle 3D Experience (Midnight Teal Editorial).
 * Interactive 3D perspective folio plate that flips between an ivory botanical
 * chapter title face and a deep midnight-teal date/venue coordinate face.
 * Strictly uses dynamic builder data.
 */
export default function BurgundyBlossomInterlude3D({
  monogram = "",
  groomName = "",
  brideName = "",
  weddingDate = "",
  venueName = "",
  label = "Chapter II — The Celebration",
  tapHint = "Tap to turn plate",
  backNote = "Two lives unfolding in quiet harmony",
  colorTheme = "burgundy-gold",
}) {
  const palette = resolveBlossomColorTheme(colorTheme);
  const [flipped, setFlipped] = useState(false);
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

  const rx = flipped ? 0 : (-tilt.y * 6.5).toFixed(2);
  const ry = flipped ? 180 : (tilt.x * 7.5).toFixed(2);

  return (
    <section
      className="relative px-5 py-14 sm:px-10 overflow-hidden"
      data-testid="burgundy-blossom-middle-3d"
      style={{
        background: palette.isDark
          ? `linear-gradient(180deg, #542638 0%, #542638 48%, ${palette.surfaceBg} 48%, ${palette.surfaceBg} 100%)`
          : `linear-gradient(180deg, #EEF2EC 0%, #EEF2EC 48%, ${palette.surfaceBg} 48%, ${palette.surfaceBg} 100%)`,
      }}
    >
      <div className="relative z-10 mx-auto max-w-lg text-center">
        <p
          className="text-[10px] font-medium uppercase tracking-[0.34em] mb-5"
          style={{ color: palette.isDark ? palette.accent : palette.botanical }}
        >
          {label}
        </p>

        <div
          className="perspective-1400 mx-auto w-full max-w-[380px] cursor-pointer"
          onPointerMove={handleMove}
          onPointerLeave={resetTilt}
          onClick={() => setFlipped((f) => !f)}
          role="button"
          tabIndex={0}
          aria-pressed={flipped}
          aria-label={tapHint}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setFlipped((f) => !f);
            }
          }}
        >
          <div
            className="relative w-full h-[214px] sm:h-[228px] preserve-3d transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform: `rotateX(${rx}deg) rotateY(${ry}deg)`,
            }}
          >
            {/* FRONT — Editorial Plate */}
            <div
              className="absolute inset-0 flex flex-col items-center justify-center px-7 text-center backface-hidden"
              style={{
                background: palette.innerCardBg,
                borderTop: `1px solid ${palette.accent}`,
                borderBottom: `1px solid ${palette.accent}`,
                boxShadow: "0 24px 56px rgba(32, 12, 22, 0.22)",
                color: palette.inkOnLight,
              }}
            >
              <span
                className="text-[10px] uppercase tracking-[0.38em] mb-3"
                style={{ color: palette.accentSoft }}
              >
                {monogram || "Editorial Keepsake"}
              </span>
              <p className="font-editorial text-2xl sm:text-3xl tracking-tight leading-snug">
                {groomName}
                <span className="mx-2 italic" style={{ color: palette.accent }}>
                  &amp;
                </span>
                {brideName}
              </p>
              <div
                className="mt-4 h-px w-12"
                style={{ backgroundColor: palette.accent }}
              />
              <span
                className="mt-4 inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.22em]"
                style={{ color: palette.inkOnLight, opacity: 0.72 }}
              >
                <RotateCw className="h-3 w-3" />
                {tapHint}
              </span>
            </div>

            {/* BACK — Coordinates Plate */}
            <div
              className="absolute inset-0 flex flex-col items-center justify-center px-7 text-center backface-hidden"
              style={{
                transform: "rotateY(180deg)",
                background: palette.darkCardBg,
                borderTop: `1px solid ${palette.accent}`,
                borderBottom: `1px solid ${palette.accent}`,
                boxShadow: "0 24px 56px rgba(24, 6, 14, 0.35)",
                color: "#FAF4EB",
              }}
            >
              <p
                className="font-editorial italic text-base sm:text-lg leading-relaxed max-w-[260px]"
                style={{ color: "#FAF4EB" }}
              >
                &ldquo;{backNote}&rdquo;
              </p>
              {weddingDate && (
                <p
                  className="mt-4 text-[11px] uppercase tracking-[0.26em]"
                  style={{ color: palette.accent }}
                >
                  {weddingDate}
                </p>
              )}
              {venueName && (
                <p
                  className="mt-1.5 text-[11px] leading-relaxed max-w-[260px]"
                  style={{ color: "rgba(250,244,235,0.82)" }}
                >
                  {venueName}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
