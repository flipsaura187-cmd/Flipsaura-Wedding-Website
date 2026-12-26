"use client";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus } from "lucide-react";

function buildLocationEntry(cityStr, stateStr, localitiesStr) {
  const cleanCity = String(cityStr || "").trim();
  if (!cleanCity) return null;
  return {
    state: String(stateStr || "").trim() || "Bihar",
    city: cleanCity,
    localities: String(localitiesStr || "").trim(),
  };
}

function mergeLocations(existing, incoming) {
  const next = [...existing];
  for (const entry of incoming) {
    if (!entry) continue;
    const isDuplicate = next.some(
      (item) =>
        item.state.toLowerCase() === entry.state.toLowerCase() &&
        item.city.toLowerCase() === entry.city.toLowerCase() &&
        item.localities.toLowerCase() === entry.localities.toLowerCase()
    );
    if (!isDuplicate) {
      next.push(entry);
    }
  }
  return next;
}

export default function HotelLocationModal({
  isOpen,
  onClose,
  onProceed,
  defaultState = "Bihar",
  defaultCity = "Daudnagar",
  icon = "🏨",
  title,
  subtitle,
  step1Label,
  step2Label,
  promptText,
  nextButtonLabel,
}) {
  const { t } = useTranslation("dashboard");
  const resolvedTitle = title ?? t("vendorComponents.hotelLocationModal.defaultTitle");
  const resolvedSubtitle = subtitle ?? t("vendorComponents.hotelLocationModal.defaultSubtitle");
  const resolvedStep1Label = step1Label ?? t("vendorComponents.hotelLocationModal.defaultStep1");
  const resolvedStep2Label = step2Label ?? t("vendorComponents.hotelLocationModal.defaultStep2");
  const resolvedPromptText = promptText ?? t("vendorComponents.hotelLocationModal.defaultPrompt");
  const resolvedNextButtonLabel = nextButtonLabel ?? t("vendorComponents.hotelLocationModal.defaultNextBtn");
  const [locForm, setLocForm] = useState({
    state: defaultState || "Bihar",
    city: "",
    localities: "",
  });

  const [confirmedLocations, setConfirmedLocations] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      setLocForm({
        state: defaultState || "Bihar",
        city: "",
        localities: "",
      });
      setConfirmedLocations([]);
      setError("");
    }
  }, [isOpen, defaultState, defaultCity]);

  if (!isOpen) return null;

  const handleAddLocation = () => {
    const entry = buildLocationEntry(
      locForm.city,
      locForm.state,
      locForm.localities
    );
    if (!entry) {
      setError(t("vendorComponents.hotelLocationModal.errors.cityRequired"));
      return;
    }
    setError("");
    setConfirmedLocations((prev) => mergeLocations(prev, [entry]));
    setLocForm((prev) => ({
      ...prev,
      city: "",
      localities: "",
    }));
  };

  const handleRemoveLocation = (idxToRemove) => {
    setConfirmedLocations((prev) => prev.filter((_, idx) => idx !== idxToRemove));
  };

  const handleContinue = () => {
    setError("");
    const pendingEntry = buildLocationEntry(
      locForm.city,
      locForm.state,
      locForm.localities
    );
    const combined = mergeLocations(
      confirmedLocations,
      pendingEntry ? [pendingEntry] : []
    );

    if (combined.length === 0) {
      setError(t("vendorComponents.hotelLocationModal.errors.cityDistrictRequired"));
      return;
    }

    const uniqueCities = Array.from(new Set(combined.map((l) => l.city).filter(Boolean)));
    const uniqueStates = Array.from(new Set(combined.map((l) => l.state).filter(Boolean)));
    const uniqueLocalities = Array.from(new Set(combined.map((l) => l.localities).filter(Boolean)));

    const targetLoc = {
      ...combined[0],
      state: uniqueStates.join(", ") || "Bihar",
      city: uniqueCities.join(", "),
      cities: uniqueCities,
      localities: uniqueLocalities.join(", "),
      locations: combined,
    };

    if (onProceed) {
      onProceed(targetLoc);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-xl border border-amber-200 my-auto overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-amber-100 bg-gradient-to-r from-amber-50 to-orange-50 relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 sm:top-5 right-4 sm:right-5 w-8 h-8 rounded-full bg-white/80 hover:bg-white text-gray-400 hover:text-gray-700 flex items-center justify-center text-lg transition-colors cursor-pointer shadow-2xs"
            title={t("admin.users.modal.closeBtn")}
          >
            ×
          </button>
          <div className="flex items-center gap-3">
            <span className="text-3xl sm:text-4xl">{icon}</span>
            <div>
              <h2 className="font-serif text-lg sm:text-xl font-bold text-amber-900">
                {resolvedTitle}
              </h2>
              <p className="text-xs text-amber-700 mt-0.5">
                {resolvedSubtitle}
              </p>
            </div>
          </div>

          {/* Stepper Pill */}
          <div className="flex items-center gap-2 mt-3 sm:mt-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-white/80 px-2.5 py-1 rounded-full border border-amber-200">
              <span className="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center text-[10px]">
                1
              </span>
              <span>{resolvedStep1Label}</span>
            </div>
            <span className="text-amber-400 text-xs">→</span>
            <div className="flex items-center gap-1.5 text-xs text-gray-400 px-2 py-1">
              <span className="w-5 h-5 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center text-[10px]">
                2
              </span>
              <span>{resolvedStep2Label}</span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="space-y-1">
            <p className="text-xs sm:text-sm text-gray-600">
              {resolvedPromptText}
            </p>
            <p className="text-[11px] text-amber-700 font-medium">
              {t("vendorComponents.hotelLocationModal.multiCityHint")}
            </p>
          </div>

          {/* Location Form Card */}
          <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50/50 space-y-3">
            <h4 className="text-sm font-semibold text-amber-900">{t("vendorComponents.hotelLocationModal.addLocationTitle")}</h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{t("vendorComponents.hotelLocationModal.stateLabel")}</label>
                <input
                  type="text"
                  value={locForm.state}
                  onChange={(e) => setLocForm((f) => ({ ...f, state: e.target.value }))}
                  placeholder={t("vendorComponents.hotelLocationModal.statePlaceholder")}
                  className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("vendorComponents.hotelLocationModal.cityLabel")} <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={locForm.city}
                    onChange={(e) => setLocForm((f) => ({ ...f, city: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddLocation();
                      }
                    }}
                    placeholder={t("vendorComponents.hotelLocationModal.cityPlaceholder")}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-amber-200 bg-white text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                  <button
                    type="button"
                    onClick={handleAddLocation}
                    title={t("vendorComponents.hotelLocationModal.addLocationTitle")}
                    aria-label={t("vendorComponents.hotelLocationModal.addLocationTitle")}
                    className="shrink-0 w-10 h-[38px] rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-95 text-white flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                {t("vendorComponents.hotelLocationModal.localitiesLabel")} <span className="text-gray-400">({t("vendorComponents.shared.optional")})</span>
              </label>
              <input
                type="text"
                value={locForm.localities}
                onChange={(e) => setLocForm((f) => ({ ...f, localities: e.target.value }))}
                placeholder={t("vendorComponents.hotelLocationModal.localitiesPlaceholder")}
                className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>

            <button
              type="button"
              onClick={handleAddLocation}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold transition-colors cursor-pointer shadow-2xs"
            >
              + {t("vendorComponents.hotelLocationModal.addLocationTitle")}
            </button>
          </div>

          {/* Confirmed Locations List */}
          {confirmedLocations.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-amber-900">
                {t("vendorComponents.hotelLocationModal.addedLocationsCount", { count: confirmedLocations.length })}
              </div>
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {confirmedLocations.map((loc, idx) => (
                  <div
                    key={`${loc.city}-${loc.state}-${idx}`}
                    className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-start justify-between gap-3 animate-in fade-in"
                  >
                    <div className="text-sm text-amber-950 min-w-0">
                      <div className="font-bold flex items-center gap-1.5 flex-wrap">
                        <span>📍</span>
                        <span>{loc.city}</span>
                        {loc.state && (
                          <span className="font-normal text-amber-700">— {loc.state}</span>
                        )}
                      </div>
                      {loc.localities && (
                        <div className="text-xs text-amber-800 mt-0.5 truncate">
                          {t("vendorComponents.hotelLocationModal.areasLabel")}: {loc.localities}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveLocation(idx)}
                      className="text-amber-600 hover:text-rose-600 text-lg font-bold leading-none cursor-pointer shrink-0"
                      title={t("vendorComponents.hotelLocationModal.removeLocation")}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-600 text-sm font-medium transition-colors cursor-pointer"
            >
              {t("admin.common.cancel")}
            </button>

            <button
              type="button"
              onClick={handleContinue}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-[0.98] text-white text-sm font-semibold transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
            >
              <span>{resolvedNextButtonLabel}</span>
              <span>→</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
