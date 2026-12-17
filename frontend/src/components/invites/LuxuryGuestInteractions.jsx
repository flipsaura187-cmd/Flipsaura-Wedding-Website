import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2, Send } from "lucide-react";

/**
 * Luxury Letterpress RSVP Response Card & Hand-Signed Guest Blessings Wall.
 * Uses open atelier hairline typography and engraved underline inputs instead of boxed SaaS forms.
 */
export default function LuxuryGuestInteractions({
  allowRsvp = false,
  allowGuestWishes = false,
  rsvpEnabled = false,
  guestWishesEnabled = false,
  interactiveGuestActions = false,
  isStarlightTheme = false,
  palette = {},
  customLabels = {},
  headingFontClass = "font-editorial",
  inkText = "",
  wishes = [],
  onSubmitRsvp,
  onSubmitWish,
}) {
  const { t } = useTranslation("invites");
  const showRsvp = Boolean(allowRsvp && rsvpEnabled);
  const showWishes = Boolean(allowGuestWishes && guestWishesEnabled);
  const safeLabels = customLabels && typeof customLabels === "object" ? customLabels : {};
  const resolvedHeadingFont = headingFontClass || "font-editorial";

  const [rsvpForm, setRsvpForm] = useState({
    guestName: "",
    attendance: "attending",
    partySize: 1,
    contactPhone: "",
    contactEmail: "",
    note: "",
  });
  const [rsvpStatus, setRsvpStatus] = useState({ state: "idle", message: "" });

  const [wishForm, setWishForm] = useState({
    guestName: "",
    relationship: "",
    message: "",
  });
  const [wishStatus, setWishStatus] = useState({ state: "idle", message: "" });

  if (!showRsvp && !showWishes) return null;

  const accentGold = isStarlightTheme ? "#EED29A" : palette.accentGold || "#C89D54";
  const primaryWine = palette.primaryWine || "#7F1734";
  const headingStyle = isStarlightTheme
    ? { color: inkText || "#FAF4EB" }
    : { color: inkText || "#2A1726" };

  const underlineInputClass = isStarlightTheme
    ? "w-full bg-transparent border-b border-amber-200/30 py-2 text-sm text-ivory placeholder:text-amber-100/40 focus:outline-none focus:border-amber-200 transition-colors"
    : "w-full bg-transparent border-b border-[#2A1726]/25 py-2 text-sm text-espresso placeholder:text-muted/65 focus:outline-none focus:border-wine transition-colors";

  const selectClass = isStarlightTheme
    ? "w-full bg-[#191224] border-b border-amber-200/30 py-2 text-sm text-ivory focus:outline-none focus:border-amber-200"
    : "w-full bg-transparent border-b border-[#2A1726]/25 py-2 text-sm text-espresso focus:outline-none focus:border-wine";

  const handleRsvpSubmit = async (e) => {
    e.preventDefault();
    if (!rsvpForm.guestName.trim() || rsvpForm.guestName.trim().length < 2) {
      setRsvpStatus({ state: "error", message: t("guestInteractions.errNameShort") });
      return;
    }

    if (!interactiveGuestActions || typeof onSubmitRsvp !== "function") {
      setRsvpStatus({
        state: "preview",
        message: t("guestInteractions.rsvpPreviewMsg"),
      });
      return;
    }

    setRsvpStatus({ state: "submitting", message: "" });
    try {
      await onSubmitRsvp({
        guestName: rsvpForm.guestName.trim(),
        attendance: rsvpForm.attendance,
        ...(rsvpForm.attendance !== "declined" ? { partySize: Number(rsvpForm.partySize || 1) } : {}),
        ...(rsvpForm.contactPhone.trim() ? { contactPhone: rsvpForm.contactPhone.trim() } : {}),
        ...(rsvpForm.contactEmail.trim() ? { contactEmail: rsvpForm.contactEmail.trim() } : {}),
        ...(rsvpForm.note.trim() ? { note: rsvpForm.note.trim() } : {}),
      });
      setRsvpStatus({
        state: "submitted",
        message: t("guestInteractions.rsvpSuccessMsg"),
      });
      setRsvpForm({
        guestName: "",
        attendance: "attending",
        partySize: 1,
        contactPhone: "",
        contactEmail: "",
        note: "",
      });
    } catch (err) {
      setRsvpStatus({
        state: "error",
        message: err?.message || t("guestInteractions.rsvpErrorMsg"),
      });
    }
  };

  const handleWishSubmit = async (e) => {
    e.preventDefault();
    if (!wishForm.guestName.trim() || wishForm.guestName.trim().length < 2) {
      setWishStatus({ state: "error", message: t("guestInteractions.errNameShort") });
      return;
    }
    if (!wishForm.message.trim() || wishForm.message.trim().length < 3) {
      setWishStatus({ state: "error", message: t("guestInteractions.errWishShort") });
      return;
    }

    if (!interactiveGuestActions || typeof onSubmitWish !== "function") {
      setWishStatus({
        state: "preview",
        message: t("guestInteractions.wishPreviewMsg"),
      });
      return;
    }

    setWishStatus({ state: "submitting", message: "" });
    try {
      await onSubmitWish({
        guestName: wishForm.guestName.trim(),
        ...(wishForm.relationship.trim() ? { relationship: wishForm.relationship.trim() } : {}),
        message: wishForm.message.trim(),
      });
      setWishStatus({
        state: "submitted",
        message: t("guestInteractions.wishSuccessMsg"),
      });
      setWishForm({ guestName: "", relationship: "", message: "" });
    } catch (err) {
      setWishStatus({
        state: "error",
        message: err?.message || t("guestInteractions.wishErrorMsg"),
      });
    }
  };

  return (
    <div
      className="px-5 pt-10 sm:px-10 space-y-12"
      data-testid="luxury-guest-interactions"
    >
      {/* RSVP REPLY FOLIO */}
      {showRsvp && (
        <section
          className="mx-auto max-w-xl border-y py-8 px-2 sm:px-6 text-left"
          style={{ borderColor: `${accentGold}55` }}
          data-testid="luxury-rsvp-section"
        >
          <div className="text-center mb-7">
            <p
              className="font-royal text-[10px] font-semibold uppercase tracking-[0.32em]"
              style={{ color: accentGold }}
            >
              {safeLabels.rsvpEyebrow || t("guestInteractions.rsvpEyebrow")}
            </p>
            <h2
              className={`mt-1.5 ${resolvedHeadingFont} text-3xl sm:text-4xl font-semibold`}
              style={headingStyle}
            >
              {safeLabels.rsvpHeading || t("guestInteractions.rsvpTitle")}
            </h2>
            <p className="mt-1.5 text-xs opacity-70 max-w-sm mx-auto">
              {t("guestInteractions.rsvpPrivacy")}
            </p>
          </div>

          <form onSubmit={handleRsvpSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] opacity-70">
                  {t("guestInteractions.fullNameLabel")}
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={rsvpForm.guestName}
                  onChange={(e) => setRsvpForm({ ...rsvpForm, guestName: e.target.value })}
                  placeholder={t("guestInteractions.fullNamePlaceholder")}
                  className={underlineInputClass}
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] opacity-70">
                  {t("guestInteractions.attendanceLabel")}
                </label>
                <select
                  value={rsvpForm.attendance}
                  onChange={(e) => setRsvpForm({ ...rsvpForm, attendance: e.target.value })}
                  className={selectClass}
                >
                  <option value="attending">{t("guestInteractions.attendanceAttending")}</option>
                  <option value="maybe">{t("guestInteractions.attendanceMaybe")}</option>
                  <option value="declined">{t("guestInteractions.attendanceDeclined")}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {rsvpForm.attendance !== "declined" && (
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] opacity-70">
                    {t("guestInteractions.guestsLabel")}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={15}
                    value={rsvpForm.partySize}
                    onChange={(e) => setRsvpForm({ ...rsvpForm, partySize: e.target.value })}
                    className={underlineInputClass}
                  />
                </div>
              )}
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] opacity-70">
                  {t("guestInteractions.phoneLabel")}
                </label>
                <input
                  type="tel"
                  maxLength={30}
                  value={rsvpForm.contactPhone}
                  onChange={(e) => setRsvpForm({ ...rsvpForm, contactPhone: e.target.value })}
                  placeholder={t("guestInteractions.optionalPlaceholder")}
                  className={underlineInputClass}
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] opacity-70">
                  {t("guestInteractions.emailLabel")}
                </label>
                <input
                  type="email"
                  maxLength={120}
                  value={rsvpForm.contactEmail}
                  onChange={(e) => setRsvpForm({ ...rsvpForm, contactEmail: e.target.value })}
                  placeholder={t("guestInteractions.optionalPlaceholder")}
                  className={underlineInputClass}
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] opacity-70">
                {t("guestInteractions.noteLabel")}
              </label>
              <input
                type="text"
                maxLength={300}
                value={rsvpForm.note}
                onChange={(e) => setRsvpForm({ ...rsvpForm, note: e.target.value })}
                placeholder={t("guestInteractions.notePlaceholder")}
                className={underlineInputClass}
              />
            </div>

            <div className="pt-2 text-center">
              <button
                type="submit"
                disabled={rsvpStatus.state === "submitting"}
                className="inline-flex items-center justify-center gap-2 rounded-full border px-8 py-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-ivory shadow-md transition-transform hover:scale-[1.02] disabled:opacity-50"
                style={{
                  backgroundColor: isStarlightTheme ? "#C89B4D" : primaryWine,
                  color: isStarlightTheme ? "#1B0F18" : "#FCF8F0",
                  borderColor: accentGold,
                }}
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {rsvpStatus.state === "submitting"
                    ? t("guestInteractions.sending")
                    : safeLabels.rsvpCtaLabel || t("guestInteractions.confirmRsvp")}
                </span>
              </button>
            </div>

            {rsvpStatus.message && (
              <p
                role={rsvpStatus.state === "error" ? "alert" : "status"}
                className={`text-center text-xs ${
                  rsvpStatus.state === "error"
                    ? "text-rose-400"
                    : isStarlightTheme
                    ? "text-amber-200"
                    : "text-emerald-700"
                }`}
              >
                {rsvpStatus.message}
              </p>
            )}
          </form>
        </section>
      )}

      {/* GUEST BLESSINGS FOLIO */}
      {showWishes && (
        <section
          className="mx-auto max-w-xl py-4 text-left space-y-6"
          data-testid="luxury-wishes-section"
        >
          <div className="text-center">
            <p
              className="font-royal text-[10px] font-semibold uppercase tracking-[0.32em]"
              style={{ color: accentGold }}
            >
              {safeLabels.wishesEyebrow || t("guestInteractions.wishesEyebrow")}
            </p>
            <h2
              className={`mt-1.5 ${resolvedHeadingFont} text-3xl sm:text-4xl font-semibold`}
              style={headingStyle}
            >
              {safeLabels.wishesHeading || t("guestInteractions.wishesTitle")}
            </h2>
          </div>

          <form onSubmit={handleWishSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] opacity-70">
                  {t("guestInteractions.yourNameLabel")}
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={wishForm.guestName}
                  onChange={(e) => setWishForm({ ...wishForm, guestName: e.target.value })}
                  placeholder={t("guestInteractions.yourNamePlaceholder")}
                  className={underlineInputClass}
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] opacity-70">
                  {t("guestInteractions.relationLabel")}
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={wishForm.relationship}
                  onChange={(e) => setWishForm({ ...wishForm, relationship: e.target.value })}
                  placeholder={t("guestInteractions.relationPlaceholder")}
                  className={underlineInputClass}
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] opacity-70">
                {t("guestInteractions.blessingLabel")}
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={wishForm.message}
                onChange={(e) => setWishForm({ ...wishForm, message: e.target.value })}
                placeholder={t("guestInteractions.blessingPlaceholder")}
                className={underlineInputClass}
              />
            </div>

            <div className="pt-1 text-center">
              <button
                type="submit"
                disabled={wishStatus.state === "submitting"}
                className="inline-flex items-center justify-center gap-2 rounded-full border px-7 py-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] transition-transform hover:scale-[1.02] disabled:opacity-50"
                style={{
                  borderColor: accentGold,
                  color: isStarlightTheme ? "#F5D99F" : primaryWine,
                  backgroundColor: isStarlightTheme ? "rgba(255,255,255,0.06)" : "transparent",
                }}
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {wishStatus.state === "submitting"
                    ? t("guestInteractions.inscribing")
                    : safeLabels.wishesCtaLabel || t("guestInteractions.inscribeBlessing")}
                </span>
              </button>
            </div>

            {wishStatus.message && (
              <p
                role={wishStatus.state === "error" ? "alert" : "status"}
                className={`text-center text-xs ${
                  wishStatus.state === "error"
                    ? "text-rose-400"
                    : isStarlightTheme
                    ? "text-amber-200"
                    : "text-emerald-700"
                }`}
              >
                {wishStatus.message}
              </p>
            )}
          </form>

          {Array.isArray(wishes) && wishes.length > 0 && (
            <div
              className="pt-4 border-t divide-y"
              style={{ borderColor: `${accentGold}40` }}
            >
              {wishes.map((w) => (
                <blockquote
                  key={w.id}
                  className="py-4 text-center space-y-1.5"
                  style={{ borderColor: `${accentGold}28` }}
                >
                  <p className="font-editorial italic text-base sm:text-lg leading-relaxed opacity-90">
                    &ldquo;{w.message}&rdquo;
                  </p>
                  <footer className="text-[11px] uppercase tracking-[0.2em] opacity-75">
                    — {w.guestName}
                    {w.relationship ? ` (${w.relationship})` : ""}
                  </footer>
                </blockquote>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
