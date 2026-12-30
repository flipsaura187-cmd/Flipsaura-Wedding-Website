/**
 * Deterministic 1-to-1 verified unique fallback images for Photography & Mehndi
 * vendor listings whose database records currently contain only hotlink-blocked
 * WeddingWire URLs or generic category stock paths.
 *
 * Rules:
 * - Always checked AFTER authentic vendor-uploaded images (`filterAuthenticVendorImages`).
 * - Existing working vendor images (e.g. Dronewale Studio, NK Studio, B.K.Mehndi,
 *   Vishal's Mehndi, or any future Cloudinary upload) always take strict priority.
 * - Photography and Mehndi assets are strictly separated and never mixed.
 * - No two vendors share the same image.
 */

export const PHOTOGRAPHY_VENDOR_IMAGES = Object.freeze({
  // Authentic official vendor website photos
  "6b1d1bb9fb07dc76c8d44714": "/images/vendors/photography/fk-media-productions-patna.jpg", // FK Media Productions, Patna (fkmediaproductions.com)
  "6b1c15bf78e45a57b8589eb6": "/images/vendors/photography/wedding-memories-studio.jpg", // Wedding Memories Studio (weddingmemoriesstudio.in)

  // Unique verified legally usable Indian wedding photography alternatives
  "6b1d2eb2115f18026625b792": "/images/vendors/photography/nira-click-studio.jpg", // Nira Click Studio
  "6b1d2cff115f18026625b790": "/images/vendors/photography/meow-studio.jpg", // Meow Studio by Saurav Anuraj
  "6b1d25a7298674fbc8b410e3": "/images/vendors/photography/creditors-studio.jpg", // Creditor's Studio
  "6b1d1ccafb07dc76c8d44716": "/images/vendors/photography/the-wedding-point-studio.jpg", // The Wedding Point Studio
  "6b1d1951fb07dc76c8d44712": "/images/vendors/photography/shivam-films-patna.jpg", // Shivam Films Patna
  "6b1d1449bf89bc858e62a8b4": "/images/vendors/photography/chimera-replica.jpg", // Chimera Replica
  "6b1ceed5b1f9a15508f01523": "/images/vendors/photography/foto-khicho-studio.jpg", // Foto Khicho Studio By Sarwagya
  "6b1ce7edb1f9a15508f014eb": "/images/vendors/photography/sampann-shaadi.jpg", // Sampann Shaadi
  "6b2d1a55f07d9cea47531a86": "/images/vendors/photography/prashant-studio.jpg", // Prashant studio
  "6b2d18dbf07d9cea47531a6a": "/images/vendors/photography/photographer-videographer.jpg", // PhotoGrapher – Photographer & Videographer
  "6b03c527fe0175f56dd11405": "/images/vendors/photography/anshu-business.jpg", // anshu business – Photographer & Videographer
  "6ad45ad1ea2b47b2212768e0": "/images/vendors/photography/wedmantra-films.jpg", // wedmantra Films – Photography & Videography
  "6ad45ad1ea2b47b2212768d8": "/images/vendors/photography/ashirwad-digital.jpg", // Ashirwad Digital – Photography & Videography
  "6ad45aceea2b47b22127688d": "/images/vendors/photography/tin-films.jpg", // TIN FILMS – Photography & Videography
});

export const MEHNDI_VENDOR_IMAGES = Object.freeze({
  "6b1fa616241cb15b3a2c2b07": "/images/vendors/mehndi/akash-mehendi-art.jpg", // Akash Mehendi Art
  "6b1f9fcd00c6426a8f39987d": "/images/vendors/mehndi/deep-mehandi-design.jpg", // Deep Mehandi Design, Patna
  "6b1fb10f2b51182a62c770e5": "/images/vendors/mehndi/muskan-mehandi-studio.jpg", // Muskan Mehandi Studio
  "6b1faea82b51182a62c770e1": "/images/vendors/mehndi/piku-mehndi-artist.jpg", // Piku Mehndi Artist
  "6b1faabe3e3ec092d54f1082": "/images/vendors/mehndi/priyanka-mandal-mahendi.jpg", // Priyanka Mandal Mahendi Art
  "6acdd56cb767bc6663e4f732": "/images/vendors/mehndi/sundar-enterprises-mehndi.jpg", // sundar enterprises – Mehndi Services
  "6acdd2ce7845875c61da1579": "/images/vendors/mehndi/mehandi-services.jpg", // Mehandi services – Mehndi Services
  "6acdd2ce7845875c61da1578": "/images/vendors/mehndi/as-group-mehndi.jpg", // As group – Mehndi Services
});

/**
 * Returns the unique, category-verified fallback image for a Photography or Mehndi
 * vendor listing when no working vendor-uploaded image is available.
 * Returns null for all other categories.
 */
export function getUniqueVendorFallbackImage(item, { isPhotography = false, isMehandi = false } = {}) {
  const id = String(item?._id || "").trim();
  if (!id) return null;

  if (isPhotography && Object.prototype.hasOwnProperty.call(PHOTOGRAPHY_VENDOR_IMAGES, id)) {
    return PHOTOGRAPHY_VENDOR_IMAGES[id];
  }
  if (isMehandi && Object.prototype.hasOwnProperty.call(MEHNDI_VENDOR_IMAGES, id)) {
    return MEHNDI_VENDOR_IMAGES[id];
  }
  return null;
}
