"use client";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Lock,
  RefreshCw,
  Save,
  RotateCcw,
} from "lucide-react";
import api from "@/api/axios";

function pad2(n) {
  return String(n).padStart(2, "0");
}

function toIsoDate(year, monthZeroBased, day) {
  return `${year}-${pad2(monthZeroBased + 1)}-${pad2(day)}`;
}

function getLocalTodayIso() {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function formatReadableDate(iso, locale = "en-IN") {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || "";
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function buildMonthCells(year, monthZeroBased) {
  const firstDay = new Date(year, monthZeroBased, 1).getDay();
  const daysInMonth = new Date(year, monthZeroBased + 1, 0).getDate();
  const cells = [];

  for (let i = 0; i < firstDay; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({
      day,
      iso: toIsoDate(year, monthZeroBased, day),
      weekday: new Date(year, monthZeroBased, day).getDay(),
    });
  }
  return cells;
}

export function isMusicSingerCategory(meta) {
  if (!meta) return false;
  const slug = String(meta.categorySlug || meta.category?.slug || meta.slug || "").toLowerCase().trim();
  const name = String(meta.categoryName || meta.category?.name || meta.name || "").toLowerCase().trim();
  return (
    slug === "music-dance" ||
    slug === "orchestra-live-band" ||
    slug.includes("music") ||
    slug.includes("singer") ||
    slug.includes("orchestra") ||
    slug.includes("live-band") ||
    name.includes("music") ||
    name.includes("singer") ||
    name.includes("orchestra") ||
    name.includes("live band")
  );
}

/**
 * Interactive Availability & Booking Calendar exclusively for Music & Singers.
 * Supports both:
 *  - mode="customer": displays live schedule and lets customers pick only Available dates.
 *  - mode="vendor": lets vendors toggle upcoming dates Available/Busy and save schedules.
 */
export default function MusicAvailabilityCalendar({
  itemId,
  endpoint = "",
  mode = "customer",
  selectedDate = "",
  onSelectDate,
  initialAvailability = null,
  onScheduleSaved,
  compact = false,
  title = "",
  subtitle = "",
}) {
  const { t, i18n } = useTranslation("listings");
  const dateLocale = i18n.language === "hi" ? "hi-IN" : "en-IN";
  const isVendorMode = mode === "vendor";
  const resolvedEndpoint = endpoint || (itemId ? `/api/items/${itemId}/schedule` : "");

  const weekdays = [
    t("musicCalendar.weekdays.sun"),
    t("musicCalendar.weekdays.mon"),
    t("musicCalendar.weekdays.tue"),
    t("musicCalendar.weekdays.wed"),
    t("musicCalendar.weekdays.thu"),
    t("musicCalendar.weekdays.fri"),
    t("musicCalendar.weekdays.sat"),
  ];
  const monthNames = [
    t("musicCalendar.months.january"),
    t("musicCalendar.months.february"),
    t("musicCalendar.months.march"),
    t("musicCalendar.months.april"),
    t("musicCalendar.months.may"),
    t("musicCalendar.months.june"),
    t("musicCalendar.months.july"),
    t("musicCalendar.months.august"),
    t("musicCalendar.months.september"),
    t("musicCalendar.months.october"),
    t("musicCalendar.months.november"),
    t("musicCalendar.months.december"),
  ];

  const [busyDates, setBusyDates] = useState(() => initialAvailability?.busyDates || []);
  const [bookedDates, setBookedDates] = useState(() => initialAvailability?.bookedDates || []);
  const [bookedSummary, setBookedSummary] = useState([]);
  const [draftBusyDates, setDraftBusyDates] = useState(() => initialAvailability?.busyDates || []);
  const [todayStr, setTodayStr] = useState(() => initialAvailability?.today || getLocalTodayIso());

  const [loading, setLoading] = useState(!initialAvailability);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  // Start calendar view on selectedDate's month (if valid future) or current month
  const [viewCursor, setViewCursor] = useState(() => {
    const base =
      selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)
        ? selectedDate
        : initialAvailability?.today || getLocalTodayIso();
    const [y, m] = base.split("-").map(Number);
    return { year: y, month: m - 1 };
  });

  const fetchAvailability = useCallback(
    async ({ silent = false } = {}) => {
      if (!resolvedEndpoint) return;
      if (!silent) setLoading(true);
      setError("");
      try {
        const { data: res } = await api.get(resolvedEndpoint);
        if (res?.ok && res.data) {
          const nextBusy = Array.isArray(res.data.busyDates) ? res.data.busyDates : [];
          const nextBooked = Array.isArray(res.data.bookedDates) ? res.data.bookedDates : [];
          setBusyDates(nextBusy);
          setDraftBusyDates(nextBusy);
          setBookedDates(nextBooked);
          if (Array.isArray(res.data.bookedSummary)) {
            setBookedSummary(res.data.bookedSummary);
          }
          if (res.data.today) {
            setTodayStr(res.data.today);
          }
        }
      } catch (err) {
        setError(err?.response?.data?.error || t("musicCalendar.errors.loadFailed"));
      } finally {
        setLoading(false);
      }
    },
    [resolvedEndpoint, t]
  );

  useEffect(() => {
    fetchAvailability({ silent: Boolean(initialAvailability) });
  }, [fetchAvailability]);

  // Clear customer selection if the chosen date becomes busy or booked externally
  useEffect(() => {
    if (!isVendorMode && selectedDate) {
      if (busyDates.includes(selectedDate) || bookedDates.includes(selectedDate) || selectedDate < todayStr) {
        onSelectDate?.("");
      }
    }
  }, [isVendorMode, selectedDate, busyDates, bookedDates, todayStr, onSelectDate]);

  const activeBusySet = useMemo(
    () => new Set(isVendorMode ? draftBusyDates : busyDates),
    [isVendorMode, draftBusyDates, busyDates]
  );
  const bookedSet = useMemo(() => new Set(bookedDates), [bookedDates]);

  const savedBusyKey = useMemo(() => [...busyDates].sort().join(","), [busyDates]);
  const draftBusyKey = useMemo(() => [...draftBusyDates].sort().join(","), [draftBusyDates]);
  const hasUnsavedChanges = isVendorMode && savedBusyKey !== draftBusyKey;

  const minYearMonth = useMemo(() => {
    const [y, m] = todayStr.split("-").map(Number);
    return { year: y, month: m - 1 };
  }, [todayStr]);

  const canGoPrev =
    viewCursor.year > minYearMonth.year ||
    (viewCursor.year === minYearMonth.year && viewCursor.month > minYearMonth.month);

  const maxMonthsAhead = 18;
  const monthsOffsetFromMin =
    (viewCursor.year - minYearMonth.year) * 12 + (viewCursor.month - minYearMonth.month);
  const canGoNext = monthsOffsetFromMin < maxMonthsAhead;

  const goPrevMonth = () => {
    if (!canGoPrev) return;
    setViewCursor((prev) =>
      prev.month === 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: prev.month - 1 }
    );
  };

  const goNextMonth = () => {
    if (!canGoNext) return;
    setViewCursor((prev) =>
      prev.month === 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: prev.month + 1 }
    );
  };

  const monthCells = useMemo(
    () => buildMonthCells(viewCursor.year, viewCursor.month),
    [viewCursor.year, viewCursor.month]
  );

  const handleDateClick = (cell) => {
    if (!cell) return;
    const { iso } = cell;
    if (iso < todayStr) return;
    if (bookedSet.has(iso)) return;

    if (isVendorMode) {
      setSaveMessage("");
      setDraftBusyDates((prev) => {
        const next = new Set(prev);
        if (next.has(iso)) next.delete(iso);
        else next.add(iso);
        return Array.from(next).sort();
      });
    } else {
      setError("");
      onSelectDate?.(selectedDate === iso ? "" : iso);
    }
  };

  const markMonthWeekendsBusy = () => {
    if (!isVendorMode) return;
    setSaveMessage("");
    setDraftBusyDates((prev) => {
      const next = new Set(prev);
      for (const cell of monthCells) {
        if (!cell) continue;
        if (cell.iso >= todayStr && !bookedSet.has(cell.iso) && (cell.weekday === 0 || cell.weekday === 6)) {
          next.add(cell.iso);
        }
      }
      return Array.from(next).sort();
    });
  };

  const clearMonthBusy = () => {
    if (!isVendorMode) return;
    setSaveMessage("");
    const monthPrefix = `${viewCursor.year}-${pad2(viewCursor.month + 1)}-`;
    setDraftBusyDates((prev) => prev.filter((d) => !d.startsWith(monthPrefix)));
  };

  const handleSaveSchedule = async () => {
    if (!isVendorMode || !resolvedEndpoint) return;
    setSaving(true);
    setError("");
    setSaveMessage("");
    try {
      const { data: res } = await api.put(resolvedEndpoint, {
        busyDates: draftBusyDates,
      });
      if (!res?.ok) throw new Error(res?.error || t("musicCalendar.errors.updateFailed"));
      const savedBusy = res.data?.busyDates || [];
      const savedBooked = res.data?.bookedDates || [];
      setBusyDates(savedBusy);
      setDraftBusyDates(savedBusy);
      setBookedDates(savedBooked);
      setSaveMessage(t("musicCalendar.saveSuccess"));
      onScheduleSaved?.(res.data);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || t("musicCalendar.errors.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardDraft = () => {
    setDraftBusyDates(busyDates);
    setSaveMessage("");
    setError("");
  };

  return (
    <div
      className={`rounded-2xl border border-purple-200/80 bg-white shadow-xs ${
        compact ? "p-3.5 sm:p-4 space-y-3" : "p-4 sm:p-5 space-y-4"
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-purple-100">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <CalendarIcon className="w-4 h-4" />
          </span>
          <div>
            <h3 className="font-serif text-base sm:text-lg font-bold text-ink leading-tight">
              {title || (isVendorMode ? t("musicCalendar.vendorTitle") : t("musicCalendar.customerTitle"))}
            </h3>
            <p className="text-[11px] sm:text-xs text-muted">
              {subtitle ||
                (isVendorMode
                  ? t("musicCalendar.vendorSubtitle")
                  : t("musicCalendar.customerSubtitle"))}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchAvailability({ silent: false })}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-purple-200 bg-purple-50/70 hover:bg-purple-100 text-[11px] font-semibold text-purple-800 cursor-pointer disabled:opacity-50"
          title={t("musicCalendar.refreshTitle")}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>{t("musicCalendar.refresh")}</span>
        </button>
      </div>

      {/* Month Switcher + Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center justify-between sm:justify-start gap-2">
          <button
            type="button"
            onClick={goPrevMonth}
            disabled={!canGoPrev}
            aria-label={t("musicCalendar.prevMonthAria")}
            className="w-8 h-8 rounded-lg border border-purple-200 bg-white hover:bg-purple-50 flex items-center justify-center text-ink disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="min-w-[140px] text-center font-serif font-bold text-sm sm:text-base text-ink">
            {monthNames[viewCursor.month]} {viewCursor.year}
          </span>

          <button
            type="button"
            onClick={goNextMonth}
            disabled={!canGoNext}
            aria-label={t("musicCalendar.nextMonthAria")}
            className="w-8 h-8 rounded-lg border border-purple-200 bg-white hover:bg-purple-50 flex items-center justify-center text-ink disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Status Legend */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1 text-emerald-700">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-100 border border-emerald-400" />
            {t("musicCalendar.legend.available")}
          </span>
          <span className="inline-flex items-center gap-1 text-amber-800">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-100 border border-amber-400" />
            {t("musicCalendar.legend.busy")}
          </span>
          <span className="inline-flex items-center gap-1 text-rose-700">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-100 border border-rose-400" />
            {t("musicCalendar.legend.booked")}
          </span>
          {!isVendorMode && (
            <span className="inline-flex items-center gap-1 text-purple-800">
              <span className="w-2.5 h-2.5 rounded-sm bg-purple-600" />
              {t("musicCalendar.legend.selected")}
            </span>
          )}
        </div>
      </div>

      {/* Vendor Quick Helpers */}
      {isVendorMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-purple-50/50 border border-purple-100 text-xs">
          <span className="text-muted font-medium">
            {t("musicCalendar.quickActionsLabel", { month: monthNames[viewCursor.month] })}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={markMonthWeekendsBusy}
              className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-semibold cursor-pointer"
            >
              {t("musicCalendar.markWeekendsBusy")}
            </button>
            <button
              type="button"
              onClick={clearMonthBusy}
              className="px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold cursor-pointer"
            >
              {t("musicCalendar.setMonthAvailable")}
            </button>
          </div>
        </div>
      )}

      {/* Calendar Grid */}
      {loading ? (
        <div className="py-10 text-center text-xs text-muted">
          <div className="inline-block w-6 h-6 border-2 border-purple-200 border-t-purple-600 rounded-full animate-spin mb-2" />
          <p>{t("musicCalendar.loadingSchedule")}</p>
        </div>
      ) : (
        <div>
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 mb-1.5">
            {weekdays.map((wd, wdIdx) => (
              <div
                key={wdIdx}
                className="text-center text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-muted py-1"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {monthCells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="h-10 sm:h-12" />;
              }

              const { day, iso } = cell;
              const isPast = iso < todayStr;
              const isBooked = bookedSet.has(iso);
              const isBusy = !isBooked && activeBusySet.has(iso);
              const isSelected = !isVendorMode && selectedDate === iso;
              const isDisabled = isPast || isBooked || (!isVendorMode && isBusy);

              let cellStyle =
                "bg-emerald-50/60 hover:bg-emerald-100/80 text-emerald-950 border-emerald-200 hover:border-emerald-400 cursor-pointer";
              let statusLabel = t("musicCalendar.cellStatus.available");

              if (isPast) {
                cellStyle =
                  "bg-stone-50 text-stone-300 border-stone-100 cursor-not-allowed";
                statusLabel = "";
              } else if (isBooked) {
                cellStyle =
                  "bg-rose-50 text-rose-700 border-rose-200 cursor-not-allowed";
                statusLabel = t("musicCalendar.cellStatus.booked");
              } else if (isBusy) {
                cellStyle = isVendorMode
                  ? "bg-amber-100/90 hover:bg-amber-200/80 text-amber-950 border-amber-300 cursor-pointer"
                  : "bg-amber-50/80 text-amber-700/70 border-amber-200/80 cursor-not-allowed line-through";
                statusLabel = t("musicCalendar.cellStatus.busy");
              } else if (isSelected) {
                cellStyle =
                  "bg-purple-600 text-white border-purple-700 ring-2 ring-purple-300 shadow-sm cursor-pointer";
                statusLabel = t("musicCalendar.cellStatus.picked");
              }

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => handleDateClick(cell)}
                  title={
                    isPast
                      ? t("musicCalendar.cellTitle.past")
                      : isBooked
                      ? t("musicCalendar.cellTitle.booked")
                      : isBusy
                      ? isVendorMode
                        ? t("musicCalendar.cellTitle.busyVendor")
                        : t("musicCalendar.cellTitle.busyCustomer")
                      : isVendorMode
                      ? t("musicCalendar.cellTitle.availableVendor")
                      : t("musicCalendar.cellTitle.availableCustomer")
                  }
                  className={`h-10 sm:h-12 rounded-xl border flex flex-col items-center justify-center transition-all select-none ${cellStyle}`}
                >
                  <span className="text-xs sm:text-sm font-bold leading-none tabular-nums">
                    {day}
                  </span>
                  {statusLabel && (
                    <span className="text-[9px] font-semibold leading-none mt-1 flex items-center gap-0.5">
                      {isBooked && <Lock className="w-2.5 h-2.5" />}
                      {statusLabel}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Feedback & Status Footer */}
      {error && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          {error}
        </div>
      )}

      {saveMessage && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{saveMessage}</span>
        </div>
      )}

      {!isVendorMode && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
            selectedDate
              ? "bg-purple-50 border-purple-200 text-purple-900"
              : "bg-surface border-brand-100 text-muted"
          }`}
        >
          {selectedDate ? (
            <>
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {t("musicCalendar.selectedDatePrefix")}{" "}
                  <b className="text-ink">{formatReadableDate(selectedDate, dateLocale)}</b>{" "}
                  <span className="text-emerald-700">{t("musicCalendar.availableTag")}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSelectDate?.("")}
                className="text-[11px] font-bold text-purple-700 hover:underline cursor-pointer shrink-0"
              >
                {t("musicCalendar.clear")}
              </button>
            </>
          ) : (
            <span>{t("musicCalendar.pickPrompt")}</span>
          )}
        </div>
      )}

      {isVendorMode && (
        <div className="space-y-3 pt-1">
          {bookedSummary.length > 0 && (
            <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-100 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-rose-900 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>{t("musicCalendar.confirmedBookingsTitle", { count: bookedSummary.length })}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {bookedSummary.map((b, i) => (
                  <span
                    key={`${b.date}-${i}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-[11px] font-semibold text-rose-900"
                  >
                    <span>{formatReadableDate(b.date, dateLocale)}</span>
                    {b.packageName && <span className="text-muted">· {b.packageName}</span>}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-purple-100">
            <span className="text-xs text-muted font-medium">
              {hasUnsavedChanges
                ? t("musicCalendar.unsavedChanges")
                : draftBusyDates.length === 1
                ? t("musicCalendar.summarySingleBusy", {
                    busyCount: draftBusyDates.length,
                    bookedCount: bookedDates.length,
                  })
                : t("musicCalendar.summaryPluralBusy", {
                    busyCount: draftBusyDates.length,
                    bookedCount: bookedDates.length,
                  })}
            </span>

            <div className="flex items-center gap-2">
              {hasUnsavedChanges && (
                <button
                  type="button"
                  onClick={handleDiscardDraft}
                  disabled={saving}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-line bg-white hover:bg-gray-50 text-xs font-semibold text-ink cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t("musicCalendar.reset")}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSaveSchedule}
                disabled={saving || !hasUnsavedChanges}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? t("musicCalendar.saving") : t("musicCalendar.saveSchedule")}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
