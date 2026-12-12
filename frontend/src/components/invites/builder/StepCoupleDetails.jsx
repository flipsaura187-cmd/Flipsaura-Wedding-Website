import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { buildCoupleMonogram } from "@/api/invitations";

/**
 * Builder Step 1 — Couple Details (Bride, Groom, Monogram, Headline, Blessing).
 */
export default function StepCoupleDetails({ content, onUpdateContent }) {
  const { t } = useTranslation();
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
          {t("invites.builder.coupleDetailsTitle")}
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          {t("invites.builder.coupleDetailsDescription")}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="builder-groom-name"
            className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
          >
            {t("invites.builder.groomName")}
          </label>
          <input
            id="builder-groom-name"
            type="text"
            maxLength={80}
            value={content.groomName || ""}
            onChange={(e) => handleNameChange("groomName", e.target.value)}
            placeholder={t("invites.builder.groomNamePlaceholder")}
            className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
          />
        </div>

        <div>
          <label
            htmlFor="builder-bride-name"
            className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
          >
            {t("invites.builder.brideName")}
          </label>
          <input
            id="builder-bride-name"
            type="text"
            maxLength={80}
            value={content.brideName || ""}
            onChange={(e) => handleNameChange("brideName", e.target.value)}
            placeholder={t("invites.builder.brideNamePlaceholder")}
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
            {t("invites.builder.coupleMonogram")}
          </label>
          <button
            type="button"
            onClick={handleAutoMonogram}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-wine hover:underline"
          >
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            <span>{t("invites.builder.autoFromNames")}</span>
          </button>
        </div>
        <input
          id="builder-monogram"
          type="text"
          maxLength={12}
          value={content.monogramInitials || ""}
          onChange={(e) => onUpdateContent({ monogramInitials: e.target.value })}
          placeholder={t("invites.builder.monogramPlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <div>
        <label
          htmlFor="builder-header-blessing"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("invites.builder.familyBlessing")}
        </label>
        <input
          id="builder-header-blessing"
          type="text"
          maxLength={180}
          value={content.headerBlessing || ""}
          onChange={(e) => onUpdateContent({ headerBlessing: e.target.value })}
          placeholder={t("invites.builder.familyBlessingPlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      <div>
        <label
          htmlFor="builder-cover-headline"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          {t("invites.builder.invitationHeadline")}
        </label>
        <input
          id="builder-cover-headline"
          type="text"
          maxLength={140}
          value={content.coverHeadline || ""}
          onChange={(e) => onUpdateContent({ coverHeadline: e.target.value })}
          placeholder={t("invites.builder.invitationHeadlinePlaceholder")}
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>
    </div>
  );
}
