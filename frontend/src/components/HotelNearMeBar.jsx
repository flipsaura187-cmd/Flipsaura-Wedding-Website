"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, MapPin, Navigation, Search, X } from "lucide-react";
import api from "@/api/axios";

function cleanClientLocation(str) {
  return String(str || "")
    .replace(/\b(district|division|tehsil|tahsil|taluka|subdistrict)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function clientReverseGeocodeFallback(lat, lng) {
  try {
    const resp = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
        lat
      )}&longitude=${encodeURIComponent(lng)}&localityLanguage=en`
    );
    if (!resp.ok) return null;
    const data = await resp.json();
    const city = cleanClientLocation(data?.city || data?.principalSubdivision || "");
    let locality = cleanClientLocation(data?.locality || "");
    if (locality && city && locality.toLowerCase() === city.toLowerCase()) {
      locality = "";
    }
    if (city || locality) return { city, locality };
  } catch {
    // Ignore client network failures
  }
  return null;
}

export default function HotelNearMeBar({
  activeCity = "",
  activeLocality = "",
  nearMeMeta = null,
  totalCount = 0,
  loading = false,
  availableDistricts = [],
  autoTrigger = false,
  manualOpenSignal = 0,
  onApplyNearMe,
  onClearNearMe,
}) {
  const { t } = useTranslation("listings");
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState("");
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualCity, setManualCity] = useState(activeCity || "");
  const [manualLocality, setManualLocality] = useState(activeLocality || "");
  const didAutoRunRef = useRef(false);

  useEffect(() => {
    setManualCity(activeCity || "");
    setManualLocality(activeLocality || "");
  }, [activeCity, activeLocality]);

  useEffect(() => {
    if (manualOpenSignal > 0) {
      setShowManualInput(true);
    }
  }, [manualOpenSignal]);

  const handleFindNearMe = useCallback(() => {
    setGeoError("");

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError(t("hotelsNearMe.geoUnsupported"));
      setShowManualInput(true);
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos?.coords?.latitude;
        const lng = pos?.coords?.longitude;
        let detected = null;

        try {
          const { data: res } = await api.get("/api/items/reverse-geocode", {
            params: { lat, lng },
          });
          if (res?.ok && (res.data?.city || res.data?.locality)) {
            detected = {
              city: res.data.city || "",
              locality: res.data.locality || "",
            };
          }
        } catch {
          // Try client fallback below
        }

        if (!detected) {
          detected = await clientReverseGeocodeFallback(lat, lng);
        }

        setLocating(false);

        if (!detected || (!detected.city && !detected.locality)) {
          setGeoError(t("hotelsNearMe.reverseGeocodeFailed"));
          setShowManualInput(true);
          return;
        }

        setShowManualInput(false);
        setManualCity(detected.city);
        setManualLocality(detected.locality);
        onApplyNearMe?.({
          nearCity: detected.city,
          nearLocality: detected.locality,
        });
      },
      (err) => {
        setLocating(false);
        if (err?.code === 1) {
          setGeoError(t("hotelsNearMe.permissionDenied"));
        } else {
          setGeoError(t("hotelsNearMe.locationUnavailable"));
        }
        setShowManualInput(true);
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000,
      }
    );
  }, [onApplyNearMe, t]);

  useEffect(() => {
    if (autoTrigger && !didAutoRunRef.current && !activeCity && !activeLocality) {
      didAutoRunRef.current = true;
      handleFindNearMe();
    }
  }, [autoTrigger, activeCity, activeLocality, handleFindNearMe]);

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const cleanCity = cleanClientLocation(manualCity);
    const cleanLoc = cleanClientLocation(manualLocality);
    if (!cleanCity && !cleanLoc) {
      setGeoError(t("hotelsNearMe.enterCityPrompt"));
      return;
    }
    setGeoError("");
    setShowManualInput(false);
    onApplyNearMe?.({ nearCity: cleanCity, nearLocality: cleanLoc });
  };

  const hasActiveNearMe = Boolean(activeCity || activeLocality);
  const locationLabel = [activeLocality, activeCity].filter(Boolean).join(", ");

  return (
    <div className="mb-4 sm:mb-5 space-y-2.5">
      {/* Primary Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-brand-200/80 bg-gradient-to-r from-brand-50 via-white to-emerald-50/40 p-3 sm:px-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleFindNearMe}
            disabled={locating}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 text-white text-xs sm:text-sm font-bold shadow-sm transition-all disabled:opacity-60 cursor-pointer"
          >
            {locating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <MapPin className="w-4 h-4" />
            )}
            <span>
              {locating ? t("hotelsNearMe.detectingBtn") : t("hotelsNearMe.buttonLabel")}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowManualInput((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-brand-200 bg-white hover:bg-brand-50 text-ink text-xs font-semibold transition cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5 text-brand-600" />
            <span>
              {showManualInput
                ? t("hotelsNearMe.hideCityPicker")
                : hasActiveNearMe
                ? t("hotelsNearMe.changeCity")
                : t("hotelsNearMe.selectCityManually")}
            </span>
          </button>
        </div>

        {hasActiveNearMe && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              <MapPin className="w-3.5 h-3.5 text-emerald-600" />
              <span>{t("hotelsNearMe.nearBadge", { location: locationLabel })}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setGeoError("");
                setShowManualInput(false);
                onClearNearMe?.();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-gray-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-xs font-semibold text-gray-600 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t("hotelsNearMe.clearBtn")}</span>
            </button>
          </div>
        )}
      </div>

      {/* Location Match Info / Fallback Notice */}
      {hasActiveNearMe && !loading && totalCount > 0 && nearMeMeta && (
        <div
          className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex flex-wrap items-center gap-2 ${
            nearMeMeta.cityFallbackUsed
              ? "bg-amber-50/80 border-amber-200 text-amber-900"
              : "bg-emerald-50/70 border-emerald-200 text-emerald-900"
          }`}
        >
          {nearMeMeta.cityFallbackUsed ? (
            <span>
              ℹ️ {t("hotelsNearMe.cityFallbackNotice", {
                locality: activeLocality,
                city: activeCity,
                count: totalCount,
              })}
            </span>
          ) : nearMeMeta.localityMatchesCount > 0 && activeLocality ? (
            <span>
              ✨ {t("hotelsNearMe.localityPrioritizedNotice", {
                localityCount: nearMeMeta.localityMatchesCount,
                locality: activeLocality,
                city: activeCity,
              })}
            </span>
          ) : (
            <span>
              ✓ {t("hotelsNearMe.cityMatchedNotice", {
                city: activeCity || activeLocality,
                count: totalCount,
              })}
            </span>
          )}
        </div>
      )}

      {/* Geolocation Denied / Unavailable + Manual City Selector */}
      {(geoError || showManualInput) && (
        <div className="p-3.5 sm:p-4 rounded-2xl border border-amber-200 bg-amber-50/60 space-y-3">
          {geoError && (
            <div className="text-xs font-semibold text-amber-900 flex items-start gap-2">
              <span>📍</span>
              <span>{geoError}</span>
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-5">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-ink/70 mb-1">
                {t("hotelsNearMe.manualCityLabel")}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  list="hotels-near-me-cities"
                  value={manualCity}
                  onChange={(e) => setManualCity(e.target.value)}
                  placeholder={t("hotelsNearMe.manualCityPlaceholder")}
                  className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-white text-ink text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                <datalist id="hotels-near-me-cities">
                  {availableDistricts.map((d) => (
                    <option key={d.name} value={d.name} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-ink/70 mb-1">
                {t("hotelsNearMe.manualLocalityLabel")}
              </label>
              <input
                type="text"
                value={manualLocality}
                onChange={(e) => setManualLocality(e.target.value)}
                placeholder={t("hotelsNearMe.manualLocalityPlaceholder")}
                className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-white text-ink text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div className="sm:col-span-3 flex gap-2">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{t("hotelsNearMe.findHotelsBtn")}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
