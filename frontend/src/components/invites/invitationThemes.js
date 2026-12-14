/**
 * High-luxury visual art direction for BEPLANR Digital Wedding Invitations.
 * Separates package tier architecture (basic / premium / luxury) from 6 unique
 * collection art directions backed by curated imagery, bespoke typography, and distinct compositions.
 */

export const PACKAGE_TIER_SYSTEM = {
  basic: {
    code: "basic",
    label: "Essential Letterpress",
    subtitle: "Restrained Minimal Stationery",
    heroScaleClass: "text-3xl sm:text-4xl",
    portraitAspectClass: "h-56 sm:h-64",
    ceremonyLayout: "classic-ledger",
    galleryLayout: "minimal-strip",
    showFullBleedHeroArt: false,
    showTexture: false,
    showCornerOrnaments: false,
    allowDropCapStory: false,
  },
  premium: {
    code: "premium",
    label: "Editorial Vogue Suite",
    subtitle: "Botanical Wax-Seal & Editorial Storytelling",
    heroScaleClass: "text-4xl sm:text-5xl",
    portraitAspectClass: "h-64 sm:h-80",
    ceremonyLayout: "editorial-chapters",
    galleryLayout: "editorial-mosaic",
    showFullBleedHeroArt: true,
    showTexture: true,
    showCornerOrnaments: true,
    allowDropCapStory: true,
  },
  luxury: {
    code: "luxury",
    label: "Imperial Heritage Atelier",
    subtitle: "Cinematic 3D Reveals, Architecture & Interactive Salon",
    heroScaleClass: "text-4xl sm:text-6xl",
    portraitAspectClass: "h-72 sm:h-96",
    ceremonyLayout: "royal-procession",
    galleryLayout: "arch-salon",
    showFullBleedHeroArt: true,
    showTexture: true,
    showCornerOrnaments: true,
    allowDropCapStory: true,
  },
};

export const TEMPLATE_VISUAL_PROFILES = {
  "floral-ivory-classic": {
    slug: "ivory-blossom-classic",
    badge: "Botanical Letterpress",
    collectionName: "Ivory Blossom",
    artworkImage: "/images/invites/ivory-blossom-art.jpg",
    layoutMode: "botanical-keepsake",
    motifKind: "floral-vine",
    portraitShape: "soft-oval",
    patternKind: "linen-weave",
    isDark: false,
    surfaceBg: "#FBF8F2",
    headerOverlay:
      "linear-gradient(180deg, rgba(251,248,242,0.58) 0%, rgba(251,248,242,0.88) 72%, #FBF8F2 100%)",
    cardBg: "rgba(255, 253, 249, 0.72)",
    secondaryBg: "#F4EDE2",
    taglinePrefix: "Botanical Watercolor Atelier",
    gateSubtitle: "Jasmine, Garden Rose & Cotton Rag",
    displayFontClass: "font-editorial",
    unlockCtaLabel: "Unveil Invitation",
    sampleNames: { groom: "Rohan", bride: "Ananya", monogram: "A & R" },
  },
  "vedic-gold-classic": {
    slug: "crimson-gold-sanskar",
    badge: "Sacred Lagna Patrika",
    collectionName: "Crimson & Gold Sanskar",
    artworkImage: "/images/invites/crimson-sanskar-art.jpg",
    layoutMode: "lagna-patrika",
    motifKind: "kalash-toran",
    portraitShape: "mandap-arch",
    patternKind: "silk-dots",
    isDark: false,
    surfaceBg: "#FDF6E9",
    headerOverlay:
      "linear-gradient(180deg, rgba(253,246,233,0.48) 0%, rgba(253,246,233,0.86) 76%, #FDF6E9 100%)",
    cardBg: "rgba(255, 250, 240, 0.75)",
    secondaryBg: "#F6E7CB",
    taglinePrefix: "Sacred Vivah Sanskar Edition",
    gateSubtitle: "Mango Toran, Lotus & Antique Vermilion",
    displayFontClass: "font-royal",
    unlockCtaLabel: "Open Sacred Patrika",
    sampleNames: { groom: "Aditya", bride: "Meera", monogram: "M & A" },
  },
  "botanical-envelope": {
    slug: "champagne-botanical-envelope",
    badge: "Destination Folio",
    collectionName: "Champagne Botanical",
    artworkImage: "/images/invites/champagne-envelope-art.jpg",
    layoutMode: "editorial-folio",
    motifKind: "pressed-botanical",
    portraitShape: "deckle-mat",
    patternKind: "cotton-paper",
    isDark: false,
    surfaceBg: "#F9F3EA",
    headerOverlay:
      "linear-gradient(180deg, rgba(249,243,234,0.45) 0%, rgba(249,243,234,0.88) 76%, #F9F3EA 100%)",
    cardBg: "rgba(255, 252, 247, 0.76)",
    secondaryBg: "#EFE3D1",
    taglinePrefix: "Wax-Sealed Couture Stationery",
    gateSubtitle: "Deckle Paper, Silk Ribbon & Brass Seal",
    displayFontClass: "font-editorial",
    unlockCtaLabel: "Break Wax Seal",
    sampleNames: { groom: "Siddharth", bride: "Kavya", monogram: "K & S" },
  },
  "editorial-monogram": {
    slug: "ivory-zari-editorial",
    badge: "Couture Broadsheet",
    collectionName: "Ivory & Zari Editorial",
    artworkImage: "/images/invites/ivory-zari-art.jpg",
    layoutMode: "couture-lookbook",
    motifKind: "zari-hairline",
    portraitShape: "editorial-pill",
    patternKind: "zari-grid",
    isDark: false,
    surfaceBg: "#FAF7F2",
    headerOverlay:
      "linear-gradient(180deg, rgba(250,247,242,0.45) 0%, rgba(250,247,242,0.88) 78%, #FAF7F2 100%)",
    cardBg: "rgba(255, 255, 255, 0.78)",
    secondaryBg: "#EEE7DC",
    taglinePrefix: "Vogue Heritage Lookbook",
    gateSubtitle: "Alabaster Silk & Banarasi Zari Trim",
    displayFontClass: "font-royal",
    unlockCtaLabel: "Open Editorial Suite",
    sampleNames: { groom: "Kabir", bride: "Riya", monogram: "R & K" },
  },
  "royal-palace-gates": {
    slug: "rajwada-palace-gates",
    badge: "Udaipur Heritage",
    collectionName: "Rajwada Palace Gates",
    artworkImage: "/images/invites/rajwada-palace-art.jpg",
    layoutMode: "imperial-durbar",
    motifKind: "jharokha-dome",
    portraitShape: "cusped-jharokha",
    patternKind: "jali-lattice",
    isDark: false,
    surfaceBg: "#F9F1E3",
    headerOverlay:
      "linear-gradient(180deg, rgba(28,12,18,0.52) 0%, rgba(28,12,18,0.34) 48%, rgba(249,241,227,0.92) 86%, #F9F1E3 100%)",
    cardBg: "rgba(255, 251, 242, 0.85)",
    secondaryBg: "#EDE0C9",
    taglinePrefix: "Royal Courtyard Proclamation",
    gateSubtitle: "Carved Sandstone Jharokha & Marigold",
    displayFontClass: "font-royal",
    unlockCtaLabel: "Enter The Courtyard",
    sampleNames: { groom: "Vikramaditya", bride: "Nandini", monogram: "N & V" },
  },
  "starlight-seal-gates": {
    slug: "mehfil-starlight-crescent",
    badge: "Celestial Mehfil",
    collectionName: "Mehfil-e-Mohabbat Starlight",
    artworkImage: "/images/invites/mehfil-starlight-art.jpg",
    layoutMode: "celestial-mehfil",
    motifKind: "crescent-girih",
    portraitShape: "pointed-ogee",
    patternKind: "starlight-girih",
    isDark: true,
    surfaceBg: "#120D1A",
    headerOverlay:
      "linear-gradient(180deg, rgba(18,13,26,0.28) 0%, rgba(18,13,26,0.58) 65%, #120D1A 100%)",
    cardBg: "rgba(255, 246, 228, 0.04)",
    secondaryBg: "rgba(255, 244, 224, 0.08)",
    taglinePrefix: "Moonlit Mughal Soiree",
    gateSubtitle: "Golden Jaali Arch & Evening Lanterns",
    displayFontClass: "font-editorial",
    unlockCtaLabel: "Enter Starlit Mehfil",
    sampleNames: { groom: "Ayaan", bride: "Zoya", monogram: "Z & A" },
  },
  "plum-velvet-envelope": {
    slug: "royal-plum-velvet-envelope",
    badge: "Imperial Plum Suite",
    collectionName: "Royal Plum Velvet",
    artworkImage: "",
    layoutMode: "plum-velvet-suite",
    motifKind: "plum-botanical",
    portraitShape: "royal-bezel",
    patternKind: "plum-damask",
    isDark: true,
    surfaceBg: "#250816",
    headerOverlay:
      "radial-gradient(ellipse at 50% 18%, rgba(126, 24, 62, 0.56) 0%, rgba(56, 11, 31, 0.88) 54%, #250816 100%)",
    cardBg: "rgba(255, 241, 228, 0.05)",
    secondaryBg: "#390D21",
    taglinePrefix: "Grand Velvet Burgundy Couture",
    gateSubtitle: "Deep Plum Silk, Pressed Botanicals & Gilded Seal",
    displayFontClass: "font-editorial",
    unlockCtaLabel: "Break Velvet Seal",
    sampleNames: { groom: "Nayan", bride: "Arushi", monogram: "N & A" },
  },
};

export function resolveTierVisualSystem(packageTier = "basic") {
  const key = String(packageTier || "basic").toLowerCase();
  return PACKAGE_TIER_SYSTEM[key] || PACKAGE_TIER_SYSTEM.basic;
}

export function resolveTemplateProfile(layoutKey = "floral-ivory-classic") {
  return (
    TEMPLATE_VISUAL_PROFILES[layoutKey] ||
    TEMPLATE_VISUAL_PROFILES["floral-ivory-classic"]
  );
}

export function getPortraitFrameClass(portraitShape = "soft-oval") {
  switch (portraitShape) {
    case "soft-oval":
      return "rounded-[42px]";
    case "mandap-arch":
      return "rounded-t-full rounded-b-sm";
    case "deckle-mat":
      return "rounded-sm p-2.5 bg-white shadow-md";
    case "editorial-pill":
      return "rounded-t-[140px] rounded-b-none";
    case "cusped-jharokha":
      return "rounded-t-[48%] rounded-b-sm";
    case "pointed-ogee":
      return "rounded-t-[50%] rounded-b-lg";
    case "royal-bezel":
      return "rounded-t-[110px] rounded-b-xl";
    default:
      return "rounded-lg";
  }
}
