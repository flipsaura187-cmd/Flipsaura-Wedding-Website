import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Lock,
  MessageCircle,
  Share2,
  X,
} from "lucide-react";
import {
  exportInvitationPdf,
  exportInvitationPng,
  isSafePreviewInvitationUrl,
  shareInvitationNative,
} from "./invitationExporter";

/**
 * Accessible modal for sharing an UNPAID watermarked preview link (/preview/:token)
 * and exporting watermarked preview PNG/A4 PDF files.
 *
 * Security invariant:
 * - Always hardcodes watermark: true and watermarkLabel: "UNPAID PREVIEW" so unpaid users
 *   can never produce an unwatermarked final export from this modal.
 */
export default function SharePreviewModal({
  isOpen,
  previewUrl,
  shareText = "",
  whatsappShareUrl = "",
  coupleTitle = "Wedding Invitation",
  content = null,
  template = null,
  designOverrides = null,
  packageTier = "basic",
  onClose,
}) {
  const { t } = useTranslation("invites");
  const [copied, setCopied] = useState(false);
  const [exportState, setExportState] = useState({
    busy: null,
    success: "",
    warning: "",
    error: "",
  });

  if (!isOpen) return null;

  const safePreviewUrl = (() => {
    const raw = typeof previewUrl === "string" ? previewUrl.trim() : "";
    if (!isSafePreviewInvitationUrl(raw)) return "";
    if (typeof window !== "undefined") {
      try {
        const parsed = new URL(raw);
        return `${window.location.origin}${parsed.pathname}`;
      } catch {
        return raw;
      }
    }
    return raw;
  })();
  const resolvedShareText = (() => {
    if (safePreviewUrl && shareText && previewUrl && shareText.includes(previewUrl)) {
      return shareText.replace(previewUrl, safePreviewUrl);
    }
    return `${coupleTitle} — Unpaid Wedding Invitation Preview:\n${safePreviewUrl}`;
  })();
  const resolvedWhatsappUrl = safePreviewUrl
    ? `https://wa.me/?text=${encodeURIComponent(resolvedShareText)}`
    : "";

  const handleCopy = async () => {
    if (!safePreviewUrl) return;
    try {
      await navigator.clipboard?.writeText(safePreviewUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleNativeShare = async () => {
    if (!safePreviewUrl || exportState.busy) return;
    setExportState({ busy: "share", success: "", warning: "", error: "" });
    try {
      const result = await shareInvitationNative({
        title: `${coupleTitle} — UNPAID PREVIEW`,
        text: resolvedShareText,
        publicUrl: safePreviewUrl,
        allowPreviewUrl: true,
      });
      if (result.mode === "clipboard-fallback") {
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
        setExportState({
          busy: null,
          success: t("previewShare.copiedFallback"),
          warning: "",
          error: "",
        });
      } else if (result.mode === "native-link" || result.mode === "native-file") {
        setExportState({
          busy: null,
          success: t("previewShare.sharedSuccess"),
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

  const handleDownloadWatermarkedPng = async () => {
    if (!content || exportState.busy) return;
    setExportState({ busy: "png", success: "", warning: "", error: "" });
    try {
      const res = await exportInvitationPng({
        content,
        template,
        designOverrides,
        packageTier,
        watermark: true,
        watermarkLabel: "UNPAID PREVIEW",
        slug: "",
        coupleTitle,
        autoDownload: true,
      });
      setExportState({
        busy: null,
        success: t("previewShare.pngSuccess", { width: res.width, height: res.height }),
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

  const handleDownloadWatermarkedPdf = async () => {
    if (!content || exportState.busy) return;
    setExportState({ busy: "pdf", success: "", warning: "", error: "" });
    try {
      const res = await exportInvitationPdf({
        content,
        template,
        designOverrides,
        packageTier,
        watermark: true,
        watermarkLabel: "UNPAID PREVIEW",
        slug: "",
        coupleTitle,
        autoDownload: true,
      });
      setExportState({
        busy: null,
        success: t("previewShare.pdfSuccess", { count: res.pageCount }),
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t("previewShare.modalTitle")}
      data-testid="share-preview-modal"
    >
      <div className="relative w-full max-w-lg rounded-3xl border border-amber-900/20 bg-ivory p-6 shadow-2xl space-y-5">
        <button
          type="button"
          onClick={onClose}
          aria-label={t("previewShare.closeAria")}
          className="absolute right-4 top-4 rounded-full p-1.5 text-muted hover:bg-champagne/70 hover:text-espresso"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="space-y-2 pr-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/70 bg-amber-100 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-950">
            <Lock className="w-3 h-3" aria-hidden="true" />
            <span>{t("previewShare.unpaidBadge")}</span>
          </span>
          <h3 className="font-editorial text-2xl font-semibold text-espresso">
            {t("previewShare.modalTitle")}
          </h3>
          <p className="text-xs text-muted leading-relaxed">
            {t("previewShare.modalDesc")}
          </p>
        </div>

        {safePreviewUrl ? (
          <div className="space-y-3">
            <div className="rounded-2xl border border-amber-900/15 bg-white px-3.5 py-2.5 text-xs text-espresso break-all font-mono">
              {safePreviewUrl}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopy}
                data-testid="copy-preview-link-btn"
                className="inline-flex items-center gap-1.5 rounded-xl bg-wine px-4 py-2 text-xs font-semibold text-ivory hover:opacity-95"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
                    <span>{t("previewShare.linkCopied")}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t("previewShare.copyPreviewLink")}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={Boolean(exportState.busy)}
                onClick={handleNativeShare}
                data-testid="native-share-preview-btn"
                className="inline-flex items-center gap-1.5 rounded-xl border border-wine/30 bg-rose-50 px-4 py-2 text-xs font-semibold text-wine hover:bg-rose-100 disabled:opacity-50"
              >
                {exportState.busy === "share" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{t("previewShare.shareBtn")}</span>
              </button>

              {resolvedWhatsappUrl && (
                <a
                  href={resolvedWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t("shareCard.shareWhatsApp")}</span>
                </a>
              )}

              <a
                href={safePreviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-xs font-semibold text-espresso hover:bg-champagne/60"
              >
                <ExternalLink className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
                <span>{t("previewShare.openPreviewBtn")}</span>
              </a>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
            {t("previewShare.unavailableUrl")}
          </div>
        )}

        {/* Watermarked Preview Exports Only (Never Unwatermarked) */}
        {content && (
          <div className="border-t border-amber-900/15 pt-4 space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-espresso">
              {t("previewShare.watermarkedExportHeading")}
            </p>
            <p className="text-[11px] text-muted leading-relaxed">
              {t("previewShare.watermarkedExportNote")}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={Boolean(exportState.busy)}
                onClick={handleDownloadWatermarkedPng}
                data-testid="download-preview-png-btn"
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-xs font-semibold text-espresso hover:bg-champagne/60 disabled:opacity-50"
              >
                {exportState.busy === "png" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-wine" aria-hidden="true" />
                ) : (
                  <ImageIcon className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
                )}
                <span>{t("previewShare.downloadPreviewPng")}</span>
              </button>

              <button
                type="button"
                disabled={Boolean(exportState.busy)}
                onClick={handleDownloadWatermarkedPdf}
                data-testid="download-preview-pdf-btn"
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-xs font-semibold text-espresso hover:bg-champagne/60 disabled:opacity-50"
              >
                {exportState.busy === "pdf" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-wine" aria-hidden="true" />
                ) : (
                  <FileText className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
                )}
                <span>{t("previewShare.downloadPreviewPdf")}</span>
              </button>
            </div>
          </div>
        )}

        {exportState.success && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
            <Check className="w-4 h-4 shrink-0 text-emerald-700 mt-0.5" aria-hidden="true" />
            <span>{exportState.success}</span>
          </div>
        )}

        {exportState.warning && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
            <span>{exportState.warning}</span>
          </div>
        )}

        {exportState.error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
            <AlertCircle className="w-4 h-4 shrink-0 text-wine mt-0.5" aria-hidden="true" />
            <span>{exportState.error}</span>
          </div>
        )}
      </div>
    </div>
  );
}
