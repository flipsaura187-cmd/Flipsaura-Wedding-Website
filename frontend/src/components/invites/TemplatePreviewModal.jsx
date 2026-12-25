import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  Check,
  Crown,
  Lock,
  Monitor,
  RotateCcw,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { getInvitationTemplateDetails } from "@/api/invitations";
import { OFFLINE_PREVIEW_TEMPLATES } from "@/api/invitationFallbackCatalog";
import InvitationRenderer from "./InvitationRenderer";
import {
  resolveTemplateProfile,
  resolveTierVisualSystem,
} from "./invitationThemes";

/**
 * Interactive preview studio for testing desktop & 390px mobile invitation views,
 * comparing supported package tiers live (Basic / Premium / Luxury), and replaying intros.
 */
export default function TemplatePreviewModal({
  isOpen,
  template,
  onClose,
  onCustomize,
}) {
  const { t } = useTranslation("invites");
  const [viewportMode, setViewportMode] = useState(() =>
    typeof window !== "undefined" && window.innerWidth >= 1024
      ? "desktop"
      : "mobile"
  );
  const [replayKey, setReplayKey] = useState(0);
  const [detailedTemplate, setDetailedTemplate] = useState(template || null);
  const [previewTier, setPreviewTier] = useState(
    template?.minPackageCode || "basic"
  );
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [loadedSlug, setLoadedSlug] = useState("");
  const [fetchNotice, setFetchNotice] = useState("");

  useEffect(() => {
    if (!isOpen || !template?.slug) return undefined;

    let cancelled = false;
    setDetailedTemplate(template);
    setPreviewTier(template.minPackageCode || "basic");
    setFetchNotice("");
    setReplayKey((k) => k + 1);
    setLoadedSlug("");
    setLoadingDetails(true);

    getInvitationTemplateDetails(template.slug)
      .then((fullTemplate) => {
        if (!cancelled && fullTemplate) {
          setDetailedTemplate(fullTemplate);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setFetchNotice(
            err?.message || t("previewModal.fallbackFetchNotice")
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadedSlug(template.slug);
          setLoadingDetails(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, template?.slug, t]);

  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose?.();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !template) return null;

  const activeTemplate = detailedTemplate || template;
  const supportedPackages = Array.isArray(activeTemplate.supportedPackages)
    ? activeTemplate.supportedPackages
    : ["basic"];

  const effectiveTier = supportedPackages.includes(previewTier)
    ? previewTier
    : activeTemplate.minPackageCode || supportedPackages[0] || "basic";

  const isBurgundyBlossom =
    activeTemplate?.layoutKey === "burgundy-blossom-3d" ||
    activeTemplate?.slug === "burgundy-blossom-atelier";

  const hasLiveSampleContent = Boolean(
    activeTemplate?.sampleContent &&
      Object.keys(activeTemplate.sampleContent).length > 0
  );

  // Template 8 only: hold InvitationRenderer mount until full details (sampleContent) finish loading
  // so default fallback initials ("A & R") never flash before "V & M" hydrates.
  const isAwaitingBlossomDetails =
    isBurgundyBlossom &&
    !hasLiveSampleContent &&
    (loadingDetails || loadedSlug !== template.slug);

  const blossomOfflineSample =
    isBurgundyBlossom && !hasLiveSampleContent && !isAwaitingBlossomDetails
      ? OFFLINE_PREVIEW_TEMPLATES.find(
          (item) => item.slug === "burgundy-blossom-atelier"
        )?.sampleContent || null
      : null;

  const resolvedPreviewTemplate =
    isBurgundyBlossom && blossomOfflineSample
      ? { ...activeTemplate, sampleContent: blossomOfflineSample }
      : activeTemplate;

  const isPlumVelvet =
    activeTemplate?.layoutKey === "plum-velvet-envelope" ||
    activeTemplate?.slug === "royal-plum-velvet-envelope" ||
    isBurgundyBlossom;

  if (isPlumVelvet) {
    return (
      <div
        className="fixed inset-0 z-50 flex flex-col bg-[#16040D] text-[#FAF1E4]"
        role="dialog"
        aria-modal="true"
        aria-label={t("previewModal.dialogAria", { name: activeTemplate.name })}
        data-testid="template-preview-modal"
        data-fullscreen-preview="plum-velvet"
      >
        {/* Full-Screen Velvet Header Toolbar */}
        <div className="flex w-full flex-wrap items-center justify-between gap-2.5 border-b border-[#DEC089]/25 bg-[#250816]/95 px-3 py-2.5 sm:px-6 shadow-md">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif text-base sm:text-lg font-bold text-[#FAF1E4] truncate">
                {activeTemplate.name}
              </h2>
              <span className="rounded-full bg-[#4B122B] px-2.5 py-0.5 text-[11px] font-semibold text-[#DEC089] border border-[#DEC089]/30">
                {activeTemplate.category}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#FAF1E4]/75 flex items-center gap-1.5">
              <Lock className="w-3 h-3 text-[#DEC089]" aria-hidden="true" />
              <span className="truncate">{t("previewModal.watermarkedNote")}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Desktop vs Mobile 390px Viewport Toggle */}
            <div
              className="inline-flex rounded-xl border border-[#DEC089]/25 bg-[#16040D]/70 p-0.5"
              role="group"
              aria-label={t("previewModal.viewportAria")}
            >
              <button
                type="button"
                onClick={() => setViewportMode("mobile")}
                aria-pressed={viewportMode === "mobile"}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  viewportMode === "mobile"
                    ? "bg-[#DEC089] text-[#250816] shadow-sm"
                    : "text-[#FAF1E4]/80 hover:text-[#FAF1E4]"
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t("previewModal.mobile390")}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewportMode("desktop")}
                aria-pressed={viewportMode === "desktop"}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  viewportMode === "desktop"
                    ? "bg-[#DEC089] text-[#250816] shadow-sm"
                    : "text-[#FAF1E4]/80 hover:text-[#FAF1E4]"
                }`}
              >
                <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t("previewModal.desktop")}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setReplayKey((k) => k + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DEC089]/30 bg-[#3B0D22] px-3 py-1.5 text-xs font-semibold text-[#FAF1E4] hover:bg-[#4B122B] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#DEC089]" aria-hidden="true" />
              <span>{t("previewModal.replayIntro")}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onCustomize?.({ ...activeTemplate, minPackageCode: effectiveTier })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#DEC089] px-3.5 py-1.5 text-xs font-semibold text-[#250816] shadow-sm hover:opacity-95 transition-opacity"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#6B1235]" aria-hidden="true" />
              <span>{t("previewModal.customizeTemplate")}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={t("previewModal.closeAria")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#DEC089]/30 bg-[#3B0D22] text-[#FAF1E4] hover:bg-[#4B122B] transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Full-Screen Immersive Preview Stage */}
        <div className="flex-1 w-full overflow-y-auto bg-[#16040D] px-2 py-3 sm:px-6 sm:py-6">
          {fetchNotice && (
            <div className="mx-auto mb-3 flex max-w-2xl items-center gap-2 rounded-xl border border-amber-300/40 bg-amber-950/60 px-3.5 py-2 text-xs text-amber-100">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#DEC089]" aria-hidden="true" />
              <span>{fetchNotice}</span>
            </div>
          )}

          {loadingDetails && !isAwaitingBlossomDetails && (
            <div className="mb-3 text-center text-xs text-[#DEC089]/80">
              {t("previewModal.loadingDetails")}
            </div>
          )}

          <div className="flex w-full justify-center">
            <div
              className={`w-full transition-all duration-300 ${
                viewportMode === "mobile"
                  ? "max-w-[390px] rounded-[28px] border-[5px] border-[#DEC089]/30 p-1 bg-[#250816] shadow-2xl"
                  : "max-w-[780px]"
              }`}
              data-viewport-mode={viewportMode}
            >
              {isAwaitingBlossomDetails ? (
                <div
                  data-testid="blossom-preview-loading"
                  className="relative flex min-h-[480px] sm:min-h-[540px] w-full flex-col items-center justify-center overflow-hidden rounded-xl border px-6 py-14 text-center shadow-2xl"
                  style={{
                    background:
                      "radial-gradient(ellipse at 50% 24%, #FCFBF8 0%, #F8F4EC 58%, #EFE7DC 100%)",
                    borderColor: "rgba(198, 164, 106, 0.48)",
                    color: "#35251F",
                  }}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-4 sm:inset-6 rounded-t-[160px] rounded-b-xl border"
                    style={{ borderColor: "rgba(198, 164, 106, 0.36)" }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-5 sm:inset-7 rounded-t-[152px] rounded-b-lg border border-dashed opacity-60"
                    style={{ borderColor: "rgba(198, 164, 106, 0.36)" }}
                  />
                  <div className="relative z-10 flex flex-col items-center">
                    <div
                      className="h-11 w-11 rounded-full border-2 border-t-transparent animate-spin"
                      style={{ borderColor: "#C6A46A", borderTopColor: "transparent" }}
                      aria-hidden="true"
                    />
                    <p
                      className="mt-5 text-[10px] font-semibold uppercase tracking-[0.28em]"
                      style={{ color: "#C6A46A" }}
                    >
                      {activeTemplate.name}
                    </p>
                    <p
                      className="mt-2 font-editorial text-lg sm:text-xl"
                      style={{ color: "#542638" }}
                    >
                      {t("previewModal.loadingDetails")}
                    </p>
                  </div>
                </div>
              ) : (
                <InvitationRenderer
                  template={resolvedPreviewTemplate}
                  packageTier={effectiveTier}
                  watermark={true}
                  interactiveOpening={true}
                  replayKey={replayKey}
                  allowMusic={true}
                  showCountdown={true}
                  showLoveStory={true}
                  allowRsvp={true}
                  allowGuestWishes={true}
                  content={{ rsvpEnabled: true, guestWishesEnabled: true }}
                  demoShowcase={true}
                  compact={viewportMode === "mobile"}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-espresso/80 backdrop-blur-md p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={t("previewModal.dialogAria", { name: activeTemplate.name })}
      data-testid="template-preview-modal"
    >
      {/* Top Toolbar */}
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 rounded-t-2xl border border-amber-200/20 bg-ivory px-4 py-3 sm:px-6 shadow-md">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-serif text-lg sm:text-xl font-bold text-espresso truncate">
              {activeTemplate.name}
            </h2>
            <span className="rounded-full bg-champagne px-2.5 py-0.5 text-[11px] font-semibold text-wine border border-amber-700/15">
              {activeTemplate.category}
            </span>
            <span className="rounded-full bg-espresso/10 px-2.5 py-0.5 text-[11px] font-medium text-espresso">
              {t(`previewModal.animationLabels.${activeTemplate.animationStyle}`, {
                defaultValue: t("previewModal.animationLabels.default"),
              })}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted flex items-center gap-1.5">
            <Lock className="w-3 h-3 text-wine" aria-hidden="true" />
            <span>{t("previewModal.watermarkedNote")}</span>
          </p>
        </div>

        {/* Interactive Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Supported Tier Switcher */}
          {supportedPackages.length > 1 && (
            <div
              className="inline-flex rounded-xl border border-amber-900/15 bg-champagne/60 p-0.5"
              role="group"
              aria-label={t("previewModal.compareTierAria")}
            >
              {supportedPackages.map((tierCode) => {
                const active = effectiveTier === tierCode;
                return (
                  <button
                    key={tierCode}
                    type="button"
                    onClick={() => {
                      setPreviewTier(tierCode);
                      setReplayKey((k) => k + 1);
                    }}
                    aria-pressed={active}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                      active
                        ? "bg-wine text-ivory shadow-sm"
                        : "text-espresso/75 hover:text-espresso"
                    }`}
                  >
                    {t(`previewModal.tierNames.${tierCode}`, { defaultValue: tierCode })}
                  </button>
                );
              })}
            </div>
          )}

          {/* Desktop vs Mobile 390px Viewport Toggle */}
          <div
            className="inline-flex rounded-xl border border-amber-900/15 bg-champagne/60 p-0.5"
            role="group"
            aria-label={t("previewModal.viewportAria")}
          >
            <button
              type="button"
              onClick={() => setViewportMode("mobile")}
              aria-pressed={viewportMode === "mobile"}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                viewportMode === "mobile"
                  ? "bg-white text-wine shadow-sm"
                  : "text-espresso/75 hover:text-espresso"
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("previewModal.mobile390")}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewportMode("desktop")}
              aria-pressed={viewportMode === "desktop"}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                viewportMode === "desktop"
                  ? "bg-white text-wine shadow-sm"
                  : "text-espresso/75 hover:text-espresso"
              }`}
            >
              <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("previewModal.desktop")}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setReplayKey((k) => k + 1)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-espresso hover:bg-champagne/60 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
            <span>{t("previewModal.replayIntro")}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onCustomize?.({ ...activeTemplate, minPackageCode: effectiveTier })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-wine px-4 py-1.5 text-xs font-semibold text-ivory shadow-sm hover:opacity-95 transition-opacity"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
            <span>{t("previewModal.customizeTemplate")}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t("previewModal.closeAria")}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-amber-900/15 bg-white text-espresso hover:bg-champagne/70 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Studio Preview Stage */}
      <div className="mx-auto flex-1 w-full max-w-6xl overflow-y-auto bg-[#EFE7DB] px-3 py-5 sm:px-6 border-x border-amber-200/20">
        {fetchNotice && (
          <div className="mx-auto mb-4 flex max-w-2xl items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>{fetchNotice}</span>
          </div>
        )}

        {loadingDetails && (
          <div className="mb-3 text-center text-xs text-muted">
            {t("previewModal.loadingDetails")}
          </div>
        )}

        {(() => {
          const collectionProfile = resolveTemplateProfile(activeTemplate.layoutKey);
          const tierSystem = resolveTierVisualSystem(effectiveTier);
          const rawTierPoints = t(`previewModal.tierHighlights.${effectiveTier}`, {
            returnObjects: true,
          });
          const tierPoints = Array.isArray(rawTierPoints) ? rawTierPoints : [];

          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Proportioned Invitation Stage (Preserves crisp invitation aspect; never stretched) */}
              <div className="lg:col-span-7 flex justify-center">
                <div
                  className={`w-full transition-all duration-300 ${
                    viewportMode === "mobile"
                      ? "max-w-[390px] rounded-[28px] border-[6px] border-espresso/90 p-1.5 bg-espresso shadow-2xl"
                      : "max-w-[540px]"
                  }`}
                  data-viewport-mode={viewportMode}
                >
                  <InvitationRenderer
                    template={activeTemplate}
                    packageTier={effectiveTier}
                    watermark={true}
                    interactiveOpening={true}
                    replayKey={replayKey}
                    allowMusic={effectiveTier !== "basic"}
                    showCountdown={effectiveTier !== "basic"}
                    showLoveStory={effectiveTier !== "basic"}
                    allowRsvp={effectiveTier === "luxury"}
                    allowGuestWishes={effectiveTier === "luxury"}
                    content={
                      effectiveTier === "luxury"
                        ? { rsvpEnabled: true, guestWishesEnabled: true }
                        : undefined
                    }
                    demoShowcase={true}
                    compact={viewportMode === "mobile"}
                  />
                </div>
              </div>

              {/* Desktop Atelier Studio Dossier (Balanced companion view eliminating empty side margins) */}
              <aside className="hidden lg:flex lg:col-span-5 sticky top-1 flex-col gap-4 rounded-2xl border border-amber-900/15 bg-ivory/95 p-5 shadow-md">
                <div>
                  <p className="font-royal text-[10px] font-semibold uppercase tracking-[0.28em] text-wine">
                    {collectionProfile.badge}
                  </p>
                  <h3 className="mt-1 font-editorial text-2xl font-semibold text-espresso">
                    {activeTemplate.name}
                  </h3>
                  <p className="mt-1 text-xs text-muted leading-relaxed">
                    {activeTemplate.description}
                  </p>
                </div>

                <div className="border-t border-amber-900/10 pt-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-espresso">
                      {t("previewModal.previewingTier")}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-champagne px-2.5 py-0.5 text-[11px] font-semibold text-wine">
                      {effectiveTier === "luxury" && (
                        <Crown className="w-3 h-3" aria-hidden="true" />
                      )}
                      <span>
                        {t(`previewModal.packageDisplay.${effectiveTier}`, {
                          defaultValue: effectiveTier,
                        })}
                      </span>
                    </span>
                  </div>
                  <p className="text-xs font-medium text-espresso/85">
                    {tierSystem.label} &mdash; {tierSystem.subtitle}
                  </p>
                  <ul className="space-y-1.5 text-xs text-muted">
                    {tierPoints.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-wine shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-amber-900/10 pt-3.5 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onCustomize?.({ ...activeTemplate, minPackageCode: effectiveTier })
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-wine px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-ivory shadow-sm hover:opacity-95"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
                    <span>
                      {t("previewModal.customizeEdition", {
                        tier: t(`previewModal.tierNames.${effectiveTier}`, {
                          defaultValue: effectiveTier,
                        }),
                      })}
                    </span>
                  </button>
                  <p className="text-[11px] text-center text-muted">
                    {t("previewModal.replayHint")}
                  </p>
                </div>
              </aside>
            </div>
          );
        })()}
      </div>

      {/* Bottom Package Entitlement Strip */}
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 rounded-b-2xl border border-amber-200/20 bg-ivory px-4 py-2.5 sm:px-6 text-xs text-espresso">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-muted">{t("previewModal.availableInPlans")}</span>
          {supportedPackages.map((code) => (
            <span
              key={code}
              className="rounded-full border border-amber-800/20 bg-champagne/70 px-2.5 py-0.5 text-[11px] font-semibold text-espresso"
            >
              {t(`previewModal.packageDisplay.${code}`, { defaultValue: code })}
            </span>
          ))}
        </div>
        <span className="text-[11px] text-muted">
          {t("previewModal.payOnlyNote")}
        </span>
      </div>
    </div>
  );
}
