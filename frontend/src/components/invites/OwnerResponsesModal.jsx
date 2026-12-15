import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, HeartHandshake, MessageSquareHeart, Trash2, X } from "lucide-react";
import {
  deleteMyInvitationRsvp,
  deleteMyInvitationWish,
  getMyInvitationResponses,
} from "@/api/invitations";

/**
 * Authenticated Luxury owner modal for viewing private guest RSVPs and moderating Guest Wishes.
 */
export default function OwnerResponsesModal({ invitation, onClose }) {
  const { t } = useTranslation("invites");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [data, setData] = useState({ summary: {}, rsvps: [], wishes: [] });

  useEffect(() => {
    if (!invitation?.id) return undefined;
    let cancelled = false;
    setLoading(true);
    setErrorMsg("");

    getMyInvitationResponses(invitation.id)
      .then((res) => {
        if (!cancelled) {
          setData({
            summary: res?.summary || {},
            rsvps: Array.isArray(res?.rsvps) ? res.rsvps : [],
            wishes: Array.isArray(res?.wishes) ? res.wishes : [],
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err?.message || t("responsesModal.errLoad"));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [invitation?.id, t]);

  if (!invitation) return null;

  const handleDeleteRsvp = async (rsvpId) => {
    try {
      await deleteMyInvitationRsvp(invitation.id, rsvpId);
      setData((prev) => ({
        ...prev,
        rsvps: prev.rsvps.filter((r) => r.id !== rsvpId),
      }));
    } catch (err) {
      setErrorMsg(err?.message || t("responsesModal.errDeleteRsvp"));
    }
  };

  const handleDeleteWish = async (wishId) => {
    try {
      await deleteMyInvitationWish(invitation.id, wishId);
      setData((prev) => ({
        ...prev,
        wishes: prev.wishes.filter((w) => w.id !== wishId),
      }));
    } catch (err) {
      setErrorMsg(err?.message || t("responsesModal.errDeleteWish"));
    }
  };

  const summary = data.summary || {};

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      data-testid="owner-responses-modal"
    >
      <div className="relative w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl bg-ivory p-5 sm:p-6 shadow-2xl border border-amber-900/20 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-editorial text-2xl font-semibold text-espresso">
              {t("responsesModal.title")}
            </h3>
            <p className="text-xs text-muted">
              {t("responsesModal.subtitlePrefix")}{" "}
              <strong className="text-espresso">
                {invitation.content?.groomName || t("publicPage.fallbackGroom")} &amp;{" "}
                {invitation.content?.brideName || t("publicPage.fallbackBride")}
              </strong>
              .
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("responsesModal.closeAria")}
            className="p-1.5 rounded-lg text-muted hover:bg-champagne"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {loading && (
          <p className="py-8 text-center text-xs font-semibold text-wine animate-pulse">
            {t("responsesModal.loading")}
          </p>
        )}

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
            <AlertCircle className="w-4 h-4 text-wine shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {!loading && !errorMsg && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="rounded-xl border border-amber-900/15 bg-white p-2.5">
                <p className="font-serif text-lg font-bold text-wine">
                  {summary.attendingCount ?? 0}
                </p>
                <p className="text-[11px] text-muted">{t("responsesModal.statAttending")}</p>
              </div>
              <div className="rounded-xl border border-amber-900/15 bg-white p-2.5">
                <p className="font-serif text-lg font-bold text-espresso">
                  {summary.totalAttendingGuests ?? 0}
                </p>
                <p className="text-[11px] text-muted">{t("responsesModal.statConfirmed")}</p>
              </div>
              <div className="rounded-xl border border-amber-900/15 bg-white p-2.5">
                <p className="font-serif text-lg font-bold text-espresso">
                  {summary.maybeCount ?? 0} / {summary.declinedCount ?? 0}
                </p>
                <p className="text-[11px] text-muted">{t("responsesModal.statMaybeDeclined")}</p>
              </div>
              <div className="rounded-xl border border-amber-900/15 bg-white p-2.5">
                <p className="font-serif text-lg font-bold text-wine">
                  {data.wishes.length}
                </p>
                <p className="text-[11px] text-muted">{t("responsesModal.statWishes")}</p>
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-espresso flex items-center gap-1.5">
                <HeartHandshake className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
                <span>{t("responsesModal.rsvpsHeading", { count: data.rsvps.length })}</span>
              </h4>
              {data.rsvps.length === 0 ? (
                <p className="rounded-xl border border-amber-900/10 bg-white px-3.5 py-3 text-xs text-muted">
                  {invitation.status === "PUBLISHED"
                    ? t("responsesModal.rsvpsEmptyPublished")
                    : t("responsesModal.rsvpsEmptyDraft")}
                </p>
              ) : (
                <div className="space-y-2">
                  {data.rsvps.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border border-amber-900/15 bg-white p-3 text-xs flex items-start justify-between gap-3"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-semibold text-espresso">
                          {r.guestName}{" "}
                          <span className="ml-1 rounded-full bg-champagne px-2 py-0.5 text-[10px] uppercase">
                            {t(`responsesModal.attendance.${r.attendance}`, {
                              defaultValue: r.attendance,
                            })}
                            {r.attendance !== "declined" ? ` (${r.partySize})` : ""}
                          </span>
                        </p>
                        {(r.contactPhone || r.contactEmail) && (
                          <p className="text-[11px] text-muted break-all">
                            {[r.contactPhone, r.contactEmail].filter(Boolean).join(" • ")}
                          </p>
                        )}
                        {r.note && <p className="text-[11px] text-espresso/80">{r.note}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteRsvp(r.id)}
                        aria-label={t("responsesModal.removeRsvpAria", { name: r.guestName })}
                        className="p-1 text-rose-700 hover:bg-rose-50 rounded-lg shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-espresso flex items-center gap-1.5">
                <MessageSquareHeart className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
                <span>{t("responsesModal.wishesHeading", { count: data.wishes.length })}</span>
              </h4>
              {data.wishes.length === 0 ? (
                <p className="rounded-xl border border-amber-900/10 bg-white px-3.5 py-3 text-xs text-muted">
                  {t("responsesModal.wishesEmpty")}
                </p>
              ) : (
                <div className="space-y-2">
                  {data.wishes.map((w) => (
                    <div
                      key={w.id}
                      className="rounded-xl border border-amber-900/15 bg-white p-3 text-xs flex items-start justify-between gap-3"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-semibold text-espresso">
                          {w.guestName}
                          {w.relationship ? (
                            <span className="ml-1.5 font-normal text-[11px] text-muted">
                              ({w.relationship})
                            </span>
                          ) : null}
                        </p>
                        <p className="text-espresso/85">{w.message}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteWish(w.id)}
                        aria-label={t("responsesModal.removeWishAria", { name: w.guestName })}
                        className="p-1 text-rose-700 hover:bg-rose-50 rounded-lg shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
