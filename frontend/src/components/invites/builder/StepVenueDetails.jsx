import { MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";

/**
 * Builder Step 4 — Manual Venue Name, Full Address, Landmark, and Arrival Instructions.
 * Deliberately excludes Google Maps per BEPLANR Phase 2/3 product decision.
 */
export default function StepVenueDetails({
  draft,
  onUpdateContent,
  onUpdateDraftMeta,
}) {
  const { t } = useTranslation();
  const venue = draft.content.primaryVenue || {};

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
          {t("invites.builder.venueDetailsTitle")}
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          {t("invites.builder.venueDetailsDescription")}
        </p>
      </div>

      <div>
        <label
          htmlFor="builder-venue-name"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("invites.builder.venueName")}
        </label>
        <input
          id="builder-venue-name"
          type="text"
          maxLength={160}
          value={venue.venueName || ""}
          onChange={(e) => updateVenue({ venueName: e.target.value })}
          placeholder={t("invites.builder.venueNamePlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <div>
        <label
          htmlFor="builder-venue-address"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("invites.builder.fullAddress")}
        </label>
        <textarea
          id="builder-venue-address"
          rows={3}
          maxLength={400}
          value={venue.manualAddress || ""}
          onChange={(e) => updateVenue({ manualAddress: e.target.value })}
          placeholder={t("invites.builder.fullAddressPlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <div>
        <label
          htmlFor="builder-venue-landmark"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("invites.builder.landmarkOptional")}
        </label>
        <input
          id="builder-venue-landmark"
          type="text"
          maxLength={140}
          value={venue.landmark || ""}
          onChange={(e) => updateVenue({ landmark: e.target.value })}
          placeholder={t("invites.builder.landmarkPlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <div>
        <label
          htmlFor="builder-venue-instructions"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("invites.builder.arrivalInstructionsOptional")}
        </label>
        <textarea
          id="builder-venue-instructions"
          rows={2}
          maxLength={240}
          value={draft.venueInstructions || ""}
          onChange={(e) => onUpdateDraftMeta({ venueInstructions: e.target.value })}
          placeholder={t("invites.builder.arrivalInstructionsPlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-900/10 bg-champagne/50 px-3.5 py-3 text-xs text-espresso/85">
        <MapPin className="w-4 h-4 shrink-0 text-wine mt-0.5" aria-hidden="true" />
        <span>{t("invites.builder.copyAddressHint")}</span>
      </div>
    </div>
  );
}
