/**
 * Verified official-website vendor portfolio images for Photography listings whose
 * database records currently contain only hotlink-blocked WeddingWire URLs.
 *
 * Strictly contains ONLY genuine vendor-specific photos verified from each
 * vendor's own official standalone website. No AI-generated, stock, or
 * competitor images are permitted here.
 */

export const PHOTOGRAPHY_VENDOR_IMAGES = Object.freeze({
  "6b1d1bb9fb07dc76c8d44714": "/images/vendors/photography/fk-media-productions-patna.jpg", // FK Media Productions, Patna (fkmediaproductions.com)
  "6b1c15bf78e45a57b8589eb6": "/images/vendors/photography/wedding-memories-studio.jpg", // Wedding Memories Studio (weddingmemoriesstudio.in)
});

export const MEHNDI_VENDOR_IMAGES = Object.freeze({});

/**
 * Returns the verified official-website vendor image for a Photography or Mehndi
 * listing when no working DB-hosted image is available. Returns null otherwise
 * so unverified vendors are never silently given AI-generated or stock images.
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
