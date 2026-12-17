import React from "react";
import {
  Check,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  APPROVED_BODY_FONTS,
  APPROVED_FONT_PAIRINGS,
  APPROVED_PALETTE_ACCENTS,
} from "./builderSchema";
import {
  resolveTemplateProfile,
  resolveTierVisualSystem,
} from "../invitationThemes";
import PhotoSlotUploader from "./PhotoSlotUploader";
import MusicLibraryPicker from "./MusicLibraryPicker";
import BuilderLabelDisclosure from "./BuilderLabelDisclosure";

/**
 * Builder Step 5 — Template Switching, Full Design Styling, Background & Cover Photos, & Copy.
 */
export default function StepDesignPersonalization({
  draft,
  activeTemplate = null,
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
  const profile = resolveTemplateProfile(activeTemplate?.layoutKey);
  const tierSystem = resolveTierVisualSystem(draft?.selectedPackageCode || "basic");

  const effectivePrimary =
    designPreferences?.primaryWine ||
    activeTemplate?.designConfig?.palette?.primaryWine ||
    "#7F1734";
  const effectiveGold =
    designPreferences?.accentGold ||
    activeTemplate?.designConfig?.palette?.accentGold ||
    "#C89D54";
  const effectiveSurface =
    designPreferences?.surfaceBg ||
    activeTemplate?.designConfig?.palette?.ivoryBg ||
    profile.surfaceBg ||
    "#FBF8F2";
  const effectiveInk =
    designPreferences?.inkText ||
    (profile.isDark ? "#FAF4EB" : activeTemplate?.designConfig?.palette?.inkText || "#2A1726");

  const handleResetDesign = () => {
    onUpdateDesign({
      primaryWine: activeTemplate?.designConfig?.palette?.primaryWine || "#7F1734",
      accentGold: activeTemplate?.designConfig?.palette?.accentGold || "#C89D54",
      surfaceBg: "",
      inkText: "",
      headingFont: activeTemplate?.designConfig?.typography?.headingFont || "Playfair Display",
      bodyFont: activeTemplate?.designConfig?.typography?.bodyFont || "DM Sans",
      fontSizeScale: "md",
      textAlign: "auto",
      showCornerOrnaments: true,
      showTexture: true,
      dividerStyle: "ornament",
      borderStyle: "classic",
      backdropOpacity: 55,
    });
  };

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

      {/* Approved Accent Colors + Fine-Grained Custom Color Pickers */}
      <div className="rounded-2xl border border-amber-900/15 bg-white p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-espresso">
            {t("builder.stepDesign.paletteAccents")}
          </label>
          <button
            type="button"
            onClick={handleResetDesign}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-wine hover:underline"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>{t("builder.stepDesign.resetDesign", { defaultValue: "Reset Defaults" })}</span>
          </button>
        </div>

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

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-amber-900/10">
          {[
            { key: "primaryWine", label: t("builder.stepDesign.primaryColorLabel", { defaultValue: "Primary" }), val: effectivePrimary },
            { key: "accentGold", label: t("builder.stepDesign.accentColorLabel", { defaultValue: "Accent" }), val: effectiveGold },
            { key: "surfaceBg", label: t("builder.stepDesign.bgColorLabel", { defaultValue: "Background" }), val: effectiveSurface },
            { key: "inkText", label: t("builder.stepDesign.textColorLabel", { defaultValue: "Text Color" }), val: effectiveInk },
          ].map((c) => (
            <label key={c.key} className="block space-y-1">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted">
                {c.label}
              </span>
              <div className="flex items-center gap-2 rounded-xl border border-amber-900/15 bg-ivory/40 px-2 py-1.5">
                <input
                  type="color"
                  aria-label={c.label}
                  value={/^#[0-9a-fA-F]{6}$/.test(c.val) ? c.val : "#7F1734"}
                  onChange={(e) => onUpdateDesign({ [c.key]: e.target.value })}
                  className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="text-[11px] font-mono text-espresso truncate">
                  {c.val}
                </span>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Typography, Font Scale & Alignment */}
      <div className="rounded-2xl border border-amber-900/15 bg-white p-4 space-y-4">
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
                  onClick={() =>
                    onUpdateDesign({
                      headingFont: font.headingFont,
                      bodyFont: font.bodyFont,
                    })
                  }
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-amber-900/10">
          <div>
            <label
              htmlFor="design-body-font"
              className="block text-[10px] font-semibold uppercase tracking-wider text-muted mb-1"
            >
              {t("builder.stepDesign.bodyFontLabel", { defaultValue: "Body Font" })}
            </label>
            <select
              id="design-body-font"
              value={designPreferences?.bodyFont || "DM Sans"}
              onChange={(e) => onUpdateDesign({ bodyFont: e.target.value })}
              className="w-full rounded-xl border border-amber-900/20 bg-white px-2.5 py-2 text-xs text-espresso"
            >
              {APPROVED_BODY_FONTS.map((bf) => (
                <option key={bf.id} value={bf.id}>
                  {bf.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="design-font-scale"
              className="block text-[10px] font-semibold uppercase tracking-wider text-muted mb-1"
            >
              {t("builder.stepDesign.fontSizeLabel", { defaultValue: "Text Size" })}
            </label>
            <select
              id="design-font-scale"
              value={designPreferences?.fontSizeScale || "md"}
              onChange={(e) => onUpdateDesign({ fontSizeScale: e.target.value })}
              className="w-full rounded-xl border border-amber-900/20 bg-white px-2.5 py-2 text-xs text-espresso"
            >
              <option value="sm">{t("builder.stepDesign.sizeSmall", { defaultValue: "Compact" })}</option>
              <option value="md">{t("builder.stepDesign.sizeMedium", { defaultValue: "Balanced (Default)" })}</option>
              <option value="lg">{t("builder.stepDesign.sizeLarge", { defaultValue: "Large Editorial" })}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="design-text-align"
              className="block text-[10px] font-semibold uppercase tracking-wider text-muted mb-1"
            >
              {t("builder.stepDesign.alignmentLabel", { defaultValue: "Text Alignment" })}
            </label>
            <select
              id="design-text-align"
              value={designPreferences?.textAlign || "auto"}
              onChange={(e) => onUpdateDesign({ textAlign: e.target.value })}
              className="w-full rounded-xl border border-amber-900/20 bg-white px-2.5 py-2 text-xs text-espresso"
            >
              <option value="auto">{t("builder.stepDesign.alignAuto", { defaultValue: "Template Default" })}</option>
              <option value="center">{t("builder.stepDesign.alignCenter", { defaultValue: "Centered" })}</option>
              <option value="left">{t("builder.stepDesign.alignLeft", { defaultValue: "Editorial Left" })}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Decorative Elements, Borders, Separators & Background Overlay */}
      <div className="rounded-2xl border border-amber-900/15 bg-white p-4 space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-espresso">
          {t("builder.stepDesign.decorTitle", { defaultValue: "Borders, Ornaments & Backdrop" })}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="design-divider-style"
              className="block text-[10px] font-semibold uppercase tracking-wider text-muted mb-1"
            >
              {t("builder.stepDesign.dividerStyleLabel", { defaultValue: "Divider Style" })}
            </label>
            <select
              id="design-divider-style"
              value={designPreferences?.dividerStyle || "ornament"}
              onChange={(e) => onUpdateDesign({ dividerStyle: e.target.value })}
              className="w-full rounded-xl border border-amber-900/20 bg-white px-2.5 py-2 text-xs text-espresso"
            >
              <option value="ornament">{t("builder.stepDesign.divOrnament", { defaultValue: "Template Crest Ornament" })}</option>
              <option value="hairline">{t("builder.stepDesign.divHairline", { defaultValue: "Fine Gold Hairline" })}</option>
              <option value="minimal">{t("builder.stepDesign.divMinimal", { defaultValue: "Clean Minimal Spacing" })}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="design-border-style"
              className="block text-[10px] font-semibold uppercase tracking-wider text-muted mb-1"
            >
              {t("builder.stepDesign.borderStyleLabel", { defaultValue: "Outer Card Border" })}
            </label>
            <select
              id="design-border-style"
              value={designPreferences?.borderStyle || "classic"}
              onChange={(e) => onUpdateDesign({ borderStyle: e.target.value })}
              className="w-full rounded-xl border border-amber-900/20 bg-white px-2.5 py-2 text-xs text-espresso"
            >
              <option value="classic">{t("builder.stepDesign.borderClassic", { defaultValue: "Classic Frame" })}</option>
              <option value="double">{t("builder.stepDesign.borderDouble", { defaultValue: "Double Gold Ring" })}</option>
              <option value="none">{t("builder.stepDesign.borderNone", { defaultValue: "Borderless" })}</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 text-xs text-espresso">
          {tierSystem.showCornerOrnaments && (
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={designPreferences?.showCornerOrnaments !== false}
                onChange={(e) => onUpdateDesign({ showCornerOrnaments: e.target.checked })}
                className="h-4 w-4 accent-wine"
              />
              <span>{t("builder.stepDesign.showCornersLabel", { defaultValue: "Corner Ornaments" })}</span>
            </label>
          )}
          {tierSystem.showTexture && (
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={designPreferences?.showTexture !== false}
                onChange={(e) => onUpdateDesign({ showTexture: e.target.checked })}
                className="h-4 w-4 accent-wine"
              />
              <span>{t("builder.stepDesign.showTextureLabel", { defaultValue: "Background Pattern Overlay" })}</span>
            </label>
          )}
        </div>

        <label className="block space-y-1">
          <span className="flex justify-between text-[11px] font-medium text-muted">
            <span>{t("builder.stepDesign.backdropOpacityLabel", { defaultValue: "Backdrop Wash / Readability Tint" })}</span>
            <span className="tabular-nums">{Number(designPreferences?.backdropOpacity ?? 55)}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={95}
            step={5}
            value={Number(designPreferences?.backdropOpacity ?? 55)}
            onChange={(e) => onUpdateDesign({ backdropOpacity: Number(e.target.value) })}
            className="w-full accent-wine"
          />
        </label>
      </div>

      {/* Custom Background / Backdrop Image */}
      <PhotoSlotUploader
        label={t("builder.stepDesign.backgroundPhotoLabel", { defaultValue: "Custom Hero / Background Artwork" })}
        hint={t("builder.stepDesign.backgroundPhotoHint", {
          defaultValue: "Replace the template's header backdrop artwork with your own photo or texture.",
        })}
        value={content.backgroundPhoto}
        onChange={(nextSlot) => onUpdateContent({ backgroundPhoto: nextSlot })}
        aspectClass="aspect-[16/9]"
        locked={false}
        allowCrop={allowPhotoCrop}
        isAuthenticated={isAuthenticated}
        apiOffline={apiOffline}
        onRequestUpgrade={onRequestUpgrade}
        onRequireLogin={onRequireLogin}
        testId="background-photo-uploader"
      />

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

      <BuilderLabelDisclosure
        title={t("builder.stepDesign.sectionLabelsTitle", {
          defaultValue: "Customize Notes & Footer Labels",
        })}
        hint={t("builder.stepDesign.sectionLabelsHint", {
          defaultValue: "Dress code headings, closing footer eyebrow, signature & replay CTA",
        })}
        customLabels={content.customLabels}
        onUpdateLabel={(patch) =>
          onUpdateContent({
            customLabels: { ...(content.customLabels || {}), ...patch },
          })
        }
        resetLabel={t("builderSteps.family.resetBtn")}
        fields={[
          {
            key: "notesEyebrow",
            label: t("builder.stepDesign.notesEyebrowLabel", { defaultValue: "Hospitality Eyebrow" }),
            placeholder: t("renderer.attireSpecialNotes"),
            maxLength: 80,
          },
          {
            key: "notesHeading",
            label: t("builder.stepDesign.notesHeadingLabel", { defaultValue: "Hospitality Heading" }),
            placeholder: t("renderer.dressCodeHospitality"),
            maxLength: 100,
          },
          {
            key: "footerEyebrow",
            label: t("builder.stepDesign.footerEyebrowLabel", { defaultValue: "Closing Footer Eyebrow" }),
            placeholder: t("renderer.endlessGratitude"),
            maxLength: 80,
          },
          {
            key: "footerSignature",
            label: t("builder.stepDesign.footerSignatureLabel", { defaultValue: "Closing Signature Override" }),
            placeholder: `${content.groomName || "Groom"} & ${content.brideName || "Bride"}`,
            maxLength: 120,
          },
          {
            key: "replayCtaLabel",
            label: t("builder.stepDesign.replayBtnLabel", { defaultValue: "Replay Opening Button" }),
            placeholder: t("renderer.replayEnvelope"),
            maxLength: 60,
          },
        ]}
      />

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
