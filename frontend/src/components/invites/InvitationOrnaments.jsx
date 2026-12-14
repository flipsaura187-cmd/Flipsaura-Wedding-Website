import React from "react";

/**
 * Pure SVG architectural ornaments, texture overlays, and dividers bespoke to each
 * Indian wedding invitation layout and 3 tier detail densities.
 */

export function InvitationTextureLayer({ patternKind = "linen-weave", accentGold = "#C89D54", isDark = false }) {
  const stroke = isDark ? "#F3D39B" : accentGold;

  if (patternKind === "jali-lattice") {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.06]" aria-hidden="true">
        <defs>
          <pattern id="pat-jali" width="44" height="44" patternUnits="userSpaceOnUse">
            <path d="M22 2 L42 22 L22 42 L2 22 Z" fill="none" stroke={stroke} strokeWidth="0.9" />
            <circle cx="22" cy="22" r="5" fill="none" stroke={stroke} strokeWidth="0.8" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#pat-jali)" />
      </svg>
    );
  }

  if (patternKind === "starlight-girih") {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.12]" aria-hidden="true">
        <defs>
          <pattern id="pat-girih" width="56" height="56" patternUnits="userSpaceOnUse">
            <polygon points="28,4 34,20 52,20 38,30 43,48 28,37 13,48 18,30 4,20 22,20" fill="none" stroke={stroke} strokeWidth="0.7" />
            <circle cx="8" cy="8" r="0.9" fill="#FDE7C4" />
            <circle cx="48" cy="48" r="0.9" fill="#FDE7C4" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#pat-girih)" />
      </svg>
    );
  }

  if (patternKind === "plum-damask") {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.09]" aria-hidden="true">
        <defs>
          <pattern id="pat-plum-damask" width="64" height="64" patternUnits="userSpaceOnUse">
            <path d="M32 6 C38 18 46 26 58 32 C46 38 38 46 32 58 C26 46 18 38 6 32 C18 26 26 18 32 6 Z" fill="none" stroke={stroke} strokeWidth="0.7" />
            <circle cx="32" cy="32" r="3" fill={stroke} opacity="0.45" />
            <circle cx="8" cy="8" r="1" fill={stroke} opacity="0.6" />
            <circle cx="56" cy="56" r="1" fill={stroke} opacity="0.6" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#pat-plum-damask)" />
      </svg>
    );
  }

  if (patternKind === "zari-grid") {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.05]" aria-hidden="true">
        <defs>
          <pattern id="pat-zari" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M0 16 H32 M16 0 V32" fill="none" stroke={stroke} strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#pat-zari)" />
      </svg>
    );
  }

  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.05]" aria-hidden="true">
      <defs>
        <pattern id="pat-dots" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r="0.8" fill={stroke} />
          <circle cx="16" cy="16" r="0.8" fill={stroke} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#pat-dots)" />
    </svg>
  );
}

export function TemplateCornerOrnament({ motifKind = "floral-vine", position = "top-left", accentGold = "#C89D54", primaryWine = "#7F1734" }) {
  const flipMap = {
    "top-left": "top-2 left-2",
    "top-right": "top-2 right-2 -scale-x-100",
    "bottom-left": "bottom-2 left-2 -scale-y-100",
    "bottom-right": "bottom-2 right-2 -scale-x-100 -scale-y-100",
  };

  return (
    <svg
      viewBox="0 0 80 80"
      className={`pointer-events-none absolute h-12 w-12 sm:h-16 sm:w-16 opacity-80 ${flipMap[position] || "top-2 left-2"}`}
      aria-hidden="true"
    >
      {motifKind === "jharokha-dome" && (
        <>
          <path d="M4 60 V14 C4 8 8 4 14 4 H60" fill="none" stroke={accentGold} strokeWidth="1.6" />
          <path d="M11 46 V16 C11 12 12 11 16 11 H46" fill="none" stroke={primaryWine} strokeWidth="1" opacity="0.65" />
          <path d="M12 12 L24 12 C20 20 18 22 12 24 Z" fill={accentGold} opacity="0.5" />
          <circle cx="28" cy="14" r="2.2" fill={primaryWine} />
        </>
      )}

      {motifKind === "crescent-girih" && (
        <>
          <path d="M6 58 V12 L12 6 H58" fill="none" stroke={accentGold} strokeWidth="1.5" />
          <path d="M14 40 L14 14 L40 14" fill="none" stroke={accentGold} strokeWidth="0.8" strokeDasharray="3 3" />
          <polygon points="14,14 22,18 18,26 10,22" fill={accentGold} opacity="0.65" />
          <circle cx="34" cy="14" r="1.6" fill="#FDE7C4" />
        </>
      )}

      {motifKind === "kalash-toran" && (
        <>
          <path d="M6 54 V12 C18 12 22 6 56 6" fill="none" stroke={primaryWine} strokeWidth="1.5" opacity="0.75" />
          <path d="M12 42 C16 24 24 16 44 12" fill="none" stroke={accentGold} strokeWidth="1.2" />
          <circle cx="14" cy="14" r="4" fill={accentGold} opacity="0.7" />
          <ellipse cx="26" cy="15" rx="5" ry="2.2" transform="rotate(-20 26 15)" fill={primaryWine} opacity="0.55" />
        </>
      )}

      {motifKind === "zari-hairline" && (
        <>
          <path d="M4 52 V4 H52" fill="none" stroke={primaryWine} strokeWidth="1.3" opacity="0.8" />
          <path d="M10 40 V10 H40" fill="none" stroke={accentGold} strokeWidth="0.9" />
          <rect x="8" y="8" width="5" height="5" fill={accentGold} />
        </>
      )}

      {motifKind === "plum-botanical" && (
        <>
          <path d="M5 72 C8 38 22 14 72 6" fill="none" stroke={accentGold} strokeWidth="1.25" opacity="0.88" />
          <path d="M10 56 C16 32 30 18 54 12" fill="none" stroke="#B65B7A" strokeWidth="0.95" opacity="0.7" />
          <ellipse cx="26" cy="24" rx="8.5" ry="3.4" transform="rotate(-38 26 24)" fill={accentGold} opacity="0.65" />
          <ellipse cx="44" cy="14" rx="7.5" ry="3" transform="rotate(-16 44 14)" fill="#C97391" opacity="0.58" />
          <ellipse cx="14" cy="44" rx="7.5" ry="3" transform="rotate(-68 14 44)" fill={accentGold} opacity="0.55" />
          <circle cx="15" cy="15" r="6" fill="#8C1D46" stroke={accentGold} strokeWidth="0.9" opacity="0.92" />
          <circle cx="15" cy="15" r="2.2" fill="#FBE9C6" />
          <circle cx="58" cy="9" r="1.8" fill={accentGold} opacity="0.85" />
          <circle cx="9" cy="60" r="1.8" fill={accentGold} opacity="0.85" />
        </>
      )}

      {(motifKind === "floral-vine" || motifKind === "pressed-botanical") && (
        <>
          <path d="M6 60 C8 32 24 14 58 8" fill="none" stroke={primaryWine} strokeWidth="1.2" opacity="0.65" />
          <ellipse cx="24" cy="22" rx="7" ry="3" transform="rotate(-35 24 22)" fill={accentGold} opacity="0.6" />
          <ellipse cx="40" cy="13" rx="6" ry="2.6" transform="rotate(-15 40 13)" fill={primaryWine} opacity="0.45" />
          <ellipse cx="14" cy="38" rx="6" ry="2.6" transform="rotate(-65 14 38)" fill={accentGold} opacity="0.55" />
          <circle cx="14" cy="14" r="4.5" fill={primaryWine} opacity="0.22" />
        </>
      )}
    </svg>
  );
}

export function SectionCrownDivider({ motifKind = "floral-vine", tier = "basic", accentGold = "#C89D54", primaryWine = "#7F1734" }) {
  if (tier === "basic") {
    return (
      <div className="mx-auto my-2 flex items-center justify-center gap-3 w-36" aria-hidden="true">
        <span className="h-px flex-1 opacity-55" style={{ backgroundColor: accentGold }} />
        <span className="h-1.5 w-1.5 rotate-45" style={{ backgroundColor: accentGold }} />
        <span className="h-px flex-1 opacity-55" style={{ backgroundColor: accentGold }} />
      </div>
    );
  }

  return (
    <div className="mx-auto my-2 flex items-center justify-center gap-3 w-52 sm:w-64" aria-hidden="true">
      <span className="h-px flex-1 opacity-60" style={{ backgroundColor: accentGold }} />
      <svg viewBox="0 0 64 24" className="h-5 w-14 shrink-0">
        {motifKind === "jharokha-dome" ? (
          <path d="M8 20 Q20 16 32 4 Q44 16 56 20 Q42 18 32 21 Q22 18 8 20 Z" fill={accentGold} opacity="0.9" />
        ) : motifKind === "crescent-girih" ? (
          <>
            <path d="M35 5 A8 8 0 1 0 35 19 A6.5 6.5 0 1 1 35 5 Z" fill={accentGold} />
            <circle cx="20" cy="12" r="1.5" fill={accentGold} />
            <circle cx="44" cy="12" r="1.5" fill={accentGold} />
          </>
        ) : motifKind === "kalash-toran" ? (
          <>
            <path d="M22 18 C26 9 32 4 32 4 C32 4 38 9 42 18 C37 15 34 15 32 19 C30 15 27 15 22 18 Z" fill={primaryWine} opacity="0.88" />
            <circle cx="32" cy="3" r="1.8" fill={accentGold} />
          </>
        ) : motifKind === "zari-hairline" ? (
          <>
            <polygon points="32,4 38,12 32,20 26,12" fill="none" stroke={accentGold} strokeWidth="1.4" />
            <circle cx="32" cy="12" r="2.2" fill={primaryWine} />
          </>
        ) : motifKind === "plum-botanical" ? (
          <>
            <path d="M8 14 C16 7 24 7 32 12 C40 7 48 7 56 14" fill="none" stroke={accentGold} strokeWidth="1.25" />
            <ellipse cx="21" cy="10" rx="4.2" ry="1.8" transform="rotate(-18 21 10)" fill={accentGold} opacity="0.78" />
            <ellipse cx="43" cy="10" rx="4.2" ry="1.8" transform="rotate(18 43 10)" fill={accentGold} opacity="0.78" />
            <circle cx="32" cy="12" r="4.2" fill="#8C1D46" stroke={accentGold} strokeWidth="1" />
            <circle cx="32" cy="12" r="1.5" fill="#FBE9C6" />
          </>
        ) : (
          <>
            <path d="M12 14 C20 8 28 8 32 12 C36 8 44 8 52 14" fill="none" stroke={accentGold} strokeWidth="1.4" />
            <circle cx="32" cy="12" r="3" fill={primaryWine} opacity="0.8" />
            <circle cx="20" cy="11" r="1.6" fill={accentGold} />
            <circle cx="44" cy="11" r="1.6" fill={accentGold} />
          </>
        )}
      </svg>
      <span className="h-px flex-1 opacity-60" style={{ backgroundColor: accentGold }} />
    </div>
  );
}

export function BotanicalWreathSpray({ accentGold = "#DEC089", className = "" }) {
  return (
    <svg
      viewBox="0 0 180 68"
      className={`pointer-events-none mx-auto h-12 w-36 sm:h-14 sm:w-44 ${className}`}
      aria-hidden="true"
    >
      <path d="M18 46 C44 26 70 22 90 34 C110 22 136 26 162 46" fill="none" stroke={accentGold} strokeWidth="1.15" opacity="0.8" />
      <ellipse cx="48" cy="30" rx="8" ry="3.2" transform="rotate(-24 48 30)" fill={accentGold} opacity="0.58" />
      <ellipse cx="66" cy="26" rx="7" ry="2.8" transform="rotate(-10 66 26)" fill="#B65B7A" opacity="0.68" />
      <ellipse cx="132" cy="30" rx="8" ry="3.2" transform="rotate(24 132 30)" fill={accentGold} opacity="0.58" />
      <ellipse cx="114" cy="26" rx="7" ry="2.8" transform="rotate(10 114 26)" fill="#B65B7A" opacity="0.68" />
      <circle cx="90" cy="34" r="7.5" fill="#7D183D" stroke={accentGold} strokeWidth="1.2" />
      <circle cx="90" cy="34" r="3" fill="#FBE9C6" />
      <circle cx="28" cy="40" r="2.2" fill={accentGold} opacity="0.85" />
      <circle cx="152" cy="40" r="2.2" fill={accentGold} opacity="0.85" />
    </svg>
  );
}
