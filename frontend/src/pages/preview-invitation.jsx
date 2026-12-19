import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  FileText,
  Image as ImageIcon,
  Loader2,
  Lock,
  MessageCircle,
  RotateCcw,
  Share2,
  Sparkles,
} from "lucide-react";
import Link from "@/compat/Link";
import { useParams } from "@/compat/navigation";
import {
  getInvitationPackages,
  getSharedInvitationPreview,
} from "@/api/invitations";
import { OFFLINE_PREVIEW_PACKAGES } from "@/api/invitationFallbackCatalog";
import InvitationRenderer from "@/components/invites/InvitationRenderer";
import LanguageSelector from "@/components/LanguageSelector";
import { resolvePackageConfig } from "@/components/invites/builder/builderSchema";
import {
  exportInvitationPdf,
  exportInvitationPng,
  shareInvitationNative,
} from "@/components/invites/invitationExporter";

/**
 * Public unauthenticated shared preview page at /preview/:token.
 *
 * Security invariants:
 * - No login required for recipients to inspect the complete invitation design.
 * - Watermark ("UNPAID PREVIEW") is unconditionally enforced on BOTH screen and PNG/PDF exports.
 * - Never exposes editing controls, owner/internal IDs, slugs, payment refs, or unwatermarked downloads.
 */
export default function PreviewInvitationPage() {
  const { t } = useTranslation("invites");
  const { token } = useParams();

  const [preview, setPreview] = useState(null);
  const [packages, setPackages] = useState(OFFLINE_PREVIEW_PACKAGES);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [replayKey, setReplayKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [exportState, setExportState] = useState({
    busy: null,
    success: "",
    error: "",
  });

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg("");
    setPreview(null);

    Promise.all([
      getSharedInvitationPreview(token),
      getInvitationPackages().catch(() => OFFLINE_PREVIEW_PACKAGES),
    ])
      .then(([data, pkgs]) => {
        if (cancelled) return;
        setPreview(data);
        if (Array.isArray(pkgs) && pkgs.length > 0) {
          setPackages(pkgs);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err?.message || t("previewShare.linkExpired"));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, t]);

  useEffect(() => {
    if (!preview || typeof document === "undefined") return undefined;
    const prevTitle = document.title;
    const bride = preview.content?.brideName || "Bride";
    const groom = preview.content?.groomName || "Groom";
    document.title = `[UNPAID PREVIEW] ${groom} & ${bride} Wedding Invitation | Beplanr`;
    return () => {
      document.title = prevTitle;
    };
  }, [preview]);

  const templateAdapter = useMemo(() => {
    if (!preview) return null;
    const design = preview.design || {};
    return {
      slug: preview.templateSlug,
      layoutKey: preview.layoutKey || "floral-ivory-classic",
      animationStyle: design.animationStyle || "classic",
      designConfig: design,
    };
  }, [preview]);

  const designOverrides = useMemo(() => {
    const custom = preview?.design?.customPreferences;
    return custom && typeof custom === "object" ? custom : null;
  }, [preview]);

  const activePackage = useMemo(() => {
    return resolvePackageConfig(packages, preview?.packageTier || "basic");
  }, [packages, preview?.packageTier]);

  const pkgLimits = activePackage?.limits || {};
  const currentUrl =
    typeof window !== "undefined" ? window.location.href : "";
  const coupleTitle = `${preview?.content?.groomName || t("publicPage.fallbackGroom")} & ${
    preview?.content?.brideName || t("publicPage.fallbackBride")
  }`;

  const handleCopy = async () => {
    if (!currentUrl) return;
    try {
      await navigator.clipboard?.writeText(currentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleNativeShare = async () => {
    if (!currentUrl || exportState.busy) return;
    setExportState({ busy: "share", success: "", error: "" });
    try {
      const res = await shareInvitationNative({
        title: `${coupleTitle} — UNPAID PREVIEW`,
        text: `Preview this wedding invitation design (Unpaid Preview):\n${currentUrl}`,
        publicUrl: currentUrl,
        allowPreviewUrl: true,
      });
      if (res.mode === "clipboard-fallback") {
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
        setExportState({ busy: null, success: t("previewShare.copiedFallback"), error: "" });
      } else if (res.mode === "cancelled") {
        setExportState({ busy: null, success: "", error: "" });
      } else {
        setExportState({ busy: null, success: t("previewShare.sharedSuccess"), error: "" });
      }
    } catch (err) {
      setExportState({ busy: null, success: "", error: err?.message || t("shareCard.shareError") });
    }
  };

  const handleDownloadWatermarkedPng = async () => {
    if (!preview?.content || exportState.busy) return;
    setExportState({ busy: "png", success: "", error: "" });
    try {
      const res = await exportInvitationPng({
        content: preview.content,
        template: templateAdapter,
        designOverrides,
        packageTier: preview.packageTier || "basic",
        watermark: true,
        watermarkLabel: "UNPAID PREVIEW",
        slug: "",
        coupleTitle,
        autoDownload: true,
      });
      setExportState({
        busy: null,
        success: t("previewShare.pngSuccess", { width: res.width, height: res.height }),
        error: "",
      });
    } catch (err) {
      setExportState({ busy: null, success: "", error: err?.message || t("shareCard.pngError") });
    }
  };

  const handleDownloadWatermarkedPdf = async () => {
    if (!preview?.content || exportState.busy) return;
    setExportState({ busy: "pdf", success: "", error: "" });
    try {
      const res = await exportInvitationPdf({
        content: preview.content,
        template: templateAdapter,
        designOverrides,
        packageTier: preview.packageTier || "basic",
        watermark: true,
        watermarkLabel: "UNPAID PREVIEW",
        slug: "",
        coupleTitle,
        autoDownload: true,
      });
      setExportState({
        busy: null,
        success: t("previewShare.pdfSuccess", { count: res.pageCount }),
        error: "",
      });
    } catch (err) {
      setExportState({ busy: null, success: "", error: err?.message || t("shareCard.pdfError") });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-ivory flex flex-col items-center justify-center px-4 text-center">
        <div className="h-12 w-12 rounded-full border-2 border-wine border-t-transparent animate-spin" />
        <p className="mt-4 font-editorial text-2xl text-espresso">
          {t("publicPage.loading")}
        </p>
      </div>
    );
  }

  if (errorMsg || !preview) {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-3xl border border-amber-900/15 bg-white p-8 text-center shadow-lg space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-wine">
            <AlertCircle className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-editorial text-3xl font-semibold text-espresso">
            {t("previewShare.unavailableTitle")}
          </h1>
          <p className="text-sm text-muted leading-relaxed">
            {errorMsg || t("previewShare.linkExpired")}
          </p>
          <div className="pt-2">
            <Link
              href="/invites"
              className="inline-flex items-center gap-2 rounded-xl bg-wine px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-ivory hover:opacity-95"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{t("publicPage.exploreCta")}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-[#EFE7DB] py-4 sm:py-8 px-3 sm:px-6"
      data-testid="shared-preview-page"
    >
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Top Unpaid Preview Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-amber-400/80 bg-amber-50/95 px-4 py-2.5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-950">
            <Lock className="w-4 h-4 text-amber-800 shrink-0" aria-hidden="true" />
            <span>{t("previewShare.bannerText")}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <LanguageSelector variant="navbar" />
            {Boolean(preview.content?.openingAnimationEnabled ?? true) && (
              <button
                type="button"
                onClick={() => setReplayKey((k) => k + 1)}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-900/15 bg-white px-3.5 py-1.5 text-xs font-semibold text-espresso shadow-sm hover:bg-champagne/70 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
                <span>{t("publicPage.replayOpening")}</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Complete Invitation Design — ALWAYS WATERMARKED */}
          <div className="lg:col-span-7 flex justify-center">
            <div className="w-full max-w-[560px]">
              <InvitationRenderer
                template={templateAdapter}
                packageTier={preview.packageTier || "basic"}
                content={preview.content}
                designOverrides={designOverrides}
                watermark={true}
                watermarkLabel="UNPAID PREVIEW"
                interactiveOpening={Boolean(preview.content?.openingAnimationEnabled ?? true)}
                replayKey={replayKey}
                allowMusic={Boolean(pkgLimits.allowMusic && preview.content?.music?.enabled)}
                demoShowcase={false}
                showCountdown={Boolean(pkgLimits.allowCountdown)}
                showLoveStory={Boolean(pkgLimits.allowLoveStory)}
                allowRsvp={Boolean(pkgLimits.allowRsvp)}
                allowGuestWishes={Boolean(pkgLimits.allowGuestWishes)}
                interactiveGuestActions={false}
              />
            </div>
          </div>

          {/* Read-Only Shared Preview Actions (Strictly Watermarked Exports Only) */}
          <aside className="lg:col-span-5 lg:sticky lg:top-8 space-y-4">
            <div className="border border-[#C89D54]/50 bg-[#FBF7F0] p-5 sm:p-6 shadow-md space-y-4">
              <div className="space-y-1.5 border-b border-[#C89D54]/30 pb-3.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-400/70 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-950">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  <span>{t("previewShare.unpaidBadge")}</span>
                </span>
                <p className="font-editorial text-xl font-semibold text-espresso">
                  {coupleTitle}
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  {t("previewShare.recipientNote")}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  data-testid="preview-page-copy-btn"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#2A1726]/20 bg-white px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-espresso hover:bg-champagne/50"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                      <span>{t("previewShare.linkCopied")}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
                      <span>{t("previewShare.copyPreviewLink")}</span>
                    </>
                  )}
                </button>

                {currentUrl && (
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Preview our wedding invitation (Unpaid Preview):\n${currentUrl}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white hover:bg-emerald-800"
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t("shareCard.shareWhatsApp")}</span>
                  </a>
                )}

                <button
                  type="button"
                  disabled={Boolean(exportState.busy)}
                  onClick={handleNativeShare}
                  className="inline-flex items-center gap-1.5 rounded-full border border-wine/30 bg-rose-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-wine hover:bg-rose-100 disabled:opacity-50"
                >
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t("previewShare.shareBtn")}</span>
                </button>
              </div>

              <div className="border-t border-[#C89D54]/30 pt-4 space-y-2.5">
                <p className="font-royal text-[10px] font-semibold uppercase tracking-[0.22em] text-espresso">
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
                    data-testid="preview-page-png-btn"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#C89D54] bg-white px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-espresso hover:bg-champagne/60 disabled:opacity-50"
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
                    data-testid="preview-page-pdf-btn"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#C89D54] bg-white px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-espresso hover:bg-champagne/60 disabled:opacity-50"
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

              {exportState.success && (
                <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                  {exportState.success}
                </p>
              )}
              {exportState.error && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
                  {exportState.error}
                </p>
              )}
            </div>

            <footer className="py-2 text-center lg:text-left text-xs text-muted">
              <Link
                href="/invites"
                className="inline-flex items-center gap-1.5 font-medium hover:text-wine transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-gold" aria-hidden="true" />
                <span>{t("publicPage.craftedWith")}</span>
              </Link>
            </footer>
          </aside>
        </div>
      </div>
    </div>
  );
}
