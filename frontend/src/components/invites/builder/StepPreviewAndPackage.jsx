import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  CloudUpload,
  Crown,
  Link2,
  Lock,
  Share2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { checkInvitationSlugAvailability } from "@/api/invitations";
import { isPackageAllowedForTemplate } from "./builderSchema";

/**
 * Builder Step 7 — Preview Verification, Authoritative Package Selection, Custom Slug,
 * Watermark Clarity, Account Sync, and Strictly Gated Publishing Handoff.
 */
export default function StepPreviewAndPackage({
  draft,
  template,
  packages = [],
  activePackage,
  isAuthenticated = false,
  isPublished = false,
  isAdmin = false,
  apiOffline = false,
  serverSaveStatus = "idle",
  serverSaveError = "",
  onSelectPackage,
  onUpdateDraftMeta,
  onUpdateContent,
  onSaveToAccount,
  onSharePreview,
  sharePreviewBusy = false,
  onAttemptCheckout,
  onAdminFreePublish,
  checkoutStatus = "",
  checkoutError = "",
  onRequireLogin,
}) {
  const { t } = useTranslation("invites");
  const limits = activePackage?.limits || {};
  const allowCustomSlug = Boolean(limits.allowCustomSlug);
  const allowRsvp = Boolean(limits.allowRsvp);
  const allowGuestWishes = Boolean(limits.allowGuestWishes);

  const [slugCheckResult, setSlugCheckResult] = useState(null);
  const [checkingSlug, setCheckingSlug] = useState(false);

  const handleCheckSlug = async () => {
    const raw = String(draft.desiredSlug || "").trim();
    if (!raw) {
      setSlugCheckResult({ ok: false, message: t("builderSteps.preview.slugEmptyError") });
      return;
    }
    if (!isAuthenticated) {
      setSlugCheckResult({
        ok: false,
        message: t("builderSteps.preview.slugSignInError"),
      });
      return;
    }
    setCheckingSlug(true);
    setSlugCheckResult(null);
    try {
      const data = await checkInvitationSlugAvailability(raw, draft.draftId || "");
      setSlugCheckResult({
        ok: Boolean(data?.available),
        message: data?.available
          ? t("builderSteps.preview.slugAvailable", { slug: data.slug })
          : data?.reason || t("builderSteps.preview.slugTaken"),
      });
    } catch (err) {
      setSlugCheckResult({
        ok: false,
        message:
          err?.message || t("builderSteps.preview.slugVerifyOffline"),
      });
    } finally {
      setCheckingSlug(false);
    }
  };

  const canAttemptPublish = Boolean(
    isAuthenticated && !apiOffline && draft.draftId
  );

  return (
    <div className="space-y-6" data-testid="step-preview-package">
      <div>
        <h2 className="font-editorial text-2xl font-semibold text-espresso">
          {t("builderSteps.preview.heading")}
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          {t("builderSteps.preview.subheading")}
        </p>
      </div>

      {/* Authoritative Package Picker */}
      <div className="space-y-2.5">
        <label className="block text-xs font-semibold uppercase tracking-wider text-espresso">
          {t("builderSteps.preview.publishPackageLabel")}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {packages.map((pkg) => {
            const selected = pkg.code === draft.selectedPackageCode;
            const supported = isPackageAllowedForTemplate(template, pkg.code);

            const isBlossomAtelier = template?.slug === "burgundy-blossom-atelier";
            const perkBullets =
              pkg.code === "luxury"
                ? [
                    isBlossomAtelier
                      ? t("builderSteps.preview.perks.luxury1Blossom")
                      : t("builderSteps.preview.perks.luxury1"),
                    t("builderSteps.preview.perks.luxury2"),
                    t("builderSteps.preview.perks.luxury3"),
                    t("builderSteps.preview.perks.luxury4"),
                  ]
                : pkg.code === "premium"
                ? [
                    t("builderSteps.preview.perks.premium1"),
                    t("builderSteps.preview.perks.premium2"),
                    t("builderSteps.preview.perks.premium3"),
                    t("builderSteps.preview.perks.premium4"),
                  ]
                : [
                    t("builderSteps.preview.perks.basic1"),
                    t("builderSteps.preview.perks.basic2"),
                    t("builderSteps.preview.perks.basic3"),
                  ];

            return (
              <button
                key={pkg.code}
                type="button"
                disabled={!supported || isPublished}
                aria-pressed={selected}
                onClick={() => !isPublished && onSelectPackage?.(pkg.code)}
                data-testid={`builder-pkg-${pkg.code}`}
                className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wine/60 focus-visible:ring-offset-1 ${
                  !supported
                    ? "border-amber-900/10 bg-champagne/30 opacity-55 cursor-not-allowed"
                    : selected
                    ? "border-wine bg-rose-50/80 ring-1 ring-wine/40 shadow-sm"
                    : "border-amber-900/15 bg-white hover:bg-champagne/40 hover:border-amber-900/30"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-espresso flex items-center gap-1">
                      {pkg.code === "luxury" && (
                        <Crown className="w-3.5 h-3.5 text-gold" aria-hidden="true" />
                      )}
                      {pkg.name}
                    </span>
                    {selected && (
                      <Check className="w-4 h-4 text-wine shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <p className="mt-1 font-serif text-xl font-bold text-wine">
                    &#8377;{pkg.priceInr}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-espresso/80 leading-snug">
                    {supported
                      ? t("builderSteps.preview.pkgLimitsSummary", {
                          events: pkg.limits?.maxEvents ?? 2,
                          photos: pkg.limits?.maxGalleryPhotos ?? 4,
                        })
                      : t("builderSteps.preview.pkgNotAvailable", {
                          template: template?.name || t("builderSteps.preview.thisTemplate"),
                        })}
                  </p>
                  {supported && (
                    <ul className="mt-2 pt-2 border-t border-amber-900/10 space-y-1 text-[10px] text-muted">
                      {perkBullets.map((perk) => (
                        <li key={perk} className="flex items-start gap-1">
                          <Check className="w-3 h-3 shrink-0 text-wine mt-0.5" aria-hidden="true" />
                          <span>{perk}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Personalized Slug (Premium / Luxury Entitlement) */}
      <div
        className={`rounded-2xl border p-4 space-y-2.5 ${
          allowCustomSlug
            ? "border-amber-900/15 bg-white"
            : "border-amber-300 bg-amber-50/75"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-espresso">
            {allowCustomSlug ? (
              <Link2 className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
            )}
            <span>{t("builderSteps.preview.customUrlTitle")}</span>
          </span>
          {!allowCustomSlug && (
            <button
              type="button"
              onClick={() => onSelectPackage?.("premium")}
              className="text-[11px] font-semibold text-wine hover:underline"
            >
              {t("builderSteps.preview.unlockPremiumSlugBtn")}
            </button>
          )}
        </div>

        {!allowCustomSlug ? (
          <p className="text-xs text-amber-950">
            {t("builderSteps.preview.basicSlugNotice")}
          </p>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex flex-1 items-center rounded-xl border border-amber-900/20 bg-ivory/40 px-3">
                <span className="text-xs text-muted select-none mr-1">/i/</span>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.desiredSlug || ""}
                  onChange={(e) => {
                    setSlugCheckResult(null);
                    onUpdateDraftMeta({
                      desiredSlug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                    });
                  }}
                  placeholder={t("builderSteps.preview.slugPlaceholder")}
                  aria-label={t("builderSteps.preview.slugAriaLabel")}
                  className="w-full bg-transparent py-2 text-sm text-espresso focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={checkingSlug}
                onClick={handleCheckSlug}
                className="rounded-xl border border-amber-900/20 bg-white px-4 py-2 text-xs font-semibold text-espresso hover:bg-champagne/60 disabled:opacity-50"
              >
                {checkingSlug
                  ? t("builderSteps.preview.checkingSlug")
                  : t("builderSteps.preview.checkAvailabilityBtn")}
              </button>
            </div>
            {slugCheckResult && (
              <p
                className={`text-xs ${
                  slugCheckResult.ok ? "text-emerald-700 font-medium" : "text-rose-700"
                }`}
              >
                {slugCheckResult.message}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Luxury-Exclusive Interactive Guest Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div
          className={`rounded-2xl border p-3.5 flex items-center justify-between gap-2 ${
            allowRsvp
              ? "border-amber-900/15 bg-white"
              : "border-amber-300 bg-amber-50/70"
          }`}
        >
          <div>
            <p className="text-xs font-semibold text-espresso flex items-center gap-1.5">
              {!allowRsvp && <Lock className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />}
              <span>{t("builderSteps.preview.guestRsvpToggle")}</span>
            </p>
            <p className="text-[11px] text-muted">
              {allowRsvp
                ? t("builderSteps.preview.luxurySuiteActive")
                : t("builderSteps.preview.luxuryFeatureBadge")}
            </p>
          </div>
          {allowRsvp ? (
            <input
              type="checkbox"
              aria-label={t("builderSteps.preview.enableRsvpAria")}
              checked={Boolean(draft.content.rsvpEnabled)}
              onChange={(e) => onUpdateContent({ rsvpEnabled: e.target.checked })}
              className="h-4 w-4 accent-wine"
            />
          ) : (
            <button
              type="button"
              onClick={() => onSelectPackage?.("luxury")}
              className="text-[11px] font-semibold text-wine hover:underline"
            >
              {t("builderSteps.preview.selectLuxuryBtn")}
            </button>
          )}
        </div>

        <div
          className={`rounded-2xl border p-3.5 flex items-center justify-between gap-2 ${
            allowGuestWishes
              ? "border-amber-900/15 bg-white"
              : "border-amber-300 bg-amber-50/70"
          }`}
        >
          <div>
            <p className="text-xs font-semibold text-espresso flex items-center gap-1.5">
              {!allowGuestWishes && (
                <Lock className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              )}
              <span>{t("builderSteps.preview.guestWishesWall")}</span>
            </p>
            <p className="text-[11px] text-muted">
              {allowGuestWishes
                ? t("builderSteps.preview.luxurySuiteActive")
                : t("builderSteps.preview.luxuryFeatureBadge")}
            </p>
          </div>
          {allowGuestWishes ? (
            <input
              type="checkbox"
              aria-label={t("builderSteps.preview.enableWishesAria")}
              checked={Boolean(draft.content.guestWishesEnabled)}
              onChange={(e) =>
                onUpdateContent({ guestWishesEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-wine"
            />
          ) : (
            <button
              type="button"
              onClick={() => onSelectPackage?.("luxury")}
              className="text-[11px] font-semibold text-wine hover:underline"
            >
              {t("builderSteps.preview.selectLuxuryBtn")}
            </button>
          )}
        </div>
      </div>

      {/* Mandatory Watermark Transparency Notice */}
      <div className="rounded-2xl border border-amber-900/15 bg-champagne/55 p-4 text-xs text-espresso space-y-1">
        <p className="font-semibold flex items-center gap-1.5 text-wine">
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          <span>{t("builderSteps.preview.watermarkNoticeTitle")}</span>
        </p>
        <p className="text-muted leading-relaxed">
          {t("builderSteps.preview.watermarkNoticeDesc")}
        </p>
      </div>

      {/* Account Sync & Strictly Gated Publishing Handoff */}
      <div className="rounded-2xl border border-amber-900/20 bg-white p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-lg font-bold text-espresso">
              {t("builderSteps.preview.handoffTitle")}
            </h3>
            <p className="text-xs text-muted">
              {isAuthenticated
                ? draft.draftId
                  ? t("builderSteps.preview.linkedDraft", {
                      id: String(draft.draftId).slice(-6),
                    })
                  : t("builderSteps.preview.signedInUnsaved")
                : t("builderSteps.preview.guestLocalSaved")}
            </p>
          </div>

          {!isAuthenticated ? (
            <button
              type="button"
              onClick={onRequireLogin}
              className="inline-flex items-center gap-1.5 rounded-xl bg-wine px-4 py-2.5 text-xs font-semibold text-ivory hover:opacity-95"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("builderSteps.preview.signInSavePublishBtn")}</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {onSharePreview && (
                <button
                  type="button"
                  disabled={sharePreviewBusy || apiOffline}
                  onClick={onSharePreview}
                  data-testid="step7-share-preview-btn"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/80 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
                >
                  <Share2 className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
                  <span>
                    {sharePreviewBusy
                      ? t("previewShare.preparing")
                      : t("previewShare.sharePreviewBtn")}
                  </span>
                </button>
              )}
              <button
                type="button"
                disabled={serverSaveStatus === "saving"}
                onClick={onSaveToAccount}
                className="inline-flex items-center gap-1.5 rounded-xl border border-wine/30 bg-ivory px-4 py-2 text-xs font-semibold text-wine hover:bg-champagne/60 disabled:opacity-50"
              >
                <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {serverSaveStatus === "saving"
                    ? t("builderSteps.preview.savingDraft")
                    : draft.draftId
                    ? t("builderSteps.preview.syncDraftBtn")
                    : t("builderSteps.preview.saveDraftBtn")}
                </span>
              </button>
            </div>
          )}
        </div>

        {serverSaveStatus === "saved" && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>{t("builderSteps.preview.draftSyncedMsg")}</span>
          </div>
        )}

        {serverSaveError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
            <AlertCircle className="w-4 h-4 text-wine shrink-0 mt-0.5" aria-hidden="true" />
            <span>{serverSaveError}</span>
          </div>
        )}

        {/* Strict Payment & Publish Button Guard (No Re-Charging for Published Invitations) */}
        <div className="pt-2 border-t border-amber-900/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {isPublished && !draft.adminTargetId ? (
            <>
              <div className="text-xs text-emerald-900 font-medium">
                {draft.desiredSlug ? `/i/${draft.desiredSlug}` : t("builderSteps.preview.draftSyncedMsg")}
              </div>
              <button
                type="button"
                disabled={serverSaveStatus === "saving"}
                onClick={onSaveToAccount}
                data-testid="save-published-updates-btn"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-wine px-5 py-2.5 text-xs font-semibold text-ivory shadow-sm hover:opacity-95 disabled:opacity-45"
              >
                <CloudUpload className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
                <span>
                  {serverSaveStatus === "saving"
                    ? t("builderSteps.preview.savingDraft")
                    : t("builderSteps.preview.syncDraftBtn")}
                </span>
              </button>
            </>
          ) : (
            <>
              <div className="text-xs text-muted">
                {apiOffline ? (
                  <span className="text-amber-800 font-medium">
                    {t("builderSteps.preview.apiOfflinePublishDisabled")}
                  </span>
                ) : !isAuthenticated ? (
                  <span>{t("builderSteps.preview.signInBeforeCheckout")}</span>
                ) : !draft.draftId ? (
                  <span>{t("builderSteps.preview.saveBeforeCheckout")}</span>
                ) : (
                  <span>
                    {t("builderSteps.preview.serverVerifiedPriceLabel")}{" "}
                    <strong className="text-espresso">&#8377;{activePackage?.priceInr || 299}</strong> ({activePackage?.name})
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isAdmin && typeof onAdminFreePublish === "function" && (
                  <button
                    type="button"
                    disabled={apiOffline || checkoutStatus === "loading"}
                    onClick={onAdminFreePublish}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {checkoutStatus === "loading"
                        ? "Publishing..."
                        : "Admin Direct Publish (Free)"}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={!canAttemptPublish || checkoutStatus === "loading"}
                  onClick={onAttemptCheckout}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-wine px-5 py-2.5 text-xs font-semibold text-ivory shadow-sm hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
                  <span>
                    {checkoutStatus === "loading"
                      ? t("builderSteps.preview.initializingCheckout")
                      : t("builderSteps.preview.payAndPublishBtn", {
                          price: activePackage?.priceInr || 299,
                        })}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>

        {checkoutError && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{checkoutError}</span>
          </div>
        )}
      </div>
    </div>
  );
}
