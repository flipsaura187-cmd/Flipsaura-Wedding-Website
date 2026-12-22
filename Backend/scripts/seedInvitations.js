import { dbConnect } from "../lib/db.js";
import InvitationPackage from "../models/InvitationPackage.js";
import InvitationTemplate from "../models/InvitationTemplate.js";

/**
 * Approved BEPLANR Digital Wedding Invitation Packages.
 * Prices are stored authoritatively in rupees + paise and never trusted from clients.
 * Basic (₹299), Premium (₹499), and Luxury (₹699) with clear progressive feature sets.
 */
export const DEFAULT_INVITATION_PACKAGES = [
  {
    code: "basic",
    name: "Basic",
    tagline: "Elegant single or dual-ceremony digital wedding card",
    badgeText: "Essential",
    priceInr: 299,
    pricePaise: 29900,
    currency: "INR",
    limits: {
      maxEvents: 2,
      maxGalleryPhotos: 4,
      allowMusic: false,
      allowCustomSlug: false,
      allowLoveStory: false,
      allowCountdown: false,
      allowQrExport: false,
      allowRsvp: false,
      allowGuestWishes: false,
      allowPortraitPhotos: false,
      allowVenuePhoto: false,
      allowPhotoCrop: false,
      allowDownload: false,
      allowedAnimationTiers: ["classic"],
    },
    featuresList: [
      "Classic wedding invitation templates",
      "Soft luxury card reveal animation",
      "Up to 2 wedding functions",
      "Up to 4 couple gallery photos",
      "Manual venue address display",
      "Permanent shareable invitation URL",
      "WhatsApp sharing with rich preview",
      "Free minor edits after publishing",
    ],
    active: true,
    sortOrder: 1,
  },
  {
    code: "premium",
    name: "Premium",
    tagline: "Story-led signature editorial invitation with custom portraits, music & download",
    badgeText: "Most Popular",
    priceInr: 499,
    pricePaise: 49900,
    currency: "INR",
    limits: {
      maxEvents: 5,
      maxGalleryPhotos: 10,
      allowMusic: true,
      allowCustomSlug: true,
      allowLoveStory: true,
      allowCountdown: true,
      allowQrExport: false,
      allowRsvp: false,
      allowGuestWishes: false,
      allowPortraitPhotos: true,
      allowVenuePhoto: true,
      allowPhotoCrop: true,
      allowDownload: true,
      allowedAnimationTiers: ["classic", "envelope"],
    },
    featuresList: [
      "Classic + Wax-Seal Envelope templates",
      "Bride, Groom & Venue photo personalization with crop & framing",
      "Our Love Story & family details sections",
      "Up to 5 wedding functions (Haldi, Mehendi, Wedding, Reception & more)",
      "Up to 10 couple gallery photos",
      "Curated wedding background music library & toggle",
      "Live wedding countdown timer & custom /i/couple-slug URL",
      "High-resolution downloadable invitation card + WhatsApp sharing",
    ],
    active: true,
    sortOrder: 2,
  },
  {
    code: "luxury",
    name: "Luxury",
    tagline: "Grand cinematic 3D gate reveal with RSVP, guest wishes, 20 photos & QR pass",
    badgeText: "Complete Royal Suite",
    priceInr: 699,
    pricePaise: 69900,
    currency: "INR",
    limits: {
      maxEvents: 25,
      maxGalleryPhotos: 20,
      allowMusic: true,
      allowCustomSlug: true,
      allowLoveStory: true,
      allowCountdown: true,
      allowQrExport: true,
      allowRsvp: true,
      allowGuestWishes: true,
      allowPortraitPhotos: true,
      allowVenuePhoto: true,
      allowPhotoCrop: true,
      allowDownload: true,
      allowedAnimationTiers: ["classic", "envelope", "gates"],
    },
    featuresList: [
      "All templates including 3D Royal Arch Double-Gate reveals",
      "Interactive guest RSVP & Guest Wishes wall with owner dashboard",
      "Up to 25 wedding functions with dress code notes",
      "Bride, Groom & Venue portraits + up to 20 gallery photos with crop & framing",
      "Full curated wedding music library + Love Story & Countdown",
      "Custom personalized /i/couple-slug URL + Printable Reception QR pass",
      "High-resolution downloadable invitation card + WhatsApp rich preview",
      "Free minor edits after publishing",
    ],
    active: true,
    sortOrder: 3,
  },
];

/**
 * Original BEPLANR template catalog metadata using clearly marked placeholder preview paths
 * until final illustrated editorial photography assets are uploaded in Phase 4.
 */
export const DEFAULT_INVITATION_TEMPLATES = [
  {
    templateId: "tpl_floral_ivory_classic",
    slug: "ivory-blossom-classic",
    name: "Ivory Blossom",
    category: "Floral",
    description: "Warm ivory canvas with botanical gold filigree and gentle card entrance.",
    layoutKey: "floral-ivory-classic",
    animationStyle: "classic",
    previewImage: "/images/invites/placeholders/ivory-blossom-primary.png",
    secondaryPreviewImage: "/images/invites/placeholders/ivory-blossom-secondary.png",
    isPlaceholderPreview: true,
    supportedPackages: ["basic", "premium", "luxury"],
    minPackageCode: "basic",
    designConfig: {
      palette: {
        ivoryBg: "#FCF9F4",
        champagneBg: "#F5EDE0",
        primaryWine: "#8B1E3F",
        accentGold: "#C8A260",
        inkText: "#2A1726",
      },
      typography: {
        headingFont: "Playfair Display",
        bodyFont: "DM Sans",
        scriptFont: "Cormorant Garamond",
      },
      ornamentStyle: "botanical-gold-frame",
      customOptions: { showPetals: false },
    },
    sampleContent: {
      brideName: "Ananya",
      groomName: "Rohan",
      monogramInitials: "A & R",
      headerBlessing: "Together with our families",
      weddingDate: "2026-12-14",
      weddingTime: "7:30 PM",
      coverHeadline: "We Invite You To Celebrate Our Wedding",
      primaryVenue: {
        venueName: "The Heritage Courtyard",
        manualAddress: "Exhibition Road, Near Gandhi Maidan, Patna, Bihar 800001",
      },
    },
    active: true,
    sortOrder: 1,
  },
  {
    templateId: "tpl_vedic_gold_classic",
    slug: "crimson-gold-sanskar",
    name: "Crimson & Gold Sanskar",
    category: "Vedic",
    description: "Traditional vermilion wine and marigold gold motifs crafted for Vedic ceremonies.",
    layoutKey: "vedic-gold-classic",
    animationStyle: "classic",
    previewImage: "/images/invites/placeholders/crimson-sanskar-primary.png",
    secondaryPreviewImage: "/images/invites/placeholders/crimson-sanskar-secondary.png",
    isPlaceholderPreview: true,
    supportedPackages: ["basic", "premium", "luxury"],
    minPackageCode: "basic",
    designConfig: {
      palette: {
        ivoryBg: "#FFF9F0",
        champagneBg: "#F6E8D5",
        primaryWine: "#7A162E",
        accentGold: "#D4AF7A",
        inkText: "#2A1726",
      },
      typography: {
        headingFont: "Playfair Display",
        bodyFont: "DM Sans",
        scriptFont: "Cormorant Garamond",
      },
      ornamentStyle: "lotus-mandap-border",
      customOptions: { showMotifHeader: true },
    },
    sampleContent: {
      brideName: "Meera",
      groomName: "Aditya",
      monogramInitials: "M & A",
      headerBlessing: "Shree Ganeshaya Namah",
      weddingDate: "2026-11-28",
      weddingTime: "8:00 PM",
      coverHeadline: "Auspicious Vivah Sanskar Invitation",
      primaryVenue: {
        venueName: "Rajputana Mandap Lawn",
        manualAddress: "Boring Canal Road, Patna, Bihar 800001",
      },
    },
    active: true,
    sortOrder: 2,
  },
  {
    templateId: "tpl_botanical_envelope",
    slug: "champagne-botanical-envelope",
    name: "Champagne Botanical",
    category: "Floral",
    description: "Sealed champagne envelope opening with embossed crest and love story timeline.",
    layoutKey: "botanical-envelope",
    animationStyle: "envelope",
    previewImage: "/images/invites/placeholders/champagne-botanical-primary.png",
    secondaryPreviewImage: "/images/invites/placeholders/champagne-botanical-secondary.png",
    isPlaceholderPreview: true,
    supportedPackages: ["premium", "luxury"],
    minPackageCode: "premium",
    designConfig: {
      palette: {
        ivoryBg: "#FCF8F2",
        champagneBg: "#EFE3D0",
        primaryWine: "#8B1E3F",
        accentGold: "#C59B57",
        inkText: "#2A1726",
      },
      typography: {
        headingFont: "Cormorant Garamond",
        bodyFont: "DM Sans",
        scriptFont: "Playfair Display",
      },
      ornamentStyle: "wax-seal-floral",
      customOptions: { envelopeFlapColor: "#EADBC6" },
    },
    sampleContent: {
      brideName: "Kavya",
      groomName: "Siddharth",
      monogramInitials: "K & S",
      headerBlessing: "With Joy & Gratitude",
      weddingDate: "2027-01-22",
      weddingTime: "6:30 PM",
      coverHeadline: "Two Hearts, One Lifetime",
    },
    active: true,
    sortOrder: 3,
  },
  {
    templateId: "tpl_editorial_monogram",
    slug: "ivory-zari-editorial",
    name: "Ivory & Zari Editorial",
    category: "Minimal",
    description: "Modern typographic monogram wedding suite with envelope reveal and clean schedule cards.",
    layoutKey: "editorial-monogram",
    animationStyle: "envelope",
    previewImage: "/images/invites/placeholders/ivory-zari-primary.png",
    secondaryPreviewImage: "/images/invites/placeholders/ivory-zari-secondary.png",
    isPlaceholderPreview: true,
    supportedPackages: ["premium", "luxury"],
    minPackageCode: "premium",
    designConfig: {
      palette: {
        ivoryBg: "#FDFBF7",
        champagneBg: "#F3ECE1",
        primaryWine: "#5E162B",
        accentGold: "#B89352",
        inkText: "#1E141B",
      },
      typography: {
        headingFont: "Playfair Display",
        bodyFont: "DM Sans",
        scriptFont: "Cormorant Garamond",
      },
      ornamentStyle: "minimal-monogram-hairline",
      customOptions: { hairlineBorders: true },
    },
    sampleContent: {
      brideName: "Riya",
      groomName: "Kabir",
      monogramInitials: "R & K",
      headerBlessing: "Save The Dates",
      weddingDate: "2027-02-11",
      weddingTime: "7:00 PM",
      coverHeadline: "Celebrating Love & Togetherness",
    },
    active: true,
    sortOrder: 4,
  },
  {
    templateId: "tpl_royal_palace_gates",
    slug: "rajwada-palace-gates",
    name: "Rajwada Palace Gates",
    category: "Royal",
    description: "3D double-arch jharokha gate opening into royal celebration timeline, gallery & RSVP.",
    layoutKey: "royal-palace-gates",
    animationStyle: "gates",
    previewImage: "/images/invites/placeholders/rajwada-gates-primary.png",
    secondaryPreviewImage: "/images/invites/placeholders/rajwada-gates-secondary.png",
    isPlaceholderPreview: true,
    supportedPackages: ["luxury"],
    minPackageCode: "luxury",
    designConfig: {
      palette: {
        ivoryBg: "#FAF4E8",
        champagneBg: "#EDDDC3",
        primaryWine: "#7F1734",
        accentGold: "#D4AF7A",
        inkText: "#2A1726",
      },
      typography: {
        headingFont: "Playfair Display",
        bodyFont: "DM Sans",
        scriptFont: "Cormorant Garamond",
      },
      ornamentStyle: "royal-jharokha-gates",
      customOptions: { petalDrift: true, goldFoilFrame: true },
    },
    sampleContent: {
      brideName: "Nandini",
      groomName: "Vikramaditya",
      monogramInitials: "N & V",
      headerBlessing: "By the Grace of Our Elders",
      weddingDate: "2027-02-19",
      weddingTime: "7:00 PM",
      coverHeadline: "The Royal Wedding Celebration",
    },
    active: true,
    sortOrder: 5,
  },
  {
    templateId: "tpl_starlight_nikah_gates",
    slug: "mehfil-starlight-crescent",
    name: "Mehfil-e-Mohabbat Starlight",
    category: "Nikah",
    description: "Starlit wine-and-gold arch reveal tailored for Nikah, Walima, and evening receptions.",
    layoutKey: "starlight-seal-gates",
    animationStyle: "gates",
    previewImage: "/images/invites/placeholders/mehfil-starlight-primary.png",
    secondaryPreviewImage: "/images/invites/placeholders/mehfil-starlight-secondary.png",
    isPlaceholderPreview: true,
    supportedPackages: ["luxury"],
    minPackageCode: "luxury",
    designConfig: {
      palette: {
        ivoryBg: "#FCF8F1",
        champagneBg: "#EFE4D2",
        primaryWine: "#6D1432",
        accentGold: "#D7B26E",
        inkText: "#23121E",
      },
      typography: {
        headingFont: "Cormorant Garamond",
        bodyFont: "DM Sans",
        scriptFont: "Playfair Display",
      },
      ornamentStyle: "crescent-arch-lattice",
      customOptions: { starryHeader: true },
    },
    sampleContent: {
      brideName: "Zoya",
      groomName: "Ayaan",
      monogramInitials: "Z & A",
      headerBlessing: "Bismillah-ir-Rahman-ir-Rahim",
      weddingDate: "2027-03-06",
      weddingTime: "8:00 PM",
      coverHeadline: "A Celebration of Nikah & Walima",
    },
    active: true,
    sortOrder: 6,
  },
  {
    templateId: "tpl_plum_velvet_envelope",
    slug: "royal-plum-velvet-envelope",
    name: "Royal Plum Velvet",
    category: "Luxury",
    description:
      "Deep plum & burgundy silk suite with botanical florals, animated wax-seal envelope, love story, maps & RSVP.",
    layoutKey: "plum-velvet-envelope",
    animationStyle: "envelope",
    previewImage: "/images/invites/placeholders/royal-plum-primary.png",
    secondaryPreviewImage: "/images/invites/placeholders/royal-plum-secondary.png",
    isPlaceholderPreview: true,
    supportedPackages: ["luxury"],
    minPackageCode: "luxury",
    designConfig: {
      palette: {
        ivoryBg: "#250816",
        champagneBg: "#4B122B",
        primaryWine: "#6B1235",
        accentGold: "#DEC089",
        inkText: "#FAF1E4",
      },
      typography: {
        headingFont: "Cormorant Garamond",
        bodyFont: "DM Sans",
        scriptFont: "Playfair Display",
      },
      ornamentStyle: "plum-botanical-envelope",
      customOptions: { petalDrift: true, velvetFoil: true },
    },
    sampleContent: {
      brideName: "Arushi",
      groomName: "Nayan",
      brideBio:
        "Classical vocalist & architecture lover from Jaipur, carrying warmth and timeless grace into every gathering.",
      groomBio:
        "Boutique hotelier & avid traveller from Udaipur, drawn to heirloom traditions and starlit evenings.",
      monogramInitials: "N & A",
      headerBlessing: "With the Loving Blessings of Both Families",
      weddingDate: "2027-02-26",
      weddingTime: "7:30 PM",
      coverHeadline:
        "Together With Our Families, We Invite You To Our Wedding Celebration",
      loveStory: {
        title: "Our Story Across Monsoons & Seasons",
        narrative:
          "What began as an unhurried conversation beneath rain-washed heritage arches grew effortlessly into a lifetime promise. Across cities, family kitchens, and quiet golden evenings, we discovered a love rooted in laughter, respect, and enduring warmth.",
      },
      primaryVenue: {
        venueName: "The Velvet Heritage Courtyard",
        manualAddress:
          "Rambagh Palace Precinct, Bhawani Singh Road, Jaipur, Rajasthan 302005",
        landmark: "Central Rose Colonnade Entrance",
        mapUrl: "https://maps.google.com/?q=Rambagh+Palace+Jaipur",
      },
      dressCodeNote:
        "Regal Indian Couture • Deep Plum, Burgundy, Champagne Gold & Ivory",
      specialNotes:
        "Warm shawl hospitality and valet arrival are arranged from 5:30 PM onwards. Kindly RSVP by 10th February for bespoke seating.",
      thankYouNote:
        "Your presence, prayers, and blessings are the truest adornment of our wedding celebration. We cannot wait to welcome you.",
    },
    active: true,
    sortOrder: 7,
  },
  {
    templateId: "tpl_burgundy_blossom_atelier",
    slug: "burgundy-blossom-atelier",
    name: "Burgundy Blossom Atelier",
    category: "Luxury",
    description:
      "Dual-tone deep burgundy & antique gold blended with warm cream and blush-pink botanical sections, featuring 3D opening, interactive middle crest, and 3D closing keepsake.",
    layoutKey: "burgundy-blossom-3d",
    animationStyle: "envelope",
    previewImage: "/images/invites/placeholders/burgundy-blossom-primary.png",
    secondaryPreviewImage: "/images/invites/placeholders/burgundy-blossom-secondary.png",
    isPlaceholderPreview: true,
    supportedPackages: ["luxury"],
    minPackageCode: "luxury",
    designConfig: {
      palette: {
        ivoryBg: "#FBF4EC",
        champagneBg: "#F3DDE0",
        primaryWine: "#4A102A",
        accentGold: "#D8B474",
        inkText: "#2E0919",
      },
      typography: {
        headingFont: "Cormorant Garamond",
        bodyFont: "DM Sans",
        scriptFont: "Playfair Display",
      },
      ornamentStyle: "burgundy-blossom-3d",
      customOptions: { petalDrift: true, velvetFoil: true, interactive3D: true },
    },
    sampleContent: {
      brideName: "Meher",
      groomName: "Vivaan",
      brideBio:
        "Fine arts curator and floral enthusiast who cherishes timeless heirlooms, sunlit courtyards, and handwritten notes.",
      groomBio:
        "Architect and music lover drawn to warm hospitality, heritage craftsmanship, and unhurried evenings with loved ones.",
      monogramInitials: "V & M",
      headerBlessing: "With the Loving Blessings of Both Families",
      weddingDate: "2027-03-14",
      weddingTime: "7:00 PM",
      coverHeadline:
        "Together With Our Families, We Invite You To Celebrate Our Wedding",
      loveStory: {
        title: "Our Story in Bloom",
        narrative:
          "Across seasons of quiet laughter, shared journeys, and warm family traditions, our paths unfolded gracefully into a lifelong promise. We cannot wait to celebrate this new chapter surrounded by your blessings.",
      },
      primaryVenue: {
        venueName: "The Blossom Heritage Pavilion",
        manualAddress:
          "Rosewood Courtyard Estate, Civil Lines, Udaipur, Rajasthan 313001",
        landmark: "Garden Lotus Gate Entrance",
        mapUrl: "https://maps.google.com/?q=Udaipur+Rajasthan",
      },
      dressCodeNote:
        "Royal Festive Couture • Burgundy, Blush Rose, Warm Cream & Antique Gold",
      specialNotes:
        "Complimentary valet service and welcome refreshments begin at 5:30 PM. Kindly RSVP so we can prepare your seating.",
      thankYouNote:
        "Your presence, warmth, and blessings are the greatest gift we could ever receive.",
    },
    active: true,
    sortOrder: 8,
  },
];

/**
 * Idempotently seeds/updates invitation packages and templates.
 * Never deletes or overwrites customer Invitations or InvitationPayments.
 */
export async function seedInvitationCatalog() {
  await dbConnect();

  let packageCount = 0;
  for (const pkg of DEFAULT_INVITATION_PACKAGES) {
    await InvitationPackage.findOneAndUpdate(
      { code: pkg.code },
      { $set: pkg },
      { upsert: true, new: true, runValidators: true }
    );
    packageCount++;
  }

  let templateCount = 0;
  for (const tpl of DEFAULT_INVITATION_TEMPLATES) {
    await InvitationTemplate.findOneAndUpdate(
      { slug: tpl.slug },
      { $set: tpl },
      { upsert: true, new: true, runValidators: true }
    );
    templateCount++;
  }

  return { packageCount, templateCount };
}

if (process.argv[1]?.endsWith("seedInvitations.js")) {
  seedInvitationCatalog()
    .then(({ packageCount, templateCount }) => {
      console.log(
        `Seeded/updated ${packageCount} invitation packages and ${templateCount} invitation templates.`
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error("Failed to seed invitation catalog:", err);
      process.exit(1);
    });
}
