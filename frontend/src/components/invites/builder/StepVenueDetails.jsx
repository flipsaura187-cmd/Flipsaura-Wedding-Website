import React from "react";
import { MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import PhotoSlotUploader from "./PhotoSlotUploader";
import BuilderLabelDisclosure from "./BuilderLabelDisclosure";

/**
 * Builder Step 4 — Manual Venue Name, Full Address, Landmark, Venue Photo, and Arrival Instructions.
 * Deliberately excludes Google Maps per BEPLANR Phase 2/3 product decision.
 */
export default function StepVenueDetails({
  draft,
  pkgLimits = {},
  isAuthenticated = false,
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

      {/* Host Names & RSVP Contact Information */}
      <div className="rounded-2xl border border-amber-900/15 bg-white p-4 space-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-espresso">
            {t("builder.stepVenue.rsvpContactTitle", {
              defaultValue: "Hosts & RSVP Contact Information",
            })}
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            {t("builder.stepVenue.rsvpContactHint", {
              defaultValue: "Displayed to guests for travel coordination, enquiries, and RSVPs.",
            })}
          </p>
        </div>

        <div>
          <label
            htmlFor="builder-host-names"
            className="block text-[11px] font-semibold uppercase tracking-wider text-espresso mb-1"
          >
            {t("builder.stepVenue.hostNamesLabel", { defaultValue: "Hosted By (Host Names)" })}
          </label>
          <input
            id="builder-host-names"
            type="text"
            maxLength={220}
            value={draft.content.hostNames || ""}
            onChange={(e) => onUpdateContent({ hostNames: e.target.value })}
            placeholder={t("builder.stepVenue.hostNamesPlaceholder", {
              defaultValue: "e.g. Sharma & Verma Families",
            })}
            className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-sm text-espresso"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="builder-rsvp-contact-name"
              className="block text-[11px] font-semibold uppercase tracking-wider text-espresso mb-1"
            >
              {t("builder.stepVenue.rsvpContactNameLabel", { defaultValue: "RSVP Contact Person" })}
            </label>
            <input
              id="builder-rsvp-contact-name"
              type="text"
              maxLength={100}
              value={draft.content.rsvpDetails?.contactName || ""}
              onChange={(e) =>
                onUpdateContent({
                  rsvpDetails: {
                    ...(draft.content.rsvpDetails || {}),
                    contactName: e.target.value,
                  },
                })
              }
              placeholder="e.g. Rajeshwar Sharma"
              className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-sm text-espresso"
            />
          </div>
          <div>
            <label
              htmlFor="builder-rsvp-contact-phone"
              className="block text-[11px] font-semibold uppercase tracking-wider text-espresso mb-1"
            >
              {t("builder.stepVenue.rsvpContactPhoneLabel", { defaultValue: "RSVP Phone / WhatsApp" })}
            </label>
            <input
              id="builder-rsvp-contact-phone"
              type="text"
              maxLength={40}
              value={draft.content.rsvpDetails?.contactPhone || ""}
              onChange={(e) =>
                onUpdateContent({
                  rsvpDetails: {
                    ...(draft.content.rsvpDetails || {}),
                    contactPhone: e.target.value,
                  },
                })
              }
              placeholder="+91 98XXXXXXXX"
              className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-sm text-espresso"
            />
          </div>
          <div>
            <label
              htmlFor="builder-rsvp-contact-email"
              className="block text-[11px] font-semibold uppercase tracking-wider text-espresso mb-1"
            >
              {t("builder.stepVenue.rsvpContactEmailLabel", { defaultValue: "RSVP Email" })}
            </label>
            <input
              id="builder-rsvp-contact-email"
              type="email"
              maxLength={120}
              value={draft.content.rsvpDetails?.contactEmail || ""}
              onChange={(e) =>
                onUpdateContent({
                  rsvpDetails: {
                    ...(draft.content.rsvpDetails || {}),
                    contactEmail: e.target.value,
                  },
                })
              }
              placeholder="rsvp@example.com"
              className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-sm text-espresso"
            />
          </div>
          <div>
            <label
              htmlFor="builder-rsvp-deadline"
              className="block text-[11px] font-semibold uppercase tracking-wider text-espresso mb-1"
            >
              {t("builder.stepVenue.rsvpDeadlineLabel", { defaultValue: "RSVP By Date" })}
            </label>
            <input
              id="builder-rsvp-deadline"
              type="text"
              maxLength={60}
              value={draft.content.rsvpDetails?.deadline || ""}
              onChange={(e) =>
                onUpdateContent({
                  rsvpDetails: {
                    ...(draft.content.rsvpDetails || {}),
                    deadline: e.target.value,
                  },
                })
              }
              placeholder="e.g. Kindly RSVP by 10 Dec"
              className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-sm text-espresso"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="builder-rsvp-note"
            className="block text-[11px] font-semibold uppercase tracking-wider text-espresso mb-1"
          >
            {t("builder.stepVenue.rsvpNoteLabel", { defaultValue: "RSVP / Hospitality Note" })}
          </label>
          <input
            id="builder-rsvp-note"
            type="text"
            maxLength={300}
            value={draft.content.rsvpDetails?.note || ""}
            onChange={(e) =>
              onUpdateContent({
                rsvpDetails: {
                  ...(draft.content.rsvpDetails || {}),
                  note: e.target.value,
                },
              })
            }
            placeholder="e.g. Reach out for airport pickup & hotel desk assistance"
            className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-sm text-espresso"
          />
        </div>
      </div>

      <BuilderLabelDisclosure
        title={t("builder.stepVenue.sectionLabelsTitle", {
          defaultValue: "Customize Venue Heading & Button Labels",
        })}
        hint={t("builder.stepVenue.sectionLabelsHint", {
          defaultValue: "Venue eyebrow, Copy Address & Open Google Maps button text",
        })}
        customLabels={draft.content.customLabels}
        onUpdateLabel={(patch) =>
          onUpdateContent({
            customLabels: { ...(draft.content.customLabels || {}), ...patch },
          })
        }
        resetLabel={t("builderSteps.family.resetBtn")}
        fields={[
          {
            key: "venueEyebrow",
            label: t("builder.stepVenue.eyebrowLabel", { defaultValue: "Venue Eyebrow" }),
            placeholder: t("renderer.celebrationVenue"),
            maxLength: 80,
          },
          {
            key: "copyAddressLabel",
            label: t("builder.stepVenue.copyBtnLabel", { defaultValue: "Copy Address Button" }),
            placeholder: t("renderer.copyAddress"),
            maxLength: 60,
          },
          {
            key: "mapButtonLabel",
            label: t("builder.stepVenue.mapBtnLabel", { defaultValue: "Maps Button Label" }),
            placeholder: t("renderer.openGoogleMaps"),
            maxLength: 60,
          },
        ]}
      />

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
