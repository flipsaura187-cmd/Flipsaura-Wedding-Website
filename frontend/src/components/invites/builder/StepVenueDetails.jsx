import React from "react";
import { MapPin } from "lucide-react";
import PhotoSlotUploader from "./PhotoSlotUploader";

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
          Venue Details
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          Enter clear manual venue directions that guests can read and copy with one tap inside your invitation.
        </p>
      </div>

      <div>
        <label
          htmlFor="builder-venue-name"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          Venue Name *
        </label>
        <input
          id="builder-venue-name"
          type="text"
          maxLength={160}
          value={venue.venueName || ""}
          onChange={(e) => updateVenue({ venueName: e.target.value })}
          placeholder="e.g. The Heritage Courtyard"
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <div>
        <label
          htmlFor="builder-venue-address"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          Full Manual Address *
        </label>
        <textarea
          id="builder-venue-address"
          rows={3}
          maxLength={400}
          value={venue.manualAddress || ""}
          onChange={(e) => updateVenue({ manualAddress: e.target.value })}
          placeholder="Street, locality, city, state, PIN code"
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <div>
        <label
          htmlFor="builder-venue-landmark"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          Helpful Landmark (Optional)
        </label>
        <input
          id="builder-venue-landmark"
          type="text"
          maxLength={140}
          value={venue.landmark || ""}
          onChange={(e) => updateVenue({ landmark: e.target.value })}
          placeholder="e.g. Opposite Central Gate, West Lawn Entrance"
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <div>
        <label
          htmlFor="builder-venue-instructions"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          Arrival / Parking Instructions (Optional)
        </label>
        <textarea
          id="builder-venue-instructions"
          rows={2}
          maxLength={240}
          value={draft.venueInstructions || ""}
          onChange={(e) => onUpdateDraftMeta({ venueInstructions: e.target.value })}
          placeholder="e.g. Valet parking available at Gate 2 from 6:30 PM"
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <PhotoSlotUploader
        label="Wedding Venue Photograph"
        hint="Showcase your mandap, banquet, or heritage courtyard (landscape 16:9 recommended)"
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

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-900/10 bg-champagne/50 px-3.5 py-3 text-xs text-espresso/85">
        <MapPin className="w-4 h-4 shrink-0 text-wine mt-0.5" aria-hidden="true" />
        <span>
          Guests get a dedicated one-tap <strong>Copy Venue Address</strong> button directly inside your card without external map popups.
        </span>
      </div>
    </div>
  );
}
