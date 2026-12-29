import React from "react";
import { useTranslation } from "react-i18next";
import { Sparkles } from "lucide-react";
import { buildCoupleMonogram } from "@/api/invitations";
import { BURGUNDY_BLOSSOM_COLOR_THEMES } from "../invitationThemes";
import PhotoSlotUploader from "./PhotoSlotUploader";

const BLESSING_SUGGESTIONS = [
  "ॐ श्री गणेशाय नमः · शुभ विवाह",
  "With the Loving Blessings of Both Families",
];

/**
 * Builder Step 1 — Couple Details (Bride, Groom, Portraits, Monogram, Headline, Blessing).
 */
export default function StepCoupleDetails({
  content,
  designPreferences = {},
  layoutKey = "",
  pkgLimits = {},
  isAuthenticated = false,
  apiOffline = false,
  onUpdateContent,
  onUpdateDesign,
  onRequestUpgrade,
  onRequireLogin,
}) {
  const { t } = useTranslation("invites");
  const isPlumVelvet =
    layoutKey === "plum-velvet-envelope" ||
    layoutKey === "burgundy-blossom-3d";
  const isBurgundyBlossom = layoutKey === "burgundy-blossom-3d";
  const activeColorTheme =
    designPreferences?.colorTheme ||
    content?.designPreferences?.colorTheme ||
    "cream-blush-botanical";
  const allowPortraits = Boolean(pkgLimits?.allowPortraitPhotos);
  const allowCrop = Boolean(pkgLimits?.allowPhotoCrop);
  const handleNameChange = (field, value) => {
    const nextGroom = field === "groomName" ? value : content.groomName;
    const nextBride = field === "brideName" ? value : content.brideName;
    const prevAutoMonogram = buildCoupleMonogram(content.groomName, content.brideName);
    const currentMonogram = String(content.monogramInitials || "").trim();

    if (!currentMonogram || currentMonogram === prevAutoMonogram) {
      onUpdateContent({
        [field]: value,
        monogramInitials: buildCoupleMonogram(nextGroom, nextBride),
      });
      return;
    }

    onUpdateContent({ [field]: value });
  };

  const handleAutoMonogram = () => {
    onUpdateContent({
      monogramInitials: buildCoupleMonogram(content.groomName, content.brideName),
    });
  };

  return (
    <div className="space-y-5" data-testid="step-couple-details">
      <div>
        <h2 className="font-editorial text-2xl font-semibold text-espresso">
          {t("builder.stepCouple.title")}
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          {t("builder.stepCouple.subtitle")}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="builder-groom-name"
            className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
          >
            {t("builder.stepCouple.groomNameLabel")}
          </label>
          <input
            id="builder-groom-name"
            type="text"
            maxLength={80}
            value={content.groomName || ""}
            onChange={(e) => handleNameChange("groomName", e.target.value)}
            placeholder={t("builder.stepCouple.groomNamePlaceholder")}
            className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
          />
        </div>

        <div>
          <label
            htmlFor="builder-bride-name"
            className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
          >
            {t("builder.stepCouple.brideNameLabel")}
          </label>
          <input
            id="builder-bride-name"
            type="text"
            maxLength={80}
            value={content.brideName || ""}
            onChange={(e) => handleNameChange("brideName", e.target.value)}
            placeholder={t("builder.stepCouple.brideNamePlaceholder")}
            className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label
            htmlFor="builder-monogram"
            className="block text-xs font-semibold uppercase tracking-wider text-espresso"
          >
            {t("builder.stepCouple.monogramLabel")}
          </label>
          <button
            type="button"
            onClick={handleAutoMonogram}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-wine hover:underline"
          >
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            <span>{t("builder.stepCouple.autoFromNames")}</span>
          </button>
        </div>
        <input
          id="builder-monogram"
          type="text"
          maxLength={12}
          value={content.monogramInitials || ""}
          onChange={(e) => onUpdateContent({ monogramInitials: e.target.value })}
          placeholder={t("builder.stepCouple.monogramPlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <div>
        <label
          htmlFor="builder-header-blessing"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("builder.stepCouple.blessingLabel")}
        </label>
        <input
          id="builder-header-blessing"
          type="text"
          maxLength={180}
          value={content.headerBlessing || ""}
          onChange={(e) => onUpdateContent({ headerBlessing: e.target.value })}
          placeholder={t("builder.stepCouple.blessingPlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-muted mr-0.5">
            {t("builder.stepCouple.quickPicksLabel")}
          </span>
          {BLESSING_SUGGESTIONS.map((suggestion) => {
            const selected = (content.headerBlessing || "").trim() === suggestion;
            return (
              <button
                key={suggestion}
                type="button"
                onClick={() => onUpdateContent({ headerBlessing: suggestion })}
                className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                  selected
                    ? "border-wine bg-rose-50 font-semibold text-wine"
                    : "border-amber-900/15 bg-white text-espresso hover:bg-champagne/50"
                }`}
              >
                {suggestion}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label
          htmlFor="builder-cover-headline"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("builder.stepCouple.headlineLabel")}
        </label>
        <input
          id="builder-cover-headline"
          type="text"
          maxLength={140}
          value={content.coverHeadline || ""}
          onChange={(e) => onUpdateContent({ coverHeadline: e.target.value })}
          placeholder={t("builder.stepCouple.headlinePlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      {/* Royal Plum Velvet Cover & 3D Envelope Labels */}
      {isPlumVelvet && (
        <div
          data-testid="plum-cover-text-fields"
          className="rounded-2xl border border-amber-900/15 bg-white p-4 space-y-4"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-espresso">
              {t(
                isBurgundyBlossom
                  ? "builder.stepCouple.coverLabelsTitleBlossom"
                  : "builder.stepCouple.coverLabelsTitle"
              )}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              {t("builder.stepCouple.coverLabelsHint")}
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="builder-cover-tagline"
                className="block text-xs font-semibold uppercase tracking-wider text-espresso"
              >
                {t("builder.stepCouple.coverTaglineLabel")}
              </label>
              <span className="text-[11px] tabular-nums text-muted">
                {(content.coverTagline || "").length}/60
              </span>
            </div>
            <input
              id="builder-cover-tagline"
              type="text"
              maxLength={60}
              value={content.coverTagline || ""}
              onChange={(e) => onUpdateContent({ coverTagline: e.target.value })}
              placeholder={t(
                isBurgundyBlossom
                  ? "builder.stepCouple.coverTaglinePlaceholderBlossom"
                  : "builder.stepCouple.coverTaglinePlaceholder"
              )}
              className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="builder-formal-invite-label"
                className="block text-xs font-semibold uppercase tracking-wider text-espresso"
              >
                {t("builder.stepCouple.formalInviteLabelTitle")}
              </label>
              <span className="text-[11px] tabular-nums text-muted">
                {(content.formalInviteLabel || "").length}/60
              </span>
            </div>
            <input
              id="builder-formal-invite-label"
              type="text"
              maxLength={60}
              value={content.formalInviteLabel || ""}
              onChange={(e) => onUpdateContent({ formalInviteLabel: e.target.value })}
              placeholder={t("builder.stepCouple.formalInviteLabelPlaceholder")}
              className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="builder-seal-cta-label"
                className="block text-xs font-semibold uppercase tracking-wider text-espresso"
              >
                {t("builder.stepCouple.sealCtaLabelTitle")}
              </label>
              <span className="text-[11px] tabular-nums text-muted">
                {(content.sealCtaLabel || "").length}/36
              </span>
            </div>
            <input
              id="builder-seal-cta-label"
              type="text"
              maxLength={36}
              value={content.sealCtaLabel || ""}
              onChange={(e) => onUpdateContent({ sealCtaLabel: e.target.value })}
              placeholder={t(
                isBurgundyBlossom
                  ? "builder.stepCouple.sealCtaLabelPlaceholderBlossom"
                  : "builder.stepCouple.sealCtaLabelPlaceholder"
              )}
              className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
            />
          </div>
        </div>
      )}

      {/* Bride & Groom Portrait Upload Slots (Premium ₹499 & Luxury ₹699) */}
      <div className="pt-2 border-t border-amber-900/10 space-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-espresso">
            {t("builder.stepCouple.portraitsHeading")}
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            {t("builder.stepCouple.portraitsSubtitle")}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <PhotoSlotUploader
            label={t("builder.stepCouple.bridePortraitLabel")}
            hint={t("builder.stepCouple.portraitHint")}
            value={content.bridePhoto}
            aspectClass="aspect-square"
            locked={!allowPortraits}
            allowCrop={allowCrop}
            isAuthenticated={isAuthenticated}
            onChange={(nextSlot) => onUpdateContent({ bridePhoto: nextSlot })}
            onRequestUpgrade={onRequestUpgrade}
            onRequireLogin={onRequireLogin}
            testId="bride-photo-uploader"
          />
          <PhotoSlotUploader
            label={t("builder.stepCouple.groomPortraitLabel")}
            hint={t("builder.stepCouple.portraitHint")}
            value={content.groomPhoto}
            aspectClass="aspect-square"
            locked={!allowPortraits}
            allowCrop={allowCrop}
            isAuthenticated={isAuthenticated}
            onChange={(nextSlot) => onUpdateContent({ groomPhoto: nextSlot })}
            onRequestUpgrade={onRequestUpgrade}
            onRequireLogin={onRequireLogin}
            testId="groom-photo-uploader"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
          <div>
            <label
              htmlFor="builder-bride-bio"
              className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
            >
              {t("builder.stepCouple.brideBioLabel")}
            </label>
            <textarea
              id="builder-bride-bio"
              rows={2}
              maxLength={320}
              value={content.brideBio || ""}
              onChange={(e) => onUpdateContent({ brideBio: e.target.value })}
              placeholder={t("builder.stepCouple.brideBioPlaceholder")}
              className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-xs text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
            />
          </div>
          <div>
            <label
              htmlFor="builder-groom-bio"
              className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
            >
              {t("builder.stepCouple.groomBioLabel")}
            </label>
            <textarea
              id="builder-groom-bio"
              rows={2}
              maxLength={320}
              value={content.groomBio || ""}
              onChange={(e) => onUpdateContent({ groomBio: e.target.value })}
              placeholder={t("builder.stepCouple.groomBioPlaceholder")}
              className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-xs text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
            />
          </div>
        </div>
      </div>

      {/* Template #8 Only — Dual Colour Theme Selection */}
      {isBurgundyBlossom && (
        <div
          data-testid="template8-theme-selector"
          className="rounded-2xl border border-amber-900/15 bg-white/85 p-4 space-y-3"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-espresso">
              Colour Theme
            </p>
            <p className="text-[11px] text-espresso/65 mt-0.5">
              Choose your preferred luxury palette. Switching themes preserves all text, events, and uploaded photos.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {Object.values(BURGUNDY_BLOSSOM_COLOR_THEMES).map((theme) => {
              const selected = activeColorTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  data-testid={`theme-card-${theme.id}`}
                  aria-pressed={selected}
                  onClick={() => {
                    if (onUpdateDesign) {
                      onUpdateDesign({ colorTheme: theme.id });
                    }
                    onUpdateContent({
                      designPreferences: {
                        ...(content?.designPreferences || {}),
                        colorTheme: theme.id,
                      },
                    });
                  }}
                  className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                    selected
                      ? "border-wine ring-2 ring-wine/25 bg-wine/5"
                      : "border-amber-900/15 bg-white hover:border-amber-900/35"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold text-espresso">
                      {theme.label}
                    </span>
                    {selected && (
                      <span className="rounded-full bg-wine px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white">
                        Selected
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 mb-2">
                    {theme.swatches.map((hex) => (
                      <span
                        key={hex}
                        className="h-5 w-5 rounded-full border border-black/10 shadow-xs"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <p className="text-[10px] leading-snug text-espresso/65">
                    {theme.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
