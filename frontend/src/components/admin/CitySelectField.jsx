"use client";
import React, { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

const CUSTOM_CITIES_STORAGE_KEY = "beplanr_custom_cities";

function loadStoredCustomCities() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_CITIES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.map((c) => String(c || "").trim()).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

function saveStoredCustomCities(cities) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CUSTOM_CITIES_STORAGE_KEY, JSON.stringify(cities));
  } catch {
    // Ignore storage quota / private-browsing errors
  }
}

/**
 * City dropdown with built-in "+ Add Custom City" support so admins/vendors
 * can pick from preset cities or add any new district/city on the spot.
 */
export default function CitySelectField({
  value = "",
  onChange,
  presetCities = [],
  label,
  required = true,
  focusRingClass = "border-fuchsia-200 focus:ring-fuchsia-500",
  buttonClass = "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200 hover:bg-fuchsia-100",
  addButtonClass = "bg-fuchsia-600 hover:bg-fuchsia-700 text-white",
  placeholder,
}) {
  const { t } = useTranslation("dashboard");
  const resolvedLabel = label ?? t("adminComponents.citySelect.defaultLabel");
  const resolvedPlaceholder = placeholder ?? t("adminComponents.citySelect.defaultPlaceholder");
  const [storedCustomCities, setStoredCustomCities] = useState(loadStoredCustomCities);
  const [isAddingCustom, setIsAddingCustom] = useState(false);
  const [customDraft, setCustomDraft] = useState("");
  const prevCityRef = useRef(value);

  const cityOptions = useMemo(() => {
    const seen = new Set();
    const list = [];
    const addUnique = (c) => {
      const clean = String(c || "").trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push(clean);
    };

    presetCities.forEach(addUnique);
    storedCustomCities.forEach(addUnique);
    if (!isAddingCustom && value) addUnique(value);
    return list;
  }, [presetCities, storedCustomCities, value, isAddingCustom]);

  const startCustomEntry = () => {
    prevCityRef.current = value;
    setCustomDraft("");
    setIsAddingCustom(true);
  };

  const cancelCustomEntry = () => {
    setIsAddingCustom(false);
    setCustomDraft("");
    if (prevCityRef.current && prevCityRef.current !== value) {
      onChange?.(prevCityRef.current);
    }
  };

  const commitCustomCity = () => {
    const clean = customDraft.trim();
    if (!clean) return;
    const exists = cityOptions.some((c) => c.toLowerCase() === clean.toLowerCase());
    if (!exists) {
      const nextCustom = Array.from(new Set([...storedCustomCities, clean]));
      setStoredCustomCities(nextCustom);
      saveStoredCustomCities(nextCustom);
    }
    onChange?.(clean);
    setIsAddingCustom(false);
    setCustomDraft("");
  };

  const handleSelectChange = (e) => {
    const selected = e.target.value;
    if (selected === "__custom__") {
      startCustomEntry();
      return;
    }
    onChange?.(selected);
  };

  const handleDraftChange = (e) => {
    const next = e.target.value;
    setCustomDraft(next);
    if (next.trim()) {
      onChange?.(next.trim());
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1">
        <label className="block text-xs font-semibold text-ink">
          {resolvedLabel} {required && <span className="text-rose-500">*</span>}
        </label>
        {!isAddingCustom && (
          <button
            type="button"
            onClick={startCustomEntry}
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border transition-colors cursor-pointer ${buttonClass}`}
          >
            {t("adminComponents.citySelect.addCityBtn")}
          </button>
        )}
      </div>

      {isAddingCustom ? (
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            autoFocus
            value={customDraft}
            onChange={handleDraftChange}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitCustomCity();
              } else if (e.key === "Escape") {
                e.preventDefault();
                cancelCustomEntry();
              }
            }}
            placeholder={resolvedPlaceholder}
            className={`flex-1 min-w-0 px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 text-xs sm:text-sm bg-white ${focusRingClass}`}
          />
          <button
            type="button"
            onClick={commitCustomCity}
            disabled={!customDraft.trim()}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${addButtonClass}`}
          >
            {t("adminComponents.citySelect.addBtn")}
          </button>
          <button
            type="button"
            onClick={cancelCustomEntry}
            className="px-2.5 py-2 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-600 cursor-pointer"
            title={t("adminComponents.citySelect.cancelTitle")}
          >
            ×
          </button>
        </div>
      ) : (
        <select
          value={value || cityOptions[0] || ""}
          onChange={handleSelectChange}
          className={`w-full px-3.5 py-2 rounded-xl border focus:outline-none focus:ring-2 text-xs sm:text-sm bg-white ${focusRingClass}`}
        >
          {cityOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
          <option value="__custom__">{t("adminComponents.citySelect.addCustomCityOption")}</option>
        </select>
      )}
    </div>
  );
}
