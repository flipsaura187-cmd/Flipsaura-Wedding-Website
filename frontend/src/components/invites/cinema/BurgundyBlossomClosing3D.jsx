import React, { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { resolveBlossomColorTheme } from "../invitationThemes";

const FLOATING_PETALS = [
  { left: "12%", delay: "0s", duration: "9s", size: 9, kind: "petal" },
  { left: "26%", delay: "2.1s", duration: "11s", size: 4, kind: "mote" },
  { left: "44%", delay: "0.9s", duration: "10s", size: 8, kind: "petal" },
  { left: "63%", delay: "3.2s", duration: "12s", size: 4, kind: "mote" },
  { left: "78%", delay: "1.5s", duration: "9.5s", size: 9, kind: "petal" },
  { left: "89%", delay: "2.8s", duration: "10.5s", size: 3.5, kind: "mote" },
];

/**
 * Template #8 — Signature 3D Luxury Wedding Album Finale.
 * Deep Espresso (#35251F) & Burgundy (#542638) closing page with an interactive
 * 3D botanical floral frame, metallic champagne-gold (#C6A46A) monogram crest,
 * delicate floating dusty-rose petals & gold motes (respecting prefers-reduced-motion),
 * interactive seal/unseal 3D fold, and a refined "Replay Invitation" CTA.
 */
export default function BurgundyBlossomClosing3D({
  groomName = "",
  brideName = "",
  monogram = "",
  thankYouText = "",
  weddingDate = "",
  coupleHashtag = "",
  eyebrow = "With Love",
  replayLabel = "Replay Invitation",
  watermark = false,
  interactiveOpening = true,
  colorTheme = "cream-blush-botanical",
  onReplay,
}) {
  const palette = resolveBlossomColorTheme(colorTheme);
  const [closed, setClosed] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const handleMove = (e) => {
    if (reducedMotion) return;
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

  const rx = reducedMotion || closed ? 0 : (-tilt.y * 4.5).toFixed(2);
  const ry = reducedMotion || closed ? 0 : (tilt.x * 5.5).toFixed(2);

  return (
    <footer
      data-testid="invitation-thank-you-footer"
      className={`relative overflow-hidden px-5 sm:px-10 text-center ${
        watermark ? "pt-14 pb-24 sm:pb-28" : "py-16 sm:py-20"
      }`}
      style={{
        backgroundColor: "#35251F",
        color: "#F8F4EC",
      }}
    >
      {/* Bespoke Moody Dutch-Master Floral Finale Background */}
      <img
        src="/images/invites/blossom-atelier/closing-floral-finale.jpg"
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
        style={{ opacity: 0.9 }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 50% 50%, rgba(53, 37, 31, 0.54) 0%, rgba(53, 37, 31, 0.34) 64%, rgba(30, 14, 18, 0.6) 100%)",
        }}
      />
      {/* Subtle Lightweight Floating Dusty-Rose Petals & Gold Motes */}
      {!reducedMotion && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <style>{`
            @keyframes blossomDrift {
              0% { transform: translateY(-10%) translateX(0px) rotate(0deg); opacity: 0; }
              15% { opacity: 0.45; }
              80% { opacity: 0.35; }
              100% { transform: translateY(115%) translateX(18px) rotate(120deg); opacity: 0; }
            }
          `}</style>
          {FLOATING_PETALS.map((p, idx) => (
            <span
              key={idx}
              className="absolute top-0 rounded-full"
              style={{
                left: p.left,
                width: `${p.size}px`,
                height: p.kind === "petal" ? `${Math.round(p.size * 0.65)}px` : `${p.size}px`,
                background: p.kind === "petal" ? "#D9B9B3" : "#C6A46A",
                animation: `blossomDrift ${p.duration} linear ${p.delay} infinite`,
              }}
            />
          ))}
        </div>
      )}

      <div className="relative z-10 mx-auto max-w-lg">
        <p className="text-[10px] font-semibold uppercase tracking-[0.34em]" style={{ color: "#C6A46A" }}>
          {eyebrow}
        </p>

        {/* Interactive 3D Botanical Floral Closing Album Plate */}
        <div
          className="perspective-1400 mx-auto mt-6 w-full max-w-[420px] cursor-pointer"
          onPointerMove={handleMove}
          onPointerLeave={resetTilt}
          onClick={() => setClosed((c) => !c)}
          role="button"
          tabIndex={0}
          aria-pressed={closed}
          aria-label={closed ? "Open closing keepsake" : "Seal closing keepsake"}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setClosed((c) => !c);
            }
          }}
        >
          <div
            className="relative w-full preserve-3d transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `rotateX(${rx}deg) rotateY(${ry}deg)` }}
          >
            {/* OPEN ALBUM PAGE */}
            <div
              className="relative rounded-2xl border px-6 py-9 sm:px-9 sm:py-11"
              style={{
                background: "rgba(248, 244, 236, 0.04)",
                borderColor: "rgba(198, 164, 106, 0.42)",
                boxShadow: "0 24px 54px rgba(16, 8, 6, 0.42)",
              }}
            >
              {/* Delicate Botanical Corner Linework */}
              <svg
                aria-hidden="true"
                viewBox="0 0 180 24"
                className="mx-auto mb-4 h-5 w-36 opacity-80"
                fill="none"
              >
                <path d="M10 12 H70 M110 12 H170" stroke="#C6A46A" strokeWidth="0.9" strokeOpacity="0.55" />
                <ellipse cx="82" cy="12" rx="6" ry="3" transform="rotate(-18 82 12)" fill="#A7B3A1" opacity="0.85" />
                <ellipse cx="98" cy="12" rx="6" ry="3" transform="rotate(18 98 12)" fill="#A7B3A1" opacity="0.85" />
                <circle cx="90" cy="12" r="3" fill="#D9B9B3" />
              </svg>

              {/* Metallic Champagne-Gold Couple Monogram Crest */}
              <div
                className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border px-2"
                style={{
                  borderColor: "rgba(198, 164, 106, 0.78)",
                  background: "radial-gradient(circle at 30% 25%, rgba(242,223,184,0.22), rgba(198,164,106,0.06))",
                }}
              >
                <span className="whitespace-nowrap font-script text-xl leading-none" style={{ color: "#C6A46A" }}>
                  {monogram || `${(brideName || "V")[0]} & ${(groomName || "M")[0]}`}
                </span>
              </div>

              <p className="mt-4 font-script text-4xl sm:text-5xl text-[#F8F4EC]">
                {brideName} <span className="font-editorial italic text-2xl text-[#C6A46A]">&amp;</span> {groomName}
              </p>

              {thankYouText && (
                <p className="mx-auto mt-4 max-w-sm font-editorial italic text-sm sm:text-base leading-relaxed text-[#F8F4EC]/80">
                  &ldquo;{thankYouText}&rdquo;
                </p>
              )}

              {weddingDate && (
                <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.26em] text-[#C6A46A]">
                  {weddingDate}
                </p>
              )}
              {coupleHashtag && (
                <p className="mt-1 text-[10px] tracking-[0.2em] text-[#D9B9B3]/75">
                  {coupleHashtag}
                </p>
              )}
            </div>

            {/* 3D FOLDING KEEPSAKE COVER (Toggles on tap/click) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl border transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] origin-top"
              style={{
                background: "linear-gradient(155deg, #542638 0%, #35251F 100%)",
                borderColor: "#C6A46A",
                transform: closed ? "rotateX(0deg) translateZ(8px)" : "rotateX(104deg) translateZ(2px)",
                opacity: closed ? 1 : 0,
              }}
            >
              <div
                className="flex h-24 w-24 items-center justify-center rounded-full border-2 px-2 shadow-xl"
                style={{
                  borderColor: "#F2DFB8",
                  background: "radial-gradient(circle at 32% 28%, #F2DFB8 0%, #C6A46A 54%, #8E6E3B 100%)",
                  color: "#35251F",
                }}
              >
                <span className="whitespace-nowrap font-script text-xl leading-none">
                  {monogram || `${(brideName || "V")[0]} & ${(groomName || "M")[0]}`}
                </span>
              </div>
              <p className="mt-4 text-[10px] uppercase tracking-[0.3em]" style={{ color: "#C6A46A" }}>
                Tap to Unseal Album
              </p>
            </div>
          </div>
        </div>

        {/* Refined Replay Invitation CTA */}
        {interactiveOpening && typeof onReplay === "function" && (
          <button
            type="button"
            onClick={onReplay}
            className="mt-7 inline-flex items-center gap-2 rounded-full border px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.24em] transition-colors hover:bg-white/10 cursor-pointer"
            style={{
              borderColor: "rgba(198, 164, 106, 0.55)",
              color: "#F8F4EC",
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" style={{ color: "#C6A46A" }} aria-hidden="true" />
            <span>{replayLabel}</span>
          </button>
        )}
      </div>
    </footer>
  );
}
