import React from "react";
import { MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import PhotoSlotUploader from "./PhotoSlotUploader";

/**
 * Builder Step 4 — Manual Venue Name, Full Address, Landmark, Venue Photo, and Arrival Instructions.
 * Deliberately excludes Google Maps per BEPLANR Phase 2/3 product decision.
 */
export default function StepVenueDetails({
  draft,
  pkgLimits = {},
  isAuthenticated = false,
  isBurgundyBlossom = false,
  onUpdateContent,
  onUpdateDraftMeta,
  onRequestUpgrade,
  onRequireLogin,
}) {
  const { t } = useTranslation("invites");
  const venue = draft.content.primaryVenue || {};
  const allowVenuePhoto = Boolean(pkgLimits?.allowVenuePhoto);
  const allowCrop = Boolean(pkgLimits?.allowPhotoCrop);

  const updateVenue = (patch) => {
    onUpdateContent({
      primaryVenue: {
        ...venue,
        ...patch,
      },
    });
  };

  return (
    <div className="space-y-5" data-testid="step-venue-details">
      <div>
        <h2 className="font-editorial text-2xl font-semibold text-espresso">
          {t("builder.stepVenue.title")}
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          {t("builder.stepVenue.subtitle")}
        </p>
      </div>

      <div>
        <label
          htmlFor="builder-venue-name"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("builder.stepVenue.venueNameLabel")}
        </label>
        <input
          id="builder-venue-name"
          type="text"
          maxLength={160}
          value={venue.venueName || ""}
          onChange={(e) => updateVenue({ venueName: e.target.value })}
          placeholder={t("builder.stepVenue.venueNamePlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <div>
        <label
          htmlFor="builder-venue-address"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("builder.stepVenue.addressLabel")}
        </label>
        <textarea
          id="builder-venue-address"
          rows={3}
          maxLength={400}
          value={venue.manualAddress || ""}
          onChange={(e) => updateVenue({ manualAddress: e.target.value })}
          placeholder={t("builder.stepVenue.addressPlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <div>
        <label
          htmlFor="builder-venue-landmark"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("builder.stepVenue.landmarkLabel")}
        </label>
        <input
          id="builder-venue-landmark"
          type="text"
          maxLength={140}
          value={venue.landmark || ""}
          onChange={(e) => updateVenue({ landmark: e.target.value })}
          placeholder={t("builder.stepVenue.landmarkPlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <div>
        <label
          htmlFor="builder-venue-map-url"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("builder.stepVenue.mapUrlLabel")}
        </label>
        <input
          id="builder-venue-map-url"
          type="url"
          maxLength={600}
          value={venue.mapUrl || ""}
          onChange={(e) => updateVenue({ mapUrl: e.target.value })}
          placeholder={t("builder.stepVenue.mapUrlPlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
        <p className="mt-1 text-[11px] text-muted">
          {t("builder.stepVenue.mapUrlHint")}
        </p>
      </div>

      <div>
        <label
          htmlFor="builder-venue-instructions"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("builder.stepVenue.instructionsLabel")}
        </label>
        <textarea
          id="builder-venue-instructions"
          rows={2}
          maxLength={240}
          value={draft.venueInstructions || ""}
          onChange={(e) => onUpdateDraftMeta({ venueInstructions: e.target.value })}
          placeholder={t("builder.stepVenue.instructionsPlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      {!isBurgundyBlossom && (
        <PhotoSlotUploader
          label={t("builder.stepVenue.venuePhotoLabel")}
          hint={t("builder.stepVenue.venuePhotoHint")}
          value={draft.content.venuePhoto}
          aspectClass="aspect-[16/9]"
          locked={!allowVenuePhoto}
          allowCrop={allowCrop}
          isAuthenticated={isAuthenticated}
          onChange={(nextSlot) => onUpdateContent({ venuePhoto: nextSlot })}
          onRequestUpgrade={onRequestUpgrade}
          onRequireLogin={onRequireLogin}
          testId="venue-photo-uploader"
        />
      )}

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-900/10 bg-champagne/50 px-3.5 py-3 text-xs text-espresso/85">
        <MapPin className="w-4 h-4 shrink-0 text-wine mt-0.5" aria-hidden="true" />
        <span>
          {t("builder.stepVenue.copyTipPrefix")}{" "}
          <strong>{t("builder.stepVenue.copyTipHighlight")}</strong>{" "}
          {t("builder.stepVenue.copyTipSuffix")}
        </span>
      </div>
    </div>
  );
}
