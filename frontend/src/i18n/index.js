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

export const LANGUAGE_STORAGE_KEY = "beplanr_language";

export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English", nativeLabel: "English", shortLabel: "EN" },
  { code: "hi", label: "Hindi", nativeLabel: "हिंदी", shortLabel: "हिंदी" },
];

export const SUPPORTED_LANGUAGE_CODES = SUPPORTED_LANGUAGES.map((l) => l.code);

const ALL_NAMESPACES = [
  "common",
  "home",
  "pages",
  "auth",
  "marketplace",
  "listings",
  "invites",
  "dashboard",
];

let hindiLoaded = false;
let hindiLoadPromise = null;

async function ensureLanguageLoaded(code) {
  const safeCode = normalizeLanguage(code);
  if (safeCode !== "hi" || hindiLoaded) return;
  if (!hindiLoadPromise) {
    hindiLoadPromise = Promise.all([
      import("./locales/hi/common.json"),
      import("./locales/hi/home.json"),
      import("./locales/hi/pages.json"),
      import("./locales/hi/auth.json"),
      import("./locales/hi/marketplace.json"),
      import("./locales/hi/listings.json"),
      import("./locales/hi/invites.json"),
      import("./locales/hi/dashboard.json"),
    ])
      .then(
        ([
          hiCommon,
          hiHome,
          hiPages,
          hiAuth,
          hiMarketplace,
          hiListings,
          hiInvites,
          hiDashboard,
        ]) => {
          const hiBundles = {
            common: hiCommon.default || hiCommon,
            home: hiHome.default || hiHome,
            pages: hiPages.default || hiPages,
            auth: hiAuth.default || hiAuth,
            marketplace: hiMarketplace.default || hiMarketplace,
            listings: hiListings.default || hiListings,
            invites: hiInvites.default || hiInvites,
            dashboard: hiDashboard.default || hiDashboard,
          };
          for (const [ns, bundle] of Object.entries(hiBundles)) {
            i18n.addResourceBundle("hi", ns, bundle, true, true);
          }
          hindiLoaded = true;
        }
      )
      .catch((err) => {
        hindiLoadPromise = null;
        throw err;
      });
  }
  await hindiLoadPromise;
}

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
};

const initialLanguage = getStoredLanguage();

i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage === "hi" ? "en" : initialLanguage,
  fallbackLng: "en",
  supportedLngs: SUPPORTED_LANGUAGE_CODES,
  ns: ALL_NAMESPACES,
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

if (initialLanguage === "hi") {
  ensureLanguageLoaded("hi")
    .then(() => i18n.changeLanguage("hi"))
    .catch(() => {});
}

i18n.on("languageChanged", (lng) => {
  const safeCode = saveStoredLanguage(lng);
  syncDocumentLanguage(safeCode);
});

export async function changeAppLanguage(code) {
  const safeCode = normalizeLanguage(code);
  if (safeCode === "hi") {
    await ensureLanguageLoaded("hi");
  }
  saveStoredLanguage(safeCode);
  syncDocumentLanguage(safeCode);
  return i18n.changeLanguage(safeCode);
}

export default i18n;
