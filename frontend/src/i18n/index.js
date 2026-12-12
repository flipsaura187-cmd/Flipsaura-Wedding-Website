import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import en from "./locales/en";
import hi from "./locales/hi";

const savedLanguage =
  typeof window !== "undefined" ? window.localStorage.getItem("beplanr-language") : null;
const initialLanguage = ["en", "hi"].includes(savedLanguage) ? savedLanguage : "en";

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
  },
  lng: initialLanguage,
  fallbackLng: "en",
  supportedLngs: ["en", "hi"],
  interpolation: {
    escapeValue: false,
  },
  returnNull: false,
});

if (typeof document !== "undefined") {
  document.documentElement.lang = initialLanguage;
}

i18n.on("languageChanged", (language) => {
  if (typeof window !== "undefined") {
    window.localStorage.setItem("beplanr-language", language);
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = language;
  }
});

export default i18n;
