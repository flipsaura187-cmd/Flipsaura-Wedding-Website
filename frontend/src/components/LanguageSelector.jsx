import React, { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Globe, Check, ChevronDown } from "lucide-react";
import {
  SUPPORTED_LANGUAGES,
  changeAppLanguage,
  normalizeLanguage,
} from "@/i18n";

export default function LanguageSelector({ variant = "navbar", className = "" }) {
  const { i18n, t } = useTranslation("common");
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const currentCode = normalizeLanguage(i18n.resolvedLanguage || i18n.language);
  const currentLang =
    SUPPORTED_LANGUAGES.find((l) => l.code === currentCode) ||
    SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const handleSelect = (code) => {
    changeAppLanguage(code);
    setOpen(false);
  };

  if (variant === "mobile-segmented") {
    return (
      <div
        className={`flex items-center justify-between gap-2 p-2 rounded-xl bg-brand-50/60 border border-brand-100 ${className}`}
        role="group"
        aria-label={t("language.selectorLabel")}
      >
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink/80 pl-1">
          <Globe className="w-3.5 h-3.5 text-brand-600" aria-hidden="true" />
          {t("language.label")}
        </span>
        <div className="inline-flex rounded-lg bg-white p-0.5 border border-line shadow-2xs">
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = lang.code === currentCode;
            return (
              <button
                key={lang.code}
                type="button"
                data-testid={`lang-option-mobile-${lang.code}`}
                aria-pressed={active}
                onClick={() => handleSelect(lang.code)}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-brand-600 text-white shadow-2xs"
                    : "text-ink/80 hover:text-brand-600"
                }`}
              >
                {lang.nativeLabel}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`relative flex-shrink-0 ${className}`}>
      <button
        type="button"
        data-testid="language-selector-trigger"
        aria-label={t("language.selectorLabel")}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
          open
            ? "border-brand-300 bg-brand-50 text-brand-700"
            : "border-line bg-white text-ink/85 hover:border-brand-300 hover:text-brand-600 hover:bg-brand-50/40"
        }`}
      >
        <Globe className="w-3.5 h-3.5 text-brand-600 flex-shrink-0" aria-hidden="true" />
        <span>{variant === "compact" ? currentLang.shortLabel : currentLang.nativeLabel}</span>
        <ChevronDown
          className={`w-3 h-3 text-muted transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t("language.selectorLabel")}
          className="absolute right-0 top-full mt-2 w-36 bg-white rounded-2xl border border-line shadow-xl py-1.5 z-50"
        >
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = lang.code === currentCode;
            return (
              <button
                key={lang.code}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                data-testid={`lang-option-${lang.code}`}
                onClick={() => handleSelect(lang.code)}
                className={`w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-brand-50 text-brand-700 font-semibold"
                    : "text-ink/85 hover:bg-brand-50/50 hover:text-brand-600"
                }`}
              >
                <span>{lang.nativeLabel}</span>
                {active && <Check className="w-3.5 h-3.5 text-brand-600" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
