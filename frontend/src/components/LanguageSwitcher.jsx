import { useTranslation } from "react-i18next";

export default function LanguageSwitcher({ className = "" }) {
  const { i18n, t } = useTranslation();
  const language = i18n.resolvedLanguage === "hi" ? "hi" : "en";

  const changeLanguage = (event) => {
    const nextLanguage = event.target.value;
    i18n.changeLanguage(nextLanguage);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("beplanr-language", nextLanguage);
      document.documentElement.lang = nextLanguage;
    }
  };

  return (
    <label className={`inline-flex items-center gap-1.5 ${className}`}>
      <span className="sr-only">{t("common.language")}</span>
      <select
        aria-label={t("common.language")}
        value={language}
        onChange={changeLanguage}
        className="h-9 rounded-xl border border-line bg-white px-2 text-xs font-semibold text-ink outline-none transition-colors hover:border-brand-300 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 cursor-pointer"
      >
        <option value="en">English</option>
        <option value="hi">हिन्दी</option>
      </select>
    </label>
  );
}
