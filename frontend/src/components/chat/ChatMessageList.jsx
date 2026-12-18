import React, { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { CheckSquare, ExternalLink, RefreshCw, Sparkles } from "lucide-react";
import Link from "@/compat/Link";
import ChatVendorCard from "./ChatVendorCard";
import ChatBudgetBreakdown from "./ChatBudgetBreakdown";
import ChatComparisonCard from "./ChatComparisonCard";

export default function ChatMessageList({
  messages = [],
  loading = false,
  error = "",
  onRetry,
  onSelectStarter,
  selectedCompareKeys = [],
  onToggleCompare,
  onOpenEnquiry,
  onVendorClick,
}) {
  const { t } = useTranslation("common");
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, loading, error]);

  const starterPrompts = [
    t("aiChat.starterPrompts.searchPhoto"),
    t("aiChat.starterPrompts.budgetPlan"),
    t("aiChat.starterPrompts.bestMakeup"),
    t("aiChat.starterPrompts.howItWorks"),
  ];

  return (
    <div
      data-testid="chat-message-list"
      className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 sm:p-4 space-y-3 bg-surface/60"
    >
      {/* Welcome Card when conversation starts */}
      {messages.length === 0 && !loading && (
        <div
          data-testid="chat-welcome-card"
          className="rounded-2xl border border-brand-200/80 bg-white p-4 shadow-xs space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-brand-50 border border-brand-200 flex items-center justify-center text-wine shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h4 className="font-serif font-bold text-sm text-ink">
                {t("aiChat.welcomeTitle")}
              </h4>
              <p className="mt-1 text-xs text-muted leading-relaxed">
                {t("aiChat.welcomeSubtitle")}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            {starterPrompts.map((promptText) => (
              <button
                key={promptText}
                type="button"
                data-testid="chat-starter-prompt"
                onClick={() => onSelectStarter?.(promptText)}
                className="w-full text-left rounded-xl border border-brand-100 bg-surface hover:bg-brand-50 hover:border-brand-300 px-3 py-2 text-xs font-medium text-ink transition-colors"
              >
                {promptText}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Conversational Thread */}
      {messages.map((msg, idx) => {
        const isUser = msg.role === "user";
        return (
          <div
            key={msg.id || idx}
            className={`flex flex-col gap-2 ${isUser ? "items-end" : "items-start"}`}
          >
            <div
              data-testid={isUser ? "chat-msg-user" : "chat-msg-assistant"}
              className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed break-words shadow-xs ${
                isUser
                  ? "bg-wine text-white rounded-br-sm"
                  : "bg-white border border-brand-100 text-ink rounded-bl-sm"
              }`}
            >
              {msg.text}
            </div>

            {/* Verified FAQ Related Links */}
            {!isUser && Array.isArray(msg.faq?.relatedRoutes) && msg.faq.relatedRoutes.length > 0 && (
              <div className="w-full flex flex-wrap gap-1.5">
                {msg.faq.relatedRoutes.map((route) => (
                  <Link
                    key={route.path}
                    href={route.path}
                    className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-wine hover:bg-brand-50"
                  >
                    <span>{route.label}</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                ))}
              </div>
            )}

            {/* Structured Vendor Cards */}
            {!isUser && Array.isArray(msg.vendors) && msg.vendors.length > 0 && (
              <div className="w-full space-y-2">
                {msg.vendors.map((vendor) => {
                  const key = `${vendor.source || "item"}:${vendor.id}`;
                  return (
                    <ChatVendorCard
                      key={key}
                      vendor={vendor}
                      isSelectedForCompare={selectedCompareKeys.includes(key)}
                      onToggleCompare={onToggleCompare}
                      onOpenEnquiry={onOpenEnquiry}
                      onVendorClick={onVendorClick}
                    />
                  );
                })}
              </div>
            )}

            {/* Side-by-Side Vendor Comparison */}
            {!isUser && msg.comparison && (
              <div className="w-full">
                <ChatComparisonCard
                  comparison={msg.comparison}
                  onOpenEnquiry={onOpenEnquiry}
                  onVendorClick={onVendorClick}
                />
              </div>
            )}

            {/* Budget Allocation Breakdown */}
            {!isUser && msg.budgetBreakdown && (
              <div className="w-full">
                <ChatBudgetBreakdown
                  budgetBreakdown={msg.budgetBreakdown}
                  onVendorClick={onVendorClick}
                />
              </div>
            )}

            {/* Event Checklist */}
            {!isUser && Array.isArray(msg.checklist) && msg.checklist.length > 0 && (
              <div
                data-testid="chat-checklist"
                className="w-full rounded-xl border border-brand-100 bg-white p-3 space-y-2 shadow-xs"
              >
                <div className="flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4 text-wine shrink-0" />
                  <h4 className="font-serif font-bold text-xs sm:text-sm text-ink">
                    {t("aiChat.checklistTitle")}
                  </h4>
                </div>
                <ol className="space-y-1.5">
                  {msg.checklist.map((step) => (
                    <li
                      key={step.stepNumber}
                      className="flex items-center justify-between gap-2 text-[11px] border-b border-stone-100 last:border-b-0 pb-1.5 last:pb-0"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-ink">
                          {step.stepNumber}. {step.title}
                        </span>
                        {step.recommendedTiming && (
                          <span className="block text-[10px] text-muted">
                            {step.recommendedTiming}
                          </span>
                        )}
                      </div>
                      <Link
                        href={step.exploreRoute || "/venues"}
                        className="shrink-0 inline-flex items-center gap-0.5 text-[10px] font-semibold text-wine hover:underline"
                      >
                        <span>{t("aiChat.exploreLink")}</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        );
      })}

      {/* Typing / Loading Indicator */}
      {loading && (
        <div
          data-testid="chat-typing-indicator"
          className="flex items-center gap-2 rounded-2xl rounded-bl-sm bg-white border border-brand-100 px-3.5 py-2.5 text-xs text-muted max-w-[85%] shadow-xs"
        >
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-wine animate-bounce [animation-delay:0ms]" />
            <span className="w-1.5 h-1.5 rounded-full bg-wine animate-bounce [animation-delay:150ms]" />
            <span className="w-1.5 h-1.5 rounded-full bg-wine animate-bounce [animation-delay:300ms]" />
          </span>
          <span>{t("aiChat.typingText")}</span>
        </div>
      )}

      {/* Error + Retry State */}
      {error && (
        <div
          data-testid="chat-error-banner"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800 flex items-center justify-between gap-2"
        >
          <span className="min-w-0 break-words">{error}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 rounded-lg bg-white border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 shrink-0"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{t("aiChat.retryBtn")}</span>
            </button>
          )}
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
