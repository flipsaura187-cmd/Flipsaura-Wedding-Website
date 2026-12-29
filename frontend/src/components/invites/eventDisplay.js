/**
 * Shared event display mapping for BEPLANR Digital Wedding Invitations.
 *
 * Used across InvitationRenderer (all 7 templates & all 3 package tiers),
 * PNG/PDF keepsake exports (invitationExporter), and builder serialization so
 * the internal "Custom" type sentinel is never shown on any invitation card.
 */

export const CUSTOM_EVENT_TYPE = "Custom";
export const DEFAULT_CEREMONY_FALLBACK = "Ceremony";

/**
 * Returns true when an event type represents the internal "Custom" selector sentinel
 * (case-insensitive, whitespace-tolerant for backwards compatibility).
 */
export function isCustomEventType(type) {
  return String(type || "").trim().toLowerCase() === "custom";
}

/**
 * Resolves safe, consistent display strings for an invitation event/ceremony item:
 * - `isCustom`: whether the event uses the Custom ceremony type.
 * - `heading`: primary visible heading for the ceremony card (custom title when Custom;
 *   title or predefined type for standard events; never literal "Custom").
 * - `categoryLabel`: eyebrow/category label above or beside the heading (predefined type
 *   like "Haldi"/"Wedding" for standard events; localized `fallbackLabel` like "Ceremony"
 *   for custom or untyped events — never literal "Custom").
 * - `summaryLabel`: concise label for compact lists such as dress-code summaries
 *   (uses the custom heading for custom events, or predefined type for standard events).
 */
export function resolveEventDisplay(eventItem = {}, fallbackLabel = DEFAULT_CEREMONY_FALLBACK) {
  const safeFallback = String(fallbackLabel || DEFAULT_CEREMONY_FALLBACK).trim() || DEFAULT_CEREMONY_FALLBACK;
  const rawType = String(eventItem?.type || "").trim();
  const rawTitle = String(eventItem?.title || "").trim();
  const isCustom = isCustomEventType(rawType);

  const sanitizedCustomTitle =
    rawTitle && rawTitle.toLowerCase() !== "custom" ? rawTitle : "";

  if (isCustom) {
    const heading = sanitizedCustomTitle || safeFallback;
    return {
      isCustom: true,
      heading,
      categoryLabel: safeFallback,
      summaryLabel: heading,
      showCategoryLabel: false,
    };
  }

  const predefinedType = rawType;
  const heading = rawTitle || predefinedType || safeFallback;
  const categoryLabel = predefinedType || safeFallback;
  const summaryLabel = predefinedType || heading;
  const showCategoryLabel =
    Boolean(categoryLabel) &&
    categoryLabel.toLowerCase() !== heading.toLowerCase();

  return {
    isCustom: false,
    heading,
    categoryLabel,
    summaryLabel,
    showCategoryLabel,
  };
}
