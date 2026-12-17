import React from "react";
import { useTranslation } from "react-i18next";
import { Send } from "lucide-react";

export default function ChatInput({
  value,
  onChange,
  onSubmit,
  disabled = false,
  inputRef,
}) {
  const { t } = useTranslation("common");

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (disabled || !String(value || "").trim()) return;
    onSubmit?.();
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      className="p-2.5 sm:p-3 bg-white border-t border-brand-100 flex items-center gap-2"
    >
      <input
        ref={inputRef}
        type="text"
        maxLength={600}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={t("aiChat.inputPlaceholder")}
        aria-label={t("aiChat.inputAria")}
        data-testid="chat-input"
        className="min-w-0 flex-1 rounded-xl border border-brand-200 bg-surface px-3 py-2 text-xs sm:text-sm text-ink placeholder:text-muted/80 focus:outline-none focus:ring-2 focus:ring-wine/25 focus:border-wine disabled:opacity-60"
      />
      <button
        type="submit"
        disabled={disabled || !String(value || "").trim()}
        data-testid="chat-send-btn"
        className="inline-flex items-center justify-center gap-1 rounded-xl bg-wine px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
      >
        <Send className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">{t("aiChat.sendBtn")}</span>
      </button>
    </form>
  );
}
