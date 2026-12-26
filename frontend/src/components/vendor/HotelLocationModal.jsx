"use client";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

const SERVICE_RADIUS_OPTIONS = ["5 km", "10 km", "20 km", "30 km", "50 km+", "Pan City"];

const COMMON_CITIES = [
  "Daudnagar",
  "Aurangabad",
  "Patna",
  "Gaya",
  "Dehri on Sone",
  "Sasaram",
  "Jamshedpur",
  "Ranchi",
  "Bodh Gaya",
  "Muzaffarpur",
  "Bhagalpur",
  "Darbhanga",
  "Varanasi",
  "Kolkata",
  "Delhi NCR",
];

function parseCityEntries(cityStr, stateStr, localitiesStr, radiusStr) {
  const parts = String(cityStr || "")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);
  return parts.map((cityName) => ({
    state: String(stateStr || "").trim() || "Bihar",
    city: cityName,
    localities: String(localitiesStr || "").trim(),
    serviceRadius: radiusStr || "",
  }));
}

function mergeLocations(existing, incoming) {
  const next = [...existing];
  for (const entry of incoming) {
    const cityKey = entry.city.toLowerCase();
    const stateKey = entry.state.toLowerCase();
    const idx = next.findIndex(
      (item) => item.city.toLowerCase() === cityKey && item.state.toLowerCase() === stateKey
    );
    if (idx >= 0) {
      next[idx] = {
        ...next[idx],
        localities: entry.localities || next[idx].localities,
        serviceRadius: entry.serviceRadius || next[idx].serviceRadius,
      };
    } else {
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
    serviceRadius: "",
  });

  const [confirmedLocations, setConfirmedLocations] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      setLocForm({
        state: defaultState || "Bihar",
        city: "",
        localities: "",
        serviceRadius: "",
      });
      setConfirmedLocations([]);
      setError("");
    }
  }, [isOpen, defaultState, defaultCity]);

  if (!isOpen) return null;

  const handleAddLocation = () => {
    const entries = parseCityEntries(
      locForm.city,
      locForm.state,
      locForm.localities,
      locForm.serviceRadius
    );
    if (entries.length === 0) {
      setError(t("vendorComponents.hotelLocationModal.errors.cityRequired"));
      return;
    }
    setError("");
    setConfirmedLocations((prev) => mergeLocations(prev, entries));
    setLocForm((prev) => ({
      ...prev,
      city: "",
      localities: "",
    }));
  };

  const handleToggleQuickCity = (cityName) => {
    setError("");
    const currentState = locForm.state.trim() || "Bihar";
    const exists = confirmedLocations.some(
      (item) =>
        item.city.toLowerCase() === cityName.toLowerCase() &&
        item.state.toLowerCase() === currentState.toLowerCase()
    );
    if (exists) {
      setConfirmedLocations((prev) =>
        prev.filter(
          (item) =>
            !(
              item.city.toLowerCase() === cityName.toLowerCase() &&
              item.state.toLowerCase() === currentState.toLowerCase()
            )
        )
      );
      return;
    }
    setConfirmedLocations((prev) =>
      mergeLocations(prev, [
        {
          state: currentState,
          city: cityName,
          localities: "",
          serviceRadius: locForm.serviceRadius || "",
        },
      ])
    );
  };

  const handleRemoveLocation = (idxToRemove) => {
    setConfirmedLocations((prev) => prev.filter((_, idx) => idx !== idxToRemove));
  };

  const handleContinue = () => {
    setError("");
    const pendingEntries = parseCityEntries(
      locForm.city,
      locForm.state,
      locForm.localities,
      locForm.serviceRadius
    );
    const combined = mergeLocations(confirmedLocations, pendingEntries);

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
                <input
                  type="text"
                  list="hotel-location-cities"
                  value={locForm.city}
                  onChange={(e) => setLocForm((f) => ({ ...f, city: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddLocation();
                    }
                  }}
                  placeholder={t("vendorComponents.hotelLocationModal.cityPlaceholder")}
                  className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <datalist id="hotel-location-cities">
                  {COMMON_CITIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* Quick-Select Popular Cities */}
            <div className="flex flex-wrap gap-1.5">
              {COMMON_CITIES.map((cityName) => {
                const isSelected = confirmedLocations.some(
                  (item) => item.city.toLowerCase() === cityName.toLowerCase()
                );
                return (
                  <button
                    key={cityName}
                    type="button"
                    onClick={() => handleToggleQuickCity(cityName)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-amber-500 text-white border-amber-600 shadow-2xs"
                        : "bg-white text-amber-900 border-amber-200 hover:bg-amber-100/70"
                    }`}
                  >
                    {isSelected ? `✓ ${cityName}` : `+ ${cityName}`}
                  </button>
                );
              })}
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

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                {t("vendorComponents.hotelLocationModal.radiusLabel")} <span className="text-gray-400">({t("vendorComponents.shared.optional")})</span>
              </label>
              <select
                value={locForm.serviceRadius}
                onChange={(e) => setLocForm((f) => ({ ...f, serviceRadius: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                <option value="">{t("vendorComponents.hotelLocationModal.selectRadius")}</option>
                {SERVICE_RADIUS_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r === "Pan City" ? t("vendorComponents.hotelLocationModal.panCity") : r}
                  </option>
                ))}
              </select>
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
                      {loc.serviceRadius && (
                        <div className="text-xs text-amber-700">
                          {t("vendorComponents.hotelLocationModal.radiusShort")}: {loc.serviceRadius === "Pan City" ? t("vendorComponents.hotelLocationModal.panCity") : loc.serviceRadius}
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
