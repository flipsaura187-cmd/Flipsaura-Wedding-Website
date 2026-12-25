import { buildCoupleMonogram, sanitizeAssetUrl } from "@/api/invitations";
import { resolveTemplateProfile } from "./invitationThemes";
import { resolveEventDisplay } from "./eventDisplay";
import { formatCleanTimeRange } from "./eventTimeUtils";
import {
  isNativePlatform,
  normalizeShareUrlForNative,
  saveAndShareBlobNative,
  shareNativeTextOrUrl,
} from "../../utils/nativeBridge";

/**
 * High-Resolution PNG & Multi-Page Printable PDF Exporter + Native/WhatsApp Share Utilities.
 *
 * - Zero third-party dependencies (pure Canvas 2D + spec-compliant binary PDF 1.4 generator).
 * - Renders directly from invitation content & design config, so UI buttons, music docks,
 *   skip overlays, and builder chrome never leak into downloaded keepsakes.
 * - Waits for web fonts (`document.fonts.ready`) and images (with CORS + graceful fallback).
 * - Supports arbitrarily long invitations with 10-25+ ceremonies across multiple A4 PDF pages.
 */

export function buildSafeFilename(slug, coupleTitle, ext = "png", isPreview = false) {
  const raw = String(slug || coupleTitle || "wedding-invitation")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  const base = raw || "wedding-invitation";
  const cleanExt = String(ext || "png").replace(/[^a-z0-9]/gi, "").toLowerCase();
  return `${base}-${isPreview ? "unpaid-preview" : "invitation"}.${cleanExt}`;
}

/**
 * Validates that a preview share URL uses the safe /preview/<token> format and never exposes builder IDs.
 */
export function isSafePreviewInvitationUrl(rawUrl) {
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    if (
      parsed.pathname.includes("/invites/builder") ||
      parsed.searchParams.has("draftId")
    ) {
      return false;
    }
    const parts = parsed.pathname.split("/").filter(Boolean);
    return parts.length === 2 && parts[0] === "preview" && /^[0-9a-f]{32,64}$/i.test(parts[1]);
  } catch {
    return false;
  }
}

const CANONICAL_PUBLIC_ORIGIN = "https://beplanr.com";

export function isLegacyVercelHost(hostname = "") {
  const host = String(hostname || "").trim().toLowerCase();
  return (
    host === "flipsaura-site.vercel.app" ||
    host === "flipsaura-wedding-website.vercel.app" ||
    (host.startsWith("flipsaura") && host.endsWith(".vercel.app"))
  );
}

/**
 * Replaces any legacy flipsaura*.vercel.app domain embedded in URLs or share text with https://beplanr.com.
 */
export function replaceLegacyInvitationDomain(text = "") {
  const raw = String(text || "");
  if (!raw) return "";
  return raw.replace(
    /https?:\/\/(?:www\.)?flipsaura[a-z0-9-]*\.vercel\.app(?=\/|\s|$)/gi,
    CANONICAL_PUBLIC_ORIGIN
  );
}

/**
 * Validates that a share URL is a real public invitation link and never a private builder draft.
 */
export function isSafePublicInvitationUrl(rawUrl) {
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    if (
      parsed.pathname.includes("/invites/builder") ||
      parsed.searchParams.has("draftId")
    ) {
      return false;
    }
    return parsed.pathname.startsWith("/i/") && parsed.pathname.length > 3;
  } catch {
    return false;
  }
}

/**
 * Resolves the canonical public invitation URL, rewriting legacy vercel.app hosts to https://beplanr.com.
 */
export function normalizePublicInvitationUrl(rawUrl = "", slug = "") {
  const safePathSlug = slug ? `/i/${encodeURIComponent(slug)}` : "";
  if (rawUrl && typeof rawUrl === "string" && isSafePublicInvitationUrl(rawUrl)) {
    try {
      const parsed = new URL(rawUrl.trim());
      if (isLegacyVercelHost(parsed.hostname)) {
        return `${CANONICAL_PUBLIC_ORIGIN}${parsed.pathname}${parsed.search}${parsed.hash}`;
      }
      return parsed.toString();
    } catch {
      // fall through to window / canonical fallback
    }
  }

  if (typeof window !== "undefined" && safePathSlug) {
    const origin = isLegacyVercelHost(window.location.hostname)
      ? CANONICAL_PUBLIC_ORIGIN
      : window.location.origin;
    const candidate = `${origin}${safePathSlug}`;
    return isSafePublicInvitationUrl(candidate) ? candidate : "";
  }

  return safePathSlug ? `${CANONICAL_PUBLIC_ORIGIN}${safePathSlug}` : "";
}

export function buildWhatsAppShareMessage({
  coupleTitle = "Our Wedding",
  weddingDate = "",
  venueName = "",
  publicUrl = "",
} = {}) {
  const normalizedUrl = normalizePublicInvitationUrl(publicUrl);
  const lines = [
    `You are cordially invited to celebrate the wedding of ${coupleTitle}!`,
  ];
  if (weddingDate) lines.push(`Date: ${weddingDate}`);
  if (venueName) lines.push(`Venue: ${venueName}`);
  if (normalizedUrl || publicUrl) {
    lines.push(`Open our digital invitation: ${normalizedUrl || publicUrl}`);
  }
  return lines.join("\n");
}

export function buildWhatsAppShareUrl({
  coupleTitle,
  weddingDate,
  venueName,
  publicUrl,
  customMessage = "",
} = {}) {
  const normalizedUrl = normalizePublicInvitationUrl(publicUrl);
  if (!isSafePublicInvitationUrl(normalizedUrl)) {
    return "";
  }
  const message =
    replaceLegacyInvitationDomain(String(customMessage || "").trim()) ||
    buildWhatsAppShareMessage({
      coupleTitle,
      weddingDate,
      venueName,
      publicUrl: normalizedUrl,
    });
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/**
 * Spec-compliant pure-JS multi-page PDF 1.4 binary builder embedding JPEG page slices
 * on A4 Portrait pages (595.28 x 841.89 pt) with crisp 24pt margins.
 *
 * @param {Array<{ jpegBytes: Uint8Array, widthPx: number, heightPx: number }>} pages
 * @returns {Uint8Array}
 */
export function buildPdfFromJpegPages(pages = []) {
  if (!Array.isArray(pages) || pages.length === 0) {
    throw new Error("At least one page is required to generate a PDF.");
  }

  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN = 24;
  const MAX_W = PAGE_W - MARGIN * 2;
  const MAX_H = PAGE_H - MARGIN * 2;

  const encoder = new TextEncoder();
  const chunks = [];
  let byteLength = 0;

  const pushBytes = (bytes) => {
    chunks.push(bytes);
    byteLength += bytes.length;
  };
  const pushStr = (str) => pushBytes(encoder.encode(str));

  // Header with binary marker comment
  pushStr("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");

  const offsets = [0]; // index 0 unused (object numbers are 1-based)
  const startObj = (objNum) => {
    offsets[objNum] = byteLength;
    pushStr(`${objNum} 0 obj\n`);
  };

  // Object numbering:
  // 1: Catalog
  // 2: Pages
  // For each page i (0..N-1):
  //   pageObj = 3 + i * 3
  //   imgObj  = 4 + i * 3
  //   contObj = 5 + i * 3
  const pageObjIds = pages.map((_, i) => 3 + i * 3);

  startObj(1);
  pushStr("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  startObj(2);
  pushStr(
    `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>\nendobj\n`
  );

  pages.forEach((page, i) => {
    const pageObj = 3 + i * 3;
    const imgObj = 4 + i * 3;
    const contObj = 5 + i * 3;

    const wPx = Math.max(1, Number(page.widthPx) || 1200);
    const hPx = Math.max(1, Number(page.heightPx) || 1600);
    const scale = Math.min(MAX_W / wPx, MAX_H / hPx);
    const drawW = (wPx * scale).toFixed(2);
    const drawH = (hPx * scale).toFixed(2);
    const offsetX = ((PAGE_W - wPx * scale) / 2).toFixed(2);
    // Align top of content to top margin so multi-page slices flow naturally
    const offsetY = (PAGE_H - MARGIN - hPx * scale).toFixed(2);

    startObj(pageObj);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)}] ` +
        `/Resources << /XObject << /Im${i} ${imgObj} 0 R >> >> /Contents ${contObj} 0 R >>\nendobj\n`
    );

    startObj(imgObj);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${Math.round(wPx)} /Height ${Math.round(hPx)} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(page.jpegBytes);
    pushStr("\nendstream\nendobj\n");

    const contentStream = `q\n${drawW} 0 0 ${drawH} ${offsetX} ${offsetY} cm\n/Im${i} Do\nQ\n`;
    const contentBytes = encoder.encode(contentStream);
    startObj(contObj);
    pushStr(`<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr("\nendstream\nendobj\n");
  });

  const xrefOffset = byteLength;
  const totalObjs = 2 + pages.length * 3;
  pushStr(`xref\n0 ${totalObjs + 1}\n`);
  pushStr("0000000000 65535 f \n");
  for (let i = 1; i <= totalObjs; i++) {
    const off = String(offsets[i] || 0).padStart(10, "0");
    pushStr(`${off} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
  );

  const out = new Uint8Array(byteLength);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

function loadCorsImage(rawUrl, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const clean = sanitizeAssetUrl(rawUrl);
    if (!clean || typeof Image === "undefined") {
      resolve({ img: null, warning: null });
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    const timer = setTimeout(() => {
      finish({ img: null, warning: "One remote image timed out during export." });
    }, timeoutMs);

    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        finish({ img, warning: null });
      } else {
        finish({ img: null, warning: "One image could not be decoded for export." });
      }
    };
    img.onerror = () => {
      finish({
        img: null,
        warning: "One cross-origin image could not be loaded for export.",
      });
    };

    img.src = clean;
  });
}

function wrapTextLines(ctx, text, maxWidth) {
  const raw = String(text || "").trim();
  if (!raw) return [];
  const paragraphs = raw.split(/\r?\n/);
  const lines = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function drawCroppedImage(ctx, img, x, y, w, h, crop = {}, radius = 14) {
  if (!img) return;
  const fx = Math.min(100, Math.max(0, Number(crop?.focalX ?? 50))) / 100;
  const fy = Math.min(100, Math.max(0, Number(crop?.focalY ?? 50))) / 100;
  const zoom = Math.min(2.5, Math.max(1, Number(crop?.zoom ?? 1)));

  ctx.save();
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, radius);
  } else {
    ctx.rect(x, y, w, h);
  }
  ctx.clip();

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;

  let drawW = w;
  let drawH = h;
  if (imgRatio > boxRatio) {
    drawH = h * zoom;
    drawW = drawH * imgRatio;
  } else {
    drawW = w * zoom;
    drawH = drawW / imgRatio;
  }

  const dx = x + (w - drawW) * fx;
  const dy = y + (h - drawH) * fy;

  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

function formatReadableDate(dateStr) {
  if (!dateStr) return "Save The Date";
  const parsed = Date.parse(dateStr);
  if (Number.isNaN(parsed)) return String(dateStr);
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(parsed));
}

function dataUrlToUint8Array(dataUrl) {
  const base64 = dataUrl.split(",")[1] || "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Renders the full wedding invitation at 2x retina width (1200px) onto an HTML5 Canvas
 * preserving typography, palette, ornaments, uploaded photos with crop/zoom, and all events.
 */
export async function renderInvitationToCanvas({
  content = {},
  template = {},
  designOverrides = {},
  packageTier = "basic",
  watermark = false,
  watermarkLabel = "BEPLANR • UNPAID PREVIEW",
} = {}) {
  if (typeof document === "undefined") {
    throw new Error("Canvas export requires a browser environment.");
  }

  // Ensure web fonts finish loading before canvas text measurement & drawing
  if (document.fonts?.ready) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => setTimeout(r, 2500)),
      ]);
    } catch {
      // Proceed with fallback system serif/sans fonts
    }
  }

  const tier = String(packageTier || "basic").toLowerCase();
  const isPremiumOrHigher = tier === "premium" || tier === "luxury";
  const layoutKey = template?.layoutKey || "floral-ivory-classic";
  const profile = resolveTemplateProfile(layoutKey);
  const isDark = Boolean(
    profile.isDark ||
      layoutKey === "starlight-velvet-mehfil" ||
      layoutKey === "plum-velvet-envelope" ||
      layoutKey === "burgundy-blossom-3d"
  );

  const bgColor = isDark
    ? profile.surfaceBg || "#120D1A"
    : template?.designConfig?.palette?.ivoryBg || profile.surfaceBg || "#FBF8F2";
  const cardBg = isDark
    ? "rgba(255, 255, 255, 0.05)"
    : template?.designConfig?.palette?.champagneBg || "#F4EDE2";
  const primaryWine =
    designOverrides?.primaryWine ||
    template?.designConfig?.palette?.primaryWine ||
    "#7F1734";
  const accentGold = isDark
    ? "#EED29A"
    : designOverrides?.accentGold ||
      template?.designConfig?.palette?.accentGold ||
      "#C89D54";
  const inkText = isDark
    ? "#FAF4EB"
    : template?.designConfig?.palette?.inkText || "#2A1726";
  const mutedText = isDark ? "rgba(250,244,235,0.72)" : "rgba(42,23,38,0.72)";
  const headingFont =
    designOverrides?.headingFont ||
    template?.designConfig?.typography?.headingFont ||
    "Playfair Display";
  const serifStack = `"${headingFont}", Georgia, serif`;
  const sansStack = `"DM Sans", system-ui, -apple-system, sans-serif`;

  const brideName = content?.brideName || "Ananya";
  const groomName = content?.groomName || "Rohan";
  const monogram =
    String(content?.monogramInitials || "").trim() ||
    buildCoupleMonogram(groomName, brideName);
  const blessing = content?.headerBlessing || "Together with our families";
  const coverHeadline =
    content?.coverHeadline || "We Invite You To Celebrate Our Wedding";
  const dateText = formatReadableDate(content?.weddingDate);
  const events = Array.isArray(content?.events) ? content.events : [];
  const gallery = Array.isArray(content?.gallery)
    ? content.gallery.filter((g) => Boolean(sanitizeAssetUrl(g?.url)))
    : [];

  const isPlumVelvet =
    layoutKey === "plum-velvet-envelope" || layoutKey === "burgundy-blossom-3d";
  const timeText = isPlumVelvet
    ? formatCleanTimeRange(content?.weddingTime)
    : content?.weddingTime || "";
  const plumFamilyOrder =
    isPlumVelvet && designOverrides?.familyDisplayOrder === "bride-first"
      ? "bride-first"
      : "groom-first";
  const plumShowDressCode =
    !isPlumVelvet || designOverrides?.showDressCode !== false;
  const plumShowHospitality =
    !isPlumVelvet || designOverrides?.showHospitality !== false;
  const hasMainDressCode = Boolean(String(content?.dressCodeNote || "").trim());
  const includeDressCodeInExport = isPlumVelvet
    ? plumShowDressCode && hasMainDressCode
    : hasMainDressCode;
  const includeHospitalityInExport = isPlumVelvet
    ? plumShowHospitality && Boolean(String(content?.specialNotes || "").trim())
    : Boolean(String(content?.specialNotes || "").trim());

  // Preload all images in parallel with CORS safety
  const warnings = [];
  const loadLocalOrCorsImage = (rawUrl) => {
    if (!rawUrl || typeof Image === "undefined") return Promise.resolve({ img: null, warning: null });
    if (rawUrl.startsWith("/")) {
      return new Promise((resolve) => {
        const img = new Image();
        let done = false;
        const finish = (r) => {
          if (done) return;
          done = true;
          clearTimeout(t);
          resolve(r);
        };
        const t = setTimeout(() => finish({ img: null, warning: null }), 5000);
        img.onload = () =>
          finish({
            img: img.naturalWidth > 0 && img.naturalHeight > 0 ? img : null,
            warning: null,
          });
        img.onerror = () => finish({ img: null, warning: null });
        img.src = rawUrl;
      });
    }
    return loadCorsImage(rawUrl);
  };
  const [ganeshaRes, coverRes, brideRes, groomRes, venueRes, ...galleryRes] = await Promise.all([
    isPlumVelvet
      ? loadLocalOrCorsImage("/images/invites/royal-plum-ganesha.png")
      : Promise.resolve({ img: null }),
    loadCorsImage(content?.coverImageUrl),
    isPremiumOrHigher ? loadCorsImage(content?.bridePhoto?.url) : Promise.resolve({ img: null }),
    isPremiumOrHigher ? loadCorsImage(content?.groomPhoto?.url) : Promise.resolve({ img: null }),
    isPremiumOrHigher ? loadCorsImage(content?.venuePhoto?.url) : Promise.resolve({ img: null }),
    ...gallery.map((g) => loadCorsImage(g.url)),
  ]);

  [coverRes, brideRes, groomRes, venueRes, ...galleryRes].forEach((r) => {
    if (r?.warning && !warnings.includes(r.warning)) warnings.push(r.warning);
  });

  const W = 1200;
  const PAD = 90;
  const INNER_W = W - PAD * 2;

  // Measure dynamic height using an offscreen measurement context
  const measureCanvas = document.createElement("canvas");
  measureCanvas.width = W;
  measureCanvas.height = 100;
  const mctx = measureCanvas.getContext("2d");

  let totalH = 120; // Top margin
  if (ganeshaRes.img) totalH += 156; // Transparent royal gold Lord Ganesha portrait on Royal Plum Velvet
  totalH += 440; // Hero header (blessing, monogram, names, date/time, headline)

  if (coverRes.img) totalH += 560;
  if (brideRes.img || groomRes.img) totalH += 480;

  const loveNarrative =
    isPremiumOrHigher && content?.loveStory?.narrative
      ? String(content.loveStory.narrative).trim()
      : "";
  mctx.font = `400 24px ${sansStack}`;
  const loveLines = loveNarrative ? wrapTextLines(mctx, loveNarrative, INNER_W - 80) : [];
  if (loveLines.length > 0) {
    totalH += 130 + loveLines.length * 36 + 50;
  }

  const hasFamily = Boolean(
    content?.familyDetails?.brideParents || content?.familyDetails?.groomParents
  );
  if (hasFamily) totalH += 250;

  if (events.length > 0) {
    totalH += 110 + events.length * 165 + 40;
  }

  // Venue section
  mctx.font = `400 22px ${sansStack}`;
  const venueAddrLines = wrapTextLines(
    mctx,
    content?.primaryVenue?.manualAddress || "",
    INNER_W - 120
  );
  totalH += 180 + venueAddrLines.length * 32 + (venueRes.img ? 430 : 0) + 40;

  const loadedGallery = galleryRes
    .map((r, i) => ({ img: r.img, meta: gallery[i] }))
    .filter((g) => Boolean(g.img));
  if (loadedGallery.length > 0) {
    const rows = Math.ceil(loadedGallery.length / 2);
    totalH += 110 + rows * 340 + 40;
  }

  const personalMsg = String(content?.personalMessage || "").trim();
  const dressAndNotesText = [
    includeDressCodeInExport ? content?.dressCodeNote : "",
    includeHospitalityInExport ? content?.specialNotes : "",
    content?.thankYouNote,
  ]
    .filter(Boolean)
    .join("  •  ");
  const closingCombined = [personalMsg, dressAndNotesText].filter(Boolean).join("\n\n");
  mctx.font = `italic 24px ${serifStack}`;
  const personalLines = closingCombined
    ? wrapTextLines(mctx, closingCombined, INNER_W - 120)
    : [];
  if (personalLines.length > 0) {
    totalH += 100 + personalLines.length * 36 + 40;
  }

  totalH += 120; // Footer & bottom margin

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = Math.max(1500, Math.ceil(totalH));
  const ctx = canvas.getContext("2d");

  // 1. Background & Double Gold Architectural Frame
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = accentGold;
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, canvas.width - 64, canvas.height - 64);
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(46, 46, canvas.width - 92, canvas.height - 92);
  ctx.globalAlpha = 1;

  // Decorative corner accents
  const drawCorner = (cx, cy, sx, sy) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.strokeStyle = accentGold;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 44);
    ctx.lineTo(0, 0);
    ctx.lineTo(44, 0);
    ctx.stroke();
    ctx.fillStyle = accentGold;
    ctx.beginPath();
    ctx.arc(12, 12, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawCorner(56, 56, 1, 1);
  drawCorner(canvas.width - 56, 56, -1, 1);
  drawCorner(56, canvas.height - 56, 1, -1);
  drawCorner(canvas.width - 56, canvas.height - 56, -1, -1);

  const drawDivider = (yPos) => {
    ctx.save();
    ctx.strokeStyle = accentGold;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 180, yPos);
    ctx.lineTo(W / 2 - 20, yPos);
    ctx.moveTo(W / 2 + 20, yPos);
    ctx.lineTo(W / 2 + 180, yPos);
    ctx.stroke();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = accentGold;
    ctx.beginPath();
    ctx.arc(W / 2, yPos, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  let y = 120;
  ctx.textAlign = "center";

  // 2. Hero Header
  if (ganeshaRes.img) {
    ctx.save();
    const gSize = 144;
    ctx.drawImage(ganeshaRes.img, W / 2 - gSize / 2, y - 58, gSize, gSize);
    ctx.restore();
    y += 116;
  }
  ctx.fillStyle = accentGold;
  ctx.font = `600 18px ${sansStack}`;
  ctx.fillText(blessing.toUpperCase(), W / 2, y);
  y += 58;

  // Monogram Crest
  ctx.save();
  ctx.beginPath();
  ctx.arc(W / 2, y + 36, 48, 0, Math.PI * 2);
  ctx.fillStyle = isDark ? "rgba(238,210,154,0.12)" : `${primaryWine}14`;
  ctx.fill();
  ctx.strokeStyle = accentGold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = isDark ? accentGold : primaryWine;
  ctx.font = `700 28px ${serifStack}`;
  ctx.fillText(monogram, W / 2, y + 46);
  ctx.restore();
  y += 136;

  // Couple Names
  ctx.fillStyle = isDark ? "#FAF4EB" : primaryWine;
  ctx.font = `600 68px ${serifStack}`;
  ctx.fillText(`${groomName}  &  ${brideName}`, W / 2, y);
  y += 56;

  // Cover Headline
  ctx.fillStyle = inkText;
  ctx.font = `italic 26px ${serifStack}`;
  ctx.fillText(coverHeadline, W / 2, y);
  y += 52;

  // Date & Time
  ctx.fillStyle = accentGold;
  ctx.font = `600 22px ${sansStack}`;
  ctx.fillText(
    timeText ? `${dateText}  •  ${timeText}` : dateText,
    W / 2,
    y
  );
  y += 54;
  drawDivider(y);
  y += 56;

  // 3. Cover Portrait
  if (coverRes.img) {
    const coverW = 680;
    const coverH = 480;
    const coverX = (W - coverW) / 2;
    drawCroppedImage(
      ctx,
      coverRes.img,
      coverX,
      y,
      coverW,
      coverH,
      content?.coverPhotoCrop,
      20
    );
    ctx.strokeStyle = accentGold;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(coverX, y, coverW, coverH);
    y += coverH + 64;
  }

  // 4. Bride & Groom Portraits (Premium / Luxury)
  if (brideRes.img || groomRes.img) {
    ctx.fillStyle = accentGold;
    ctx.font = `600 18px ${sansStack}`;
    ctx.fillText("THE BRIDE & GROOM", W / 2, y);
    y += 40;

    const pW = 320;
    const pH = 360;
    const slots = [
      brideRes.img
        ? { img: brideRes.img, crop: content?.bridePhoto, role: "THE BRIDE", name: brideName }
        : null,
      groomRes.img
        ? { img: groomRes.img, crop: content?.groomPhoto, role: "THE GROOM", name: groomName }
        : null,
    ].filter(Boolean);

    const gap = 64;
    const totalRowW = slots.length * pW + (slots.length - 1) * gap;
    let sx = (W - totalRowW) / 2;

    for (const s of slots) {
      drawCroppedImage(ctx, s.img, sx, y, pW, pH, s.crop, 18);
      ctx.strokeStyle = accentGold;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx, y, pW, pH);
      ctx.fillStyle = accentGold;
      ctx.font = `600 14px ${sansStack}`;
      ctx.fillText(s.role, sx + pW / 2, y + pH + 28);
      ctx.fillStyle = inkText;
      ctx.font = `600 28px ${serifStack}`;
      ctx.fillText(s.name, sx + pW / 2, y + pH + 62);
      sx += pW + gap;
    }

    y += pH + 108;
    drawDivider(y);
    y += 56;
  }

  // 5. Love Story
  if (loveLines.length > 0) {
    ctx.fillStyle = accentGold;
    ctx.font = `600 16px ${sansStack}`;
    ctx.fillText("OUR CHAPTER", W / 2, y);
    y += 40;
    ctx.fillStyle = isDark ? "#FAF4EB" : primaryWine;
    ctx.font = `600 38px ${serifStack}`;
    ctx.fillText(content?.loveStory?.title || "Our Love Story", W / 2, y);
    y += 48;

    ctx.fillStyle = inkText;
    ctx.font = `400 24px ${sansStack}`;
    for (const line of loveLines) {
      ctx.fillText(line, W / 2, y);
      y += 36;
    }
    y += 36;
    drawDivider(y);
    y += 56;
  }

  // 6. Family Blessings
  if (hasFamily) {
    ctx.fillStyle = accentGold;
    ctx.font = `600 16px ${sansStack}`;
    ctx.fillText("WITH THE BLESSINGS OF OUR FAMILIES", W / 2, y);
    y += 48;

    const colW = INNER_W / 2 - 20;
    const leftX = PAD + colW / 2;
    const rightX = W - PAD - colW / 2;

    const brideFirst = isPlumVelvet && plumFamilyOrder === "bride-first";
    const firstFam = brideFirst
      ? {
          label: "BRIDE'S FAMILY",
          parents: content?.familyDetails?.brideParents || "",
          note: content?.familyDetails?.brideFamilyNote || "",
        }
      : {
          label: "GROOM'S FAMILY",
          parents: content?.familyDetails?.groomParents || "",
          note: content?.familyDetails?.groomFamilyNote || "",
        };
    const secondFam = brideFirst
      ? {
          label: "GROOM'S FAMILY",
          parents: content?.familyDetails?.groomParents || "",
          note: content?.familyDetails?.groomFamilyNote || "",
        }
      : {
          label: "BRIDE'S FAMILY",
          parents: content?.familyDetails?.brideParents || "",
          note: content?.familyDetails?.brideFamilyNote || "",
        };

    ctx.fillStyle = accentGold;
    ctx.font = `600 14px ${sansStack}`;
    ctx.fillText(firstFam.label, leftX, y);
    ctx.fillText(secondFam.label, rightX, y);
    y += 34;

    ctx.fillStyle = inkText;
    ctx.font = `600 24px ${serifStack}`;
    ctx.fillText(firstFam.parents, leftX, y);
    ctx.fillText(secondFam.parents, rightX, y);
    y += 34;

    ctx.fillStyle = mutedText;
    ctx.font = `400 18px ${sansStack}`;
    ctx.fillText(firstFam.note, leftX, y);
    ctx.fillText(secondFam.note, rightX, y);
    y += 64;
    drawDivider(y);
    y += 56;
  }

  // 7. Wedding Events & Ceremonies
  if (events.length > 0) {
    ctx.fillStyle = accentGold;
    ctx.font = `600 16px ${sansStack}`;
    ctx.fillText("CELEBRATION ITINERARY", W / 2, y);
    y += 40;
    ctx.fillStyle = isDark ? "#FAF4EB" : primaryWine;
    ctx.font = `600 38px ${serifStack}`;
    ctx.fillText("Wedding Ceremonies", W / 2, y);
    y += 46;

    for (const ev of events) {
      const eventDisplay = resolveEventDisplay(ev, "Ceremony");
      const boxH = 142;
      ctx.fillStyle = cardBg;
      ctx.fillRect(PAD, y, INNER_W, boxH);
      ctx.strokeStyle = `${accentGold}66`;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(PAD, y, INNER_W, boxH);

      ctx.fillStyle = accentGold;
      ctx.font = `600 14px ${sansStack}`;
      const metaLine = [
        eventDisplay.categoryLabel.toUpperCase(),
        String(ev.date || "").trim(),
        isPlumVelvet
          ? formatCleanTimeRange(ev.time)
          : String(ev.time || "").trim(),
      ]
        .filter(Boolean)
        .join("  •  ");
      ctx.fillText(metaLine, W / 2, y + 34);

      ctx.fillStyle = inkText;
      ctx.font = `600 28px ${serifStack}`;
      ctx.fillText(eventDisplay.heading || "Wedding Function", W / 2, y + 72);

      ctx.fillStyle = mutedText;
      ctx.font = `400 18px ${sansStack}`;
      const showEventDressCode =
        Boolean(ev.dressCode) && (!isPlumVelvet || includeDressCodeInExport);
      const subLine = [ev.venueName, showEventDressCode ? `Dress Code: ${ev.dressCode}` : ""]
        .filter(Boolean)
        .join("  •  ");
      ctx.fillText(subLine, W / 2, y + 108);

      y += boxH + 22;
    }

    y += 28;
    drawDivider(y);
    y += 56;
  }

  // 8. Venue Pavilion + Venue Photo
  ctx.fillStyle = accentGold;
  ctx.font = `600 16px ${sansStack}`;
  ctx.fillText("CELEBRATION VENUE", W / 2, y);
  y += 40;
  ctx.fillStyle = isDark ? "#FAF4EB" : primaryWine;
  ctx.font = `600 36px ${serifStack}`;
  ctx.fillText(
    content?.primaryVenue?.venueName || "The Heritage Courtyard",
    W / 2,
    y
  );
  y += 42;

  ctx.fillStyle = inkText;
  ctx.font = `400 22px ${sansStack}`;
  for (const line of venueAddrLines) {
    ctx.fillText(line, W / 2, y);
    y += 32;
  }
  if (content?.primaryVenue?.landmark) {
    ctx.fillStyle = mutedText;
    ctx.font = `400 18px ${sansStack}`;
    ctx.fillText(`Near ${content.primaryVenue.landmark}`, W / 2, y + 6);
    y += 34;
  }

  if (venueRes.img) {
    y += 20;
    const vW = 720;
    const vH = 380;
    const vX = (W - vW) / 2;
    drawCroppedImage(ctx, venueRes.img, vX, y, vW, vH, content?.venuePhoto, 18);
    ctx.strokeStyle = accentGold;
    ctx.lineWidth = 2;
    ctx.strokeRect(vX, y, vW, vH);
    y += vH + 36;
  }
  y += 36;

  // 9. Couple Gallery
  if (loadedGallery.length > 0) {
    drawDivider(y);
    y += 54;
    ctx.fillStyle = accentGold;
    ctx.font = `600 16px ${sansStack}`;
    ctx.fillText("CAPTURED MOMENTS", W / 2, y);
    y += 44;

    const gW = 460;
    const gH = 290;
    const gGap = 40;
    for (let i = 0; i < loadedGallery.length; i += 2) {
      const pair = loadedGallery.slice(i, i + 2);
      const rowW = pair.length * gW + (pair.length - 1) * gGap;
      let gx = (W - rowW) / 2;
      for (const item of pair) {
        drawCroppedImage(ctx, item.img, gx, y, gW, gH, item.meta, 14);
        ctx.strokeStyle = accentGold;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(gx, y, gW, gH);
        if (item.meta?.caption) {
          ctx.fillStyle = mutedText;
          ctx.font = `400 16px ${sansStack}`;
          ctx.fillText(String(item.meta.caption).slice(0, 48), gx + gW / 2, y + gH + 26);
        }
        gx += gW + gGap;
      }
      y += gH + 52;
    }
  }

  // 10. Personal Closing Message
  if (personalLines.length > 0) {
    drawDivider(y);
    y += 56;
    ctx.fillStyle = inkText;
    ctx.font = `italic 24px ${serifStack}`;
    for (const line of personalLines) {
      ctx.fillText(line, W / 2, y);
      y += 36;
    }
  }

  // 11. Subtle Atelier Footer
  ctx.fillStyle = accentGold;
  ctx.font = `600 14px ${sansStack}`;
  ctx.fillText("CRAFTED WITH BEPLANR DIGITAL ATELIER", W / 2, canvas.height - 62);

  // 12. Watermark strictly applied when unpaid/draft/shared preview
  if (watermark) {
    const labelText = String(watermarkLabel || "BEPLANR • UNPAID PREVIEW")
      .trim()
      .toUpperCase();
    ctx.save();
    ctx.fillStyle = isDark ? "rgba(255,255,255,0.20)" : "rgba(127,23,52,0.18)";
    ctx.font = `700 46px ${sansStack}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.translate(W / 2, canvas.height / 2);
    ctx.rotate(-Math.PI / 6);
    for (let wy = -canvas.height; wy <= canvas.height; wy += 280) {
      ctx.fillText(labelText, 0, wy);
    }
    ctx.restore();

    // High-visibility bottom watermark ribbon
    ctx.save();
    ctx.fillStyle = "rgba(42,23,38,0.88)";
    ctx.fillRect(0, canvas.height - 96, W, 96);
    ctx.fillStyle = "#FAF1E4";
    ctx.font = `700 22px ${sansStack}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${labelText}  •  PAY TO REMOVE WATERMARK`, W / 2, canvas.height - 48);
    ctx.restore();
  }

  return { canvas, warnings };
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Generates and optionally downloads a crisp 2x High-Resolution PNG keepsake.
 */
export async function exportInvitationPng(options = {}) {
  const { slug, coupleTitle, autoDownload = true } = options;
  const { canvas, warnings } = await renderInvitationToCanvas(options);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("PNG encoding failed."))),
      "image/png",
      1.0
    );
  });

  const filename = buildSafeFilename(slug, coupleTitle, "png", Boolean(options.watermark));
  const file =
    typeof File !== "undefined"
      ? new File([blob], filename, { type: "image/png" })
      : null;

  if (autoDownload) {
    if (isNativePlatform()) {
      await saveAndShareBlobNative(blob, filename, {
        title: coupleTitle ? `${coupleTitle} — Wedding Invitation` : "BEPLANR Wedding Invitation",
        shareAfterSave: true,
      });
    } else {
      triggerBlobDownload(blob, filename);
    }
  }

  return {
    blob,
    file,
    filename,
    width: canvas.width,
    height: canvas.height,
    warnings,
  };
}

/**
 * Generates and optionally downloads a properly paginated A4 Printable PDF keepsake.
 */
export async function exportInvitationPdf(options = {}) {
  const { slug, coupleTitle, autoDownload = true } = options;
  const { canvas, warnings } = await renderInvitationToCanvas(options);

  // A4 printable aspect ratio: (595.28 - 48) / (841.89 - 48) ≈ 0.68936
  const sliceMaxH = Math.floor(canvas.width / (547.28 / 793.89)); // ~1740px per A4 page
  const pages = [];

  for (let offsetY = 0; offsetY < canvas.height; offsetY += sliceMaxH) {
    const remaining = canvas.height - offsetY;
    // Avoid creating a tiny near-empty trailing page (< 60px)
    if (remaining < 60 && pages.length > 0) break;
    const sliceH = Math.min(sliceMaxH, remaining);

    const pageCanvas = document.createElement("canvas");
    pageCanvas.width = canvas.width;
    pageCanvas.height = sliceH;
    const pctx = pageCanvas.getContext("2d");
    pctx.fillStyle = "#FFFFFF";
    pctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
    pctx.drawImage(
      canvas,
      0,
      offsetY,
      canvas.width,
      sliceH,
      0,
      0,
      canvas.width,
      sliceH
    );

    const dataUrl = pageCanvas.toDataURL("image/jpeg", 0.92);
    pages.push({
      jpegBytes: dataUrlToUint8Array(dataUrl),
      widthPx: pageCanvas.width,
      heightPx: pageCanvas.height,
    });
  }

  const pdfBytes = buildPdfFromJpegPages(pages);
  const blob = new Blob([pdfBytes], { type: "application/pdf" });
  const filename = buildSafeFilename(slug, coupleTitle, "pdf", Boolean(options.watermark));

  if (autoDownload) {
    if (isNativePlatform()) {
      await saveAndShareBlobNative(blob, filename, {
        title: coupleTitle ? `${coupleTitle} — Printable PDF` : "BEPLANR Wedding Invitation PDF",
        shareAfterSave: true,
      });
    } else {
      triggerBlobDownload(blob, filename);
    }
  }

  return {
    blob,
    filename,
    pageCount: pages.length,
    warnings,
  };
}

/**
 * Native Web Share API with progressive enhancement:
 * 1. Shares title, description, public URL + generated PNG file when `navigator.canShare({ files })` is supported.
 * 2. Falls back to `navigator.share({ title, text, url })` when file sharing is unsupported.
 * 3. Falls back to clipboard copy when Web Share API is unavailable.
 */
export async function shareInvitationNative({
  title = "Wedding Invitation",
  text = "",
  publicUrl = "",
  pngFile = null,
  allowPreviewUrl = false,
} = {}) {
  const normalizedUrl = isNativePlatform()
    ? normalizeShareUrlForNative(publicUrl)
    : publicUrl;
  const isValidUrl =
    isSafePublicInvitationUrl(normalizedUrl) ||
    (allowPreviewUrl && isSafePreviewInvitationUrl(normalizedUrl));
  if (!isValidUrl) {
    throw new Error("Only valid public or preview invitation links can be shared.");
  }

  if (isNativePlatform()) {
    if (pngFile) {
      const res = await saveAndShareBlobNative(pngFile, pngFile.name || "beplanr-invitation.png", {
        title,
        text: text ? `${text}\n${normalizedUrl}` : normalizedUrl,
        shareAfterSave: true,
      });
      if (res?.handled) {
        return { shared: Boolean(res.shared), cancelled: Boolean(res.cancelled), mode: "native-file" };
      }
    }
    const res = await shareNativeTextOrUrl({ title, text, url: normalizedUrl });
    if (res?.handled) {
      return { shared: Boolean(res.shared), cancelled: Boolean(res.cancelled), mode: "native-link" };
    }
  }

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      if (
        pngFile &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [pngFile] })
      ) {
        await navigator.share({
          title,
          text,
          url: publicUrl,
          files: [pngFile],
        });
        return { mode: "native-file", shared: true };
      }

      await navigator.share({ title, text, url: publicUrl });
      return { mode: "native-link", shared: true };
    } catch (err) {
      if (err?.name === "AbortError") {
        return { mode: "cancelled", shared: false };
      }
      // Fall through to clipboard fallback if native share fails
    }
  }

  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(publicUrl);
    return { mode: "clipboard-fallback", shared: false, fallbackCopied: true };
  }

  return { mode: "unsupported", shared: false };
}
