/**
 * Deterministic Fixtures, Selector Map & Expected Matrices for Phase 6 Invitation E2E.
 *
 * All UI selectors are verified against the actual frontend JSX source files in
 * `--offline-validate` mode so selector drift is caught immediately without a DB.
 */

export const EXPECTED_PLANS = {
  basic: {
    code: "basic",
    priceInr: 299,
    maxEvents: 2,
    maxGalleryPhotos: 4,
    allowPortraitPhotos: false,
    allowVenuePhoto: false,
    allowPhotoCrop: false,
    allowMusic: false,
    allowDownload: false,
    allowQrExport: false,
    allowRsvp: false,
    allowGuestWishes: false,
  },
  premium: {
    code: "premium",
    priceInr: 499,
    maxEvents: 5,
    maxGalleryPhotos: 10,
    allowPortraitPhotos: true,
    allowVenuePhoto: true,
    allowPhotoCrop: true,
    allowMusic: true,
    allowDownload: true,
    allowQrExport: false,
    allowRsvp: false,
    allowGuestWishes: false,
  },
  luxury: {
    code: "luxury",
    priceInr: 699,
    maxEvents: 25,
    maxGalleryPhotos: 20,
    allowPortraitPhotos: true,
    allowVenuePhoto: true,
    allowPhotoCrop: true,
    allowMusic: true,
    allowDownload: true,
    allowQrExport: true,
    allowRsvp: true,
    allowGuestWishes: true,
  },
};

export const EXPECTED_MUSIC_TRACK_KEYS = [
  "shehnai-soft",
  "sitar-velvet",
  "sufi-moonlight",
  "romantic-piano",
  "flute-serenade",
  "royal-harp",
];

export const RESPONSIVE_VIEWPORTS = [
  { name: "small-mobile", width: 360, height: 800 },
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 900 },
];

/**
 * Verified `data-testid` selectors across Builder, Renderer, Music Library & Share Card.
 */
export const UI_SELECTORS = {
  // Photo upload slots (Phase 2)
  brideUploader: "bride-photo-uploader",
  groomUploader: "groom-photo-uploader",
  venueUploader: "venue-photo-uploader",
  coverUploader: "cover-photo-uploader",

  // Live invitation renderer photo showcases (Phase 2)
  rendererCouplePortraits: "renderer-couple-portraits",
  rendererVenuePhoto: "renderer-venue-photo",
  invitationRenderer: "invitation-renderer",

  // Music library & live preview dock (Phase 3)
  musicLibraryPicker: "music-library-picker",
  musicLibraryLocked: "music-library-locked",
  musicEnableToggle: "music-enable-toggle",
  musicUnlockPremiumBtn: "music-unlock-premium-btn",
  invitationMusicToggle: "invitation-music-toggle",

  // Package tier selectors (Phase 1 & 5)
  pkgBasic: "builder-pkg-basic",
  pkgPremium: "builder-pkg-premium",
  pkgLuxury: "builder-pkg-luxury",

  // Download & Share keepsake card (Phase 4)
  shareCard: "invitation-share-card",
  downloadPngBtn: "download-png-btn",
  downloadPdfBtn: "download-pdf-btn",
  downloadLockedNotice: "download-locked-notice",
  shareCopyLinkBtn: "share-copy-link-btn",
  shareWhatsappBtn: "share-whatsapp-btn",
  shareNativeBtn: "share-native-btn",
};

/**
 * Generates a realistic multi-event Luxury invitation payload for testing long
 * multi-page A4 PDF pagination, crop framing, and 6-tune music persistence.
 */
export function buildLongLuxuryDraftPayload(cloudName = "dev-test-cloud", slugPrefix = "e2e-invite-qa") {
  const baseCld = `https://res.cloudinary.com/${cloudName}/image/upload/v1/beplanr_e2e`;
  const events = [
    { id: "evt_1", type: "Haldi", title: "Morning Haldi Ceremony", date: "2026-12-12", time: "10:00 AM", venueName: "Courtyard Lawn", manualAddress: "Patna, Bihar", dressCode: "Marigold Yellow" },
    { id: "evt_2", type: "Mehendi", title: "Royal Mehendi Afternoon", date: "2026-12-12", time: "3:30 PM", venueName: "Garden Pavilion", manualAddress: "Patna, Bihar", dressCode: "Emerald Green" },
    { id: "evt_3", type: "Sangeet", title: "Starlight Sangeet Gala", date: "2026-12-13", time: "7:30 PM", venueName: "Grand Ballroom", manualAddress: "Patna, Bihar", dressCode: "Indo-Western Glam" },
    { id: "evt_4", type: "Custom", title: "Baraat Welcome & Swagat", date: "2026-12-14", time: "6:00 PM", venueName: "Palace Gate", manualAddress: "Patna, Bihar", dressCode: "Traditional Royal" },
    { id: "evt_5", type: "Wedding", title: "Varmala & Pheras", date: "2026-12-14", time: "8:00 PM", venueName: "Heritage Mandap", manualAddress: "Patna, Bihar", dressCode: "Traditional Ethnic" },
    { id: "evt_6", type: "Reception", title: "Grand Dinner Reception", date: "2026-12-15", time: "8:00 PM", venueName: "Crystal Banquet", manualAddress: "Patna, Bihar", dressCode: "Formal Evening" },
  ];

  return {
    templateSlug: "ivory-blossom-classic",
    selectedPackageCode: "luxury",
    slug: `${slugPrefix}-rohan-ananya`,
    content: {
      brideName: "Ananya",
      groomName: "Rohan",
      monogramInitials: "A & R",
      headerBlessing: "Together with our families",
      weddingDate: "2026-12-14",
      weddingTime: "7:30 PM - 10:30 PM",
      coverImageUrl: `${baseCld}/cover.webp`,
      coverPhotoCrop: { focalX: 45, focalY: 30, zoom: 1.25 },
      bridePhoto: { url: `${baseCld}/bride.webp`, focalX: 50, focalY: 22, zoom: 1.3 },
      groomPhoto: { url: `${baseCld}/groom.webp`, focalX: 48, focalY: 26, zoom: 1.2 },
      venuePhoto: { url: `${baseCld}/venue.webp`, focalX: 55, focalY: 45, zoom: 1.15 },
      coverHeadline: "We Invite You To Celebrate Our Wedding",
      openingAnimationEnabled: true,
      loveStory: {
        title: "Our Love Story",
        narrative: "From our very first conversation to promising our forever beneath festive lights, every step led us here.",
      },
      familyDetails: {
        brideParents: "Mrs. Kavita & Mr. Rajeshwar Sharma",
        brideFamilyNote: "Cordially welcoming you with blessings",
        groomParents: "Mrs. Sunita & Mr. Vikramaditya Verma",
        groomFamilyNote: "Looking forward to celebrating together",
      },
      events,
      primaryVenue: {
        venueName: "The Heritage Courtyard",
        manualAddress: "Exhibition Road, Near Gandhi Maidan, Patna, Bihar 800001",
        landmark: "Gandhi Maidan",
      },
      gallery: [
        { url: `${baseCld}/g1.webp`, caption: "Ring Ceremony", category: "ceremony", focalX: 42, focalY: 35, zoom: 1.2, order: 0 },
        { url: `${baseCld}/g2.webp`, caption: "Couple Portrait", category: "couple", focalX: 50, focalY: 30, zoom: 1.1, order: 1 },
      ],
      personalMessage: "Your warm blessings and presence mean more to us than any gift.",
      music: { enabled: true, trackKey: "royal-harp" },
      rsvpEnabled: true,
      guestWishesEnabled: true,
    },
  };
}

/**
 * Mocked payment descriptor — guarantees zero Razorpay API calls or real transactions.
 */
export const MOCK_PAYMENT_POLICY = {
  provider: "MOCK_DEV_ONLY",
  allowRealRazorpayCalls: false,
  forbiddenKeyPrefix: "rzp_live_",
};
