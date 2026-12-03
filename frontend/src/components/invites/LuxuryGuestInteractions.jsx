import React, { useState } from "react";
import { CheckCircle2, HeartHandshake, MessageSquareHeart, Send } from "lucide-react";

/**
 * Interactive Guest RSVP form and Guest Wishes wall for Luxury invitations.
 * In builder preview (interactiveGuestActions=false), shows realistic preview forms without hitting public APIs.
 */
export default function LuxuryGuestInteractions({
  allowRsvp = false,
  allowGuestWishes = false,
  rsvpEnabled = false,
  guestWishesEnabled = false,
  interactiveGuestActions = false,
  isStarlightTheme = false,
  palette = {},
  cardSurfaceStyle = {},
  wishes = [],
  onSubmitRsvp,
  onSubmitWish,
}) {
  const showRsvp = Boolean(allowRsvp && rsvpEnabled);
  const showWishes = Boolean(allowGuestWishes && guestWishesEnabled);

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

  const headingStyle = isStarlightTheme ? { color: "#FAF4EB" } : undefined;
  const inputClass = isStarlightTheme
    ? "w-full rounded-xl border border-amber-200/25 bg-white/10 px-3 py-2 text-xs text-ivory placeholder:text-amber-100/50 focus:outline-none focus:ring-2 focus:ring-amber-300/40"
    : "w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-xs text-espresso placeholder:text-muted/75 focus:outline-none focus:ring-2 focus:ring-wine/30";
  const accentText = palette.accentGold || "#C89D54";
  const primaryWine = palette.primaryWine || "#7F1734";

  const handleRsvpSubmit = async (e) => {
    e.preventDefault();
    if (!rsvpForm.guestName.trim() || rsvpForm.guestName.trim().length < 2) {
      setRsvpStatus({ state: "error", message: "Please enter your name (at least 2 characters)." });
      return;
    }

    if (!interactiveGuestActions || typeof onSubmitRsvp !== "function") {
      setRsvpStatus({
        state: "preview",
        message: "Preview mode: Live guest RSVPs activate once published on Luxury.",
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
        message: "Thank you! Your RSVP has been recorded privately for the couple.",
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
        message: err?.message || "Could not submit your RSVP right now.",
      });
    }
  };

  const handleWishSubmit = async (e) => {
    e.preventDefault();
    if (!wishForm.guestName.trim() || wishForm.guestName.trim().length < 2) {
      setWishStatus({ state: "error", message: "Please enter your name (at least 2 characters)." });
      return;
    }
    if (!wishForm.message.trim() || wishForm.message.trim().length < 3) {
      setWishStatus({ state: "error", message: "Please write a short wedding blessing." });
      return;
    }

    if (!interactiveGuestActions || typeof onSubmitWish !== "function") {
      setWishStatus({
        state: "preview",
        message: "Preview mode: Guest blessings post live once published on Luxury.",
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
        message: "Your blessing has been added to the Guest Wishes wall.",
      });
      setWishForm({ guestName: "", relationship: "", message: "" });
    } catch (err) {
      setWishStatus({
        state: "error",
        message: err?.message || "Could not post your blessing right now.",
      });
    }
  };

  return (
    <div className="px-5 pt-8 sm:px-8 space-y-6" data-testid="luxury-guest-interactions">
      {showRsvp && (
        <section
          className="mx-auto max-w-xl rounded-2xl border p-5 sm:p-6 text-left"
          style={cardSurfaceStyle}
          data-testid="luxury-rsvp-section"
        >
          <div className="text-center mb-4">
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em]"
              style={{ color: accentText }}
            >
              <HeartHandshake className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kindly Respond</span>
            </div>
            <h2 className="mt-1 font-editorial text-2xl font-semibold" style={headingStyle}>
              RSVP With Our Families
            </h2>
            <p className="mt-1 text-[11px] opacity-75">
              Optional phone/email stays private with the couple and is never shown publicly.
            </p>
          </div>

          <form onSubmit={handleRsvpSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1 opacity-85">
                  Your Full Name *
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={rsvpForm.guestName}
                  onChange={(e) => setRsvpForm({ ...rsvpForm, guestName: e.target.value })}
                  placeholder="e.g. Priya Verma"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 opacity-85">
                  Attendance *
                </label>
                <select
                  value={rsvpForm.attendance}
                  onChange={(e) => setRsvpForm({ ...rsvpForm, attendance: e.target.value })}
                  className={inputClass}
                >
                  <option value="attending" className="text-espresso">Joyfully Attending</option>
                  <option value="maybe" className="text-espresso">Tentative / Maybe</option>
                  <option value="declined" className="text-espresso">Regretfully Unable</option>
                </select>
              </div>
            </div>

            {rsvpForm.attendance !== "declined" && (
              <div>
                <label className="block text-[11px] font-semibold mb-1 opacity-85">
                  Number of Guests
                </label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={rsvpForm.partySize}
                  onChange={(e) => setRsvpForm({ ...rsvpForm, partySize: e.target.value })}
                  className={inputClass}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1 opacity-85">
                  Phone (Optional, Private)
                </label>
                <input
                  type="tel"
                  maxLength={30}
                  value={rsvpForm.contactPhone}
                  onChange={(e) => setRsvpForm({ ...rsvpForm, contactPhone: e.target.value })}
                  placeholder="Shared with host only"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 opacity-85">
                  Email (Optional, Private)
                </label>
                <input
                  type="email"
                  maxLength={120}
                  value={rsvpForm.contactEmail}
                  onChange={(e) => setRsvpForm({ ...rsvpForm, contactEmail: e.target.value })}
                  placeholder="Shared with host only"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1 opacity-85">
                Ceremony / Dietary Note (Optional)
              </label>
              <input
                type="text"
                maxLength={300}
                value={rsvpForm.note}
                onChange={(e) => setRsvpForm({ ...rsvpForm, note: e.target.value })}
                placeholder="e.g. Attending Sangeet & Wedding"
                className={inputClass}
              />
            </div>

            <button
              type="submit"
              disabled={rsvpStatus.state === "submitting"}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-ivory shadow-sm hover:opacity-95 disabled:opacity-50"
              style={{ backgroundColor: primaryWine }}
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{rsvpStatus.state === "submitting" ? "Sending RSVP..." : "Confirm RSVP"}</span>
            </button>

            {rsvpStatus.message && (
              <p
                role={rsvpStatus.state === "error" ? "alert" : "status"}
                className={`text-xs ${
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

      {showWishes && (
        <section
          className="mx-auto max-w-xl rounded-2xl border p-5 sm:p-6 text-left space-y-4"
          style={cardSurfaceStyle}
          data-testid="luxury-wishes-section"
        >
          <div className="text-center">
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em]"
              style={{ color: accentText }}
            >
              <MessageSquareHeart className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Blessings &amp; Notes</span>
            </div>
            <h2 className="mt-1 font-editorial text-2xl font-semibold" style={headingStyle}>
              Guest Wishes Wall
            </h2>
          </div>

          <form onSubmit={handleWishSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1 opacity-85">
                  Your Name *
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={wishForm.guestName}
                  onChange={(e) => setWishForm({ ...wishForm, guestName: e.target.value })}
                  placeholder="e.g. Aarav & Family"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 opacity-85">
                  Relation (Optional)
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={wishForm.relationship}
                  onChange={(e) => setWishForm({ ...wishForm, relationship: e.target.value })}
                  placeholder="e.g. Groom's Cousin"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1 opacity-85">
                Your Blessing *
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={wishForm.message}
                onChange={(e) => setWishForm({ ...wishForm, message: e.target.value })}
                placeholder="Write your warm wishes for the couple..."
                className={inputClass}
              />
            </div>

            <button
              type="submit"
              disabled={wishStatus.state === "submitting"}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-ivory shadow-sm hover:opacity-95 disabled:opacity-50"
              style={{ backgroundColor: primaryWine }}
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{wishStatus.state === "submitting" ? "Posting..." : "Send Blessing"}</span>
            </button>

            {wishStatus.message && (
              <p
                role={wishStatus.state === "error" ? "alert" : "status"}
                className={`text-xs ${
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
            <div className="pt-3 border-t space-y-2.5" style={{ borderColor: `${accentText}33` }}>
              {wishes.map((w) => (
                <div
                  key={w.id}
                  className="rounded-xl border p-3 text-xs space-y-1"
                  style={cardSurfaceStyle}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{w.guestName}</span>
                    {w.relationship && (
                      <span className="text-[10px] opacity-75">{w.relationship}</span>
                    )}
                  </div>
                  <p className="opacity-90 leading-relaxed">{w.message}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
