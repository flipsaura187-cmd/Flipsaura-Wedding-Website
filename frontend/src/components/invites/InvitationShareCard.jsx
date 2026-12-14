import React, { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Lock,
  MessageCircle,
  Share2,
} from "lucide-react";
import Link from "@/compat/Link";
import { buildQrMatrix } from "./qrSvgGenerator";
import {
  buildWhatsAppShareMessage,
  buildWhatsAppShareUrl,
  exportInvitationPdf,
  exportInvitationPng,
  isSafePublicInvitationUrl,
  shareInvitationNative,
} from "./invitationExporter";

/**
 * Atelier-engraved Digital Keepsake Share Card, High-Res PNG/PDF Downloader,
 * Native Web Share / WhatsApp Share Suite, and Printable Reception QR Pass.
 *
 * Security & Plan Rules:
 * - Public URL, Copy Link, WhatsApp Share, and Native Share are strictly guarded
 *   behind `isPublished && isSafePublicInvitationUrl(resolvedAbsoluteUrl)` so private
 *   builder drafts or internal IDs are never exposed.
 * - High-Res PNG & Printable PDF downloads respect `allowDownload` (Premium ₹499 & Luxury ₹699).
 * - Printable QR SVG artwork respects `allowQrExport` (Luxury ₹699).
 */
export default function InvitationShareCard({
  publicUrl,
  slug,
  coupleTitle,
  shareText = "",
  isPublished = true,
  allowDownload = false,
  allowQrExport = false,
  invitationContent = null,
  template = null,
  designOverrides = null,
  packageTier = "basic",
  compact = false,
}) {
  const { t } = useTranslation("invites");
  const resolvedCoupleTitle = coupleTitle || t("shareCard.defaultCoupleTitle");
  const [copied, setCopied] = useState(false);
  const [exportState, setExportState] = useState({
    busy: null, // "png" | "pdf" | "share" | null
    success: "",
    warning: "",
    error: "",
  });
  const svgRef = useRef(null);

  const resolvedRelativePath = slug ? `/i/${encodeURIComponent(slug)}` : "";
  const resolvedAbsoluteUrl = useMemo(() => {
    if (!isPublished) return "";
    if (publicUrl && typeof publicUrl === "string" && isSafePublicInvitationUrl(publicUrl)) {
      return publicUrl.trim();
    }
    if (typeof window !== "undefined" && slug) {
      const candidate = `${window.location.origin}/i/${encodeURIComponent(slug)}`;
      return isSafePublicInvitationUrl(candidate) ? candidate : "";
    }
    return "";
  }, [isPublished, publicUrl, slug]);

  const canSharePublicly = Boolean(isPublished && resolvedAbsoluteUrl);

  const resolvedShareText = useMemo(() => {
    if (shareText && String(shareText).trim()) return String(shareText).trim();
    return buildWhatsAppShareMessage({
      coupleTitle: resolvedCoupleTitle,
      weddingDate: invitationContent?.weddingDate || "",
      venueName: invitationContent?.primaryVenue?.venueName || "",
      publicUrl: resolvedAbsoluteUrl,
    });
  }, [shareText, resolvedCoupleTitle, invitationContent, resolvedAbsoluteUrl]);

  const whatsappUrl = useMemo(() => {
    if (!canSharePublicly) return "";
    return buildWhatsAppShareUrl({
      coupleTitle: resolvedCoupleTitle,
      weddingDate: invitationContent?.weddingDate || "",
      venueName: invitationContent?.primaryVenue?.venueName || "",
      publicUrl: resolvedAbsoluteUrl,
      customMessage: shareText || "",
    });
  }, [canSharePublicly, resolvedCoupleTitle, invitationContent, resolvedAbsoluteUrl, shareText]);

  const qr = useMemo(() => {
    if (!allowQrExport || !canSharePublicly) return null;
    return buildQrMatrix(resolvedAbsoluteUrl);
  }, [allowQrExport, canSharePublicly, resolvedAbsoluteUrl]);

  const canRunVisualExport = Boolean(
    isPublished && allowDownload && invitationContent
  );

  const handleCopy = async () => {
    if (!canSharePublicly) return;
    try {
      await navigator.clipboard?.writeText(resolvedAbsoluteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadPng = async () => {
    if (!canRunVisualExport || exportState.busy) return;
    setExportState({ busy: "png", success: "", warning: "", error: "" });
    try {
      const res = await exportInvitationPng({
        content: invitationContent,
        template,
        designOverrides,
        packageTier,
        watermark: !isPublished,
        slug,
        coupleTitle: resolvedCoupleTitle,
        autoDownload: true,
      });
      setExportState({
        busy: null,
        success: t("shareCard.pngSuccess", { width: res.width, height: res.height }),
        warning: res.warnings?.[0] || "",
        error: "",
      });
    } catch (err) {
      setExportState({
        busy: null,
        success: "",
        warning: "",
        error: err?.message || t("shareCard.pngError"),
      });
    }
  };

  const handleDownloadPdf = async () => {
    if (!canRunVisualExport || exportState.busy) return;
    setExportState({ busy: "pdf", success: "", warning: "", error: "" });
    try {
      const res = await exportInvitationPdf({
        content: invitationContent,
        template,
        designOverrides,
        packageTier,
        watermark: !isPublished,
        slug,
        coupleTitle: resolvedCoupleTitle,
        autoDownload: true,
      });
      setExportState({
        busy: null,
        success:
          res.pageCount === 1
            ? t("shareCard.pdfSuccessSingle", { count: res.pageCount })
            : t("shareCard.pdfSuccessMulti", { count: res.pageCount }),
        warning: res.warnings?.[0] || "",
        error: "",
      });
    } catch (err) {
      setExportState({
        busy: null,
        success: "",
        warning: "",
        error: err?.message || t("shareCard.pdfError"),
      });
    }
  };

  const handleNativeShare = async () => {
    if (!canSharePublicly || exportState.busy) return;
    setExportState({ busy: "share", success: "", warning: "", error: "" });
    try {
      let pngFile = null;
      if (
        canRunVisualExport &&
        typeof navigator !== "undefined" &&
        typeof navigator.canShare === "function"
      ) {
        try {
          const generated = await exportInvitationPng({
            content: invitationContent,
            template,
            designOverrides,
            packageTier,
            watermark: !isPublished,
            slug,
            coupleTitle: resolvedCoupleTitle,
            autoDownload: false,
          });
          pngFile = generated.file || null;
        } catch {
          // Gracefully fall back to link-only native share
        }
      }

      const result = await shareInvitationNative({
        title: t("shareCard.shareNativeTitle", { coupleTitle: resolvedCoupleTitle }),
        text: resolvedShareText,
        publicUrl: resolvedAbsoluteUrl,
        pngFile,
      });

      if (result.mode === "native-file") {
        setExportState({
          busy: null,
          success: t("shareCard.shareSuccessFile"),
          warning: "",
          error: "",
        });
      } else if (result.mode === "native-link") {
        setExportState({
          busy: null,
          success: t("shareCard.shareSuccessLink"),
          warning: "",
          error: "",
        });
      } else if (result.mode === "clipboard-fallback") {
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
        setExportState({
          busy: null,
          success: t("shareCard.shareSuccessClipboard"),
          warning: "",
          error: "",
        });
      } else if (result.mode === "cancelled") {
        setExportState({ busy: null, success: "", warning: "", error: "" });
      } else {
        setExportState({
          busy: null,
          success: "",
          warning: "",
          error: t("shareCard.shareUnsupported"),
        });
      }
    } catch (err) {
      setExportState({
        busy: null,
        success: "",
        warning: "",
        error: err?.message || t("shareCard.shareError"),
      });
    }
  };

  const handleDownloadSvgQr = () => {
    if (!svgRef.current) return;
    const serialized = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug || "wedding-invite"}-qr.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className={`border border-[#C89D54]/50 bg-[#FBF7F0] ${
        compact ? "p-5" : "p-6 sm:p-8"
      } shadow-md space-y-5`}
      data-testid="invitation-share-card"
    >
      <div className="border-b border-[#C89D54]/30 pb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-royal text-[10px] font-semibold uppercase tracking-[0.28em] text-wine">
            {t("shareCard.eyebrow")}
          </p>
          <p className="mt-1 font-editorial text-lg font-semibold text-espresso">
            {resolvedCoupleTitle}
          </p>
          {canSharePublicly ? (
            <p className="mt-0.5 text-xs text-muted break-all">{resolvedAbsoluteUrl}</p>
          ) : (
            <p className="mt-0.5 text-xs text-amber-900">
              {t("shareCard.publishToGenerate")}
            </p>
          )}
        </div>

        {canSharePublicly && resolvedRelativePath && (
          <Link
            href={resolvedRelativePath}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#C89D54]/55 bg-white px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-espresso hover:bg-champagne/60"
          >
            <ExternalLink className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
            <span>{t("shareCard.openLiveInvite")}</span>
          </Link>
        )}
      </div>

      {/* Public Sharing Controls (Strictly Enabled Only for Published Invitations) */}
      {canSharePublicly && (
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            data-testid="share-copy-link-btn"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#2A1726]/20 bg-white px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-espresso hover:bg-champagne/50 transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>{t("shareCard.linkCopied")}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
                <span>{t("shareCard.copyLink")}</span>
              </>
            )}
          </button>

          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="share-whatsapp-btn"
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white shadow-sm hover:bg-emerald-800 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("shareCard.shareWhatsApp")}</span>
            </a>
          )}

          <button
            type="button"
            disabled={Boolean(exportState.busy)}
            onClick={handleNativeShare}
            data-testid="share-native-btn"
            className="inline-flex items-center gap-1.5 rounded-full border border-wine/30 bg-rose-50/80 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-wine hover:bg-rose-100/70 disabled:opacity-60 transition-colors"
          >
            {exportState.busy === "share" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {exportState.busy === "share" ? t("shareCard.preparingShare") : t("shareCard.share")}
            </span>
          </button>
        </div>
      )}

      {/* High-Resolution Keepsake Downloads (PNG & Printable PDF) */}
      <div className="pt-4 border-t border-[#C89D54]/30 space-y-3">
        <div>
          <p className="font-royal text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso">
            {t("shareCard.downloadsHeading")}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {t("shareCard.downloadsSubtitle")}
          </p>
        </div>

        {canRunVisualExport ? (
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={Boolean(exportState.busy)}
              onClick={handleDownloadPng}
              data-testid="download-png-btn"
              className="inline-flex items-center gap-1.5 rounded-full bg-wine px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ivory shadow-sm hover:opacity-95 disabled:opacity-60 transition-opacity"
            >
              {exportState.busy === "png" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {exportState.busy === "png" ? t("shareCard.renderingPng") : t("shareCard.downloadPng")}
              </span>
            </button>

            <button
              type="button"
              disabled={Boolean(exportState.busy)}
              onClick={handleDownloadPdf}
              data-testid="download-pdf-btn"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C89D54] bg-white px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-espresso hover:bg-champagne/60 disabled:opacity-60 transition-colors"
            >
              {exportState.busy === "pdf" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-wine" aria-hidden="true" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
              )}
              <span>
                {exportState.busy === "pdf" ? t("shareCard.generatingPdf") : t("shareCard.downloadPdf")}
              </span>
            </button>
          </div>
        ) : (
          <div
            className="flex items-center gap-2 text-xs text-muted"
            data-testid="download-locked-notice"
          >
            <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              {!isPublished
                ? t("shareCard.downloadLockedUnpublished")
                : t("shareCard.downloadLockedPlan")}
            </span>
          </div>
        )}

        {exportState.success && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900"
          >
            <Check className="w-4 h-4 shrink-0 text-emerald-700 mt-0.5" aria-hidden="true" />
            <span>{exportState.success}</span>
          </div>
        )}

        {exportState.warning && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
            <span>{exportState.warning}</span>
          </div>
        )}

        {exportState.error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-wine mt-0.5" aria-hidden="true" />
            <span>{exportState.error}</span>
          </div>
        )}
      </div>

      {/* Printable Reception QR Pass */}
      <div className="pt-4 border-t border-[#C89D54]/30">
        {allowQrExport && qr ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 bg-white border border-[#C89D54]/40 p-4 sm:p-5">
            <div className="inline-flex flex-col items-center border border-[#C89D54]/50 bg-[#FBF8F2] p-3 self-start">
              <svg
                ref={svgRef}
                xmlns="http://www.w3.org/2000/svg"
                viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`}
                className="h-28 w-28"
                role="img"
                aria-label={t("shareCard.qrAria", { url: resolvedAbsoluteUrl })}
              >
                <rect
                  x="-2"
                  y="-2"
                  width={qr.size + 4}
                  height={qr.size + 4}
                  fill="#FFFFFF"
                />
                {qr.matrix.map((row, r) =>
                  row.map((dark, c) =>
                    dark ? (
                      <rect
                        key={`${r}-${c}`}
                        x={c}
                        y={r}
                        width={1}
                        height={1}
                        fill="#2A1726"
                      />
                    ) : null
                  )
                )}
              </svg>
              <span className="mt-1.5 font-royal text-[8px] font-semibold uppercase tracking-[0.26em] text-wine">
                {t("shareCard.scanForSuite")}
              </span>
            </div>

            <div className="space-y-2">
              <p className="font-royal text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso">
                {t("shareCard.qrHeading")}
              </p>
              <p className="text-xs text-muted leading-relaxed">
                {t("shareCard.qrDescription")}
              </p>
              <button
                type="button"
                onClick={handleDownloadSvgQr}
                className="inline-flex items-center gap-1.5 rounded-full bg-wine px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory hover:opacity-95"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t("shareCard.downloadQr")}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-muted">
            <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              {t("shareCard.qrLockedPrefix")} <strong>{t("shareCard.qrLockedTier")}</strong> {t("shareCard.qrLockedSuffix")}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
