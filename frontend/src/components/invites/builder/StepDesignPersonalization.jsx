import React from "react";
import {
  Check,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  APPROVED_FONT_PAIRINGS,
  APPROVED_PALETTE_ACCENTS,
} from "./builderSchema";
import PhotoSlotUploader from "./PhotoSlotUploader";
import MusicLibraryPicker from "./MusicLibraryPicker";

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
  const { t } = useTranslation("invites");
  const { content, designPreferences } = draft;
  const allowMusic = Boolean(pkgLimits?.allowMusic);
  const allowPhotoCrop = Boolean(pkgLimits?.allowPhotoCrop);

  const coverSlotValue = {
    url: content.coverImageUrl || "",
    focalX: content.coverPhotoCrop?.focalX ?? 50,
    focalY: content.coverPhotoCrop?.focalY ?? 50,
    zoom: content.coverPhotoCrop?.zoom ?? 1,
  };

  const handleCoverSlotChange = (nextSlot) => {
    onUpdateContent({
      coverImageUrl: nextSlot.url || "",
      coverPhotoCrop: {
        focalX: nextSlot.focalX ?? 50,
        focalY: nextSlot.focalY ?? 50,
        zoom: nextSlot.zoom ?? 1,
      },
    });
  };

  const styleLabelKey = (style) =>
    style === "gates"
      ? "builder.stepDesign.styleGates"
      : style === "envelope"
      ? "builder.stepDesign.styleEnvelope"
      : "builder.stepDesign.styleClassic";

  return (
    <div className="space-y-6" data-testid="step-design-personalization">
      <div>
        <h2 className="font-editorial text-2xl font-semibold text-espresso">
          {t("builder.stepDesign.title")}
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          {t("builder.stepDesign.subtitle")}
        </p>
      </div>

      {/* Switch Template */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-2">
          {t("builder.stepDesign.selectedTemplate")}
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
                    {t(styleLabelKey(tpl.animationStyle))}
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
          {t("builder.stepDesign.paletteAccents")}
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
                <span className="truncate">{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Approved Typography Pairings */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-2">
          {t("builder.stepDesign.typographyPairing")}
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

      {/* Secure Cover Image Upload & Interactive Crop */}
      <PhotoSlotUploader
        label={t("builder.stepDesign.coverPhotoLabel")}
        description={t("builder.stepDesign.coverPhotoDesc")}
        value={coverSlotValue}
        onChange={handleCoverSlotChange}
        aspectClass="aspect-[4/3]"
        locked={false}
        allowCrop={allowPhotoCrop}
        isAuthenticated={isAuthenticated}
        apiOffline={apiOffline}
        onRequestUpgrade={onRequestUpgrade}
        onRequireLogin={onRequireLogin}
        testId="cover-photo-uploader"
      />

      {/* Personal Invitation Message */}
      <div>
        <label
          htmlFor="builder-personal-message"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("builder.stepDesign.personalMessageLabel")}
        </label>
        <textarea
          id="builder-personal-message"
          rows={3}
          maxLength={1000}
          value={content.personalMessage || ""}
          onChange={(e) => onUpdateContent({ personalMessage: e.target.value })}
          placeholder={t("builder.stepDesign.personalMessagePlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      {/* Dress Code Summary, Special Hospitality Notes & Closing Thank-You Note */}
      <div className="space-y-4 rounded-2xl border border-amber-900/15 bg-white p-4">
        <div>
          <label
            htmlFor="builder-dress-code-note"
            className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
          >
            {t("builder.stepDesign.dressCodeNoteLabel")}
          </label>
          <input
            id="builder-dress-code-note"
            type="text"
            maxLength={240}
            value={content.dressCodeNote || ""}
            onChange={(e) => onUpdateContent({ dressCodeNote: e.target.value })}
            placeholder={t("builder.stepDesign.dressCodeNotePlaceholder")}
            className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
          />
        </div>

        <div>
          <label
            htmlFor="builder-special-notes"
            className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
          >
            {t("builder.stepDesign.specialNotesLabel")}
          </label>
          <textarea
            id="builder-special-notes"
            rows={2}
            maxLength={500}
            value={content.specialNotes || ""}
            onChange={(e) => onUpdateContent({ specialNotes: e.target.value })}
            placeholder={t("builder.stepDesign.specialNotesPlaceholder")}
            className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
          />
        </div>

        <div>
          <label
            htmlFor="builder-thank-you-note"
            className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
          >
            {t("builder.stepDesign.thankYouNoteLabel")}
          </label>
          <textarea
            id="builder-thank-you-note"
            rows={2}
            maxLength={320}
            value={content.thankYouNote || ""}
            onChange={(e) => onUpdateContent({ thankYouNote: e.target.value })}
            placeholder={t("builder.stepDesign.thankYouNotePlaceholder")}
            className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
          />
        </div>
      </div>

      {/* Opening Animation Preference */}
      <div className="rounded-2xl border border-amber-900/15 bg-white p-3.5 flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-espresso flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
            <span>{t("builder.stepDesign.openingIntroTitle")}</span>
          </p>
          <button
            type="button"
            onClick={onReplayPreview}
            className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-wine hover:underline"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>{t("builder.stepDesign.replayLiveIntro")}</span>
          </button>
        </div>
        <input
          type="checkbox"
          aria-label={t("builder.stepDesign.enableOpeningAria")}
          checked={Boolean(content.openingAnimationEnabled ?? true)}
          onChange={(e) =>
            onUpdateContent({ openingAnimationEnabled: e.target.checked })
          }
          className="h-4 w-4 accent-wine"
        />
      </div>

      {/* Curated 6-Tune Wedding Music Library & In-Builder Audition */}
      <MusicLibraryPicker
        value={content.music || { enabled: false, trackKey: "shehnai-soft" }}
        allowMusic={allowMusic}
        onChange={(nextMusic) => onUpdateContent({ music: nextMusic })}
        onRequestUpgrade={onRequestUpgrade}
      />
    </div>
  );
}
