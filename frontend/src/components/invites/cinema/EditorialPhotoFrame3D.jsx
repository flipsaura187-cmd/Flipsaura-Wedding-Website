import React, { useState } from "react";
import { resolveBlossomColorTheme } from "../invitationThemes";

/**
 * Template #8 (Midnight Teal Editorial) — Reusable 3D Dimensional Photo Frame.
 * Renders uploaded invitation photos inside a layered luxury wedding-card mat
 * with realistic elevation shadow, subtle pointer/touch 3D tilt, and automatic
 * static fallback when reduced motion is preferred or during export.
 */
export default function EditorialPhotoFrame3D({
  src,
  alt = "",
  className = "",
  imgClassName = "",
  aspectClass = "aspect-[4/5]",
  offsetLayer = true,
  staticMode = false,
  colorTheme = "burgundy-gold",
  loading = "lazy",
  onClick,
}) {
  const palette = resolveBlossomColorTheme(colorTheme);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const handleMove = (e) => {
    if (staticMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const clientX = e.clientX ?? e.touches?.[0]?.clientX;
    const clientY = e.clientY ?? e.touches?.[0]?.clientY;
    if (clientX == null || clientY == null) return;
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((clientY - rect.top) / rect.height) * 2 - 1;
    setTilt({
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    });
    setActive(true);
  };

  const resetTilt = () => {
    setTilt({ x: 0, y: 0 });
    setActive(false);
  };

  const rx = staticMode ? 0 : (-tilt.y * 6.5).toFixed(2);
  const ry = staticMode ? 0 : (tilt.x * 7.5).toFixed(2);
  const tz = staticMode || !active ? 0 : 12;

  return (
    <div
      className={`perspective-1400 relative ${className}`}
      onPointerMove={handleMove}
      onPointerLeave={resetTilt}
      onTouchMove={handleMove}
      onTouchEnd={resetTilt}
      onClick={onClick}
    >
      {/* Offset archival champagne backing card for layered physical depth */}
      {offsetLayer && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[2px] border transition-transform duration-500 ease-out"
          style={{
            borderColor: palette.frameBorder,
            background: palette.frameOffsetBg,
            transform: active && !staticMode
              ? `translate(8px, 10px) rotate(1.2deg)`
              : `translate(6px, 7px) rotate(0.8deg)`,
          }}
        />
      )}

      {/* Primary 3D elevated ivory mat & photo */}
      <div
        className="relative overflow-hidden rounded-[2px] p-2 sm:p-2.5 transition-transform duration-300 ease-out preserve-3d"
        style={{
          background: palette.surfaceBg,
          border: `1px solid ${palette.frameBorder}`,
          boxShadow: active && !staticMode
            ? "0 26px 50px rgba(7, 20, 19, 0.24), 0 6px 14px rgba(7, 20, 19, 0.1)"
            : "0 14px 30px rgba(7, 20, 19, 0.14), 0 3px 8px rgba(7, 20, 19, 0.06)",
          transform: `rotateX(${rx}deg) rotateY(${ry}deg) translateZ(${tz}px)`,
        }}
      >
        <div className={`relative w-full overflow-hidden ${aspectClass}`}>
          <img
            src={src}
            alt={alt}
            loading={loading}
            decoding="async"
            className={`h-full w-full object-cover transition-transform duration-500 ease-out ${
              active && !staticMode ? "scale-[1.03]" : "scale-100"
            } ${imgClassName}`}
          />
          {/* Subtle glass/paper specular highlight */}
          {!staticMode && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity duration-300"
              style={{
                opacity: active ? 0.28 : 0,
                background: `radial-gradient(circle at ${(tilt.x * 50 + 50).toFixed(0)}% ${(tilt.y * 50 + 50).toFixed(0)}%, rgba(255,253,248,0.85) 0%, transparent 62%)`,
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
