import React from "react";
import { ArrowDown, ArrowUp, Lock, Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  EVENT_TYPE_OPTIONS,
  PRESET_EVENT_OPTIONS,
  resolveEventDisplay,
} from "./builderSchema";
import BuilderLabelDisclosure from "./BuilderLabelDisclosure";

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
  const { t } = useTranslation("invites");
  const events = Array.isArray(content.events) ? content.events : [];
  const maxEvents = Number(pkgLimits?.maxEvents ?? 2);
  const canAddMore = events.length < maxEvents;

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

    const next = [
      ...events,
      {
        id: `evt_${Date.now()}_${events.length}`,
        type: defaultType,
        title: defaultType,
        date: content.weddingDate || "",
        time: "6:00 PM",
        endTime: "",
        venueName: content.primaryVenue?.venueName || "",
        manualAddress: content.primaryVenue?.manualAddress || "",
        dressCode: "",
        description: "",
      },
    ];
    onUpdateContent({ events: next });
  };

  const removeEvent = (index) => {
    const next = events.filter((_, i) => i !== index);
    onUpdateContent({ events: next });
  };

  const moveEvent = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= events.length) return;
    const next = [...events];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onUpdateContent({ events: next });
  };

  return (
    <div className="space-y-5" data-testid="step-events-schedule">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-editorial text-2xl font-semibold text-espresso">
            {t("builder.stepEvents.title")}
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-muted">
            {t("builder.stepEvents.subtitle", {
              used: events.length,
              max: maxEvents,
              packageName,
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
          <span>{t("builder.stepEvents.addCeremony")}</span>
        </button>
      </div>

      {!canAddMore && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/85 px-4 py-3 text-xs text-amber-950">
          <div className="flex items-start gap-2">
            <Lock className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
            <span>
              {t(
                maxEvents <= 2
                  ? "builder.stepEvents.limitReachedBasic"
                  : "builder.stepEvents.limitReachedPremium",
                { max: maxEvents, packageName }
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onRequestUpgrade?.(maxEvents <= 2 ? "premium" : "luxury")}
            className="shrink-0 self-start sm:self-center rounded-lg bg-wine px-3 py-1.5 font-semibold text-ivory"
          >
            {t("builder.stepEvents.upgradePlan")}
          </button>
        </div>
      )}

      <div className="space-y-4">
        {events.map((eventItem, idx) => {
          const rawType = String(eventItem.type || "").trim();
          const rawTitle = String(eventItem.title || "").trim();
          const isPresetExact =
            PRESET_EVENT_OPTIONS.includes(rawType) &&
            (!rawTitle || rawTitle.toLowerCase() === rawType.toLowerCase());
          const selectValue = isPresetExact ? rawType : "Custom";
          const { heading: cardHeading } = resolveEventDisplay(eventItem, "");

          return (
          <div
            key={eventItem.id || idx}
            data-testid="builder-event-card"
            className="rounded-2xl border border-amber-900/15 bg-white p-4 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-wine">
                {t("builder.stepEvents.ceremonyNum", { num: idx + 1 })}
                {cardHeading ? ` • ${cardHeading}` : ""}
              </span>
              <div className="flex items-center gap-1">
                {events.length > 1 && (
                  <>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveEvent(idx, -1)}
                      aria-label={t("builder.stepEvents.moveUpAria", {
                        defaultValue: `Move ceremony ${idx + 1} up`,
                        num: idx + 1,
                      })}
                      className="rounded-lg border border-amber-900/15 p-1 text-espresso hover:bg-champagne/50 disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === events.length - 1}
                      onClick={() => moveEvent(idx, 1)}
                      aria-label={t("builder.stepEvents.moveDownAria", {
                        defaultValue: `Move ceremony ${idx + 1} down`,
                        num: idx + 1,
                      })}
                      className="rounded-lg border border-amber-900/15 p-1 text-espresso hover:bg-champagne/50 disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeEvent(idx)}
                      aria-label={t("builder.stepEvents.removeAria", { num: idx + 1 })}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t("builder.stepEvents.remove")}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className={selectValue === "Custom" ? "sm:col-span-2" : ""}>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                  {t("builder.stepEvents.eventNameLabel", { defaultValue: "Event Name *" })}
                </label>
                <div
                  className={
                    selectValue === "Custom"
                      ? "grid grid-cols-1 sm:grid-cols-2 gap-2"
                      : ""
                  }
                >
                  <select
                    value={selectValue}
                    data-testid="builder-event-name-select"
                    onChange={(e) => {
                      const picked = e.target.value;
                      if (picked === "Custom") {
                        updateEventField(idx, {
                          type: "Custom",
                          title: isPresetExact ? "" : rawTitle,
                        });
                      } else {
                        updateEventField(idx, {
                          type: picked,
                          title: picked,
                        });
                      }
                    }}
                    className="w-full rounded-xl border border-amber-900/20 bg-ivory/40 px-3 py-2 text-sm text-espresso"
                  >
                    {EVENT_TYPE_OPTIONS.map((typeOption) => (
                      <option key={typeOption} value={typeOption}>
                        {t(`builder.stepEvents.eventTypes.${typeOption}`, {
                          defaultValue: typeOption,
                        })}
                      </option>
                    ))}
                  </select>

                  {selectValue === "Custom" && (
                    <input
                      type="text"
                      maxLength={100}
                      data-testid="builder-custom-event-input"
                      aria-label={t("builder.stepEvents.customEventNameLabel", {
                        defaultValue: "Custom Event Name *",
                      })}
                      value={eventItem.title || ""}
                      onChange={(e) =>
                        updateEventField(idx, { type: "Custom", title: e.target.value })
                      }
                      placeholder={t("builder.stepEvents.customEventNamePlaceholder", {
                        defaultValue: "e.g. Ring Ceremony, Cocktail Night, Welcome Dinner",
                      })}
                      className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm text-espresso"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                  {t("builder.stepEvents.eventDate")}
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={eventItem.date || ""}
                  onChange={(e) => updateEventField(idx, { date: e.target.value })}
                  placeholder={t("builder.stepEvents.eventDatePlaceholder")}
                  className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm text-espresso"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                    {t("builder.stepEvents.eventTime")}
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={eventItem.time || ""}
                    onChange={(e) => updateEventField(idx, { time: e.target.value })}
                    placeholder={t("builder.stepEvents.eventTimePlaceholder")}
                    className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm text-espresso"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                    {t("builder.stepEvents.eventEndTime", { defaultValue: "End Time" })}
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={eventItem.endTime || ""}
                    onChange={(e) => updateEventField(idx, { endTime: e.target.value })}
                    placeholder="10:30 PM"
                    className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm text-espresso"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                  {t("builder.stepEvents.venueName")}
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={eventItem.venueName || ""}
                  onChange={(e) => updateEventField(idx, { venueName: e.target.value })}
                  placeholder={t("builder.stepEvents.venueNamePlaceholder")}
                  className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm text-espresso"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                  {t("builder.stepEvents.dressCode")}
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={eventItem.dressCode || ""}
                  onChange={(e) => updateEventField(idx, { dressCode: e.target.value })}
                  placeholder={t("builder.stepEvents.dressCodePlaceholder")}
                  className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm text-espresso"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                {t("builder.stepEvents.eventAddress", { defaultValue: "Ceremony Venue Address" })}
              </label>
              <input
                type="text"
                maxLength={350}
                value={eventItem.manualAddress || ""}
                onChange={(e) => updateEventField(idx, { manualAddress: e.target.value })}
                placeholder={t("builder.stepEvents.eventAddressPlaceholder", {
                  defaultValue: "Separate ceremony hall or lawn address (optional)",
                })}
                className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm text-espresso"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                {t("builder.stepEvents.eventDescription", { defaultValue: "Event Description / Note" })}
              </label>
              <textarea
                rows={2}
                maxLength={400}
                value={eventItem.description || ""}
                onChange={(e) => updateEventField(idx, { description: e.target.value })}
                placeholder={t("builder.stepEvents.eventDescriptionPlaceholder", {
                  defaultValue: "Describe rituals, music highlights, or arrival timing...",
                })}
                className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-xs text-espresso"
              />
            </div>
          </div>
          );
        })}
      </div>

      <BuilderLabelDisclosure
        title={t("builder.stepEvents.sectionLabelsTitle", {
          defaultValue: "Customize Schedule Section Headings",
        })}
        hint={t("builder.stepEvents.sectionLabelsHint", {
          defaultValue: "Eyebrow subtitle and itinerary section title",
        })}
        customLabels={content.customLabels}
        onUpdateLabel={(patch) =>
          onUpdateContent({
            customLabels: { ...(content.customLabels || {}), ...patch },
          })
        }
        resetLabel={t("builderSteps.family.resetBtn")}
        fields={[
          {
            key: "eventsEyebrow",
            label: t("builder.stepEvents.eyebrowLabel", { defaultValue: "Schedule Eyebrow" }),
            placeholder: t("renderer.chronicleLuxury"),
            maxLength: 80,
          },
          {
            key: "eventsHeading",
            label: t("builder.stepEvents.headingLabel", { defaultValue: "Schedule Heading" }),
            placeholder: t("renderer.ceremoniesTitleDefault"),
            maxLength: 100,
          },
        ]}
      />
    </div>
  );
}
