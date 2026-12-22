import React, { useEffect, useRef, useState } from "react";
import AmbientStarfieldCanvas from "./AmbientStarfieldCanvas";
import { resolveBlossomColorTheme } from "../invitationThemes";

/**
 * Template #8 — Beginning 3D Experience (Midnight Teal Editorial).
 * Full-screen cinematic split-folio reveal: two deep midnight-teal architectural
 * panels with hairline brushed-champagne coordinates part in 3D perspective to
 * unveil large editorial ivory couple typography. Strictly uses dynamic builder data.
 */
export default function BurgundyBlossomEnvelope3D({
  groomName = "",
  brideName = "",
  monogram = "",
  headerBlessing = "",
  coverHeadline = "",
  weddingDate = "",
  venueName = "",
  formalInvitationLabel = "A Celebration of Two Lives",
  unlockCtaText = "Enter Invitation",
  phase = "closed",
  reducedMotion = false,
  compact = false,
  colorTheme = "burgundy-gold",
  onRequestOpen,
}) {
  const palette = resolveBlossomColorTheme(colorTheme);
  const [beat, setBeat] = useState("idle");
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [burstTrigger, setBurstTrigger] = useState(0);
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
      setBurstTrigger((n) => n + 1);
      setBeat("part-start");
      timersRef.current.push(setTimeout(() => setBeat("part-open"), 180));
      timersRef.current.push(setTimeout(() => setBeat("title-rise"), 560));
      timersRef.current.push(setTimeout(() => setBeat("handoff"), 1180));
    }
    return clearTimers;
  }, [phase]);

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
  const panelsParting =
    beat === "part-start" ||
    beat === "part-open" ||
    beat === "title-rise" ||
    beat === "handoff";
  const panelsWide =
    beat === "part-open" || beat === "title-rise" || beat === "handoff";
  const handoffOut = beat === "handoff";

  const tiltX = isClosed && !reducedMotion ? (-tilt.y * 4).toFixed(2) : "0";
  const tiltY = isClosed && !reducedMotion ? (tilt.x * 5).toFixed(2) : "0";

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      data-testid="burgundy-blossom-3d-stage"
      data-beat={beat}
      className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-4 py-6 transition-opacity duration-300 ${
        handoffOut ? "opacity-0" : "opacity-100"
      }`}
      style={{
        background: palette.stageBg,
      }}
    >
      {/* Subtle atmospheric dust & light motes */}
      <AmbientStarfieldCanvas
        tilt={tilt}
        burstTrigger={burstTrigger}
        paused={phase === "open"}
        reducedMotion={reducedMotion}
      />

      {/* Editorial Corner Coordinates (kept clear of top-right Skip Intro pill) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-5 flex items-center justify-start pr-24 text-[9px] uppercase tracking-[0.28em]"
        style={{ color: "rgba(201,178,139,0.65)" }}
      >
        <span>{formalInvitationLabel}</span>
      </div>

      {/* 3D Perspective Split-Folio Frame */}
      <div
        className="relative z-10 w-full max-w-[440px] perspective-1400"
        style={{
          transform: `rotateX(${tiltX}deg) rotateY(${tiltY}deg)`,
          transition: isClosed ? "transform 260ms ease-out" : "transform 600ms ease",
        }}
      >
        <div
          className={`relative w-full overflow-hidden rounded-sm ${
            compact ? "h-[300px]" : "min-h-[430px] sm:min-h-[440px]"
          }`}
          style={{
            background: palette.surfaceBg,
            boxShadow: "0 30px 70px rgba(8, 28, 24, 0.35)",
          }}
        >
          {/* INNER IVORY EDITORIAL REVEAL */}
          <div className="absolute inset-0 flex flex-col items-center justify-center px-7 text-center">
            {headerBlessing && (
              <p
                className="mb-4 text-[9px] uppercase tracking-[0.32em]"
                style={{ color: "#6F6A5E" }}
              >
                {headerBlessing}
              </p>
            )}
            <p
              className="font-editorial text-4xl sm:text-5xl leading-[1.02] tracking-tight break-words"
              style={{ color: "#1C1F1E" }}
            >
              {groomName}
            </p>
            <span
              className="my-2 font-editorial italic text-xl"
              style={{ color: "#C69C9E" }}
            >
              &amp;
            </span>
            <p
              className="font-editorial text-4xl sm:text-5xl leading-[1.02] tracking-tight break-words"
              style={{ color: "#1C1F1E" }}
            >
              {brideName}
            </p>
            {venueName && (
              <p
                className="mt-5 text-[10px] uppercase tracking-[0.26em] max-w-[260px] leading-relaxed"
                style={{ color: "#585E5C" }}
              >
                {venueName}
              </p>
            )}
          </div>

          {/* LEFT 3D SLIDING FOLIO DOOR */}
          <div
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-1/2 origin-left transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              background: palette.doorBgLeft,
              borderRight: `1px solid ${palette.frameBorder}`,
              transform: panelsWide
                ? "translateX(-102%) rotateY(-28deg)"
                : panelsParting
                  ? "translateX(-14%) rotateY(-8deg)"
                  : "translateX(0%) rotateY(0deg)",
            }}
          >
            {/* Minimal botanical linework on left door */}
            <svg
              viewBox="0 0 120 260"
              className="absolute bottom-6 left-4 h-36 w-20 opacity-25"
              fill="none"
            >
              <path
                d="M12 248 C34 190, 26 122, 74 52"
                stroke="#A8B5A0"
                strokeWidth="0.95"
              />
              <path
                d="M36 168 C58 158, 72 162, 86 150"
                stroke="#C6A46A"
                strokeWidth="0.85"
              />
              <path
                d="M46 116 C66 106, 78 102, 96 86"
                stroke="#A8B5A0"
                strokeWidth="0.8"
              />
            </svg>
          </div>

          {/* RIGHT 3D SLIDING FOLIO DOOR */}
          <div
            aria-hidden="true"
            className="absolute inset-y-0 right-0 w-1/2 origin-right transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              background: palette.doorBgRight,
              borderLeft: `1px solid ${palette.frameBorder}`,
              transform: panelsWide
                ? "translateX(102%) rotateY(28deg)"
                : panelsParting
                  ? "translateX(14%) rotateY(8deg)"
                  : "translateX(0%) rotateY(0deg)",
            }}
          >
            <svg
              viewBox="0 0 120 260"
              className="absolute top-6 right-4 h-36 w-20 opacity-25"
              fill="none"
            >
              <path
                d="M108 12 C86 70, 94 138, 46 208"
                stroke="#C9B28B"
                strokeWidth="0.9"
              />
              <path
                d="M84 92 C62 102, 48 98, 34 110"
                stroke="#C69C9E"
                strokeWidth="0.8"
              />
            </svg>
          </div>

          {/* CENTER EDITORIAL COVER OVERLAY (fades as doors part) */}
          <div
            onClick={() => {
              if (isClosed && typeof onRequestOpen === "function") onRequestOpen();
            }}
            className={`absolute inset-0 z-20 flex flex-col items-center justify-center px-4 py-3 sm:px-6 sm:py-6 text-center transition-opacity duration-300 ${
              panelsParting ? "opacity-0 pointer-events-none" : "opacity-100 pointer-events-auto cursor-pointer"
            }`}
          >
            <img
              src="/images/invites/royal-plum-ganesha.png"
              alt="Lord Ganesha"
              data-testid="blossom-envelope-ganesha"
              className="mb-1.5 sm:mb-2.5 h-8 w-8 sm:h-11 sm:w-11 object-contain opacity-90 drop-shadow-[0_4px_12px_rgba(0,0,0,0.35)]"
            />
            {monogram && (
              <p
                className="mb-1.5 sm:mb-2.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.38em]"
                style={{ color: "#C9B28B" }}
              >
                {monogram}
              </p>
            )}
            <h2
              className="font-editorial text-2xl sm:text-[44px] leading-[1.05] tracking-tight break-words"
              style={{ color: palette.inkOnDark }}
            >
              {groomName}
            </h2>
            <div className="my-1 sm:my-2 flex items-center gap-2.5">
              <span
                className="h-px w-6 sm:w-8"
                style={{ backgroundColor: "rgba(201,178,139,0.5)" }}
              />
              <span
                className="font-editorial italic text-sm sm:text-lg"
                style={{ color: "#C69C9E" }}
              >
                and
              </span>
              <span
                className="h-px w-6 sm:w-8"
                style={{ backgroundColor: "rgba(201,178,139,0.5)" }}
              />
            </div>
            <h2
              className="font-editorial text-2xl sm:text-[44px] leading-[1.05] tracking-tight break-words"
              style={{ color: palette.inkOnDark }}
            >
              {brideName}
            </h2>

            {coverHeadline && (
              <p
                className="mt-2 sm:mt-3.5 max-w-[240px] sm:max-w-[260px] text-[10px] sm:text-[11px] leading-snug sm:leading-relaxed line-clamp-2"
                style={{ color: palette.inkMutedOnDark }}
              >
                {coverHeadline}
              </p>
            )}

            <button
              type="button"
              data-testid="blossom-envelope-seal-btn"
              onClick={(e) => {
                e.stopPropagation();
                if (typeof onRequestOpen === "function") onRequestOpen();
              }}
              className="relative z-30 mt-3 sm:mt-6 px-5 sm:px-7 py-2 sm:py-2.5 text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.26em] sm:tracking-[0.3em] transition-all duration-300 hover:tracking-[0.34em] cursor-pointer pointer-events-auto"
              style={{
                color: palette.inkOnDark,
                borderTop: `1px solid ${palette.accent}`,
                borderBottom: `1px solid ${palette.accent}`,
                background: palette.buttonBg,
              }}
            >
              {unlockCtaText}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom editorial caption */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 bottom-5 flex items-center justify-center gap-3 text-[9px] uppercase tracking-[0.3em]"
        style={{ color: "rgba(201,178,139,0.6)" }}
      >
        {weddingDate ? <span>{weddingDate}</span> : <span>{monogram || "Editorial Suite"}</span>}
      </div>
    </div>
  );
}
