import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import enInvites from "./locales/en/invites.json";
import hiInvites from "./locales/hi/invites.json";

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
    common: {
      language: {
        label: "Language",
        selectorLabel: "Select language",
      },
    },
    invites: enInvites,
  },
  hi: {
    common: {
      language: {
        label: "भाषा",
        selectorLabel: "भाषा चुनें",
      },
    },
    invites: hiInvites,
  },
};

const initialLanguage = getStoredLanguage();

i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  fallbackLng: "en",
  supportedLngs: SUPPORTED_LANGUAGE_CODES,
  ns: ["invites", "common"],
  defaultNS: "invites",
  fallbackNS: "invites",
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
