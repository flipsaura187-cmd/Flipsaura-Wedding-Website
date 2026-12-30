import { useEffect } from "react";

export const CANONICAL_ORIGIN = "https://www.beplanr.com";
export const DEFAULT_TITLE = "Beplanr — Wedding Venues, Decor & Event Planning in Patna & Bihar";
export const DEFAULT_DESCRIPTION =
  "Book verified wedding venues, banquet halls, hotels, photographers, mehndi artists, planning & decor, and digital invitations across Patna, Bihar & North India.";
export const DEFAULT_OG_IMAGE = `${CANONICAL_ORIGIN}/Beplanr_logo_full_transparent.png`;

function upsertMeta(attrName, attrValue, content) {
  if (typeof document === "undefined") return;
  let el = document.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!content) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function upsertJsonLd(id, data) {
  if (typeof document === "undefined") return;
  const selector = `script[type="application/ld+json"][data-seo-id="${id}"]`;
  const existing = document.querySelector(selector);
  if (!data) {
    if (existing) existing.remove();
    return;
  }
  const script = existing || document.createElement("script");
  script.type = "application/ld+json";
  script.setAttribute("data-seo-id", id);
  script.textContent = JSON.stringify(data);
  if (!existing) document.head.appendChild(script);
}

export function applyPageMeta({
  title,
  description,
  canonical,
  noindex = false,
  ogType = "website",
  ogImage,
  jsonLd = null,
  jsonLdId = "route-schema",
} = {}) {
  if (typeof document === "undefined") return;

  const finalTitle = title ? String(title).trim() : DEFAULT_TITLE;
  const finalDesc = description ? String(description).trim().slice(0, 165) : DEFAULT_DESCRIPTION;
  const finalImage = ogImage && /^https?:\/\//i.test(ogImage) ? ogImage : DEFAULT_OG_IMAGE;

  document.title = finalTitle;
  upsertMeta("name", "description", finalDesc);
  upsertMeta("name", "robots", noindex ? "noindex, nofollow" : "index, follow");

  upsertMeta("property", "og:type", ogType);
  upsertMeta("property", "og:site_name", "Beplanr");
  upsertMeta("property", "og:title", finalTitle);
  upsertMeta("property", "og:description", finalDesc);
  upsertMeta("property", "og:image", finalImage);
  if (canonical) {
    upsertMeta("property", "og:url", canonical);
  }

  upsertMeta("name", "twitter:card", "summary_large_image");
  upsertMeta("name", "twitter:title", finalTitle);
  upsertMeta("name", "twitter:description", finalDesc);
  upsertMeta("name", "twitter:image", finalImage);

  if (canonical && !noindex) {
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.setAttribute("rel", "canonical");
      document.head.appendChild(link);
    }
    link.setAttribute("href", canonical);
  }

  if (jsonLd !== undefined) {
    upsertJsonLd(jsonLdId, jsonLd);
  }
}

export function usePageMeta(meta) {
  const serializedJsonLd = meta?.jsonLd ? JSON.stringify(meta.jsonLd) : "";
  useEffect(() => {
    if (!meta) return;
    let cancelled = false;
    applyPageMeta(meta);
    // Re-apply in a microtask so child route metadata (e.g. /categories/hotels,
    // /bihar/*, /product/*) always wins over parent AppShell's default route
    // useEffect during client-side navigation to an already-loaded chunk.
    Promise.resolve().then(() => {
      if (!cancelled) applyPageMeta(meta);
    });
    return () => {
      cancelled = true;
      if (meta?.jsonLd) {
        upsertJsonLd(meta.jsonLdId || "route-schema", null);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    meta?.title,
    meta?.description,
    meta?.canonical,
    meta?.noindex,
    meta?.ogType,
    meta?.ogImage,
    meta?.jsonLdId,
    serializedJsonLd,
  ]);
}
