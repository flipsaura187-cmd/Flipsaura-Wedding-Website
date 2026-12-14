import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import enCommon from "./locales/en/common.json";
import enHome from "./locales/en/home.json";
import enPages from "./locales/en/pages.json";
import enAuth from "./locales/en/auth.json";
import enMarketplace from "./locales/en/marketplace.json";
import enListings from "./locales/en/listings.json";
import enInvites from "./locales/en/invites.json";
import enDashboard from "./locales/en/dashboard.json";

import hiCommon from "./locales/hi/common.json";
import hiHome from "./locales/hi/home.json";
import hiPages from "./locales/hi/pages.json";
import hiAuth from "./locales/hi/auth.json";
import hiMarketplace from "./locales/hi/marketplace.json";
import hiListings from "./locales/hi/listings.json";
import hiInvites from "./locales/hi/invites.json";
import hiDashboard from "./locales/hi/dashboard.json";

export const LANGUAGE_STORAGE_KEY = "beplanr_language";

export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English", nativeLabel: "English", shortLabel: "EN" },
  { code: "hi", label: "Hindi", nativeLabel: "हिंदी", shortLabel: "हिंदी" },
];

export const SUPPORTED_LANGUAGE_CODES = SUPPORTED_LANGUAGES.map((l) => l.code);

export function normalizeLanguage(code) {
  if (!code || typeof code !== "string") return "en";
  const base = code.trim().toLowerCase().split("-")[0];
  return SUPPORTED_LANGUAGE_CODES.includes(base) ? base : "en";
}

export function getStoredLanguage() {
  try {
    if (typeof window === "undefined" || !window.localStorage) return "en";
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return normalizeLanguage(saved);
  } catch {
    return "en";
  }
}

export function saveStoredLanguage(code) {
  const safeCode = normalizeLanguage(code);
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, safeCode);
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
  return safeCode;
}

export function syncDocumentLanguage(code) {
  const safeCode = normalizeLanguage(code);
  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.lang = safeCode;
  }
}

export const resources = {
  en: {
    common: enCommon,
    home: enHome,
    pages: enPages,
    auth: enAuth,
    marketplace: enMarketplace,
    listings: enListings,
    invites: enInvites,
    dashboard: enDashboard,
  },
  hi: {
    common: hiCommon,
    home: hiHome,
    pages: hiPages,
    auth: hiAuth,
    marketplace: hiMarketplace,
    listings: hiListings,
    invites: hiInvites,
    dashboard: hiDashboard,
  },
};

const initialLanguage = getStoredLanguage();

i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  fallbackLng: "en",
  supportedLngs: SUPPORTED_LANGUAGE_CODES,
  ns: [
    "common",
    "home",
    "pages",
    "auth",
    "marketplace",
    "listings",
    "invites",
    "dashboard",
  ],
  defaultNS: "common",
  fallbackNS: "common",
  interpolation: {
    escapeValue: false,
  },
  react: {
    useSuspense: false,
  },
  returnNull: false,
  returnEmptyString: false,
});

syncDocumentLanguage(initialLanguage);

i18n.on("languageChanged", (lng) => {
  const safeCode = saveStoredLanguage(lng);
  syncDocumentLanguage(safeCode);
});

export function changeAppLanguage(code) {
  const safeCode = normalizeLanguage(code);
  saveStoredLanguage(safeCode);
  syncDocumentLanguage(safeCode);
  return i18n.changeLanguage(safeCode);
}

export default i18n;
