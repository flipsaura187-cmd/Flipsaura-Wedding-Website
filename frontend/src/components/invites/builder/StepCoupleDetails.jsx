import React from "react";
import { Sparkles } from "lucide-react";
import { buildCoupleMonogram } from "@/api/invitations";
import PhotoSlotUploader from "./PhotoSlotUploader";

/**
 * Builder Step 1 — Couple Details (Bride, Groom, Portraits, Monogram, Headline, Blessing).
 */
export default function StepCoupleDetails({
  content,
  pkgLimits = {},
  isAuthenticated = false,
  onUpdateContent,
  onRequestUpgrade,
  onRequireLogin,
}) {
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
          Couple Details
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          Personalize the couple names, sacred blessing, and monogram displayed on your opening cover and invitation hero.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="builder-groom-name"
            className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
          >
            Groom&apos;s Name *
          </label>
          <input
            id="builder-groom-name"
            type="text"
            maxLength={80}
            value={content.groomName || ""}
            onChange={(e) => handleNameChange("groomName", e.target.value)}
            placeholder="e.g. Rohan"
            className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
          />
        </div>

        <div>
          <label
            htmlFor="builder-bride-name"
            className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
          >
            Bride&apos;s Name *
          </label>
          <input
            id="builder-bride-name"
            type="text"
            maxLength={80}
            value={content.brideName || ""}
            onChange={(e) => handleNameChange("brideName", e.target.value)}
            placeholder="e.g. Ananya"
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
            Couple Monogram Initials
          </label>
          <button
            type="button"
            onClick={handleAutoMonogram}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-wine hover:underline"
          >
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            <span>Auto from names</span>
          </button>
        </div>
        <input
          id="builder-monogram"
          type="text"
          maxLength={12}
          value={content.monogramInitials || ""}
          onChange={(e) => onUpdateContent({ monogramInitials: e.target.value })}
          placeholder="e.g. A & R"
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <div>
        <label
          htmlFor="builder-header-blessing"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          Family / Sacred Blessing
        </label>
        <input
          id="builder-header-blessing"
          type="text"
          maxLength={180}
          value={content.headerBlessing || ""}
          onChange={(e) => onUpdateContent({ headerBlessing: e.target.value })}
          placeholder="e.g. Together with our families"
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <div>
        <label
          htmlFor="builder-cover-headline"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          Wedding Invitation Headline
        </label>
        <input
          id="builder-cover-headline"
          type="text"
          maxLength={140}
          value={content.coverHeadline || ""}
          onChange={(e) => onUpdateContent({ coverHeadline: e.target.value })}
          placeholder="e.g. We Invite You To Celebrate Our Wedding"
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      {/* Bride & Groom Portrait Upload Slots (Premium ₹499 & Luxury ₹699) */}
      <div className="pt-2 border-t border-amber-900/10 space-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-espresso">
            Bride &amp; Groom Portrait Photos
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            Personalize your wedding invitation with dedicated portraits framed right inside your couple section.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <PhotoSlotUploader
            label="Bride Portrait"
            hint="Square portrait works best"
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
            label="Groom Portrait"
            hint="Square portrait works best"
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
      </div>
    </div>
  );
}
