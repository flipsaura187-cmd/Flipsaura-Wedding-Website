import { useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  ImagePlus,
  Lock,
  Music,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  uploadInvitationMediaFile,
  validateInvitationImageFile,
} from "@/api/invitations";
import {
  APPROVED_FONT_PAIRINGS,
  APPROVED_PALETTE_ACCENTS,
} from "./builderSchema";

/**
 * Builder Step 5 — Template Switching, Approved Design Settings, Cover Photo & Personal Message.
 */
export default function StepDesignPersonalization({
  draft,
  templates = [],
  pkgLimits,
  isAuthenticated = false,
  apiOffline = false,
  onSelectTemplate,
  onUpdateDesign,
  onUpdateContent,
  onReplayPreview,
  onRequestUpgrade,
  onRequireLogin,
}) {
  const { t } = useTranslation();
  const { content, designPreferences } = draft;
  const allowMusic = Boolean(pkgLimits?.allowMusic);
  const fileInputRef = useRef(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const handleCoverFileSelected = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const precheck = validateInvitationImageFile(file);
    if (!precheck.valid) {
      const validationKey = {
        "Please choose an image file.": "invites.builder.chooseImageFile",
        "Only JPEG, PNG, or WEBP images are permitted.":
          "invites.builder.imageTypesAllowed",
        "Image size must be 5 MB or smaller.": "invites.builder.imageSizeLimit",
      }[precheck.reason];
      setUploadError(validationKey ? t(validationKey) : precheck.reason);
      return;
    }

    if (!isAuthenticated) {
      setUploadError(t("invites.builder.signInCoverUpload"));
      return;
    }

    setUploadError("");
    setUploading(true);
    setUploadProgress(5);
    try {
      const secureUrl = await uploadInvitationMediaFile(file, setUploadProgress);
      onUpdateContent({ coverImageUrl: secureUrl });
    } catch (err) {
      setUploadError(
        err?.message ||
          t("invites.builder.coverUploadFailed")
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="step-design-personalization">
      <div>
        <h2 className="font-editorial text-2xl font-semibold text-espresso">
          {t("invites.builder.designTitle")}
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          {t("invites.builder.designDescription")}
        </p>
      </div>

      {/* Switch Template */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-2">
          {t("invites.builder.selectedTemplate")}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {templates.map((tpl) => {
            const active = tpl.slug === draft.templateSlug;
            return (
              <button
                key={tpl.slug}
                type="button"
                onClick={() => onSelectTemplate?.(tpl)}
                className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-all ${
                  active
                    ? "border-wine bg-rose-50/70 ring-1 ring-wine/40"
                    : "border-amber-900/15 bg-white hover:bg-champagne/40"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-espresso truncate">
                    {tpl.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {tpl.category} &bull;{" "}
                    {t(
                      tpl.animationStyle === "gates"
                        ? "invites.builder.animationGates"
                        : tpl.animationStyle === "envelope"
                        ? "invites.builder.animationEnvelope"
                        : "invites.builder.animationClassic"
                    )}
                  </p>
                </div>
                {active && (
                  <Check className="w-4 h-4 shrink-0 text-wine mt-0.5" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Approved Accent Colors */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-2">
          {t("invites.builder.approvedPalettes")}
        </label>
        <div className="grid grid-cols-2 gap-2.5">
          {APPROVED_PALETTE_ACCENTS.map((preset) => {
            const selected =
              designPreferences?.primaryWine === preset.primaryWine &&
              designPreferences?.accentGold === preset.accentGold;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onUpdateDesign({
                    primaryWine: preset.primaryWine,
                    accentGold: preset.accentGold,
                  })
                }
                className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left text-xs transition-colors ${
                  selected
                    ? "border-wine bg-rose-50/70 font-semibold text-wine"
                    : "border-amber-900/15 bg-white text-espresso hover:bg-champagne/40"
                }`}
              >
                <span className="flex items-center -space-x-1 shrink-0">
                  <span
                    className="h-5 w-5 rounded-full border border-white shadow-sm"
                    style={{ backgroundColor: preset.primaryWine }}
                  />
                  <span
                    className="h-5 w-5 rounded-full border border-white shadow-sm"
                    style={{ backgroundColor: preset.accentGold }}
                  />
                </span>
                <span className="truncate">
                  {t(`invites.builder.palettePresets.${preset.id}`, {
                    defaultValue: preset.label,
                  })}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Approved Typography Pairings */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-2">
          {t("invites.builder.typographyPairing")}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {APPROVED_FONT_PAIRINGS.map((font) => {
            const active = designPreferences?.headingFont === font.headingFont;
            return (
              <button
                key={font.id}
                type="button"
                onClick={() => onUpdateDesign({ headingFont: font.headingFont })}
                className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                  active
                    ? "border-wine bg-rose-50/70 font-semibold text-wine"
                    : "border-amber-900/15 bg-white text-espresso hover:bg-champagne/40"
                }`}
              >
                {font.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Secure Cover Image Upload */}
      <div className="rounded-2xl border border-amber-900/15 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-espresso">
              {t("invites.builder.coverPortraitOptional")}
            </p>
            <p className="text-[11px] text-muted">
              {t("invites.builder.coverUploadDescription")}
            </p>
          </div>

          {content.coverImageUrl && (
            <button
              type="button"
              onClick={() => onUpdateContent({ coverImageUrl: "" })}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("invites.builder.remove")}</span>
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleCoverFileSelected}
          className="hidden"
        />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-900/20 bg-ivory px-3.5 py-2 text-xs font-semibold text-espresso hover:bg-champagne/60 disabled:opacity-60"
          >
            {uploading ? (
              <Upload className="w-3.5 h-3.5 animate-bounce text-wine" aria-hidden="true" />
            ) : (
              <ImagePlus className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
            )}
            <span>
              {uploading
                ? t("invites.builder.uploading", { progress: uploadProgress })
                : t("invites.builder.uploadCoverImage")}
            </span>
          </button>

          {!isAuthenticated && (
            <button
              type="button"
              onClick={onRequireLogin}
              className="text-xs font-semibold text-wine hover:underline"
            >
              {t("invites.builder.signInEnableUploads")}
            </button>
          )}
        </div>

        {apiOffline && (
          <p className="text-[11px] text-amber-800">
            {t("invites.builder.uploadOfflineNote")}
          </p>
        )}

        {uploadError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
            <AlertCircle className="w-4 h-4 shrink-0 text-wine mt-0.5" aria-hidden="true" />
            <span>{uploadError}</span>
          </div>
        )}
      </div>

      {/* Personal Invitation Message */}
      <div>
        <label
          htmlFor="builder-personal-message"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("invites.builder.personalClosingMessage")}
        </label>
        <textarea
          id="builder-personal-message"
          rows={3}
          maxLength={1000}
          value={content.personalMessage || ""}
          onChange={(e) => onUpdateContent({ personalMessage: e.target.value })}
          placeholder={t("invites.builder.personalClosingPlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      {/* Opening Animation & Curated Music Preferences */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-amber-900/15 bg-white p-3.5 flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-espresso flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
              <span>{t("invites.builder.openingIntroCover")}</span>
            </p>
            <button
              type="button"
              onClick={onReplayPreview}
              className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-wine hover:underline"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>{t("invites.builder.replayLiveIntro")}</span>
            </button>
          </div>
          <input
            type="checkbox"
            aria-label={t("invites.builder.enableOpeningAnimation")}
            checked={Boolean(content.openingAnimationEnabled ?? true)}
            onChange={(e) =>
              onUpdateContent({ openingAnimationEnabled: e.target.checked })
            }
            className="h-4 w-4 accent-wine"
          />
        </div>

        <div
          className={`rounded-2xl border p-3.5 flex items-center justify-between gap-2 ${
            allowMusic
              ? "border-amber-900/15 bg-white"
              : "border-amber-300 bg-amber-50/70"
          }`}
        >
          <div>
            <p className="text-xs font-semibold text-espresso flex items-center gap-1.5">
              {allowMusic ? (
                <Music className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              )}
              <span>{t("invites.builder.musicSetting")}</span>
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              {allowMusic
                ? t("invites.builder.includedInPlan")
                : t("invites.builder.musicUpgradeRequired")}
            </p>
          </div>
          {allowMusic ? (
            <div className="flex items-center gap-2">
              {Boolean(content.music?.enabled) && (
                <select
                  aria-label={t("invites.builder.curatedMusicTrack")}
                  value={content.music?.trackKey || "shehnai-soft"}
                  onChange={(e) =>
                    onUpdateContent({
                      music: {
                        enabled: true,
                        trackKey: e.target.value,
                      },
                    })
                  }
                  className="rounded-lg border border-amber-900/20 bg-ivory px-2 py-1 text-[11px] font-medium text-espresso"
                >
                  <option value="shehnai-soft">{t("invites.builder.musicTracks.royalShehnai")}</option>
                  <option value="sitar-velvet">{t("invites.builder.musicTracks.eveningSitar")}</option>
                  <option value="sufi-moonlight">{t("invites.builder.musicTracks.mehfilChimes")}</option>
                </select>
              )}
              <input
                type="checkbox"
                aria-label={t("invites.builder.enableBackgroundMusic")}
                checked={Boolean(content.music?.enabled)}
                onChange={(e) =>
                  onUpdateContent({
                    music: {
                      ...(content.music || { trackKey: "shehnai-soft" }),
                      enabled: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 accent-wine"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onRequestUpgrade?.("premium")}
              className="rounded-lg bg-wine px-2.5 py-1 text-[11px] font-semibold text-ivory"
            >
              {t("invites.builder.upgrade")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
