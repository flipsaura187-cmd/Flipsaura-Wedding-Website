import React, { useEffect, useRef, useState } from "react";
import AmbientStarfieldCanvas from "./AmbientStarfieldCanvas";

/**
 * Embedded 3D-layered Royal Plum Velvet envelope reveal for OpeningGateOverlay.
 * Preserves existing dynamic customer copy, sound dock, Skip Intro, Replay, and reduced-motion behavior.
 */
export default function PlumVelvetEnvelope3D({
  groomName = "Nayan",
  brideName = "Arushi",
  monogram = "N & A",
  headerBlessing = "",
  coverHeadline = "",
  coverTagline = "",
  weddingDate = "",
  venueName = "",
  formalInvitationLabel = "Formal Wedding Invitation",
  unlockCtaText = "Break Velvet Seal",
  coupleSeparator = "&",
  sealBrandLabel = "BEPLANR",
  headingFontClass = "font-editorial",
  accentGold = "#DEC089",
  inkText = "#FCF7EE",
  phase = "closed",
  reducedMotion = false,
  compact = false,
  onRequestOpen,
}) {
  const safeGold = accentGold || "#DEC089";
  const safeInk = inkText || "#FCF7EE";
  const safeSep = String(coupleSeparator || "").trim() || "&";
  const safeSealBrand = String(sealBrandLabel || "").trim() || "BEPLANR";
  const safeFont = headingFontClass || "font-editorial";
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
      setBeat("seal-break");
      timersRef.current.push(setTimeout(() => setBeat("flap-open"), 160));
      timersRef.current.push(setTimeout(() => setBeat("card-lift"), 520));
      timersRef.current.push(setTimeout(() => setBeat("handoff"), 1140));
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
  const sealBroken =
    beat === "seal-break" ||
    beat === "flap-open" ||
    beat === "card-lift" ||
    beat === "handoff";
  const flapOpened =
    beat === "flap-open" || beat === "card-lift" || beat === "handoff";
  const cardLifted = beat === "card-lift" || beat === "handoff";
  const handoffOut = beat === "handoff";

  const tiltXDeg = isClosed && !reducedMotion ? (-tilt.y * 5).toFixed(2) : "0";
  const tiltYDeg = isClosed && !reducedMotion ? (tilt.x * 6).toFixed(2) : "0";

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      data-testid="plum-3d-stage"
      data-beat={beat}
      className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-4 pb-5 pt-12 sm:px-6 transition-opacity duration-300 ${
        handoffOut ? "opacity-0" : "opacity-100"
      }`}
      style={{
        background:
          "radial-gradient(ellipse at 50% 34%, #571232 0%, #2B0719 56%, #14030C 100%)",
      }}
    >
      {/* Ambient Starfield, Bokeh & Seal-Unlock Gold Dust Canvas */}
      <AmbientStarfieldCanvas
        tilt={tilt}
        burstTrigger={burstTrigger}
        paused={phase === "open"}
        reducedMotion={reducedMotion}
      />

      {/* Soft Warm Gold Halo behind Envelope */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 52%, rgba(229,195,132,0.16) 0%, rgba(16,4,10,0) 58%)",
        }}
      />

      {/* Dynamic Couple Prelude above Envelope (fades softly as inner card lifts) */}
      <div
        className={`relative z-10 text-center transition-all duration-400 ${
          cardLifted ? "opacity-0 -translate-y-2" : "opacity-100 translate-y-0"
        }`}
      >
        {coverTagline && (
          <p
            className="mb-1 max-w-full break-words font-royal text-[8.5px] sm:text-[9px] font-semibold uppercase tracking-[0.28em] opacity-90"
            style={{ color: safeGold }}
          >
            {coverTagline}
          </p>
        )}
        {headerBlessing && (
          <p
            className="max-w-full break-words font-royal text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.26em]"
            style={{ color: safeGold }}
          >
            {headerBlessing}
          </p>
        )}
        <h3
          className={`mt-1.5 ${safeFont} font-semibold drop-shadow flex flex-wrap items-center justify-center gap-x-2.5 ${
            compact ? "text-2xl sm:text-3xl" : "text-2xl sm:text-4xl"
          }`}
          style={{ color: safeInk }}
        >
          <span>{groomName}</span>
          <span
            className="font-script text-[1.16em] font-normal inline-block px-0.5"
            style={{ color: safeGold }}
          >
            {safeSep}
          </span>
          <span>{brideName}</span>
        </h3>
        {weddingDate && (
          <p className="mt-0.5 font-royal text-[10px] uppercase tracking-[0.24em] text-[#E6D5C0]/90">
            {weddingDate}
          </p>
        )}
      </div>

      {/* 3D Perspective Velvet Envelope Assembly */}
      <div
        className={`relative z-10 mt-5 mb-2 flex w-full items-center justify-center perspective-1400 ${
          compact ? "max-w-[270px] sm:max-w-[325px]" : "max-w-[295px] sm:max-w-[365px]"
        }`}
      >
        {/* Grounded 3D Ambient Shadow reacting to card extract lift */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-5 left-1/2 h-7 w-[82%] -translate-x-1/2 rounded-full transition-all duration-700"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(6,1,4,0.88) 0%, transparent 72%)",
            transform: `translateX(-50%) scale(${cardLifted ? 0.88 : 1.04})`,
            opacity: cardLifted ? 0.5 : 0.9,
          }}
        />

        {/* Separate Floating Outer Rig so keyframes never clobber inline pointer tilt */}
        <div className={`w-full ${isClosed ? "animate-plum-float" : ""}`}>
          <div
            className={`relative w-full aspect-[4/2.78] preserve-3d transition-transform ${
              isClosed
                ? "duration-200 ease-out"
                : "duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            }`}
            style={{
              transform: `rotateX(${tiltXDeg}deg) rotateY(${tiltYDeg}deg) translateY(${
                cardLifted ? "22px" : "0px"
              })`,
            }}
          >
            {/* LAYER 1: Outer Plum Velvet Backplate */}
            <div
              className="absolute inset-0 rounded-xl border shadow-2xl"
              style={{
                transform: "translateZ(-20px)",
                borderColor: "rgba(222, 192, 137, 0.52)",
                background:
                  "linear-gradient(160deg, #390C21 0%, #240615 58%, #1B0410 100%)",
              }}
            />

            {/* LAYER 2: Warm Champagne-Plum Inner Pocket Lining */}
            <div
              className="absolute inset-[6px] rounded-lg border"
              style={{
                transform: "translateZ(-10px)",
                borderColor: "rgba(222, 192, 137, 0.34)",
                background:
                  "radial-gradient(circle at 50% 25%, #5A1735 0%, #31091C 74%)",
              }}
            />

            {/* LAYER 3: Dynamic Personalized Invitation Card Lifting Out of Pocket */}
            <div
              className="absolute left-[7%] right-[7%] top-[6%] bottom-[6%] rounded-xl border p-3.5 sm:p-4 text-center shadow-[0_18px_42px_rgba(0,0,0,0.65)] transition-all duration-[780ms] ease-[cubic-bezier(0.22,1,0.36,1)] preserve-3d"
              style={{
                borderColor: "rgba(229, 197, 133, 0.72)",
                background:
                  "radial-gradient(circle at 50% 18%, #531330 0%, #2E091A 65%, #230613 100%)",
                transform: cardLifted
                  ? "translateY(-86px) translateZ(50px) scale(1.06)"
                  : flapOpened
                  ? "translateY(-26px) translateZ(16px) scale(0.99)"
                  : "translateY(0px) translateZ(2px) scale(0.95)",
                opacity: flapOpened ? 1 : 0.92,
              }}
            >
              <div
                className="pointer-events-none absolute inset-1.5 rounded-lg border"
                style={{ borderColor: "rgba(222, 192, 137, 0.38)" }}
              />
              <div className="relative z-10 flex h-full flex-col items-center justify-center">
                <div
                  className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center whitespace-nowrap rounded-full border px-1 font-royal text-[10px] sm:text-[11px] font-bold tracking-[0.1em]"
                  style={{
                    borderColor: "#DEC089",
                    background: "rgba(22, 5, 13, 0.72)",
                    color: "#F3D79B",
                  }}
                >
                  {monogram}
                </div>
                <p
                  className="mt-1.5 max-w-[230px] line-clamp-2 break-words font-royal text-[8px] uppercase tracking-[0.26em]"
                  style={{ color: safeGold }}
                >
                  {formalInvitationLabel}
                </p>
                <p
                  className={`mt-1 ${safeFont} text-lg sm:text-xl font-semibold`}
                  style={{ color: safeInk }}
                >
                  {groomName}{" "}
                  <span className="font-script" style={{ color: safeGold }}>
                    {safeSep}
                  </span>{" "}
                  {brideName}
                </p>
                {coverHeadline && (
                  <p className="mt-0.5 line-clamp-2 max-w-[220px] text-[9.5px] leading-snug text-[#E9D7C0]/90">
                    {coverHeadline}
                  </p>
                )}
                {(weddingDate || venueName) && (
                  <p className="mt-1.5 line-clamp-1 max-w-[230px] font-royal text-[8.5px] uppercase tracking-[0.18em] text-[#EED29A]">
                    {[weddingDate, venueName].filter(Boolean).join(" • ")}
                  </p>
                )}
              </div>
            </div>

            {/* LAYER 4: Front Diagonal Folded Velvet Pocket Flaps + Gold Trim */}
            <div
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl border"
              style={{
                transform: "translateZ(18px)",
                borderColor: "rgba(222, 192, 137, 0.56)",
              }}
            >
              <div
                className="absolute inset-0"
                style={{
                  clipPath: "polygon(0 0, 52% 53%, 0 100%)",
                  background:
                    "linear-gradient(125deg, #4B112B 0%, #31091C 74%, #240514 100%)",
                  filter: "drop-shadow(2px 0 6px rgba(0,0,0,0.55))",
                }}
              />
              <div
                className="absolute inset-0"
                style={{
                  clipPath: "polygon(100% 0, 48% 53%, 100% 100%)",
                  background:
                    "linear-gradient(235deg, #470F29 0%, #2E081A 74%, #220513 100%)",
                  filter: "drop-shadow(-2px 0 6px rgba(0,0,0,0.55))",
                }}
              />
              <div
                className="absolute inset-0"
                style={{
                  clipPath: "polygon(0 100%, 50% 45%, 100% 100%)",
                  background:
                    "linear-gradient(180deg, #591434 0%, #3B0C21 48%, #280616 100%)",
                  filter: "drop-shadow(0 -6px 12px rgba(0,0,0,0.55))",
                }}
              />
              <svg
                viewBox="0 0 400 278"
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full opacity-55"
                aria-hidden="true"
              >
                <polyline
                  points="2,276 200,126 398,276"
                  fill="none"
                  stroke="#DEC089"
                  strokeWidth="1.4"
                />
              </svg>
            </div>

            {/* LAYER 5: Hinged 3D Velvet Top V-Flap + Inner Silk Lining */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-[58%] origin-top preserve-3d transition-transform duration-[720ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: flapOpened
                  ? "translateZ(24px) rotateX(174deg)"
                  : "translateZ(26px) rotateX(0deg)",
                zIndex: flapOpened ? 5 : 30,
              }}
            >
              <div
                className="absolute inset-0 backface-hidden overflow-hidden rounded-t-xl"
                style={{
                  clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                  background:
                    "linear-gradient(180deg, #62173A 0%, #460E27 56%, #31081B 100%)",
                  filter: "drop-shadow(0 10px 18px rgba(0,0,0,0.68))",
                }}
              >
                <svg
                  viewBox="0 0 400 162"
                  preserveAspectRatio="none"
                  className="h-full w-full opacity-75"
                  aria-hidden="true"
                >
                  <polyline
                    points="4,4 200,158 396,4"
                    fill="none"
                    stroke="#E5C585"
                    strokeWidth="1.6"
                  />
                </svg>
              </div>
              <div
                className="absolute inset-0 backface-hidden overflow-hidden rounded-t-xl"
                style={{
                  clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                  transform: "rotateX(180deg)",
                  background:
                    "linear-gradient(180deg, #531331 0%, #7C2249 55%, #DEC089 100%)",
                }}
              />
            </div>

            {/* LAYER 6: Interactive Wax Seal Button pinned at V-Flap Tip */}
            <div
              className={`absolute left-1/2 top-[53%] -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ${
                sealBroken ? "opacity-0 pointer-events-none" : "opacity-100"
              }`}
              style={{
                transform: `translate(-50%, -50%) translateZ(42px) ${
                  sealBroken ? "scale(1.22)" : "scale(1)"
                }`,
              }}
            >
              <button
                type="button"
                onClick={() => onRequestOpen?.()}
                data-testid="plum-envelope-seal-btn"
                aria-label={unlockCtaText}
                className="group relative flex flex-col items-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EED29A] rounded-full"
              >
                <span
                  aria-hidden="true"
                  className="animate-seal-halo pointer-events-none absolute -inset-2 rounded-full border border-[#EED29A]/45"
                />
                <div
                  className="relative flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full border-2 shadow-[0_14px_34px_rgba(0,0,0,0.75)] transition-transform duration-300 group-hover:scale-105 group-active:scale-95 overflow-hidden"
                  style={{
                    borderColor: "#F5D99F",
                    background:
                      "radial-gradient(circle at 32% 28%, #F8DFAA 0%, #CFA254 55%, #7D541B 100%)",
                    color: "#260B16",
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="animate-gold-sheen pointer-events-none absolute inset-0"
                  />
                  <div
                    className="relative z-10 flex h-[54px] w-[54px] sm:h-[66px] sm:w-[66px] flex-col items-center justify-center rounded-full border border-dashed"
                    style={{ borderColor: "rgba(38, 11, 22, 0.38)" }}
                  >
                    <span className="font-royal text-xs sm:text-sm font-bold tracking-[0.1em] whitespace-nowrap">
                      {monogram}
                    </span>
                    <span className="mt-0.5 text-[6.5px] sm:text-[7px] font-bold uppercase tracking-[0.2em] opacity-80 max-w-[54px] truncate">
                      {safeSealBrand}
                    </span>
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Tap CTA Pill below Envelope */}
      <button
        type="button"
        onClick={() => onRequestOpen?.()}
        className={`relative z-10 mt-3 inline-flex max-w-[92%] items-center rounded-full border border-[#DEC089]/50 bg-[#3B0C21]/85 px-4 py-1.5 font-royal text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F5D99F] shadow-md transition-all hover:bg-[#521330] cursor-pointer ${
          phase === "opening" ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      >
        <span className="truncate">{unlockCtaText}</span>
      </button>
    </div>
  );
}
