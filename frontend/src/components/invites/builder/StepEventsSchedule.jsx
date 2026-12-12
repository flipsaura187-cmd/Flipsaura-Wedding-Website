import { Lock, Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { EVENT_TYPE_OPTIONS } from "./builderSchema";

/**
 * Builder Step 3 — Multiple Wedding Events & Ceremonies enforcing backend pkg.limits.maxEvents.
 */
export default function StepEventsSchedule({
  content,
  pkgLimits,
  packageName = "Basic",
  onUpdateContent,
  onRequestUpgrade,
}) {
  const { t } = useTranslation();
  const events = Array.isArray(content.events) ? content.events : [];
  const maxEvents = Number(pkgLimits?.maxEvents ?? 2);
  const canAddMore = events.length < maxEvents;
  const packageNameKey = {
    basic: "invites.builder.packageNames.basic",
    premium: "invites.builder.packageNames.premium",
    luxury: "invites.builder.packageNames.luxury",
  }[String(packageName).toLowerCase()];
  const displayPackageName = packageNameKey ? t(packageNameKey) : packageName;

  const updateEventField = (index, patch) => {
    const next = events.map((ev, i) => (i === index ? { ...ev, ...patch } : ev));
    onUpdateContent({ events: next });
  };

  const addEvent = () => {
    if (!canAddMore) return;
    const defaultType =
      events.length === 0
        ? "Haldi"
        : events.length === 1
        ? "Mehendi"
        : events.length === 2
        ? "Wedding"
        : "Reception";
    const defaultTypeName = t(
      `invites.builder.eventTypes.${defaultType.toLowerCase()}`,
      { defaultValue: defaultType }
    );

    const next = [
      ...events,
      {
        id: `evt_${Date.now()}_${events.length}`,
        type: defaultType,
        title: t("invites.builder.defaultEventTitle", {
          eventType: defaultTypeName,
        }),
        date: content.weddingDate || "",
        time: "6:00 PM",
        venueName: content.primaryVenue?.venueName || "",
        manualAddress: content.primaryVenue?.manualAddress || "",
        dressCode: "",
      },
    ];
    onUpdateContent({ events: next });
  };

  const removeEvent = (index) => {
    const next = events.filter((_, i) => i !== index);
    onUpdateContent({ events: next });
  };

  return (
    <div className="space-y-5" data-testid="step-events-schedule">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-editorial text-2xl font-semibold text-espresso">
            {t("invites.builder.eventsTitle")}
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-muted">
            {t("invites.builder.eventsDescription", {
              count: events.length,
              max: maxEvents,
              packageName: displayPackageName,
            })}
          </p>
        </div>

        <button
          type="button"
          onClick={addEvent}
          disabled={!canAddMore}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
            canAddMore
              ? "bg-wine text-ivory hover:opacity-95"
              : "bg-champagne text-muted cursor-not-allowed"
          }`}
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t("invites.builder.addCeremony")}</span>
        </button>
      </div>

      {!canAddMore && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/85 px-4 py-3 text-xs text-amber-950">
          <div className="flex items-start gap-2">
            <Lock className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
            <span>
              {t(
                maxEvents <= 2
                  ? "invites.builder.eventsLimitPremium"
                  : "invites.builder.eventsLimitLuxury",
                { max: maxEvents, packageName: displayPackageName }
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onRequestUpgrade?.(maxEvents <= 2 ? "premium" : "luxury")}
            className="shrink-0 self-start sm:self-center rounded-lg bg-wine px-3 py-1.5 font-semibold text-ivory"
          >
            {t("invites.builder.upgradePlan")}
          </button>
        </div>
      )}

      <div className="space-y-4">
        {events.map((eventItem, idx) => (
          <div
            key={eventItem.id || idx}
            data-testid="builder-event-card"
            className="rounded-2xl border border-amber-900/15 bg-white p-4 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-wine">
                {t("invites.builder.ceremonyNumber", { number: idx + 1 })}
              </span>
              {events.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeEvent(idx)}
                  aria-label={t("invites.builder.removeCeremony", {
                    number: idx + 1,
                  })}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t("invites.builder.remove")}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                  {t("invites.builder.ceremonyType")}
                </label>
                <select
                  value={eventItem.type || "Wedding"}
                  onChange={(e) => updateEventField(idx, { type: e.target.value })}
                  className="w-full rounded-xl border border-amber-900/20 bg-ivory/40 px-3 py-2 text-sm text-espresso"
                >
                  {EVENT_TYPE_OPTIONS.map((eventType) => (
                    <option key={eventType} value={eventType}>
                      {t(`invites.builder.eventTypes.${eventType.toLowerCase()}`, {
                        defaultValue: eventType,
                      })}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                  {t("invites.builder.eventTitle")}
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={eventItem.title || ""}
                  onChange={(e) => updateEventField(idx, { title: e.target.value })}
                  placeholder={t("invites.builder.eventTitlePlaceholder")}
                  className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm text-espresso"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                  {t("invites.builder.eventDate")}
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={eventItem.date || ""}
                  onChange={(e) => updateEventField(idx, { date: e.target.value })}
                  placeholder={t("invites.builder.eventDatePlaceholder")}
                  className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm text-espresso"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                  {t("invites.builder.eventTime")}
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={eventItem.time || ""}
                  onChange={(e) => updateEventField(idx, { time: e.target.value })}
                  placeholder={t("invites.builder.eventTimePlaceholder")}
                  className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm text-espresso"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                  {t("invites.builder.eventVenueName")}
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={eventItem.venueName || ""}
                  onChange={(e) => updateEventField(idx, { venueName: e.target.value })}
                  placeholder={t("invites.builder.eventVenuePlaceholder")}
                  className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm text-espresso"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                  {t("invites.builder.dressCodeDescription")}
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={eventItem.dressCode || ""}
                  onChange={(e) => updateEventField(idx, { dressCode: e.target.value })}
                  placeholder={t("invites.builder.dressCodePlaceholder")}
                  className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm text-espresso"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
