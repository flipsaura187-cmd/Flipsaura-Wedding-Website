import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePathname } from "@/compat/navigation";
import {
  GitCompareArrows,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  clearAiConversation,
  clearStoredGuestToken,
  compareAiVendors,
  fetchAiConversation,
  sendAiMessage,
  trackAiAnalytics,
} from "@/api/aiAssistant";
import ChatMessageList from "./ChatMessageList";
import ChatQuickReplies from "./ChatQuickReplies";
import ChatInput from "./ChatInput";
import ChatEnquiryModal from "./ChatEnquiryModal";

const HIDDEN_ROUTE_PREFIXES = [
  "/i/",
  "/preview/",
  "/invites/builder",
  "/login",
  "/register",
  "/verify-otp",
  "/admin",
  "/vendor",
  "/portal",
  "/vendor-portal",
  "/checkout",
];

function dedupeAssistantMessages(list) {
  if (!Array.isArray(list)) return [];
  const result = [];
  for (const msg of list) {
    if (!msg || typeof msg !== "object") continue;
    const prev = result[result.length - 1];
    const currText = String(msg.text || "").trim();
    const prevText = prev ? String(prev.text || "").trim() : "";
    const isConsecutiveDuplicateAssistant =
      prev &&
      msg.role === "assistant" &&
      prev.role === "assistant" &&
      currText.length > 0 &&
      currText === prevText &&
      !msg.vendors?.length &&
      !msg.budgetBreakdown &&
      !msg.comparison &&
      !msg.checklist?.length;
    if (isConsecutiveDuplicateAssistant) continue;
    result.push(msg);
  }
  return result;
}

export default function BeplanrChatWidget() {
  const { t, i18n } = useTranslation("common");
  const pathname = usePathname() || "/";
  const { user } = useAuth();
  const userKey = user?.id || user?._id || "guest";

  const isRouteHidden = useMemo(
    () => HIDDEN_ROUTE_PREFIXES.some((prefix) => pathname.startsWith(prefix)),
    [pathname]
  );
  const hasMobileStickyBar =
    pathname.startsWith("/product/") ||
    pathname.startsWith("/venue_details/") ||
    pathname.startsWith("/venue-details/") ||
    /^\/venues\/[^/]+/.test(pathname) ||
    /^\/vehicles\/[^/]+/.test(pathname);

  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [langMode, setLangMode] = useState("auto");
  const [inputText, setInputText] = useState("");
  const [messages, setMessages] = useState([]);
  const [memory, setMemory] = useState({});
  const [quickReplies, setQuickReplies] = useState([]);
  const [providerStatus, setProviderStatus] = useState({
    configuredProvider: "none",
    fallbackActive: true,
    fallbackUsed: true,
  });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [lastFailedMessage, setLastFailedMessage] = useState("");
  const [selectedCompare, setSelectedCompare] = useState([]); // Array of { key, vendor }
  const [enquiryVendor, setEnquiryVendor] = useState(null);

  const inputRef = useRef(null);
  const openedTrackedForUserRef = useRef("");
  const loadedSessionForUserRef = useRef("");
  const sessionRequestIdRef = useRef(0);
  const clickedVendorsRef = useRef(new Set());

  const loadSession = useCallback(async () => {
    const requestId = ++sessionRequestIdRef.current;
    try {
      const data = await fetchAiConversation();
      if (requestId !== sessionRequestIdRef.current) return;
      setMessages(dedupeAssistantMessages(data.messages));
      setMemory(data.context || {});
      if (data.providerStatus) {
        setProviderStatus(data.providerStatus);
      }
      setErrorMsg("");
    } catch {
      // Keep UI usable cleanly even if initial conversation fetch fails transiently
    }
  }, []);

  // Re-sync isolated session when logged-in customer changes or logs out
  useEffect(() => {
    if (userKey !== "guest") {
      clearStoredGuestToken();
    }
    sessionRequestIdRef.current += 1;
    loadedSessionForUserRef.current = "";
    setMessages([]);
    setMemory({});
    setQuickReplies([]);
    setSelectedCompare([]);
    setEnquiryVendor(null);
    setErrorMsg("");
    openedTrackedForUserRef.current = "";
    clickedVendorsRef.current = new Set();
  }, [userKey]);

  // Load persisted conversation once per user when drawer opens on a visible route
  useEffect(() => {
    if (!isOpen || isRouteHidden) return;
    if (loadedSessionForUserRef.current === userKey) return;
    loadedSessionForUserRef.current = userKey;
    loadSession();
  }, [isOpen, isRouteHidden, userKey, loadSession]);

  // Escape closes chat drawer (when enquiry modal is not open)
  useEffect(() => {
    if (!isOpen || enquiryVendor) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, enquiryVendor]);

  if (isRouteHidden) {
    return null;
  }

  const handleOpenChat = () => {
    setIsOpen(true);
    setTimeout(() => inputRef.current?.focus(), 60);
    if (openedTrackedForUserRef.current !== userKey) {
      openedTrackedForUserRef.current = userKey;
      trackAiAnalytics({ eventType: "chat_opened" });
    }
  };

  const resolveEffectiveRequestLanguage = () => {
    if (langMode !== "auto") return langMode;
    // Allow automatic EN / HI / Hinglish detection on backend while honoring explicit switcher if needed
    return "auto";
  };

  const handleSend = async (overrideText = null) => {
    const raw = String(overrideText ?? inputText).trim();
    if (!raw || loading) return;

    if (overrideText === null) {
      setInputText("");
    }
    setErrorMsg("");
    setLastFailedMessage("");

    const optimisticUserMsg = {
      id: `u-${Date.now()}`,
      role: "user",
      text: raw,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);
    setLoading(true);

    try {
      const data = await sendAiMessage({
        message: raw,
        language: resolveEffectiveRequestLanguage(),
      });

      const assistantMsg = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: data.reply,
        intent: data.intent,
        language: data.language,
        vendors: data.vendors || [],
        budgetBreakdown: data.budgetBreakdown || null,
        checklist: data.checklist || null,
        comparison: data.comparison || null,
        faq: data.faq || null,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => dedupeAssistantMessages([...prev, assistantMsg]));
      setMemory(data.memory || {});
      setQuickReplies(Array.isArray(data.quickReplies) ? data.quickReplies : []);
      if (data.providerStatus) {
        setProviderStatus(data.providerStatus);
      }
    } catch (err) {
      setLastFailedMessage(raw);
      setErrorMsg(err?.message || t("aiChat.errorGeneric"));
    } finally {
      setLoading(false);
    }
  };

  const handleClearChat = async () => {
    if (loading) return;
    try {
      await clearAiConversation();
      setMessages([]);
      setMemory({});
      setQuickReplies([]);
      setSelectedCompare([]);
      setErrorMsg("");
      setLastFailedMessage("");
    } catch (err) {
      setErrorMsg(err?.message || t("aiChat.errorGeneric"));
    }
  };

  const handleToggleCompare = (key, vendor) => {
    setSelectedCompare((prev) => {
      const exists = prev.some((entry) => entry.key === key);
      if (exists) {
        return prev.filter((entry) => entry.key !== key);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), { key, vendor }];
      }
      return [...prev, { key, vendor }];
    });
  };

  const handleRunComparison = async () => {
    if (selectedCompare.length < 2 || loading) return;
    setLoading(true);
    setErrorMsg("");
    try {
      const payloadLang =
        langMode !== "auto" ? langMode : i18n.language === "hi" ? "hi" : "en";
      const data = await compareAiVendors({
        vendors: selectedCompare.map((entry) => ({
          id: entry.vendor.id,
          source: entry.vendor.source || "item",
        })),
        eventDate: memory?.eventDate || "",
        budgetInr: Number(memory?.budgetInr) || 0,
        guestCount: Number(memory?.guestCount) || 0,
        language: payloadLang,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `cmp-${Date.now()}`,
          role: "assistant",
          text: data.fitExplanation || t("aiChat.comparedTitle"),
          comparison: data,
          createdAt: new Date().toISOString(),
        },
      ]);
      setSelectedCompare([]);
    } catch (err) {
      setErrorMsg(err?.message || t("aiChat.errorGeneric"));
    } finally {
      setLoading(false);
    }
  };

  const handleVendorClick = (vendor) => {
    if (!vendor?.id) return;
    const dedupeKey = `${vendor.source || "item"}:${vendor.id}`;
    if (clickedVendorsRef.current.has(dedupeKey)) return;
    clickedVendorsRef.current.add(dedupeKey);
    trackAiAnalytics({
      eventType: "vendor_click",
      vendorId: vendor.id,
      vendorSource: vendor.source || "item",
      categorySlug: vendor.categorySlug || "",
      city: vendor.city || "",
    });
  };

  const memoryChips = [
    memory?.eventType ? `${t("aiChat.memoryEvent")}: ${memory.eventType}` : "",
    memory?.city ? `${t("aiChat.memoryCity")}: ${memory.city}` : "",
    memory?.budgetInr > 0
      ? `${t("aiChat.memoryBudget")}: ₹${Number(memory.budgetInr).toLocaleString("en-IN")}`
      : "",
    memory?.guestCount > 0 ? `${t("aiChat.memoryGuests")}: ${memory.guestCount}` : "",
    memory?.eventDate ? `${t("aiChat.memoryDate")}: ${memory.eventDate}` : "",
  ].filter(Boolean);

  const isFallbackMode =
    providerStatus?.fallbackActive !== false || providerStatus?.fallbackUsed !== false;

  return (
    <>
      {/* Floating Launcher */}
      {!isOpen && (
        <button
          type="button"
          onClick={handleOpenChat}
          aria-label={t("aiChat.launcherTitle")}
          data-testid="ai-chat-launcher"
          className={`fixed bottom-4 right-4 z-40 ${
            hasMobileStickyBar ? "hidden lg:inline-flex" : "inline-flex"
          } items-center gap-2 rounded-full bg-gradient-to-r from-wine to-brand-700 px-4 py-3 text-white shadow-xl shadow-wine/30 hover:shadow-2xl hover:scale-[1.03] active:scale-[0.98] transition-all`}
        >
          <MessageCircleHeart className="w-5 h-5 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold tracking-wide">
            {t("aiChat.launcherLabel")}
          </span>
        </button>
      )}

      {/* Responsive Chat Panel (Mobile full-height drawer / Desktop floating window) */}
      {isOpen && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label={t("aiChat.headerTitle")}
          data-testid="ai-chat-window"
          className={`fixed z-50 flex flex-col bg-white border border-brand-200 shadow-2xl overflow-hidden transition-all duration-200 ${
            isExpanded
              ? "inset-0 sm:inset-auto sm:bottom-4 sm:right-4 sm:w-[560px] sm:h-[min(720px,calc(100vh-2rem))] sm:rounded-2xl"
              : "inset-0 sm:inset-auto sm:bottom-4 sm:right-4 sm:w-[420px] sm:h-[min(640px,calc(100vh-2rem))] sm:rounded-2xl"
          } max-w-full`}
        >
          {/* Header */}
          <header className="bg-gradient-to-r from-wine via-[#7d1837] to-brand-700 text-white px-3.5 py-3 shrink-0 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-amber-200" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-serif font-bold text-sm sm:text-base text-white truncate">
                    {t("aiChat.headerTitle")}
                  </h3>
                  <p className="text-[11px] text-white/80 truncate">
                    {t("aiChat.headerSubtitle")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleClearChat}
                  title={t("aiChat.clearChatBtn")}
                  aria-label={t("aiChat.clearChatBtn")}
                  data-testid="ai-chat-clear-btn"
                  className="p-1.5 rounded-lg hover:bg-white/15 text-white/90 transition-colors"
                >
                  {messages.length > 0 ? <Trash2 className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setIsExpanded((v) => !v)}
                  title={isExpanded ? "Minimize" : "Expand"}
                  className="hidden sm:inline-flex p-1.5 rounded-lg hover:bg-white/15 text-white/90 transition-colors"
                >
                  {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label={t("aiChat.closeAria")}
                  data-testid="ai-chat-close-btn"
                  className="p-1.5 rounded-lg hover:bg-white/15 text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Honest Fallback / Provider Status & Language Mode Pill Bar */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span
                data-testid="ai-chat-provider-badge"
                className="inline-flex items-center gap-1 rounded-full bg-black/20 border border-white/15 px-2 py-0.5 text-[10px] font-medium text-amber-100"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isFallbackMode ? "bg-amber-300" : "bg-emerald-300"
                  }`}
                />
                <span>
                  {isFallbackMode ? t("aiChat.fallbackBadge") : t("aiChat.liveAiBadge")}
                </span>
              </span>

              <div className="inline-flex items-center rounded-full bg-black/20 p-0.5 text-[10px]">
                {["auto", "en", "hi", "hinglish"].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    data-testid={`ai-lang-${mode}`}
                    onClick={() => setLangMode(mode)}
                    className={`px-2 py-0.5 rounded-full font-semibold transition-colors ${
                      langMode === mode
                        ? "bg-white text-wine"
                        : "text-white/85 hover:text-white"
                    }`}
                  >
                    {t(`aiChat.langMode.${mode}`)}
                  </button>
                ))}
              </div>
            </div>
          </header>

          {/* Subtle Fallback Notice when external LLM key is inactive */}
          {isFallbackMode && (
            <div
              data-testid="ai-chat-fallback-notice"
              className="px-3 py-1.5 bg-amber-50/90 border-b border-amber-200/70 text-[10px] text-amber-900 shrink-0"
            >
              {t("aiChat.fallbackNotice")}
            </div>
          )}

          {/* Active Conversation Memory Chips */}
          {memoryChips.length > 0 && (
            <div
              data-testid="ai-chat-memory-bar"
              className="px-3 py-1.5 bg-white border-b border-brand-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0"
            >
              {memoryChips.map((chip) => (
                <span
                  key={chip}
                  className="rounded-full bg-brand-50 border border-brand-200 px-2 py-0.5 text-[10px] font-semibold text-wine whitespace-nowrap"
                >
                  {chip}
                </span>
              ))}
            </div>
          )}

          {/* Messages / Cards */}
          <ChatMessageList
            messages={messages}
            loading={loading}
            error={errorMsg}
            onRetry={lastFailedMessage ? () => handleSend(lastFailedMessage) : null}
            onSelectStarter={(text) => handleSend(text)}
            selectedCompareKeys={selectedCompare.map((c) => c.key)}
            onToggleCompare={handleToggleCompare}
            onOpenEnquiry={(vendor) => setEnquiryVendor(vendor)}
            onVendorClick={handleVendorClick}
          />

          {/* Compare Tray when >=1 vendor is toggled */}
          {selectedCompare.length > 0 && (
            <div
              data-testid="ai-chat-compare-bar"
              className="px-3 py-2 bg-brand-50 border-t border-brand-200 flex items-center justify-between gap-2 shrink-0"
            >
              <span className="text-[11px] font-medium text-wine truncate">
                {selectedCompare.length < 2
                  ? t("aiChat.compareHint")
                  : t("aiChat.compareSelectedBtn", { count: selectedCompare.length })}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedCompare([])}
                  className="text-[11px] text-muted hover:text-ink px-1.5 py-1"
                >
                  {t("aiChat.clearChatBtn")}
                </button>
                <button
                  type="button"
                  disabled={selectedCompare.length < 2 || loading}
                  data-testid="ai-chat-compare-submit"
                  onClick={handleRunComparison}
                  className="inline-flex items-center gap-1 rounded-lg bg-wine px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                >
                  <GitCompareArrows className="w-3 h-3" />
                  <span>{t("aiChat.compareActionBtn")}</span>
                </button>
              </div>
            </div>
          )}

          {/* Quick Replies */}
          <ChatQuickReplies
            replies={quickReplies}
            disabled={loading}
            onSelect={(label) => handleSend(label)}
          />

          {/* Chat Input */}
          <ChatInput
            value={inputText}
            onChange={setInputText}
            onSubmit={() => handleSend()}
            disabled={loading}
            inputRef={inputRef}
          />
        </section>
      )}

      {/* Direct Booking Enquiry Modal */}
      {enquiryVendor && (
        <ChatEnquiryModal
          vendor={enquiryVendor}
          memory={memory}
          onClose={() => setEnquiryVendor(null)}
        />
      )}
    </>
  );
}
